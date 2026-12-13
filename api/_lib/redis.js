// Shared database helper for every API route.
// Files in api/ whose name starts with "_" are not turned into routes by Vercel.
// Storage: Upstash Redis (Vercel → Storage → Upstash for Redis).

const BASE = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/$/, '');
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';

const ready = () => !!(BASE && TOKEN);
const NOT_READY = 'Storage is not connected. In Vercel, add an Upstash Redis store to this project and redeploy.';

// Send several Redis commands in one round trip. Returns each command's result.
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

// Trim text, drop control characters, cap the length.
const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

// Read a JSON body whether Vercel parsed it or not.
function body(req) {
  let b = req.body;
  if (typeof b === 'string') b = JSON.parse(b || '{}');
  return b || {};
}

// An error that carries an HTTP status.
function fail(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;

module.exports = { pipe, ready, NOT_READY, clean, body, fail, ID_RE };
