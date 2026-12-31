/* The practice bank's service worker: the whole bank is kept on the device so it opens offline, and a new version is
   fetched in the background and offered to the reader ("A new version is ready"), never swapped in under them.
   VERSION and FILES are filled in by tools/build.py. */
const VERSION = "67f465e6494a2940", CACHE = "bank-" + VERSION, FILES = ["./", ".nojekyll", "CNAME", "apple-touch-icon.png", "bank.sealed", "favicon-32.png", "fonts/barlow-condensed-latin-215a93c6.woff2", "fonts/barlow-condensed-latin-3787a5a4.woff2", "fonts/barlow-condensed-latin-460f141e.woff2", "fonts/barlow-condensed-latin-ext-9d351bd9.woff2", "fonts/barlow-condensed-latin-ext-a6ff9214.woff2", "fonts/barlow-condensed-latin-ext-aef7edf5.woff2", "fonts/bricolage-grotesque-latin-a79fdb52.woff2", "fonts/bricolage-grotesque-latin-ext-776f6dca.woff2", "fonts/fonts.css", "fonts/geist-latin-19f9c925.woff2", "fonts/geist-latin-ext-824f485b.woff2", "fonts/geist-mono-latin-684ad5b5.woff2", "fonts/geist-mono-latin-ext-1a189eb9.woff2", "fonts/ibm-plex-mono-latin-6e618344.woff2", "fonts/ibm-plex-mono-latin-7ced5342.woff2", "fonts/ibm-plex-mono-latin-ext-18f64127.woff2", "fonts/ibm-plex-mono-latin-ext-7ba7a2b0.woff2", "fonts/ibm-plex-sans-latin-e2291e84.woff2", "fonts/ibm-plex-sans-latin-ext-d160e209.woff2", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "icon.svg", "manifest.webmanifest", "robots.txt", "web.css"];
const SEALED = "704971ba54827cad5587fc645ac329036cf43551a34d7fa6673c8739620584cd";
// what loads later (ruling 338): files left out of FILES, each with its SHA-256 as this version publishes it (LATER_FILES in
// tools/build.py). Each is kept here, beside the bank, once something has needed it or the page has asked for them all
const LATER = {"reading-d951372acb703446df689ccbad3d4fa7b85282fedef0be3bd7279bd318a7cf20.sealed": "48088cd527fd66279ac58d911b16cc15d804f8b9c41ed695e5d4087a68ba7ec8", "jsqr/jsQR.js": "bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859"};
const sum = async b => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), x => x.toString(16).padStart(2, "0")).join("");
// Each file is asked of the site ("no-cache": the browser checks its own copy with the site before using it). GitHub Pages
// lets a browser keep a file for 10 minutes, and a worker that took the browser's copy of the page inside those 10 minutes
// kept the old page under the new version's name: Update now then loaded the old page until the release after (B52).
// A sealed site: the bank kept must be this version's (SEALED, its SHA-256). While a new version is being published the site
// can for a moment serve this worker with the bank before it, and a worker that kept that one opened it as the newest
// version until the release after (B454). Not kept then: the version before stays, and the browser tries again at its
// next look for a new version
self.addEventListener("install", e => { e.waitUntil((async () => {
  const c = await caches.open(CACHE); await c.addAll(FILES.map(f => new Request(f, { cache: "no-cache" })));
  if (!SEALED) return;
  if (await sum(await (await c.match("bank.sealed")).arrayBuffer()) !== SEALED){ await caches.delete(CACHE); throw new Error("the bank served is not this version's"); }
})()); });
// a sealed site (app/web/door.js): the lock a cache's bank.sealed is under, from its first three bytes
const lockIn = c => c.match("bank.sealed").then(r => r ? r.arrayBuffer() : null).then(b => { const u = b && b.byteLength >= 3 && new Uint8Array(b, 0, 3); return u && u[0] === 1 ? u[1] * 256 + u[2] : null; });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(async ks => {
    const old = ks.filter(k => k.startsWith("bank-") && k !== CACHE);
    // a new lock: keep the last file this device could open (door-keep, one file), so a device that cannot get the new
    // key still opens what it had, offline included (rule 4 of the door: never move to a version it cannot open). The
    // door deletes it once a file under the site's newest lock has opened on this device. Only into an empty keep: a
    // device still behind after one lock for everyone must not lose the file it opens to one it never could. An update
    // under the same lock keeps nothing. stay: what is not deleted. Where the browser refuses the copy (a full device), the
    // old version's own cache stays in its place, and the door opens that and deletes it when it would the keep (B534,
    // the auditor's #330); where it refuses to say which lock a cache is under, none goes until the next version. So two
    // can be here, under two locks: the lower is the one this device opened, since the door deletes it once a file under
    // a later lock has opened
    let stay = old.slice();
    try {
      const now = await lockIn(await caches.open(CACHE));
      if (now !== null && !(await caches.has("door-keep") && await caches.match("bank.sealed", { cacheName: "door-keep" }))){
        let low = null;
        for (const k of old){ const c = await caches.open(k), g = await lockIn(c); if (g !== null && g !== now && (!low || g <= low.g)) low = { k, c, g }; }
        if (low){ stay = [low.k]; await (await caches.open("door-keep")).put("bank.sealed", await low.c.match("bank.sealed")); }
      }
      stay = [];
    } catch(err){}
    await Promise.all(old.filter(k => !stay.includes(k)).map(k => caches.delete(k)));
  }).then(() => self.clients.claim()));
});
// A file that loads later is kept only whole and only as this version's: a part of one, or the site's file from another
// version while a new one is being published, is let go and asked for again another time. It never takes anything's place,
// and a version that has gone keeps nothing more. coming: those on their way now, so that no file is downloaded twice at once
const coming = {}; let ahead = null, stop = null;
function keep(f, answer){
  return coming[f] = (async () => { try {
    const res = await answer, b = res && res.ok && await res.arrayBuffer(); if (!b || await sum(b) !== LATER[f] || !(await caches.has(CACHE))) return false;
    await (await caches.open(CACHE)).put(f, new Response(b, { headers: { "Content-Type": res.headers.get("Content-Type") || "application/octet-stream" } })); return true;
  } catch(err){ return false; } finally { delete coming[f]; } })();
}
const kept = async f => await caches.has(CACHE) ? (await caches.open(CACHE)).match(f) : undefined;
// all of them, one after another: from another version's copy where it is the same file, else from the site
async function later(){
  const s = (stop = new AbortController()).signal; let all = true;
  for (const f in LATER){
    if (s.aborted) return false;
    if (await kept(f) || (coming[f] && await coming[f]) || await keep(f, caches.match(f))) continue;
    if (!(await keep(f, fetch(new Request(f, { cache: "no-cache", credentials: "omit", signal: s }))))) all = false;
  }
  return all;
}
self.addEventListener("message", e => { if (e.data === "update-now") self.skipWaiting();
  // the page asks for what loads later, once it has settled (app/js/bank/748-later-files.js), and takes it back at a sign-out
  else if (e.data === "later" && e.ports && e.ports[0]){ e.ports[0].postMessage(0); if (!ahead) ahead = later().catch(() => false).finally(() => { ahead = null; }); e.waitUntil(ahead.then(ok => e.ports[0].postMessage(ok))); }
  else if (e.data === "later-stop"){ if (ahead) stop.abort(); }
  // the page asks before it shows Save to my passwords' page-moving form (below): an older worker does not answer
  else if (e.data === "keysaved?" && e.ports && e.ports[0]) e.ports[0].postMessage("keysaved");
  // and the door's, before it sends the passphrase's sign-in form here (app/web/door.js)
  else if (e.data === "doorsaved?" && e.ports && e.ports[0]) e.ports[0].postMessage("doorsaved"); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  // Save to my passwords (28-sync.js): the sync key in a sign-in form whose Save moves the whole page, the one sign-in
  // every password manager offers for (Safari and iCloud Passwords offered nothing for a form sent into a frame, 9 Dec
  // 2026). It is answered here, on the device, and never read: nothing reaches the site, and the page comes back on the
  // Sync screen (770-deep-links.js, #keysaved)
  if (r.method === "POST" && u.origin === self.location.origin && u.pathname === new URL("keysaved", self.registration.scope).pathname) {
    e.respondWith(Response.redirect(new URL("./#keysaved", self.registration.scope).href, 303)); return;
  }
  // the door's passphrase (a sealed site, app/web/door.js), sent as a sign-in so the browser offers to save it: answered
  // here and never read, back to the bank, which opens with the key the door has already kept
  if (r.method === "POST" && u.origin === self.location.origin && u.pathname === new URL("doorsaved", self.registration.scope).pathname) {
    e.respondWith(Response.redirect(new URL("./", self.registration.scope).href, 303)); return;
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
  // nor the door's settings (app/web/door.js): new phrases, a new lock, the switch
  if (u.pathname === new URL("door.json", self.registration.scope).pathname) return;
  // the sealed bank asked for past every cache (the door, after a file that would not open: a broken download): from the
  // site, and kept in place of the broken one
  if (u.pathname === new URL("bank.sealed", self.registration.scope).pathname && r.cache === "reload") {
    e.respondWith(fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(k => k.put("bank.sealed", c)); } return res; }));
    return;
  }
  // a file that loads later: from here once it is kept, else from the site, and kept from then on
  const f = Object.keys(LATER).find(x => u.pathname === new URL(x, self.registration.scope).pathname);
  if (f){
    e.respondWith((async () => { const m = await kept(f) || (coming[f] && await coming[f] && await kept(f)); if (m) return m;
      const res = await fetch(r); if (res.ok) e.waitUntil(keep(f, res.clone())); return res; })());
    return;
  }
  if (r.mode === "navigate") { e.respondWith(caches.open(CACHE).then(c => c.match("./")).then(m => m || fetch(r))); return; }
  e.respondWith(caches.open(CACHE).then(c => c.match(r, { ignoreSearch: true })).then(m => m || fetch(r)));
});
