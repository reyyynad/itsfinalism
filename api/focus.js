// itsfinalism · study with a stranger (/api/focus)
//
// How it fits together
//   1. find      Two people who picked the same length (25/50/90 min) are paired.
//                One waiting slot per length: the first person waits in it,
//                the next person takes them out of it and creates the session.
//   2. ready     Each person writes what they want to finish and presses "I'm in".
//                The timer starts when both are in (the later of the two moments).
//   3. beat      Every open page says "still here" (5–15 s). Someone silent for
//                3 minutes during focus can be marked as left by their partner.
//   4. react     Preset reactions only (no free text between strangers).
//   5. answer    After the timer: "did you finish?" and "continue together?"
//   6. next      Both said continue → the same pair gets a fresh session.
//   leave / report / me (personal stats)
//   human        passes the Cloudflare check; valid 24 h for matching
//
// Storage (Upstash Redis)
//   f:w:<len>         the waiting slot for that length (JSON, expires in 25 s)
//   f:t:<ticket>      tells a waiting person which session they were put in
//   f:s:<sid>         session hash: meta + one field per person (p:<pid>)
//                     + x:<pid> when a partner marked them as gone.
//                     Each person only ever writes their own field, so two
//                     people never overwrite each other.
//   f:s:<sid>:feed    last 20 reactions
//   f:u:<pid>         a person's secret + stats (done, left, streak, best)
//   f:b:<pid>         people this person blocked
//   f:reports         last 500 reports, for review
//   f:h:<pid>         "passed the human check" (expires after 24 h)
//   rl:...            rate-limit counters (see api/_lib/guard.js)

const crypto = require('crypto');
const { pipe, ready, NOT_READY, clean, body, fail, ID_RE } = require('./_lib/redis');
const { ip, limit, countCmds, TOO_MANY, humanCheckOn, verifyHuman, humanNeeded } = require('./_lib/guard');

const LENS = [25, 50, 90];
const REACTS = ['fire', 'coffee', 'muscle', 'clap', 'wave', 'check'];
const REASONS = ['name', 'character', 'spam', 'other'];
const HAIRS = ['short', 'long', 'bun', 'curly', 'hijab', 'none'];
const FACES = ['smile', 'grin', 'focused', 'wow'];
const SESSION_TTL = 6 * 3600;   // seconds a session is kept
const WAIT_TTL = 25;            // seconds a waiting slot lives without a refresh
const STALE_MS = 20000;         // a waiting person older than this is ignored
const LOST_MS = 180000;         // silent this long during focus = left
const REACT_GAP_MS = 4000;      // one reaction per 4 s per person
const TOK_RE = /^[A-Za-z0-9_-]{16,80}$/;
const SID_RE = /^[a-f0-9]{12}(-\d{1,3})?$/;
const HUMAN_TTL = 24 * 3600;      // one human check a day is enough

const rid = () => crypto.randomBytes(6).toString('hex');

/* ---------- input cleaning ---------- */
function cleanAv(a) {
  a = a && typeof a === 'object' ? a : {};
  const n = (v, max) => { v = v | 0; return v >= 0 && v < max ? v : 0; };
  const hair = HAIRS.includes(a.hair) ? a.hair : 'short';
  return {
    skin: n(a.skin, 6), hc: n(a.hc, 10), shirt: n(a.shirt, 10), hair,
    face: FACES.includes(a.face) ? a.face : 'smile',
    glasses: !!a.glasses, headphones: !!a.headphones, cap: !!a.cap && hair !== 'hijab',
  };
}
function cleanProfile(p) {
  p = p || {};
  const name = clean(p.name, 24);
  if (!name) throw fail(400, 'Pick a name first');
  return { name, av: cleanAv(p.av) };
}
// Vercel adds the visitor's country (from their network) to every request.
function country(req) {
  const c = String((req.headers && req.headers['x-vercel-ip-country']) || '').toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : '';
}

/* ---------- people ---------- */
// The first time a browser calls, its secret is stored; after that it must match.
async function auth(pid, tok) {
  const k = 'f:u:' + pid;
  const [, v] = await pipe([['HSETNX', k, 'tok', tok], ['HMGET', k, 'tok', 'done', 'left', 'streak', 'best']]);
  if (v[0] !== tok) throw fail(403, 'Not allowed');
  return { done: +v[1] || 0, left: +v[2] || 0, streak: +v[3] || 0, best: +v[4] || 0 };
}
async function penalise(pid) {
  await pipe([['HINCRBY', 'f:u:' + pid, 'left', 1], ['HSET', 'f:u:' + pid, 'streak', 0]]);
}
function freshPlayer(pid, tok, prof, cc, stats, t) {
  return { pid, tok, name: prof.name, av: prof.av, cc, stats, goal: '', readyAt: 0, last: t,
    left: 0, why: '', fin: '', cont: null, lastReact: 0 };
}

