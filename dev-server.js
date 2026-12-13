// itsfinalism · offline test server
//
//   node dev-server.js        then open http://localhost:3000
//
// Runs the whole site on your computer with NO Vercel account and NO real
// database: it copies Vercel's routing (/study, /g/<code>) and runs the
// api/ files against a pretend database kept in memory. Everything you create
// disappears when you stop the server (Ctrl+C), and nothing touches your
// real groups.
//
// Pretend country flag:  COUNTRY=EG node dev-server.js   (default SA)
// Test two strangers: open one normal window and one private/incognito window.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

const ROOT = __dirname;
const PORT = +process.env.PORT || 3000;
const DB_PORT = PORT + 1;

/* ---------- pretend Upstash (in memory) ---------- */
const db = new Map();
const hash = (k) => { let h = db.get(k); if (!(h instanceof Map)) { h = new Map(); db.set(k, h); } return h; };
const list = (k) => { let l = db.get(k); if (!Array.isArray(l)) { l = []; db.set(k, l); } return l; };
const set = (k) => { let s = db.get(k); if (!(s instanceof Set)) { s = new Set(); db.set(k, s); } return s; };
function run([cmd, k, ...a]) {
  switch (String(cmd).toUpperCase()) {
    case 'GET': { const v = db.get(k); return typeof v === 'string' ? v : null; }
    case 'SET': { if (a.includes('NX') && db.has(k)) return null; if (a.includes('XX') && !db.has(k)) return null; db.set(k, String(a[0])); return 'OK'; }
    case 'GETDEL': { const v = db.get(k); db.delete(k); return typeof v === 'string' ? v : null; }
    case 'DEL': { let n = 0; for (const x of [k, ...a]) if (db.delete(x)) n++; return n; }
    case 'EXISTS': return db.has(k) ? 1 : 0;
    case 'EXPIRE': return 1;
    case 'INCR': { const n = (+db.get(k) || 0) + 1; db.set(k, String(n)); return n; }
    case 'HSET': { const h = hash(k); let n = 0; for (let i = 0; i < a.length; i += 2) { if (!h.has(a[i])) n++; h.set(a[i], String(a[i + 1])); } return n; }
    case 'HSETNX': { const h = hash(k); if (h.has(a[0])) return 0; h.set(a[0], String(a[1])); return 1; }
    case 'HGET': { const h = db.get(k); return h instanceof Map && h.has(a[0]) ? h.get(a[0]) : null; }
    case 'HMGET': { const h = db.get(k); return a.map((f) => (h instanceof Map && h.has(f) ? h.get(f) : null)); }
    case 'HGETALL': { const h = db.get(k); return h instanceof Map ? [...h].flat() : []; }
    case 'HLEN': { const h = db.get(k); return h instanceof Map ? h.size : 0; }
    case 'HEXISTS': { const h = db.get(k); return h instanceof Map && h.has(a[0]) ? 1 : 0; }
    case 'HDEL': { const h = db.get(k); return h instanceof Map && h.delete(a[0]) ? 1 : 0; }
    case 'HINCRBY': { const h = hash(k); const n = (+h.get(a[0]) || 0) + +a[1]; h.set(a[0], String(n)); return n; }
    case 'SADD': { const s = set(k); const had = s.has(a[0]); s.add(a[0]); return had ? 0 : 1; }
    case 'SISMEMBER': { const s = db.get(k); return s instanceof Set && s.has(a[0]) ? 1 : 0; }
    case 'LPUSH': { const l = list(k); l.unshift(...a.reverse()); return l.length; }
    case 'LTRIM': { db.set(k, list(k).slice(+a[0], +a[1] + 1)); return 'OK'; }
    case 'LRANGE': { const l = db.get(k); return Array.isArray(l) ? l.slice(+a[0], +a[1] + 1) : []; }
  }
  throw new Error('not supported in the offline server: ' + cmd);
}
http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    const cmds = JSON.parse(b || '[]');
    res.end(JSON.stringify(cmds.map((c) => { try { return { result: run(c) }; } catch (e) { return { error: e.message }; } })));
  });
}).listen(DB_PORT, '127.0.0.1');

// Point the api/ files at the pretend database (must happen before require).
process.env.KV_REST_API_URL = 'http://127.0.0.1:' + DB_PORT;
process.env.KV_REST_API_TOKEN = 'offline';

/* ---------- the website ---------- */
const apis = { '/api/group': require('./api/group.js'), '/api/focus': require('./api/focus.js'), '/api/config': require('./api/config.js') };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const COUNTRY = (process.env.COUNTRY || 'SA').toUpperCase();

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  if (apis[u.pathname]) {
    let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
      req.query = Object.fromEntries(u.searchParams);
      try { req.body = b ? JSON.parse(b) : {}; } catch (e) { req.body = {}; }
      req.headers['x-vercel-ip-country'] = COUNTRY;   // what Vercel adds online
      res.status = (c) => { res.statusCode = c; return res; };
      res.json = (o) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
      apis[u.pathname](req, res);
    });
    return;
  }
  if (u.pathname.startsWith('/_vercel/')) { res.statusCode = 404; return res.end(); } // analytics only exists on Vercel
  const file = path.join(ROOT, path.normalize(decodeURIComponent(u.pathname)));
  if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    return res.end(fs.readFileSync(file));
  }
  // Same as vercel.json: /study and /g/<code> open the app.
  res.setHeader('Content-Type', 'text/html');
  res.end(fs.readFileSync(path.join(ROOT, 'index.html')));
}).listen(PORT, () => {
  console.log(`\n  itsfinalism is running offline → http://localhost:${PORT}`);
  console.log(`  Study with a stranger           → http://localhost:${PORT}/study`);
  console.log(`  (pretend country: ${COUNTRY}; stop with Ctrl+C)\n`);
});
