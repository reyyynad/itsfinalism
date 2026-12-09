// Finals Squad API — one serverless function on Vercel.
// Storage: Upstash Redis (add it from Vercel → Storage → Marketplace → Upstash for Redis).
// Data per group:  g:<code>:meta (string)  ·  g:<code>:students / :todos / :crowns (hashes, one field per item)

const crypto = require('crypto');

const BASE = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';

const COLS = { students: 60, todos: 20000, crowns: 2000 }; // collection → max items
const CODE_RE = /^[a-z0-9]{6,12}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';

async function pipe(cmds) {
  const r = await fetch(BASE + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error('storage ' + r.status);
  const out = await r.json();
  return out.map((x) => {
    if (x && x.error) throw new Error(x.error);
    return x ? x.result : null;
  });
}

const items = (flat) => {
  const out = [];
  for (let i = 0; flat && i < flat.length; i += 2) {
    try { out.push(JSON.parse(flat[i + 1])); } catch (e) {}
  }
  return out;
};

const newCode = () => {
  const b = crypto.randomBytes(8);
  let s = '';
  for (const x of b) s += ALPHA[x % ALPHA.length];
  return s;
};

const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!BASE || !TOKEN) {
    return res.status(500).json({ error: 'Storage is not connected. In Vercel, add an Upstash Redis store to this project and redeploy.' });
  }
  try {
    if (req.method === 'GET') {
      const code = String((req.query && req.query.code) || '').toLowerCase();
      if (!CODE_RE.test(code)) return res.status(400).json({ error: 'Bad group code' });
      const k = 'g:' + code;
      // Cheap check first: 1 command. If nothing changed since the page's last copy, stop here.
      const known = String((req.query && req.query.v) || '');
      const [cur] = await pipe([['GET', k + ':v']]);
      if (cur !== null && known && known === String(cur)) return res.status(200).json({ same: true, v: String(cur) });
      const [meta, s, t, c] = await pipe([
        ['GET', k + ':meta'],
        ['HGETALL', k + ':students'],
        ['HGETALL', k + ':todos'],
        ['HGETALL', k + ':crowns'],
      ]);
      if (!meta) return res.status(404).json({ error: 'Group not found' });
      let ver = cur;
      if (ver === null) { await pipe([['SET', k + ':v', '1', 'NX']]); ver = '1'; }
      return res.status(200).json({ v: String(ver), meta: JSON.parse(meta), students: items(s), todos: items(t), crowns: items(c) });
    }

    if (req.method === 'POST') {
      let b = req.body;
      if (typeof b === 'string') b = JSON.parse(b || '{}');
      b = b || {};

      if (b.action === 'create') {
        const name = clean(b.name, 40) || 'CS Seniors';
        for (let i = 0; i < 6; i++) {
          const code = newCode();
          const [ok] = await pipe([['SET', 'g:' + code + ':meta', JSON.stringify({ name, created: Date.now() }), 'NX'], ['SET', 'g:' + code + ':v', '1']]);
          if (ok === 'OK') return res.status(200).json({ code, name });
        }
        return res.status(500).json({ error: 'Could not create a group, try again' });
      }

      const code = String(b.code || '').toLowerCase();
      if (!CODE_RE.test(code)) return res.status(400).json({ error: 'Bad group code' });
      if (b.action === 'rename') {
        const name = clean(b.name, 40);
        if (!name) return res.status(400).json({ error: 'Name is empty' });
        const g = 'g:' + code;
        const [m] = await pipe([['GET', g + ':meta']]);
        if (!m) return res.status(404).json({ error: 'Group not found' });
        const meta = JSON.parse(m); meta.name = name;
        await pipe([['SET', g + ':meta', JSON.stringify(meta)], ['INCR', g + ':v']]);
        return res.status(200).json({ ok: true, name });
      }
      if (b.action === 'delete') {
        const g = 'g:' + code;
        await pipe([['DEL', g + ':meta', g + ':students', g + ':todos', g + ':crowns', g + ':v']]);
        return res.status(200).json({ ok: true });
      }
      if (!Object.prototype.hasOwnProperty.call(COLS, b.col)) return res.status(400).json({ error: 'Bad collection' });
      const k = 'g:' + code, key = k + ':' + b.col;

      if (b.op === 'set') {
        const item = b.item;
        if (!item || typeof item !== 'object' || Array.isArray(item) || !ID_RE.test(String(item.id))) {
          return res.status(400).json({ error: 'Bad item' });
        }
        const json = JSON.stringify(item);
        if (json.length > 8000) return res.status(413).json({ error: 'Item too large' });
        const [exists, len, has] = await pipe([['EXISTS', k + ':meta'], ['HLEN', key], ['HEXISTS', key, item.id]]);
        if (!exists) return res.status(404).json({ error: 'Group not found' });
        if (!has && len >= COLS[b.col]) return res.status(413).json({ error: 'This group is full' });
        await pipe([['HSET', key, item.id, json], ['INCR', k + ':v']]);
        return res.status(200).json({ ok: true });
      }

      if (b.op === 'del') {
        if (!ID_RE.test(String(b.id))) return res.status(400).json({ error: 'Bad id' });
        await pipe([['HDEL', key, String(b.id)], ['INCR', k + ':v']]);
        return res.status(200).json({ ok: true });
      }
      return res.status(400).json({ error: 'Unknown operation' });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: 'Server error' });
  }
};