/* ---------- sessions ---------- */
async function loadSession(sid) {
  if (!SID_RE.test(String(sid))) throw fail(400, 'Bad session');
  const k = 'f:s:' + sid;
  const [h, feed] = await pipe([['HGETALL', k], ['LRANGE', k + ':feed', 0, 19]]);
  if (!h || !h.length) throw fail(404, 'This session has ended');
  const o = {};
  for (let i = 0; i < h.length; i += 2) o[h[i]] = h[i + 1];
  const s = { sid, meta: JSON.parse(o.meta), players: {}, marks: {}, feed: [] };
  for (const f in o) {
    if (f.startsWith('p:')) s.players[f.slice(2)] = JSON.parse(o[f]);
    if (f.startsWith('x:')) s.marks[f.slice(2)] = JSON.parse(o[f]);
  }
  for (const x of feed || []) { try { s.feed.push(JSON.parse(x)); } catch (e) {} }
  return s;
}
function times(s) {
  const ps = Object.values(s.players);
  const startAt = ps.length === 2 && ps.every((p) => p.readyAt) ? Math.max(...ps.map((p) => p.readyAt)) : 0;
  return { startAt, endAt: startAt ? startAt + s.meta.len * 60000 : 0 };
}
function phaseOf(s, t) {
  const { startAt, endAt } = times(s);
  return !startAt ? 'commit' : t < endAt ? 'focus' : 'review';
}
function publicState(s) {
  const players = {};
  for (const [id, p] of Object.entries(s.players)) {
    const { tok, lastReact, ...rest } = p;
    players[id] = { ...rest, marked: s.marks[id] ? s.marks[id].at : 0 };
  }
  return { sid: s.sid, meta: s.meta, players, feed: s.feed };
}
function self(s, pid, tok) {
  const p = s.players[pid];
  if (!p || p.tok !== tok) throw fail(403, 'You are not in this session');
  return p;
}
const other = (s, pid) => Object.values(s.players).find((p) => p.pid !== pid) || null;
const savePlayer = (sid, p) => pipe([['HSET', 'f:s:' + sid, 'p:' + p.pid, JSON.stringify(p)]]);

/* ---------- actions ---------- */
async function me(req, b) {
  return { stats: await auth(b.pid, b.tok) };
}

async function find(req, b) {
  const { pid, tok } = b;
  // Limits + human pass in one round trip: 40 searches/min per person, 20,000/min per network (campuses share one).
  const guard = [...countCmds('find', pid, 60), ...countCmds('findip', ip(req), 60)];
  if (humanCheckOn()) guard.push(['EXISTS', 'f:h:' + pid]);
  const g = await pipe(guard);
  if (g[0] > 40 || g[2] > 20000) throw fail(429, TOO_MANY);
  if (humanCheckOn() && !g[4]) throw humanNeeded();
  const stats = await auth(pid, tok);
  const len = +b.len;
  if (!LENS.includes(len)) throw fail(400, 'Pick 25, 50 or 90 minutes');
  const prof = cleanProfile(b.profile);
  const t = Date.now(), wkey = 'f:w:' + len, cc = country(req);
  const ticket = ID_RE.test(String(b.ticket || '')) ? b.ticket : rid();

  // Already waiting? Either someone picked us, or we refresh our place.
  if (b.ticket) {
    const [sid, cur] = await pipe([['GET', 'f:t:' + ticket], ['GET', wkey]]);
    if (sid) return { status: 'matched', sid, stats };
    const w = cur ? JSON.parse(cur) : null;
    if (w && w.ticket === ticket && w.pid === pid) {
      w.at = t;
      await pipe([['SET', wkey, JSON.stringify(w), 'XX', 'EX', WAIT_TTL]]);
      return { status: 'waiting', ticket, stats };
    }
  }

  for (let i = 0; i < 3; i++) {
    const [raw] = await pipe([['GETDEL', wkey]]);       // take whoever is waiting (atomic)
    const w = raw ? JSON.parse(raw) : null;
    if (w && w.pid !== pid && t - w.at < STALE_MS) {
      const [b1, b2] = await pipe([['SISMEMBER', 'f:b:' + pid, w.pid], ['SISMEMBER', 'f:b:' + w.pid, pid]]);
      if (b1 || b2) {                                   // blocked pair: put them back, try later
        await pipe([['SET', wkey, raw, 'NX', 'EX', WAIT_TTL]]);
        return { status: 'waiting', ticket, stats };
      }
      const sid = rid(), k = 'f:s:' + sid;
      const a = freshPlayer(w.pid, w.tok, w.prof, w.cc, w.stats, t);
      const c = freshPlayer(pid, tok, prof, cc, stats, t);
      await pipe([
        ['HSET', k, 'meta', JSON.stringify({ sid, base: sid, round: 1, len, created: t }),
          'p:' + a.pid, JSON.stringify(a), 'p:' + c.pid, JSON.stringify(c)],
        ['EXPIRE', k, SESSION_TTL],
        ['SET', 'f:t:' + w.ticket, sid, 'EX', 300],
      ]);
      return { status: 'matched', sid, stats };
    }
    // Nobody (fresh) waiting: take the slot ourselves.
    const mine = { ticket, pid, tok, prof, cc, stats, at: t };
    const [ok] = await pipe([['SET', wkey, JSON.stringify(mine), 'NX', 'EX', WAIT_TTL]]);
    if (ok === 'OK') return { status: 'waiting', ticket, stats };
    // Someone grabbed the slot a moment before us: loop and pair with them.
  }
  return { status: 'waiting', ticket, stats };
}

