// Protection shared by the API routes: rate limits and the "are you human?" check.
//
// Rate limits count requests in Redis per minute/hour window, e.g. at most
// 10 new groups per hour from one network. Over the limit → HTTP 429.
//
// The human check uses Cloudflare Turnstile (free). It is OFF until both
// environment variables are set in Vercel:
//   TURNSTILE_SITE_KEY     (public, shown to the browser)
//   TURNSTILE_SECRET_KEY   (private, only used here)

const { pipe, fail } = require('./redis');

const SITE = process.env.TURNSTILE_SITE_KEY || '';
const SECRET = process.env.TURNSTILE_SECRET_KEY || '';
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

const humanCheckOn = () => !!(SITE && SECRET);
const siteKey = () => (humanCheckOn() ? SITE : '');

// The visitor's IP as Vercel passes it on.
function ip(req) {
  const h = req.headers || {};
  const fwd = String(h['x-forwarded-for'] || '').split(',')[0].trim();
  return (fwd || String(h['x-real-ip'] || '') || 'unknown').slice(0, 64);
}

// Commands that count one request in a window; read the count from the INCR result.
function countCmds(bucket, id, windowSec) {
  const k = `rl:${bucket}:${id}:${Math.floor(Date.now() / 1000 / windowSec)}`;
  return [['INCR', k], ['EXPIRE', k, windowSec + 5]];
}
const TOO_MANY = 'Too many requests. Wait a minute and try again.';

// One limit, one round trip.
async function limit(bucket, id, max, windowSec) {
  const [n] = await pipe(countCmds(bucket, id, windowSec));
  if (n > max) throw fail(429, TOO_MANY);
}

// Ask Cloudflare whether the token from the browser's check is real.
async function verifyHuman(token, remoteip) {
  if (!humanCheckOn()) return true;
  if (!token || typeof token !== 'string' || token.length > 2048) return false;
  try {
    const r = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: SECRET, response: token, remoteip }),
    });
    const j = await r.json();
    return j.success === true;
  } catch (e) {
    return false;
  }
}

// 428 tells the page "show the human check, then try again".
const humanNeeded = () => fail(428, 'Quick check that you’re human');

module.exports = { ip, limit, countCmds, TOO_MANY, humanCheckOn, siteKey, verifyHuman, humanNeeded };
