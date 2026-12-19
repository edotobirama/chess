// Service worker: the app opens instantly and works offline.
// - CORE (the app itself): downloaded once per version, then always served from the phone. A new version is
//   fetched in the background; the page offers a reload when it is ready (tools/release.py bumps V and CORE).
// - data/ and img/ files (puzzles, books, the opening tree, piece sets): served from the phone at once and
//   refreshed in the background.
const V = 'chess-app-v45';
const DATA = 'chess-data-v1';
const CORE = ["./", "index.html", "manifest.json", "fonts/barlow-latin-400-normal.woff2", "style.css", "skins.css", "data/brand.js", "lib/chess.js", "data/cloud-config.js", "data/courses.js", "data/egcourse.js", "data/curriculum.js", "data/beginner.js", "data/traps.js", "data/structures.js", "data/endgames.js", "data/eglessons.js", "js/i18n.js", "js/core.js", "js/tactics.js", "js/openings.js", "js/drills.js", "js/reptree.js", "js/endgames.js", "js/review.js", "js/deep.js", "js/autoimport.js", "js/play.js", "js/vchess.js", "js/variants.js", "js/explorer.js", "js/explain.js", "js/ideas.js", "js/lessons.js", "js/descnot.js", "js/book.js", "js/bookimport.js", "js/queue.js", "js/patterns.js", "js/calc.js", "js/vision.js", "js/guess.js", "js/scout.js", "js/lookalike.js", "js/player.js", "js/insights.js", "js/rush.js", "js/coach.js", "js/cloud.js", "js/online.js", "data/premium-config.js", "js/premium.js", "js/invite.js", "js/themes.js", "js/shell.js", "js/streak.js", "js/timer.js", "js/track.js", "js/main.js", "engine/stockfish-19-lite-single.js", "engine/stockfish-19-lite-single.wasm", "js/vbot-worker.js", "js/vbot.js", "img/icons/apple-touch-icon.png", "img/icons/favicon-32.png", "img/icons/icon-192.png", "img/icons/icon-512.png", "img/icons/icon-maskable-192.png", "img/icons/icon-maskable-512.png", "img/pieces/bB.svg", "img/pieces/bK.svg", "img/pieces/bN.svg", "img/pieces/bP.svg", "img/pieces/bQ.svg", "img/pieces/bR.svg", "img/pieces/wB.svg", "img/pieces/wK.svg", "img/pieces/wN.svg", "img/pieces/wP.svg", "img/pieces/wQ.svg", "img/pieces/wR.svg", "fonts/archivo-latin-400-normal.woff2", "fonts/archivo-latin-500-normal.woff2", "fonts/archivo-latin-600-normal.woff2", "fonts/archivo-latin-700-normal.woff2", "fonts/barlow-condensed-latin-500-normal.woff2", "fonts/barlow-condensed-latin-600-normal.woff2", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/barlow-latin-500-normal.woff2", "fonts/barlow-latin-600-normal.woff2", "fonts/bricolage-grotesque-latin-600-normal.woff2", "fonts/bricolage-grotesque-latin-700-normal.woff2", "fonts/ibm-plex-sans-condensed-latin-600-normal.woff2", "fonts/ibm-plex-sans-condensed-latin-700-normal.woff2", "fonts/ibm-plex-sans-latin-400-normal.woff2", "fonts/ibm-plex-sans-latin-500-normal.woff2", "fonts/ibm-plex-sans-latin-600-normal.woff2", "fonts/jetbrains-mono-latin-400-normal.woff2", "fonts/jetbrains-mono-latin-600-normal.woff2", "fonts/lexend-latin-400-normal.woff2", "fonts/lexend-latin-600-normal.woff2", "fonts/lexend-latin-700-normal.woff2", "fonts/manrope-latin-400-normal.woff2", "fonts/manrope-latin-600-normal.woff2", "fonts/manrope-latin-700-normal.woff2"];
const CORESET = new Set(CORE);
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u =>
  fetch(new Request(u, { cache: 'no-cache' })).then(r => r.ok ? c.put(u, r) : null).catch(() => null)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const put = (cache, req, res) => { if (res && res.ok) { const c = res.clone(); caches.open(cache).then(ca => ca.put(req, c)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (u.origin !== location.origin || req.method !== 'GET' || u.pathname.endsWith('/sw.js')) return;
  const path = u.pathname.replace(/^.*?\/chess\//, '').replace(/^\//, '');
  // big data and images: from the phone at once, refreshed in the background
  if (/^(data|img)\//.test(path) && !CORESET.has(path)) {
    e.respondWith(caches.open(DATA).then(ca => ca.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req, { cache: 'no-cache' }).then(r => put(DATA, req, r)).catch(() => hit);
      return hit || net;
    })));
    return;
  }
  // the app: this version's copy first; anything else from the network, with the cache as a fallback offline
  e.respondWith(caches.open(V).then(ca => ca.match(req, { ignoreSearch: true }).then(hit => hit ||
    fetch(req).then(r => put(V, req, r)).catch(() => caches.match(req, { ignoreSearch: true })))));
});
