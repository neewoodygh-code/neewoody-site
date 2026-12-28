// Measure a room (/concierge/measure) with no signal: keeps a copy of that one page and what it loads.
// Always asks the network first, so an update shows as soon as there is signal. Separate from sw.js (job alerts). Do not merge.
const CACHE = 'measure-v1', PAGE = '/concierge/measure';
async function fill() {
  const c = await caches.open(CACHE), res = await fetch(PAGE, { cache: 'no-cache' });
  if (!res.ok) throw new Error('page ' + res.status);
  const html = await res.clone().text();
  // a page answered through a redirect can't be used for opening an address, so store a plain copy
  await c.put(PAGE, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  const parts = [...html.matchAll(/(?:src|href)="(\/(?:js|css|images)\/[^"]+)"/g)].map((m) => m[1]);
  const fonts = [400, 500, 600].map((w) => `/fonts/manrope-latin-${w}-normal.woff2`);
  const all = new Set([...parts, ...fonts]);
  await Promise.all([...all].map(async (u) => { const r = await fetch(u); if (r.ok) await c.put(u, r); }));
  for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname !== PAGE && !all.has(u.pathname + u.search)) await c.delete(k); }   // old versions
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fill()); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const page = r.mode === 'navigate';
  e.respondWith(fetch(r).then((res) => {
    if (page && res.ok) e.waitUntil(fill().catch(() => {}));   // opened with signal: refresh the copy, new versions included
    return res;
  }, async (err) => { const hit = await caches.match(page ? PAGE : r.url); if (hit) return hit; throw err; }));
});
