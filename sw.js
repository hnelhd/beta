/* The practice bank's service worker: the whole bank is kept on the device so it opens offline, and a new version is
   fetched in the background and offered to the reader ("A new version is ready"), never swapped in under them.
   VERSION and FILES are filled in by tools/build.py. */
const VERSION = "7f8bca81f669172d", CACHE = "bank-" + VERSION, FILES = ["./", "apple-touch-icon.png", "favicon-32.png", "fonts/barlow-condensed-latin-215a93c6.woff2", "fonts/barlow-condensed-latin-3787a5a4.woff2", "fonts/barlow-condensed-latin-460f141e.woff2", "fonts/barlow-condensed-latin-ext-9d351bd9.woff2", "fonts/barlow-condensed-latin-ext-a6ff9214.woff2", "fonts/barlow-condensed-latin-ext-aef7edf5.woff2", "fonts/bricolage-grotesque-latin-a79fdb52.woff2", "fonts/bricolage-grotesque-latin-ext-776f6dca.woff2", "fonts/fonts.css", "fonts/geist-latin-19f9c925.woff2", "fonts/geist-latin-ext-824f485b.woff2", "fonts/geist-mono-latin-684ad5b5.woff2", "fonts/geist-mono-latin-ext-1a189eb9.woff2", "fonts/ibm-plex-mono-latin-6e618344.woff2", "fonts/ibm-plex-mono-latin-7ced5342.woff2", "fonts/ibm-plex-mono-latin-ext-18f64127.woff2", "fonts/ibm-plex-mono-latin-ext-7ba7a2b0.woff2", "fonts/ibm-plex-sans-latin-e2291e84.woff2", "fonts/ibm-plex-sans-latin-ext-d160e209.woff2", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icon.svg", "manifest.webmanifest", "web.css"];
// Each file is asked of the site ("no-cache": the browser checks its own copy with the site before using it). GitHub Pages
// lets a browser keep a file for 10 minutes, and a worker that took the browser's copy of the page inside those 10 minutes
// kept the old page under the new version's name: Update now then loaded the old page until the release after (B52).
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "no-cache" }))))); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("bank-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "update-now") self.skipWaiting();
  // the page asks before it shows Save to my passwords' page-moving form (below): an older worker does not answer
  else if (e.data === "keysaved?" && e.ports && e.ports[0]) e.ports[0].postMessage("keysaved"); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  // Save to my passwords (28-sync.js): the sync key in a sign-in form whose Save moves the whole page, the one sign-in
  // every password manager offers for (Safari and iCloud Passwords offered nothing for a form sent into a frame, 9 Dec
  // 2026). It is answered here, on the device, and never read: nothing reaches the site, and the page comes back on the
  // Sync screen (770-deep-links.js, #keysaved)
  if (r.method === "POST" && u.origin === self.location.origin && u.pathname === new URL("keysaved", self.registration.scope).pathname) {
    e.respondWith(Response.redirect(new URL("./#keysaved", self.registration.scope).href, 303)); return;
  }
  if (r.method !== "GET") return;
  if (u.origin !== self.location.origin) return;
  // couch mode's Cast pages (beta site, cast/) and the components gallery (beta site, gallery/) are pages of their own,
  // not the bank: always from the site
  if (["cast/", "gallery/"].some(d => u.pathname.startsWith(new URL(d, self.registration.scope).pathname))) return;
  // sync's address file (sync step 4) is never kept: it says where sync's server is, and whether sync is on just now
  if (u.pathname === new URL("sync.json", self.registration.scope).pathname) return;
  // nor is the passcode gate's switch (app/web/gate.js): it is read fresh each time a device that has not given it opens
  if (u.pathname === new URL("gate.json", self.registration.scope).pathname) return;
  // the phone's QR reader (sync step 5b): not fetched with the bank, only when Scan needs it; kept from then on, so it
  // works offline after its first use (a new version's cache fetches it again the next time)
  if (u.pathname.startsWith(new URL("jsqr/", self.registration.scope).pathname)) {
    e.respondWith(caches.open(CACHE).then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  if (r.mode === "navigate") { e.respondWith(caches.open(CACHE).then(c => c.match("./")).then(m => m || fetch(r))); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(r, { ignoreSearch: true })).then(m => m || fetch(r)));
});
