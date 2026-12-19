/* Colour themes (Ice, Fire, Water...): a palette for dark and light mode, a matching board, a background
   and an optional animated effect (snow, embers, bubbles...). They work on top of any of the five layout styles. */
'use strict';
// token order: bg, surface, raised, line, lineSoft, text, muted, faint, accent, accentInk, good, bad, warn
const THEMES = [
  { id: 'classic', name: 'Classic', icon: '♟', desc: 'The colours of your chosen style.' },
  { id: 'ice', pieces: 'ice', name: 'Ice', icon: '❄️', mode: 'dark', board: 'frost', fx: 'snow', desc: 'Frozen blues and falling snow.',
    dark: ['#0b1726', '#12233a', '#1a2f4b', '#2a4a6e', '#1f3a58', '#e8f4ff', '#a7c4e0', '#7d9bbb', '#7fdcff', '#06202e', '#7fd6b4', '#ff8f8f', '#ffd27a'],
    light: ['#eaf4fb', '#ffffff', '#f1f8fd', '#c6dceb', '#dbe9f3', '#0e2a40', '#46637a', '#6c8699', '#0a83b8', '#ffffff', '#1f8a62', '#c2453a', '#9a6a00'],
    bgD: 'radial-gradient(1200px 600px at 10% -10%, rgba(127,220,255,.18), transparent 60%), radial-gradient(900px 500px at 110% 10%, rgba(160,200,255,.12), transparent 60%)',
    bgL: 'radial-gradient(1200px 600px at 10% -10%, rgba(127,200,255,.35), transparent 60%), linear-gradient(180deg, #f3f9fd, #e2eef7)' },
  { id: 'fire', pieces: 'fire', name: 'Fire', icon: '🔥', mode: 'dark', board: 'ember', fx: 'embers', desc: 'Glowing reds and rising embers.',
    dark: ['#160a07', '#24110c', '#331811', '#5a2a1c', '#442015', '#fff1e8', '#e0b49c', '#b78a72', '#ff7a1a', '#2a0d00', '#9fd36e', '#ff6b5a', '#ffc04d'],
    light: ['#fff4ec', '#ffffff', '#fff0e4', '#f1cdb4', '#f8e0cf', '#2e130a', '#7a4a33', '#94684f', '#d9480f', '#ffffff', '#3f7e2f', '#c2263a', '#a05a00'],
    bgD: 'radial-gradient(1000px 520px at 50% 115%, rgba(255,98,0,.28), transparent 65%), radial-gradient(700px 400px at 0% 100%, rgba(255,40,0,.18), transparent 60%)',
    bgL: 'radial-gradient(1000px 520px at 50% 115%, rgba(255,140,60,.28), transparent 65%), linear-gradient(180deg, #fff8f2, #ffe9da)' },
  { id: 'water', pieces: 'ocean', name: 'Water', icon: '🌊', mode: 'dark', board: 'lagoon', fx: 'bubbles', desc: 'Deep sea greens and rising bubbles.',
    dark: ['#041a22', '#082833', '#0d3542', '#155166', '#0f4252', '#e4fbff', '#9fcfd9', '#73a7b3', '#2ee6d0', '#022620', '#7be0a3', '#ff8a7a', '#ffd06b'],
    light: ['#e8f7f8', '#ffffff', '#eefafa', '#bfe2e6', '#d6eef0', '#08303a', '#3d6872', '#5e8791', '#0c8a8f', '#ffffff', '#1d8456', '#c4453b', '#946800'],
    bgD: 'linear-gradient(180deg, rgba(46,230,208,.10), transparent 40%), radial-gradient(1100px 600px at 80% 120%, rgba(0,120,160,.35), transparent 60%)',
    bgL: 'linear-gradient(180deg, #f1fbfc, #d7f0f3)' },
  { id: 'forest', pieces: 'jade', name: 'Forest', icon: '🌿', mode: 'dark', board: 'moss', fx: 'leaves', desc: 'Moss, pine and drifting leaves.',
    dark: ['#0d1610', '#152219', '#1d2e22', '#2f4a35', '#253c2b', '#eef6e9', '#b3c9ac', '#8aa385', '#a5d66b', '#132008', '#8fd27a', '#ef8070', '#e9c25c'],
    light: ['#f1f5ea', '#ffffff', '#f4f8ee', '#cfdcc0', '#e0e9d6', '#1a2b17', '#4c6145', '#6a7d62', '#3f7d26', '#ffffff', '#2f7d32', '#bf4436', '#8f6a00'],
    bgD: 'radial-gradient(1000px 600px at 0% 0%, rgba(120,190,90,.14), transparent 60%), radial-gradient(800px 500px at 100% 100%, rgba(40,90,50,.35), transparent 60%)',
    bgL: 'radial-gradient(1000px 600px at 0% 0%, rgba(150,200,110,.3), transparent 60%), linear-gradient(180deg, #f5f8ef, #e6eedb)' },
  { id: 'earth', pieces: 'rhosgfx', name: 'Desert', icon: '🏜️', mode: 'light', board: 'sand', fx: 'dust', desc: 'Warm sand and terracotta.',
    dark: ['#1e160e', '#2a1f14', '#36281a', '#55402a', '#45331f', '#fbf1e3', '#d6bf9f', '#ad977a', '#f0a54a', '#2a1600', '#a6cf74', '#f07f6e', '#f2c35c'],
    light: ['#f8efe1', '#fffaf2', '#f6eadb', '#e3ceb0', '#efe0ca', '#2f2214', '#6d5a43', '#88745b', '#b5621f', '#ffffff', '#3f7e2f', '#b9442f', '#8c5d00'],
    bgD: 'radial-gradient(1100px 600px at 80% -10%, rgba(240,165,74,.18), transparent 60%)',
    bgL: 'radial-gradient(1100px 600px at 80% -10%, rgba(255,190,110,.45), transparent 60%), linear-gradient(180deg, #fbf3e6, #f1e2cb)' },
  { id: 'sky', pieces: 'celtic', name: 'Sky', icon: '☁️', mode: 'light', board: 'sky', fx: 'clouds', desc: 'Open blue sky and slow clouds.',
    dark: ['#0c1630', '#132143', '#1a2c55', '#2c4579', '#223866', '#eef4ff', '#aebfe0', '#8697bd', '#6fb2ff', '#061633', '#7ad6a0', '#ff8c8c', '#ffd27a'],
    light: ['#eaf3ff', '#ffffff', '#f2f7ff', '#c8daf3', '#dce8f8', '#11233f', '#4a5f80', '#6a7ea0', '#2f74e0', '#ffffff', '#24844f', '#c8463c', '#946500'],
    bgD: 'linear-gradient(180deg, #13244d 0%, #0c1630 60%)',
    bgL: 'linear-gradient(180deg, #cfe5ff 0%, #eaf3ff 55%, #f6faff 100%)' },
  { id: 'storm', pieces: 'spatial', name: 'Storm', icon: '⚡', mode: 'dark', board: 'thunder', fx: 'rain', desc: 'Dark clouds, rain and lightning.',
    dark: ['#0f1118', '#171a24', '#1f2330', '#343a4f', '#292e3f', '#eceff7', '#aab1c6', '#838ba3', '#ffe14d', '#1d1800', '#7fd6a0', '#ff7b7b', '#ffcf4d'],
    light: ['#eef0f5', '#ffffff', '#f3f4f8', '#cdd2de', '#dfe2ea', '#161a24', '#4f5669', '#6c7387', '#5b4fd6', '#ffffff', '#24844f', '#c8463c', '#946500'],
    bgD: 'radial-gradient(1200px 500px at 50% -20%, rgba(130,140,180,.25), transparent 60%)',
    bgL: 'radial-gradient(1200px 500px at 50% -20%, rgba(120,130,170,.25), transparent 60%), linear-gradient(180deg, #e9ecf3, #dde1ea)' },
  { id: 'galaxy', pieces: 'neon', name: 'Galaxy', icon: '🌌', mode: 'dark', board: 'nebula', fx: 'stars', desc: 'Deep space, nebulae and twinkling stars.',
    dark: ['#07081a', '#0f1230', '#171b42', '#2a2f66', '#1f2452', '#eeedff', '#b3b2e3', '#8b8ac0', '#b38bff', '#1a0b3a', '#7be3b4', '#ff8aa8', '#ffd479'],
    light: ['#f1f0ff', '#ffffff', '#f4f3ff', '#d4d1f5', '#e3e1fa', '#17153a', '#55537e', '#726fa0', '#6a3fe0', '#ffffff', '#23834f', '#c63f5a', '#8f6400'],
    bgD: 'radial-gradient(900px 500px at 15% 10%, rgba(140,80,255,.25), transparent 60%), radial-gradient(800px 500px at 90% 80%, rgba(0,170,255,.18), transparent 60%)',
    bgL: 'radial-gradient(900px 500px at 15% 10%, rgba(160,120,255,.25), transparent 60%), radial-gradient(800px 500px at 90% 80%, rgba(80,190,255,.2), transparent 60%)' },
  { id: 'sakura', pieces: 'sakura', name: 'Sakura', icon: '🌸', mode: 'light', board: 'blossom', fx: 'petals', desc: 'Cherry blossom pinks and falling petals.',
    dark: ['#1d1117', '#2a1820', '#36202a', '#553242', '#452836', '#fff0f5', '#e2b3c4', '#b8899b', '#ff8fb5', '#330a1a', '#93d49b', '#ff7c7c', '#ffcf73'],
    light: ['#fff2f6', '#ffffff', '#fff5f8', '#f2cfdb', '#f8e0e8', '#3a1626', '#7a4c5e', '#96687a', '#d6336c', '#ffffff', '#2f7d42', '#c0392b', '#9a6200'],
    bgD: 'radial-gradient(1000px 560px at 90% -10%, rgba(255,143,181,.18), transparent 60%)',
    bgL: 'radial-gradient(1000px 560px at 90% -10%, rgba(255,170,200,.45), transparent 60%), linear-gradient(180deg, #fff6f9, #fde6ee)' },
  { id: 'neon', pieces: 'neon', name: 'Neon', icon: '💜', mode: 'dark', board: 'neon', fx: 'grid', desc: 'Synthwave pink and cyan glow.',
    dark: ['#0a0614', '#140c24', '#1d1233', '#3a2466', '#2a1a4c', '#f5eeff', '#c3b2e6', '#9887be', '#ff3fd8', '#2a0024', '#3ff0c0', '#ff6a8a', '#ffe14d'],
    light: ['#f7f0ff', '#ffffff', '#f6efff', '#dccbf5', '#ebdffb', '#1c0f33', '#5d4a7f', '#7a679c', '#c2189f', '#ffffff', '#11845c', '#c8285a', '#8f6400'],
    bgD: 'radial-gradient(900px 500px at 0% 100%, rgba(255,63,216,.22), transparent 60%), radial-gradient(900px 500px at 100% 0%, rgba(63,240,255,.16), transparent 60%)',
    bgL: 'radial-gradient(900px 500px at 0% 100%, rgba(255,63,216,.15), transparent 60%), radial-gradient(900px 500px at 100% 0%, rgba(63,200,255,.15), transparent 60%)' },
  { id: 'royal', pieces: 'gold', name: 'Royal', icon: '👑', mode: 'dark', board: 'royal', fx: 'sparkle', desc: 'Purple velvet and gold.',
    dark: ['#120c20', '#1c132f', '#251a3d', '#3e2d63', '#31234f', '#f7f1ff', '#c8b9e2', '#9f8fbd', '#f2c14e', '#251a00', '#8fd38a', '#ff8080', '#f2c14e'],
    light: ['#f7f3fb', '#ffffff', '#f6f0fb', '#dccfe9', '#ebe2f4', '#22163a', '#5d4f78', '#7a6c94', '#8a5a00', '#ffffff', '#2f7d42', '#bf3a3a', '#8a5a00'],
    bgD: 'radial-gradient(1000px 560px at 50% -15%, rgba(242,193,78,.16), transparent 60%), radial-gradient(800px 500px at 100% 100%, rgba(120,60,200,.25), transparent 60%)',
    bgL: 'radial-gradient(1000px 560px at 50% -15%, rgba(242,193,78,.3), transparent 60%)' },
  { id: 'sunset', pieces: 'fire', name: 'Sunset', icon: '🌅', mode: 'dark', board: 'dusk', fx: 'fireflies', desc: 'Dusk oranges, violets and fireflies.',
    dark: ['#1a0f22', '#26152f', '#321c3d', '#55305e', '#43264d', '#fff0e8', '#e2b8b0', '#b88c8f', '#ff9a5c', '#2a1000', '#9bd47e', '#ff7a8a', '#ffd06b'],
    light: ['#fff3ec', '#ffffff', '#fff2ea', '#f3d2c2', '#f8e2d6', '#2f1626', '#7a4c55', '#95697a', '#d4572a', '#ffffff', '#3f7e2f', '#c0392b', '#9a6200'],
    bgD: 'linear-gradient(180deg, rgba(255,140,80,.16), transparent 35%), radial-gradient(1000px 500px at 50% 0%, rgba(255,120,90,.2), transparent 60%)',
    bgL: 'linear-gradient(180deg, #ffd9bf 0%, #fff3ec 45%, #fdf0f6 100%)' },
];
// piece sets: id, name, credit. The coloured ones are recoloured from cburnett by this project.
const PIECE_SETS = [
  ['cburnett', 'Classic', 'Colin M.L. Burnett, GPLv2+'], ['ice', 'Ice', 'recoloured cburnett, GPLv2+'], ['fire', 'Fire', 'recoloured cburnett, GPLv2+'],
  ['ocean', 'Ocean', 'recoloured cburnett, GPLv2+'], ['jade', 'Jade', 'recoloured cburnett, GPLv2+'], ['gold', 'Gold', 'recoloured cburnett, GPLv2+'],
  ['neon', 'Neon', 'recoloured cburnett, GPLv2+'], ['sakura', 'Sakura', 'recoloured cburnett, GPLv2+'],
  ['merida', 'Merida', 'Armando Hernandez Marroquin, GPLv2+'], ['chessnut', 'Chessnut', 'Alexis Luengas, Apache-2.0'],
  ['fantasy', 'Fantasy', 'Maurizio Monge, MIT'], ['spatial', 'Spatial', 'Maurizio Monge, MIT'], ['celtic', 'Celtic', 'Maurizio Monge, MIT'],
  ['mpchess', 'MPChess', 'Maxime Chupin, GPLv3+'], ['firi', 'Firi', 'James Faure, CC BY 4.0'], ['totoy', 'Totoy', 'Kosal Sen, CC BY 4.0'],
  ['papercut', 'Papercut', 'Nikolay Anzarov, CC BY 4.0'], ['rhosgfx', 'Wooden', 'RhosGFX, CC0'],
];
// boards that go with the themes (also selectable on their own): id, name, light square, dark square, highlight light, highlight dark
const THEME_BOARDS = [
  ['frost', 'Frost', '#eef7fd', '#8fbcd9', '#f6f0a0', '#a9c070'], ['ember', 'Ember', '#f7dcc0', '#c4562f', '#ffe08a', '#e0a040'],
  ['lagoon', 'Lagoon', '#dcf3f1', '#3f9ea6', '#f4ec8e', '#a6c264'], ['moss', 'Moss', '#e9ecca', '#6f914f', '#f3e58a', '#c2c45a'],
  ['sand', 'Sand', '#f5e6c8', '#c9a26b', '#f6e07a', '#d6b04a'], ['sky', 'Sky', '#eef5ff', '#86a9d8', '#f6f0a0', '#a9c070'],
  ['thunder', 'Thunder', '#d9dce6', '#5f6884', '#f2e36a', '#b8b040'], ['nebula', 'Nebula', '#dcd7f4', '#6b5bc9', '#f7e38a', '#c9a84a'],
  ['blossom', 'Blossom', '#fbe6ed', '#d98aa6', '#fbe7a0', '#d9b25a'], ['neon', 'Neon', '#ddd3f7', '#7d43e0', '#f7f08a', '#c8b84a'],
  ['royal', 'Royal', '#f1e6c6', '#7c5a9e', '#f7e08a', '#c9a84a'], ['dusk', 'Dusk', '#fde3cc', '#c9706a', '#fbe38a', '#d9a84a'],
];
const Themes = {
  css() {
    const names = ['--bg', '--surface', '--raised', '--line', '--line-soft', '--text', '--muted', '--faint', '--brass', '--brass-ink', '--good', '--bad', '--warn'];
    const soft = (c, a) => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
    const block = (t, v, bg, mode) => `${names.map((n, i) => `${n}:${v[i]}`).join(';')};--brass-soft:${soft(v[8], .14)};--good-soft:${soft(v[10], .14)};--bad-soft:${soft(v[11], .13)};--theme-bg:${bg};color-scheme:${mode};--panel:var(--surface);--panel2:var(--raised);--acc:var(--brass);--acc2:var(--good)`;
    let s = '';
    for (const t of THEMES) {
      if (!t.dark) continue;
      s += `html[data-palette="${t.id}"][data-theme]{${block(t, t.dark, t.bgD, 'dark')}}\n`;
      s += `html[data-palette="${t.id}"][data-theme="light"]{${block(t, t.light, t.bgL, 'light')}}\n`;
    }
    for (const [id, , l, d, hl, hd] of THEME_BOARDS) s += `html[data-board="${id}"]{--light:${l};--dark:${d};--hl-l:${hl};--hl-d:${hd}}\n`;
    return s;
  },
  inject() { if (document.getElementById('themecss')) return; const st = document.createElement('style'); st.id = 'themecss'; st.textContent = this.css(); document.head.append(st); },
  id() { const p = Store.data && Store.data.settings.palette; return THEMES.some(t => t.id === p) ? p : 'classic'; },
  cur() { return THEMES.find(t => t.id === this.id()); },
  fxOn() { const s = Store.data && Store.data.settings; if (s && typeof s.fx === 'boolean') return s.fx; return !matchMedia('(prefers-reduced-motion: reduce)').matches; },
  set(id) {
    const t = THEMES.find(x => x.id === id); if (!t) return;
    const S = Store.data.settings; S.palette = id;
    if (t.mode) { S.theme = t.mode; S.board = t.board; S.pieces = t.pieces; }
    else { const st = STYLES.find(x => x.id === Shell.styleId()); S.theme = st.mode; S.board = st.board; S.pieces = 'cburnett'; }
    Store.save(); Shell.applyTheme(); Shell.update && Shell.update(); Themes.redraw();
  },
  // swap the piece images already on screen (boards draw new ones with pieceSrc anyway)
  redraw() { $$('img').forEach(i => { const m = /img\/pieces\/(?:[a-z-]+\/)?([wb])([KQRBNP])\.svg/.exec(i.getAttribute('src') || ''); if (m) i.src = pieceSrc(m[1], m[2]); }); },
  setPieces(id) { Store.data.settings.pieces = id; Store.save(); this.redraw(); },
  apply() {
    this.inject();
    document.documentElement.setAttribute('data-palette', this.id());
    FX.start(this.id() === 'classic' || !this.fxOn() ? null : this.cur().fx);
  }
};

