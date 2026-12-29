// Shows the game at charitraarora.com/driftline/. It runs in front of the portfolio, for this path only, and passes on what GitHub Pages
// publishes, so a push to main is still all it takes to publish. The portfolio itself is not touched and knows nothing about the game.
const HOME = 'charitraarora.com', PATH = '/driftline';
export default {
  async fetch(req, env) {
    const u = new URL(req.url); if (u.pathname !== PATH && !u.pathname.startsWith(PATH + '/')) return fetch(req); // /driftline-something belongs to the portfolio
    // one address only: a browser keeps names and times per address
    if (u.hostname !== HOME || u.pathname === PATH) return new Response(null, { status: 302, headers: { location: `https://${HOME}${u.pathname === PATH ? PATH + '/' : u.pathname}${u.search}` } });
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
    const headers = new Headers(); for (const h of ['accept', 'accept-encoding', 'if-none-match', 'if-modified-since', 'range', 'if-range']) if (req.headers.has(h)) headers.set(h, req.headers.get(h));
    let r, from; for (from of [].concat(env.FROM)) { r = await fetch(from + u.pathname.slice(PATH.length + 1) + u.search, { method: req.method, headers, redirect: 'manual' }); if (r.status !== 404) break; }
    const to = r.headers.get('location');
    if (u.pathname === PATH + '/moved.html') { const m = new Response(r.body, r); m.headers.set('cache-control', 'no-store, no-transform'); return m; } // no-transform keeps Cloudflare's visitor counter off the page that saved data passes through
    if (!to) return r;
    const out = new Response(r.body, r), base = new URL(from), t = new URL(to, r.url || base); if (t.host === base.host && t.pathname.startsWith(base.pathname)) out.headers.set('location', `https://${HOME}${PATH}/${t.pathname.slice(base.pathname.length)}${t.search}`); return out;
  },
};
