// Keeps the last copy of a wedding page, so it opens with no signal. Changes themselves are kept by the page.
const PAGES = "pages-1", FILES = "files-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("message", (e) => { if (e.data === "forget") e.waitUntil(caches.delete(PAGES)); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.startsWith("/_next/static/") || url.pathname.endsWith(".woff2") || url.pathname.endsWith(".svg")) {
    e.respondWith(caches.open(FILES).then(async (c) => (await c.match(e.request)) ?? fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  if (e.request.mode === "navigate" && /^\/(app$|app\/w\/|s\/)/.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(PAGES);
      const key = url.origin + url.pathname;
      const kept = await c.match(key);
      const net = fetch(e.request).then((r) => { if (r.ok && !r.redirected) c.put(key, r.clone()); return r; });
      // Weak signal can be worse than none. After four seconds the kept copy opens.
      const slow = new Promise((ok) => setTimeout(ok, 4000));
      if (!kept) return net.catch(() => new Response("<!doctype html><meta name=viewport content='width=device-width'><title>No signal</title><p style='font:18px sans-serif;padding:24px'>There is no signal, and this page has not been opened on this device before. Try again when you have signal.", { headers: { "content-type": "text/html" } }));
      return (await Promise.race([net.catch(() => null), slow])) || kept;
    })());
  }
});
