// Service worker: the app opens instantly and works offline.
// - CORE (the app itself): downloaded once per version, then always served from the phone. A new version is
//   fetched in the background; the page offers a reload when it is ready (tools/release.py bumps V and CORE).
// - data/ and img/ files (puzzles, books, the opening tree, piece sets): served from the phone at once and
//   refreshed in the background.
const V = 'chess-app-v188';
const DATA = 'chess-data-v1';
const CORE = ["./", "index.html", "manifest.json", "fonts/barlow-latin-400-normal.woff2", "style.css", "skins.css", "data/cloud-config.js", "data/premium-config.js", "data/courses.js?v=e014bb549a", "data/lessontexts.js?v=aadf240a3a", "engine/stockfish-19-lite-single.js", "engine/stockfish-19-lite-single.wasm", "js/vbot-worker.js", "js/vbot.js", "js/vchess.js", "js/war.js", "img/icons/apple-touch-icon.png", "img/icons/favicon-32.png", "img/icons/icon-192.png", "img/icons/icon-512.png", "img/icons/icon-maskable-192.png", "img/icons/icon-maskable-512.png", "img/pieces/bB.svg", "img/pieces/bK.svg", "img/pieces/bN.svg", "img/pieces/bP.svg", "img/pieces/bQ.svg", "img/pieces/bR.svg", "img/pieces/wB.svg", "img/pieces/wK.svg", "img/pieces/wN.svg", "img/pieces/wP.svg", "img/pieces/wQ.svg", "img/pieces/wR.svg", "fonts/archivo-latin-400-normal.woff2", "fonts/archivo-latin-500-normal.woff2", "fonts/archivo-latin-600-normal.woff2", "fonts/archivo-latin-700-normal.woff2", "fonts/barlow-condensed-latin-500-normal.woff2", "fonts/barlow-condensed-latin-600-normal.woff2", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/barlow-latin-500-normal.woff2", "fonts/barlow-latin-600-normal.woff2", "fonts/bricolage-grotesque-latin-600-normal.woff2", "fonts/bricolage-grotesque-latin-700-normal.woff2", "fonts/ibm-plex-sans-condensed-latin-600-normal.woff2", "fonts/ibm-plex-sans-condensed-latin-700-normal.woff2", "fonts/ibm-plex-sans-latin-400-normal.woff2", "fonts/ibm-plex-sans-latin-500-normal.woff2", "fonts/ibm-plex-sans-latin-600-normal.woff2", "fonts/icons.woff2", "fonts/jetbrains-mono-latin-400-normal.woff2", "fonts/jetbrains-mono-latin-600-normal.woff2", "fonts/lexend-latin-400-normal.woff2", "fonts/lexend-latin-600-normal.woff2", "fonts/lexend-latin-700-normal.woff2", "fonts/manrope-latin-400-normal.woff2", "fonts/manrope-latin-600-normal.woff2", "fonts/manrope-latin-700-normal.woff2", "fonts/marcellus-latin-400-normal.woff2", "app.min.js?v=f9a8acc6bf"];
const FRESH = new Set();
const CORESET = new Set(CORE.map(u => u.split('?')[0]));
// what is in each file: big files that did not change (engine, fonts, pictures, courses) are taken over from the version before, not downloaded again
const SUM = {"./": "c3bb022106", "index.html": "c3bb022106", "manifest.json": "e01d0ec735", "fonts/barlow-latin-400-normal.woff2": "81419bf5ab", "style.css": "c1e797a6a0", "skins.css": "4ce166585e", "data/cloud-config.js": "c95047053a", "data/premium-config.js": "552366ed4d", "data/courses.js?v=e014bb549a": "d075672b85", "data/lessontexts.js?v=aadf240a3a": "e3cbcb3758", "engine/stockfish-19-lite-single.js": "81cc4511ff", "engine/stockfish-19-lite-single.wasm": "c56761eebb", "js/vbot-worker.js": "2d73e7a1c0", "js/vbot.js": "d5adefe23b", "js/vchess.js": "35edd39e09", "js/war.js": "e588c73361", "img/icons/apple-touch-icon.png": "3999ece606", "img/icons/favicon-32.png": "3bce2916a6", "img/icons/icon-192.png": "7f5eb86018", "img/icons/icon-512.png": "6fbe303b78", "img/icons/icon-maskable-192.png": "de5374cf5d", "img/icons/icon-maskable-512.png": "cf2fc7e719", "img/pieces/bB.svg": "ff66af56fe", "img/pieces/bK.svg": "14a95b1219", "img/pieces/bN.svg": "56e5faccd2", "img/pieces/bP.svg": "558bb61afa", "img/pieces/bQ.svg": "a9432d2034", "img/pieces/bR.svg": "c47b2d11d5", "img/pieces/wB.svg": "2884429d4e", "img/pieces/wK.svg": "a8c1e7aa7d", "img/pieces/wN.svg": "14d03bd121", "img/pieces/wP.svg": "8752745b2a", "img/pieces/wQ.svg": "c30a7c5d9d", "img/pieces/wR.svg": "1cdb296f07", "fonts/archivo-latin-400-normal.woff2": "9246d621d7", "fonts/archivo-latin-500-normal.woff2": "562c73adab", "fonts/archivo-latin-600-normal.woff2": "7ab89eedd1", "fonts/archivo-latin-700-normal.woff2": "8574a5d7ee", "fonts/barlow-condensed-latin-500-normal.woff2": "24f826a7cf", "fonts/barlow-condensed-latin-600-normal.woff2": "ba45134952", "fonts/barlow-condensed-latin-700-normal.woff2": "e1180918b8", "fonts/barlow-latin-500-normal.woff2": "8e986e86d5", "fonts/barlow-latin-600-normal.woff2": "a1e2a2d7d4", "fonts/bricolage-grotesque-latin-600-normal.woff2": "72280bf66e", "fonts/bricolage-grotesque-latin-700-normal.woff2": "48e4b00b03", "fonts/ibm-plex-sans-condensed-latin-600-normal.woff2": "bac89dc820", "fonts/ibm-plex-sans-condensed-latin-700-normal.woff2": "2d17ba69ba", "fonts/ibm-plex-sans-latin-400-normal.woff2": "77bc026706", "fonts/ibm-plex-sans-latin-500-normal.woff2": "f7016cd446", "fonts/ibm-plex-sans-latin-600-normal.woff2": "196e3cbc5f", "fonts/icons.woff2": "e5ea4d0c6b", "fonts/jetbrains-mono-latin-400-normal.woff2": "caf0dfde4e", "fonts/jetbrains-mono-latin-600-normal.woff2": "075ec35bc1", "fonts/lexend-latin-400-normal.woff2": "deb3728b34", "fonts/lexend-latin-600-normal.woff2": "9b13427c52", "fonts/lexend-latin-700-normal.woff2": "6bae973778", "fonts/manrope-latin-400-normal.woff2": "1589a53d0b", "fonts/manrope-latin-600-normal.woff2": "58d382c3e4", "fonts/manrope-latin-700-normal.woff2": "ed9e261b92", "fonts/marcellus-latin-400-normal.woff2": "db9697f0cb", "app.min.js?v=f9a8acc6bf": "85e0533668"};
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V); let old = null, was = {};
  for (const k of await caches.keys()) if (k !== V && k.startsWith('chess-app-v')) { const o = await caches.open(k), r = await o.match('sums.json'); if (r) { old = o; was = await r.json(); } }
  await Promise.all(CORE.map(async u => {
    try {
      if (old && SUM[u] && was[u] === SUM[u] && /^(engine|fonts|img|data)\//.test(u)) { const hit = await old.match(u); if (hit) return await c.put(u, hit); }
      const r = await fetch(new Request(u + (u.includes('?') ? '&' : '?') + 'b=' + V, { cache: 'no-cache' })); if (r.ok) await c.put(u, r);
    } catch (x) { }
  }));
  await c.put('sums.json', new Response(JSON.stringify(SUM))); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const put = (cache, req, res) => { if (res && res.ok) { const c = res.clone(); caches.open(cache).then(ca => ca.put(req, c)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (u.origin !== location.origin || req.method !== 'GET' || u.pathname.endsWith('/sw.js')) return;
  const path = u.pathname.replace(/^.*?\/chess\//, '').replace(/^\//, '');
  // one opening course, a book: its address carries the version (?v=...), so the exact copy is always right; offline an older one is better than nothing
  if (/^data\/(courses\/|book_|candidates|think|exam|judge)/.test(path)) {
    e.respondWith(caches.open(DATA).then(ca => ca.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) { const c = r.clone(); ca.keys().then(ks => Promise.all(ks.filter(k => new URL(k.url).pathname === u.pathname && k.url !== req.url).map(k => ca.delete(k)))).then(() => ca.put(req, c)); }
      return r;
    }).catch(() => ca.match(req, { ignoreSearch: true })))));
    return;
  }
  // the program, the list of courses and the lesson texts belong together: only the exact version, from the phone or from the network
  if (path === 'data/courses.js' || path === 'data/lessontexts.js' || path === 'app.min.js') {
    e.respondWith(caches.open(V).then(ca => ca.match(req).then(hit => hit || fetch(req).then(r => put(V, req, r)).catch(() => caches.match(req, { ignoreSearch: true })))));
    return;
  }
  // big data and images: from the phone at once; asked for again only once in each version of the app
  if (/^(data|img)\//.test(path) && !CORESET.has(path)) {
    e.respondWith((async () => {
      const ca = await caches.open(DATA), hit = await ca.match(req, { ignoreSearch: true }), mark = 'fresh/' + path;
      if (hit && (FRESH.has(path) || await (await caches.open(V)).match(mark))) { FRESH.add(path); return hit; }
      const net = fetch(req, { cache: 'no-cache' }).then(async r => { if (r && r.ok) { const c = r.clone(); await ca.put(req, c); await (await caches.open(V)).put(mark, new Response('1')); FRESH.add(path); } return r; }).catch(() => hit);
      return hit || net;
    })());
    return;
  }
  // the app: this version's copy first; anything else from the network, with the cache as a fallback offline
  e.respondWith(caches.open(V).then(ca => ca.match(req, { ignoreSearch: true }).then(hit => hit ||
    fetch(req).then(r => put(V, req, r)).catch(() => caches.match(req, { ignoreSearch: true })))));
});
