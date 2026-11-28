/* The practice bank's service worker: the whole bank is kept on the device so it opens offline, and a new version is
   fetched in the background and offered to the reader ("A new version is ready"), never swapped in under them.
   VERSION and FILES are filled in by tools/build.py. */
const VERSION = "41519b985561c71d", CACHE = "bank-" + VERSION, FILES = ["./", "apple-touch-icon.png", "favicon-32.png", "fonts/barlow-condensed-latin-215a93c6.woff2", "fonts/barlow-condensed-latin-3787a5a4.woff2", "fonts/barlow-condensed-latin-460f141e.woff2", "fonts/barlow-condensed-latin-ext-9d351bd9.woff2", "fonts/barlow-condensed-latin-ext-a6ff9214.woff2", "fonts/barlow-condensed-latin-ext-aef7edf5.woff2", "fonts/bricolage-grotesque-latin-a79fdb52.woff2", "fonts/bricolage-grotesque-latin-ext-776f6dca.woff2", "fonts/fonts.css", "fonts/geist-latin-19f9c925.woff2", "fonts/geist-latin-ext-824f485b.woff2", "fonts/geist-mono-latin-684ad5b5.woff2", "fonts/geist-mono-latin-ext-1a189eb9.woff2", "fonts/ibm-plex-mono-latin-6e618344.woff2", "fonts/ibm-plex-mono-latin-7ced5342.woff2", "fonts/ibm-plex-mono-latin-ext-18f64127.woff2", "fonts/ibm-plex-mono-latin-ext-7ba7a2b0.woff2", "fonts/ibm-plex-sans-latin-e2291e84.woff2", "fonts/ibm-plex-sans-latin-ext-d160e209.woff2", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icon.svg", "manifest.webmanifest", "web.css"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("bank-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "update-now") self.skipWaiting(); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url); if (u.origin !== self.location.origin) return;
  if (r.mode === "navigate") { e.respondWith(caches.open(CACHE).then(c => c.match("./")).then(m => m || fetch(r))); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(r, { ignoreSearch: true })).then(m => m || fetch(r)));
});
