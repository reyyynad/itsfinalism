// itsfinalism · group API (/api/group)
// Data per group:  g:<code>:meta (string)  ·  g:<code>:students / :todos / :crowns (hashes, one field per item)

const crypto = require('crypto');
const { pipe, ready, NOT_READY, clean, ID_RE } = require('./_lib/redis');
const { ip, limit, countCmds, TOO_MANY, verifyHuman, humanNeeded } = require('./_lib/guard');
const { fail } = require('./_lib/redis');

const COLS = { students: 60, todos: 20000, crowns: 2000 }; // collection → max items
const CODE_RE = /^[a-z0-9]{6,12}$/;
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';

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


module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!ready()) return res.status(500).json({ error: NOT_READY });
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
        await limit('create', ip(req), 60, 3600);                 // 60 new groups / hour / network (a whole campus can share one network)
        if (!(await verifyHuman(b.human, ip(req)))) throw humanNeeded();
        const name = clean(b.name, 40) || 'CS Seniors';
        for (let i = 0; i < 6; i++) {
          const code = newCode();
          const [ok] = await pipe([['SET', 'g:' + code + ':meta', JSON.stringify({ name, created: Date.now() }), 'NX'], ['SET', 'g:' + code + ':v', '1']]);
          if (ok === 'OK') return res.status(200).json({ code, name });
        }
        return res.status(500).json({ error: 'Could not create a group, try again' });
      }

      const code = String(b.code || '').toLowerCase();
      // Saves are limited per group (max 60 people) and, more loosely, per network.
      const gk = String(b.code || '').toLowerCase().slice(0, 12);
      const w = await pipe([...countCmds('gw', gk, 60), ...countCmds('write', ip(req), 60)]);
      if (w[0] > 600 || w[2] > 5000) throw fail(429, TOO_MANY);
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
    const status = e.status || 500;
    return res.status(status).json({ error: status === 500 ? 'Server error' : e.message });
  }
};
