/* Jh & KP Lite: files with their version in the address never change, so they are kept and served from here. Pages are always asked for afresh. */
const NAME = "jhkp-files";
self.addEventListener("install", () => self.skipWaiting()); self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url); if (r.method !== "GET" || u.origin !== location.origin) return;
  if (r.mode === "navigate") return e.respondWith(fetch(r.url, { cache: "no-cache", credentials: "same-origin" }));
  /* a script without a version, as Vivah Milan asks for some, is checked with the site first, so an old copy is never used */
  if (!u.searchParams.has("v")) { if (/^[^/]+\.js$/.test(u.pathname.slice(new URL(self.registration.scope).pathname.length))) e.respondWith(fetch(r.url, { cache: "no-cache" })); return; }
  e.respondWith((async () => { const c = await caches.open(NAME), k = await c.match(r.url); if (k) return k; const a = await fetch(r.url); if (a.ok) { const copy = a.clone(); e.waitUntil((async () => { for (const q of await c.keys()) if (new URL(q.url).pathname === u.pathname) await c.delete(q); await c.put(r.url, copy); })()); } return a; })());
});