async function cancel(req, b) {
  const len = +b.len;
  if (!LENS.includes(len)) return { ok: true };
  const wkey = 'f:w:' + len;
  const [cur] = await pipe([['GET', wkey]]);
  const w = cur ? JSON.parse(cur) : null;
  if (w && w.pid === b.pid && w.tok === b.tok) await pipe([['DEL', wkey]]);
  return { ok: true };
}

async function beat(req, b) {
  const s = await loadSession(b.sid);
  const p = self(s, b.pid, b.tok);
  p.last = Date.now();
  await savePlayer(b.sid, p);
  return { state: publicState(s) };
}

async function readyUp(req, b) {
  const s = await loadSession(b.sid);
  const p = self(s, b.pid, b.tok), t = Date.now();
  if (phaseOf(s, t) !== 'commit') throw fail(409, 'The session already started');
  const goal = clean(b.goal, 120);
  if (!goal) throw fail(400, 'Write what you want to finish first');
  p.goal = goal; p.readyAt = p.readyAt || t; p.last = t;
  await savePlayer(b.sid, p);
  return { state: publicState(s) };
}

async function react(req, b) {
  if (!REACTS.includes(b.r)) throw fail(400, 'Unknown reaction');
  const s = await loadSession(b.sid);
  const p = self(s, b.pid, b.tok), t = Date.now();
  if (t - (p.lastReact || 0) < REACT_GAP_MS) throw fail(429, 'One reaction every few seconds');
  p.lastReact = t; p.last = t;
  const item = { pid: p.pid, r: b.r, at: t };
  const k = 'f:s:' + b.sid;
  await pipe([
    ['HSET', k, 'p:' + p.pid, JSON.stringify(p)],
    ['LPUSH', k + ':feed', JSON.stringify(item)], ['LTRIM', k + ':feed', 0, 19], ['EXPIRE', k + ':feed', SESSION_TTL],
  ]);
  s.feed.unshift(item);
  return { state: publicState(s) };
}

async function leave(req, b) {
  const s = await loadSession(b.sid);
  const p = self(s, b.pid, b.tok), t = Date.now();
  if (!p.left) {
    const ph = phaseOf(s, t);
    const why = ['quit', 'had', 'report'].includes(b.why) ? b.why : 'quit';
    p.left = t;
    p.why = ph === 'focus' ? why : ph === 'commit' ? 'before' : 'after';
    if (ph === 'focus' && why !== 'report') await penalise(p.pid);
    await savePlayer(b.sid, p);
  }
  return { state: publicState(s) };
}

// A partner asks the server to mark someone who went silent as gone.
async function mark(req, b) {
  const s = await loadSession(b.sid);
  self(s, b.pid, b.tok);
  const o = other(s, b.pid), t = Date.now();
  if (o && !o.left && !s.marks[o.pid] && phaseOf(s, t) === 'focus' && t - o.last > LOST_MS) {
    const [ok] = await pipe([['HSETNX', 'f:s:' + b.sid, 'x:' + o.pid, JSON.stringify({ at: t })]]);
    if (ok === 1) { await penalise(o.pid); s.marks[o.pid] = { at: t }; }
  }
  return { state: publicState(s) };
}

