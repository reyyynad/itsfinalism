// itsfinalism · public settings for the browser (/api/config)
// Tells pages whether the human check is on and which public key to use.
// Cached by Vercel's CDN for 5 minutes, so it costs almost nothing.
const { siteKey } = require('./_lib/guard');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300');
  res.status(200).json({ turnstile: siteKey() });
};