/* ---------- background effects: one small canvas behind the app, paused when the tab is hidden ---------- */
const FX = {
  kind: null, cv: null, ctx: null, parts: [], raf: 0, t: 0, flash: 0,
  start(kind) {
    if (kind === this.kind && this.cv) return;
    this.stop(); this.kind = kind; if (!kind) return;
    const cv = this.cv = document.createElement('canvas'); cv.className = 'fxlayer'; cv.setAttribute('aria-hidden', 'true');
    document.body.prepend(cv); this.ctx = cv.getContext('2d');
    this.resize(); this._rs = () => this.resize(); addEventListener('resize', this._rs);
    this._vis = () => { if (document.hidden) { cancelAnimationFrame(this.raf); this.raf = 0; } else if (!this.raf) this.loop(); };
    document.addEventListener('visibilitychange', this._vis);
    this.loop();
  },
  stop() {
    cancelAnimationFrame(this.raf); this.raf = 0;
    if (this.cv) this.cv.remove(); this.cv = null; this.parts = []; this.kind = null;
    if (this._rs) removeEventListener('resize', this._rs); if (this._vis) document.removeEventListener('visibilitychange', this._vis);
  },
  resize() {
    const d = this.dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.w = innerWidth; this.h = innerHeight; this.cv.width = this.w * d; this.cv.height = this.h * d;
    this.ctx.setTransform(d, 0, 0, d, 0, 0);
    const n = { snow: 70, embers: 55, bubbles: 32, leaves: 18, dust: 40, clouds: 6, rain: 90, stars: 120, petals: 24, grid: 0, sparkle: 40, fireflies: 26 }[this.kind] || 30;
    const k = Math.min(1, (this.w * this.h) / (1280 * 800));
    this.parts = Array.from({ length: Math.max(8, Math.round(n * (0.45 + 0.55 * k))) }, () => this.spawn(true));
  },
  R: (a, b) => a + Math.random() * (b - a),
  spawn(any) {
    const R = this.R, w = this.w, h = this.h, y0 = any ? R(0, h) : null;
    switch (this.kind) {
      case 'snow': return { x: R(0, w), y: any ? y0 : -10, r: R(1, 3.2), vy: R(.3, 1.1), ph: R(0, 6.28) };
      case 'embers': return { x: R(0, w), y: any ? y0 : h + 10, r: R(1, 2.6), vy: -R(.4, 1.4), ph: R(0, 6.28), life: R(.5, 1) };
      case 'bubbles': return { x: R(0, w), y: any ? y0 : h + 20, r: R(2, 9), vy: -R(.3, 1), ph: R(0, 6.28) };
      case 'leaves': case 'petals': return { x: R(0, w), y: any ? y0 : -20, r: R(5, 9), vy: R(.4, 1), vx: R(-.3, .6), rot: R(0, 6.28), vr: R(-.02, .02), ph: R(0, 6.28) };
      case 'dust': return { x: any ? R(0, w) : -10, y: R(0, h), r: R(.8, 2), vx: R(.2, .7), ph: R(0, 6.28) };
      case 'clouds': return { x: any ? R(-200, w) : -300, y: R(20, h * .6), r: R(60, 130), vx: R(.08, .25) };
      case 'rain': return { x: R(0, w + 200), y: any ? y0 : -30, l: R(10, 22), vy: R(7, 12) };
      case 'stars': return { x: R(0, w), y: R(0, h), r: R(.4, 1.6), ph: R(0, 6.28), sp: R(.01, .04) };
      case 'sparkle': return { x: R(0, w), y: R(0, h), r: R(1, 2.4), ph: R(0, 6.28), sp: R(.015, .04) };
      case 'fireflies': return { x: R(0, w), y: R(h * .2, h), r: R(1.2, 2.4), ph: R(0, 6.28), vx: R(-.3, .3), vy: R(-.3, .3) };
    }
    return { x: 0, y: 0 };
  },
  loop() {
    this.raf = requestAnimationFrame(() => this.loop());
    const c = this.ctx, w = this.w, h = this.h, t = ++this.t, light = document.documentElement.getAttribute('data-theme') === 'light';
    c.clearRect(0, 0, w, h);
    const K = this.kind;
    if (K === 'grid') { // synthwave floor: perspective lines sliding towards you
      const hz = h * .62; c.strokeStyle = light ? 'rgba(194,24,159,.16)' : 'rgba(255,63,216,.22)'; c.lineWidth = 1;
      for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(w / 2 + i * 40, hz); c.lineTo(w / 2 + i * 260, h); c.stroke(); }
      for (let i = 0; i < 12; i++) { const p = ((i + (t % 120) / 120) / 12) ** 2; const y = hz + (h - hz) * p; c.globalAlpha = p; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.globalAlpha = 1; return;
    }
    if (K === 'rain') { // occasional lightning
      if (this.flash > 0) { c.fillStyle = `rgba(255,255,240,${this.flash * (light ? .25 : .18)})`; c.fillRect(0, 0, w, h); this.flash -= .06; }
      else if (Math.random() < .002) this.flash = 1;
    }
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      switch (K) {
        case 'snow': p.y += p.vy; p.x += Math.sin(t * .01 + p.ph) * .4; if (p.y > h + 5) this.parts[i] = this.spawn();
          c.fillStyle = light ? 'rgba(120,170,210,.55)' : 'rgba(235,245,255,.75)'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.28); c.fill(); break;
        case 'embers': { p.y += p.vy; p.x += Math.sin(t * .02 + p.ph) * .6; p.life -= .0015; if (p.y < -10 || p.life <= 0) this.parts[i] = this.spawn();
          const a = Math.max(0, p.life) * (light ? .6 : .9); c.fillStyle = `rgba(255,${120 + Math.round(80 * Math.sin(p.ph + t * .05) ** 2)},40,${a})`;
          c.shadowColor = 'rgba(255,120,30,.8)'; c.shadowBlur = 8; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.28); c.fill(); c.shadowBlur = 0; break; }
        case 'bubbles': p.y += p.vy; p.x += Math.sin(t * .015 + p.ph) * .35; if (p.y < -20) this.parts[i] = this.spawn();
          c.strokeStyle = light ? 'rgba(12,138,143,.35)' : 'rgba(160,255,245,.35)'; c.lineWidth = 1.2; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.28); c.stroke();
          c.fillStyle = light ? 'rgba(255,255,255,.7)' : 'rgba(220,255,250,.35)'; c.beginPath(); c.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .25, 0, 6.28); c.fill(); break;
        case 'leaves': case 'petals': p.y += p.vy; p.x += p.vx + Math.sin(t * .02 + p.ph) * .5; p.rot += p.vr; if (p.y > h + 20 || p.x > w + 20) this.parts[i] = this.spawn();
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(1, .55 + .45 * Math.sin(t * .03 + p.ph));
          c.fillStyle = K === 'petals' ? (light ? 'rgba(236,120,160,.6)' : 'rgba(255,170,200,.6)') : (light ? 'rgba(90,140,50,.45)' : 'rgba(150,200,90,.45)');
          c.beginPath(); c.ellipse(0, 0, p.r, p.r * .55, 0, 0, 6.28); c.fill(); c.restore(); break;
        case 'dust': p.x += p.vx; p.y += Math.sin(t * .01 + p.ph) * .2; if (p.x > w + 10) this.parts[i] = this.spawn();
          c.fillStyle = light ? 'rgba(170,120,60,.35)' : 'rgba(240,190,120,.35)'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.28); c.fill(); break;
        case 'clouds': p.x += p.vx; if (p.x - p.r * 2 > w) this.parts[i] = this.spawn();
          c.fillStyle = light ? 'rgba(255,255,255,.55)' : 'rgba(150,175,230,.08)';
          for (const [dx, dy, s] of [[0, 0, 1], [p.r * .8, p.r * .15, .75], [-p.r * .8, p.r * .2, .7], [p.r * .3, -p.r * .35, .7]]) { c.beginPath(); c.arc(p.x + dx, p.y + dy, p.r * s, 0, 6.28); c.fill(); } break;
        case 'rain': p.y += p.vy; p.x -= p.vy * .25; if (p.y > h + 30) this.parts[i] = this.spawn();
          c.strokeStyle = light ? 'rgba(80,90,130,.25)' : 'rgba(170,185,230,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + p.l * .25, p.y - p.l); c.stroke(); break;
        case 'stars': case 'sparkle': { const a = .25 + .75 * Math.abs(Math.sin(t * p.sp + p.ph));
          c.fillStyle = K === 'sparkle' ? `rgba(242,193,78,${a * (light ? .6 : .8)})` : (light ? `rgba(90,70,190,${a * .5})` : `rgba(255,255,255,${a})`);
          c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.28); c.fill();
          if (K === 'sparkle' && a > .9) { c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(p.x - 5, p.y); c.lineTo(p.x + 5, p.y); c.moveTo(p.x, p.y - 5); c.lineTo(p.x, p.y + 5); c.stroke(); } break; }
        case 'fireflies': p.x += p.vx + Math.sin(t * .01 + p.ph) * .3; p.y += p.vy + Math.cos(t * .012 + p.ph) * .3;
          if (p.x < -10 || p.x > w + 10 || p.y < -10 || p.y > h + 10) this.parts[i] = this.spawn(true);
          { const a = .3 + .7 * Math.abs(Math.sin(t * .02 + p.ph)); c.fillStyle = `rgba(255,${light ? 150 : 210},90,${a * (light ? .6 : .85)})`; c.shadowColor = 'rgba(255,200,90,.9)'; c.shadowBlur = 10; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.28); c.fill(); c.shadowBlur = 0; } break;
      }
    }
  }
};
window.Themes = Themes; window.FX = FX;