async function answer(req, b) {
  const s = await loadSession(b.sid);
  const p = self(s, b.pid, b.tok), t = Date.now();
  if (phaseOf(s, t) !== 'review') throw fail(409, 'The timer is still running');
  let stats = null;
  if (b.fin && !p.fin) {
    if (!['yes', 'partly', 'no'].includes(b.fin)) throw fail(400, 'Bad answer');
    p.fin = b.fin;
    if (!p.left && !s.marks[p.pid]) {               // stayed to the end: it counts
      const k = 'f:u:' + p.pid;
      const [done, streak, best] = await pipe([['HINCRBY', k, 'done', 1], ['HINCRBY', k, 'streak', 1], ['HGET', k, 'best']]);
      const bst = Math.max(+best || 0, streak);
      if (bst !== (+best || 0)) await pipe([['HSET', k, 'best', bst]]);
      stats = { done, streak, best: bst };
    }
  }
  if (typeof b.cont === 'boolean') p.cont = b.cont;
  p.last = t;
  await savePlayer(b.sid, p);
  return { state: publicState(s), stats };
}

// Both said "continue": make the next round for the same two people (idempotent).
async function next(req, b) {
  const s = await loadSession(b.sid);
  self(s, b.pid, b.tok);
  const ps = Object.values(s.players);
  if (ps.length !== 2 || !ps.every((p) => p.cont === true && !p.left && !s.marks[p.pid])) throw fail(409, 'Not both continuing');
  const round = s.meta.round + 1;
  const nsid = s.meta.base + '-' + round, k = 'f:s:' + nsid, t = Date.now();
  const sts = await pipe(ps.map((p) => ['HMGET', 'f:u:' + p.pid, 'done', 'left', 'streak', 'best']));
  const cmds = [['HSETNX', k, 'meta', JSON.stringify({ ...s.meta, sid: nsid, round, created: t })]];
  ps.forEach((p, i) => {
    const v = sts[i] || [];
    const st = { done: +v[0] || 0, left: +v[1] || 0, streak: +v[2] || 0, best: +v[3] || 0 };
    cmds.push(['HSETNX', k, 'p:' + p.pid, JSON.stringify(freshPlayer(p.pid, p.tok, { name: p.name, av: p.av }, p.cc, st, t))]);
  });
  cmds.push(['EXPIRE', k, SESSION_TTL]);
  await pipe(cmds);
  return { sid: nsid };
}

async function human(req, b) {
  await limit('human', ip(req), 2000, 600);
  await auth(b.pid, b.tok);
  if (!(await verifyHuman(b.token, ip(req)))) throw fail(403, 'The check didn’t pass. Try again.');
  await pipe([['SET', 'f:h:' + b.pid, '1', 'EX', HUMAN_TTL]]);
  return { ok: true };
}

async function report(req, b) {
  await limit('report', b.pid, 10, 3600);
  const s = await loadSession(b.sid);
  const p = self(s, b.pid, b.tok), o = other(s, b.pid), t = Date.now();
  if (!o) throw fail(400, 'No one to report');
  const reason = REASONS.includes(b.reason) ? b.reason : 'other';
  await pipe([
    ['SADD', 'f:b:' + p.pid, o.pid],
    ['LPUSH', 'f:reports', JSON.stringify({ at: t, sid: b.sid, from: p.pid, target: o.pid, name: o.name, reason })],
    ['LTRIM', 'f:reports', 0, 499],
  ]);
  if (!p.left) {
    p.left = t; p.why = 'report';
    await savePlayer(b.sid, p);
  }
  return { ok: true };
}

const ACTIONS = { me, find, cancel, beat, ready: readyUp, react, leave, mark, answer, next, report, human };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!ready()) return res.status(500).json({ error: NOT_READY });
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'Method not allowed' }); }
  try {
    const b = body(req);
    if (!ID_RE.test(String(b.pid)) || !TOK_RE.test(String(b.tok))) throw fail(400, 'Missing identity');
    const fn = ACTIONS[b.action];
    if (!fn) throw fail(400, 'Unknown action');
    const out = await fn(req, b);
    return res.status(200).json({ now: Date.now(), ...out });
  } catch (e) {
    const code = e.status || 500;
    return res.status(code).json({ error: code === 500 ? 'Server error' : e.message });
  }
};
