/* Nevermore Academy offline cache. Scope is the game page only (registered with scope = the page URL),
   so no other hub page is affected. Holds the encrypted page, the encrypted songs and the web fonts; contains no private data.
   Page: network first (so updates arrive when online), cache when offline. Fonts: cache first. */
const CACHE = 'nevermore-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nevermore-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data === 'cache-page') e.waitUntil(cachePage());
});
async function cachePage() {
  const url = new URL('nevermore-h9k2m7.html', self.registration.scope).href;
  try {
    const c = await caches.open(CACHE);
    if (await c.match(url)) return;
    const r = await fetch(url + '?nmRefresh=' + Date.now(), {cache:'no-store'});
    if (r.ok) await c.put(url,r);
  } catch (_) {}
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin && url.pathname.endsWith('/nevermore-h9k2m7.html')) {
    const key = url.origin + url.pathname;
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      // Also refresh old installations whose update button only called reload().
      if (!url.searchParams.has('nmRefresh')) url.searchParams.set('nmRefresh', Date.now());
      try {
        const r = await fetch(url.href, {cache:'no-store'});
        if (r.ok) {
          try { await c.put(key, r.clone()); } catch (_) {}
          return r;
        }
        return (await c.match(key)) || r;
      } catch (_) {
        return (await c.match(key)) || new Response('Offline and not cached yet. Open the game once with internet.', {status:503,headers:{'content-type':'text/plain'}});
      }
    })());
    return;
  }
  if (url.pathname.includes('/nevermore-music/')) {   // encrypted songs; content-hashed names, so cache-first is safe
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(url.href);
      if (hit) return hit;
      try { const r = await fetch(url.href); if (r.ok) c.put(url.href, r.clone()); return r; } catch (_) { return new Response('', { status: 504 }); }
    })());
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); c.put(req, r.clone()); return r; } catch (_) { return new Response('', { status: 504 }); }
    })());
  }
});
