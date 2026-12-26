// GET /api/turn: short-lived TURN credentials for the online matches (Cloudflare Realtime TURN).
// The key stays on the server: HOF_TURN_KEY_ID and HOF_TURN_KEY_TOKEN are set in the Vercel project, never in the repo.
// Without them, or when Cloudflare does not answer, the list is empty and the game plays as it does without TURN.
// shortcut: other websites are refused, a script that fakes its headers is not; add a Vercel firewall rate limit if the traffic shows misuse.
const APP = new Set(['https://localhost', 'https://playhof.vercel.app']), TTL = 4 * 3600;

module.exports = async (req, res) => {
  const origin = req.headers.origin, app = APP.has(origin);
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Vary', 'Origin');
  if (app) res.setHeader('Access-Control-Allow-Origin', origin);
  if (req.method !== 'GET') return res.status(405).json({ iceServers: [] });
  if (!app && req.headers['sec-fetch-site'] !== 'same-origin') return res.status(403).json({ iceServers: [] });
  const { HOF_TURN_KEY_ID: id, HOF_TURN_KEY_TOKEN: token } = process.env;
  if (!id || !token) return res.status(200).json({ iceServers: [] });
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id.trim())}/credentials/generate-ice-servers`, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token.trim(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL }), signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    // Browsers block port 53 and would only wait for it.
    const iceServers = [].concat((await r.json()).iceServers || [])
      .map((s) => ({ ...s, urls: [].concat(s.urls || []).filter((u) => /^turns?:/.test(u) && !/:53(\?|$)/.test(u)) })).filter((s) => s.urls.length);
    return res.status(200).json({ iceServers });
  } catch (e) {
    console.error('turn', e.message);
    return res.status(200).json({ iceServers: [] });
  }
};
