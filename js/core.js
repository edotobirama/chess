/* core utilities (storage, spaced repetition, board, engine, tablebase) */
'use strict';
/* piece sets: cburnett lives in img/pieces/, the others in img/pieces/<set>/ (see js/themes.js) */
function pieceSrc(c, t) { const s = (typeof Store !== 'undefined' && Store.data && Store.data.settings.pieces) || 'cburnett'; return `img/pieces/${s === 'cburnett' ? '' : s + '/'}${c}${t.toUpperCase()}.svg`; }
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const today = () => new Date().toISOString().slice(0, 10);
const DAY = 864e5;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------------- Storage (IndexedDB, with localStorage fallback) ---------------- */
const IDB = {
  db: null,
  open() {
    return new Promise(res => {
      if (!('indexedDB' in window)) return res(null);
      try {
        const r = indexedDB.open('chessAscent', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
  },
  get(k) { return new Promise(res => { if (!this.db) return res(null); const t = this.db.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => res(t.result || null); t.onerror = () => res(null); }); },
  set(k, v) { return new Promise(res => { if (!this.db) return res(false); const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); }); }
};
const Store = {
  KEY: 'chessAscent.v1',
  data: null, listeners: [],
  defaults() {
    return {
      profile: { name: '', chesscom: '', lichess: '', startRating: 1800, currentRating: 1800, goal: 2200, minutes: 60, started: today(), lang: 'en' },
      tactics: { rating: 1500, games: 0, seen: {}, themes: {}, srs: {}, history: [] },
      openings: { srs: {}, custom: [] },
      endgames: {},
      games: { analyzed: {}, myPuzzles: [] },
      log: {}, achievements: {}, records: {}, lessons: {}, books: {}, guess: {}, calc: { level: 1, best: 0 },
      settings: { depth: 13, calcMode: false, sound: true },
      meta: { updated: 0 }
    };
  },
  normalise() {
    const d = this.defaults();
    if (!this.data) this.data = d;
    for (const k of Object.keys(d)) if (this.data[k] == null) this.data[k] = d[k];
    for (const k of Object.keys(d)) if (typeof d[k] === 'object' && !Array.isArray(d[k]))
      for (const kk of Object.keys(d[k])) if (this.data[k][kk] == null) this.data[k][kk] = d[k][kk];
    SRS.migrateAll(this.data);
    return this.data;
  },
  load() { // synchronous fallback (used before IndexedDB is ready)
    try { this.data = JSON.parse(localStorage.getItem(this.KEY)) || null; } catch (e) { this.data = null; }
    return this.normalise();
  },
  async init() {
    await IDB.open();
    let d = await IDB.get('state');
    if (!d) { try { d = JSON.parse(localStorage.getItem(this.KEY)) || null; } catch (e) { d = null; } } // migrate old data
    this.data = d; this.normalise(); this.save(true);
    return this.data;
  },
  save(now) {
    this.data.meta.updated = Date.now();
    clearTimeout(this._t);
    const write = async () => {
      const ok = await IDB.set('state', this.data);
      if (!ok) { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { toast('Storage is full. Export a backup.'); } }
      this.listeners.forEach(f => { try { f(); } catch (e) { } });
    };
    if (now) write(); else this._t = setTimeout(write, 400);
  },
  logActivity(kind, n = 1) {
    const d = today();
    const L = this.data.log[d] || (this.data.log[d] = {});
    L[kind] = (L[kind] || 0) + n;
    this.save();
    if (window.Achievements) Achievements.check();
  }
};
window.addEventListener('beforeunload', () => { if (Store.data) { clearTimeout(Store._t); IDB.set('state', Store.data); } });

/* ---------------- Spaced repetition: FSRS-4.5 ---------------- */
const SRS = {
  w: [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755],
  DECAY: -0.5, FACTOR: 19 / 81, RETENTION: 0.9,
  intervals: [0, 1, 3, 7, 16, 35, 80, 180], // legacy, used for migration
  clampD(d) { return Math.min(10, Math.max(1, d)); },
  initD(g) { return this.clampD(this.w[4] - Math.exp(this.w[5] * (g - 1)) + 1); },
  retr(t, s) { return Math.pow(1 + this.FACTOR * t / s, this.DECAY); },
  /* grade: 1 again, 2 hard, 3 good, 4 easy. `correct` boolean kept for old callers. */
  review(card, correct, grade) {
    const g = grade || (correct ? 3 : 1);
    const now = Date.now();
    card = card ? this.migrate(card) : { reps: 0, lapses: 0 };
    const w = this.w;
    if (!card.s) { card.s = w[g - 1]; card.d = this.initD(g); }
    else {
      const t = Math.max(0, (now - (card.last || now)) / DAY);
      const r = this.retr(t, card.s);
      const d = card.d;
      let nd = d - w[6] * (g - 3); nd = w[7] * this.initD(4) + (1 - w[7]) * nd; card.d = this.clampD(nd);
      if (g === 1) { card.s = Math.min(card.s, w[11] * Math.pow(d, -w[12]) * (Math.pow(card.s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - r))); card.lapses = (card.lapses || 0) + 1; }
      else {
        const hard = g === 2 ? w[15] : 1, easy = g === 4 ? w[16] : 1;
        card.s = card.s * (Math.exp(w[8]) * (11 - d) * Math.pow(card.s, -w[9]) * (Math.exp(w[10] * (1 - r)) - 1) * hard * easy + 1);
      }
    }
    card.reps = (card.reps || 0) + 1;
    const days = g === 1 ? Math.min(card.s, 0.5) : Math.max(1, card.s);
    card.due = now + days * DAY - 1800e3; card.last = now;
    card.box = this.level(card);
    return card;
  },
  level(c) { const s = c.s || 0; return s < 1 ? 1 : s < 3 ? 2 : s < 7 ? 3 : s < 16 ? 4 : s < 35 ? 5 : s < 80 ? 6 : 7; },
  days(c) { return c && c.s ? Math.max(1, Math.round(c.s)) : 1; },
  migrate(c) { if (c && c.s == null && c.box != null) { c.s = Math.max(0.5, this.intervals[c.box] || 1); c.d = 5; } return c; },
  migrateAll(D) {
    for (const c of Object.values(D.tactics.srs || {})) this.migrate(c);
    for (const c of Object.values(D.openings.srs || {})) this.migrate(c);
    for (const p of D.games.myPuzzles || []) if (p.card) this.migrate(p.card);
  },
  isDue(card) { return !card || card.due <= Date.now(); }
};

/* ---------------- Lazy loading of big data files ---------------- */
const Lazy = {
  files: { courses: 'data/courses.js', practice: 'data/practice.js', puzzles_easy: 'data/puzzles_easy.js', puzzles: 'data/puzzles.js', tree: 'data/tree.js', openings: 'data/openings.js', book_cf: 'data/book_cf.js', masters: 'data/masters.js', endgames2: 'data/endgames2.js', book_mcc: 'data/book_mcc.js', book_ms: 'data/book_ms.js', book_cs: 'data/book_cs.js', book_morphy: 'data/book_morphy.js', book_bb: 'data/book_bb.js', book_mason: 'data/book_mason.js', book_steinitz: 'data/book_steinitz.js', hi: 'data/i18n_hi.js', structures: 'data/structures.js' },
  done: {}, pending: {}, coursesN: 0,
  need(names) {
    if (names.includes('puzzles')) return Promise.all([this.puzzles(), this.load(names.filter(n => n !== 'puzzles'))]);
    return this.load(names);
  },
  /* puzzles come in rating bands (data/pz/<from>.js): the band around your rating first, the rest in the background */
  PZ_BANDS: [1300, 1600, 1800, 2000, 2200, 2400],
  puzzles() {
    if (this._pz) return this._pz;
    const r = (Store.data && Store.data.tactics && Store.data.tactics.rating) || 1500;
    const B = this.PZ_BANDS, mine = B.filter((b, i) => r + 250 >= b && r - 250 < (B[i + 1] || 9999));
    const first = [r < 1500 ? 'puzzles_easy' : null, ...mine.map(b => 'pz' + b)].filter(Boolean);
    if (!first.some(n => n.startsWith('pz'))) first.push('pz1300');
    B.forEach(b => { this.files['pz' + b] = 'data/pz/' + b + '.js'; });
    this._pz = this.load(first).then(() => { this.mergePuzzles(); this.done.puzzles = true;
      // the rest, one file at a time, without blocking anything
      const rest = ['puzzles_easy', ...B.map(b => 'pz' + b)].filter(n => !first.includes(n));
      const next = () => { const n = rest.shift(); if (!n) { window.PUZZLES._full = true; return; } this.load([n]).then(() => { this.mergePuzzles(); setTimeout(next, 150); }); };
      setTimeout(next, 400);
    });
    return this._pz;
  },
  // all loaded bands, sorted by rating (the list must stay sorted: the trainers search it by rating)
  mergePuzzles() {
    const C = window.PZ_CHUNKS || {}; let all = [];
    if (window.PUZZLES_EASY) all = all.concat(PUZZLES_EASY);
    for (const b of this.PZ_BANDS) if (C[b]) all = all.concat(C[b]);
    const full = window.PUZZLES && window.PUZZLES._full;
    window.PUZZLES = all; if (full) PUZZLES._full = true;
    if (window.Tactics) Tactics.byId = null;
  },
  load(names) {
    return Promise.all(names.map(n => {
      if (this.done[n]) return true;
      if (this.pending[n]) return this.pending[n];
      return this.pending[n] = new Promise(res => {
        const s = document.createElement('script'); s.src = this.files[n];
        s.onload = () => { this.done[n] = true; res(true); }; s.onerror = () => { this.done[n] = true; res(false); };
        document.head.append(s);
      });
    }));
  }
};

/* ---------------- Sounds ---------------- */
/* Sounds, made with WebAudio (no sound files): a wooden "tock" for moves, heavier for captures, a ping for check,
   two taps for castling, a chime for promotion. Styles: wood (default), soft, retro. */
const Sound = {
  ctx: null, noiseBuf: null,
  on() { const s = Store.data && Store.data.settings; return !!(s && s.sound !== false); },
  style() { return (Store.data && Store.data.settings.soundStyle) || 'wood'; },
  ac() {
    if (!this.ctx) { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.noiseBuf) { const n = this.ctx.sampleRate * 0.25, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b; }
    return this.ctx;
  },
  // a short knock: filtered noise for the attack plus a pitched body
  knock(t0, { freq = 180, q = 6, dur = 0.09, vol = 0.5, body = 0.35 } = {}) {
    const c = this.ac(), out = c.createGain(); out.gain.value = 1; out.connect(c.destination);
    const n = c.createBufferSource(); n.buffer = this.noiseBuf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq * 6; bp.Q.value = q;
    const gn = c.createGain(); gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.6);
    n.connect(bp); bp.connect(gn); gn.connect(out); n.start(t0); n.stop(t0 + dur);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(freq * 1.6, t0); o.frequency.exponentialRampToValueAtTime(freq, t0 + dur);
    const go = c.createGain(); go.gain.setValueAtTime(body, t0); go.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(go); go.connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
  },
  tone(t0, freq, dur, vol = 0.12, type = 'sine') {
    const c = this.ac(), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  },
  play(kind) {
    if (!this.on()) return;
    try {
      const c = this.ac(), t = c.currentTime + 0.005, st = this.style();
      if (st === 'retro') {
        const sq = (f, d, dt = 0, v = 0.06) => this.tone(t + dt, f, d, v, 'square');
        ({ move: () => sq(440, .05), capture: () => { sq(330, .05); sq(220, .07, .05); }, check: () => { sq(880, .06); sq(1175, .08, .07); }, castle: () => { sq(440, .04); sq(523, .05, .06); },
          promote: () => [523, 659, 784, 1047].forEach((f, i) => sq(f, .07, i * .06)), good: () => { sq(660, .06); sq(990, .09, .07); }, bad: () => sq(150, .18, 0, .07), end: () => [784, 659, 523].forEach((f, i) => sq(f, .1, i * .1)) }[kind] || (() => { }))();
        return;
      }
      const soft = st === 'soft';
      const K = (dt, o) => this.knock(t + dt, soft ? { ...o, vol: (o.vol || .5) * .45, body: (o.body || .35) * .7, q: 3 } : o);
      ({
        move: () => K(0, { freq: 190 }),
        capture: () => { K(0, { freq: 150, vol: .7, body: .5, dur: .12 }); K(.045, { freq: 120, vol: .45, dur: .1 }); },
        check: () => { K(0, { freq: 190 }); this.tone(t + .03, 1046, .25, soft ? .04 : .07); this.tone(t + .03, 1568, .18, soft ? .02 : .035); },
        castle: () => { K(0, { freq: 200 }); K(.11, { freq: 170 }); },
        promote: () => { K(0, { freq: 190 }); [784, 988, 1175].forEach((f, i) => this.tone(t + .06 + i * .07, f, .22, soft ? .04 : .07, 'triangle')); },
        good: () => { this.tone(t, 784, .16, .08, 'triangle'); this.tone(t + .09, 1175, .24, .08, 'triangle'); },
        bad: () => { this.tone(t, 220, .22, .07, 'triangle'); this.tone(t + .06, 196, .26, .06, 'triangle'); },
        end: () => [523, 659, 784, 1047].forEach((f, i) => this.tone(t + i * .09, f, .35, .07, 'triangle'))
      }[kind] || (() => { }))();
    } catch (e) { }
  },
  // the sound that fits a chess.js move object
  forMove(m, chess) {
    if (!m) return this.play('move');
    if (chess && chess.isCheckmate && chess.isCheckmate()) return this.play('end');
    if (m.san && m.san.includes('+')) return this.play('check');
    if (m.promotion) return this.play('promote');
    if (m.san && m.san.startsWith('O-O')) return this.play('castle');
    if (m.captured) return this.play('capture');
    this.play('move');
  },
  beep() { this.play('move'); },
  move() { this.play('move'); },
  good() { this.play('good'); },
  bad() { this.play('bad'); }
};

function toast(msg, ms = 2600) {
  const t = h('div', { class: 'toast' }, msg);
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
}

/* ---------------- Board ---------------- */
class Board {
  static sweep() { document.querySelectorAll('body > img.ghost').forEach(g => { if (!g._live) g.remove(); }); }
  constructor(el, opts = {}) {
    this.el = el; this.opts = opts;
    this.orientation = opts.orientation || 'w';
    this.chess = new Chess(opts.fen);
    this.selected = null; this.lastMove = null; this.marks = {}; this.arrows = [];
    this.interactive = opts.interactive !== false;
    this.movable = opts.movable || 'turn'; // 'turn' | 'w' | 'b' | 'none'
    el.classList.add('board-wrap');
    el.innerHTML = '';
    this.grid = h('div', { class: 'board' });
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'arrows'); this.svg.setAttribute('viewBox', '0 0 800 800');
    el.append(this.grid, this.svg);
    this.grid.addEventListener('pointerdown', e => this._down(e));
    window.addEventListener('pointermove', e => this._moveDrag(e));
    window.addEventListener('pointerup', e => this._up(e));
    // a drag that ends any other way (the browser takes over the touch, the window loses focus, the pointer leaves):
    // drop it, so the floating copy of the piece never stays on the screen
    window.addEventListener('pointercancel', () => this._cancelDrag());
    window.addEventListener('blur', () => this._cancelDrag());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._cancelDrag(); });
    this.grid.addEventListener('contextmenu', e => e.preventDefault());
    this.render();
  }
  setFen(fen, lastMove = null) {
    const step = this.stepTo(fen, lastMove);
    if (this.fx) PieceFx.clear(this); this.displayChess = null; this.chess.load(fen); this.lastMove = lastMove; this.selected = null; this.marks = {}; this.arrows = []; this.render(); this.drawArrows();
    if (step) PieceFx.move(this, step.m, false, step.back);
  }
  // is the new position one move further than the one on the board, or one move back? then it is shown as a move
  stepTo(fen, lastMove) {
    if (Board.reduced() || !this.el.isConnected) return null;
    const men = f => f.split(' ')[0], prev = this.chess.fen(), old = this.lastMove; if (men(prev) === men(fen)) return null;
    const go = (a, mv, z) => { if (!mv || !mv.from || mv.from === '@') return null; for (const promotion of [undefined, 'q', 'n', 'r', 'b']) { try { const c = new Chess(a), m = c.move({ from: mv.from, to: mv.to, promotion }); if (m && men(c.fen()) === men(z)) return m; } catch (e) { } } return null; };
    const f = go(prev, lastMove, fen); if (f) return { m: f };
    const b = go(fen, old, prev); return b ? { m: { ...b, from: b.to, to: b.from }, back: true } : null;
  }
  fen() { return this.chess.fen(); }
  flip(o) { if (this.fx) PieceFx.clear(this); this.orientation = o || (this.orientation === 'w' ? 'b' : 'w'); this.render(); }
  squares() {
    const files = 'abcdefgh', out = [];
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const file = this.orientation === 'w' ? f : 7 - f, rank = this.orientation === 'w' ? 7 - r : r;
      out.push(files[file] + (rank + 1));
    }
    return out;
  }
  render() {
    const g = this.grid; g.innerHTML = '';
    const sqs = this.squares();
    const disp = this.displayChess || this.chess;
    const inCheck = disp.inCheck();
    const turn = disp.turn();
    const dests = this.selected && !this.hidePieces && !this.noDots ? this.chess.moves({ square: this.selected, verbose: true }).map(m => m.to) : [];
    sqs.forEach((sq, i) => {
      const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
      const light = (f + r) % 2 === 1;
      const d = h('div', { class: 'sq ' + (light ? 'l' : 'd'), 'data-sq': sq });
      if (this.lastMove && (this.lastMove.from === sq || this.lastMove.to === sq)) d.classList.add('last');
      if (this.selected === sq) d.classList.add('sel');
      if (this.marks[sq]) d.classList.add(this.marks[sq]);
      const p = this.hidePieces ? null : disp.get(sq);
      if (p) {
        const img = h('img', { class: 'pc', src: pieceSrc(p.color, p.type), draggable: 'false', alt: p.color + p.type });
        if (inCheck && p.type === 'k' && p.color === turn) {
          d.classList.add('check');
          // checkmate: the king falls over
          let mate = false; try { mate = disp.isCheckmate(); } catch (e) { }
          if (mate && PieceFx.set().extras && !Board.reduced()) { const f = disp.fen(); img.classList.add('fallen'); if (this._fell !== f) img.classList.add('falling'); this._fell = f; }
        }
        if (this.fxHide && this.fxHide.has(sq)) img.style.opacity = 0; // its copy is still on the way
        d.append(img);
      }
      if (dests.includes(sq)) d.append(h('span', { class: p ? 'cap' : 'dot' }));
      if (i % 8 === 0) d.append(h('span', { class: 'coord rank' }, sq[1]));
      if (i >= 56) d.append(h('span', { class: 'coord file' }, sq[0]));
      g.append(d);
    });
    this.drawArrows();
  }
  sqCenter(sq) {
    const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1;
    const x = this.orientation === 'w' ? f : 7 - f, y = this.orientation === 'w' ? 7 - r : r;
    return [x * 100 + 50, y * 100 + 50];
  }
  setArrows(list) { this.arrows = list || []; this.drawArrows(); }
  drawArrows() {
    const s = this.svg; s.innerHTML = '';
    const NS = s.namespaceURI;
    const labels = [];
    for (const a of this.arrows) {
      const [x1, y1] = this.sqCenter(a.from), [x2, y2] = this.sqCenter(a.to);
      const col = a.color || 'rgba(21,120,27,.8)';
      const w = a.width || 18;
      const ang = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1) - 30;
      const ex = x1 + Math.cos(ang) * len, ey = y1 + Math.sin(ang) * len;
      const g = document.createElementNS(NS, 'g');
      const line = document.createElementNS(NS, 'line');
      Object.entries({ x1, y1, x2: ex, y2: ey, stroke: col, 'stroke-width': w, 'stroke-linecap': 'round' }).forEach(([k, v]) => line.setAttribute(k, v));
      if (a.dash) line.setAttribute('stroke-dasharray', '22 14');
      const head = document.createElementNS(NS, 'polygon');
      const tip = [x2 - Math.cos(ang) * 5, y2 - Math.sin(ang) * 5];
      const hw = w * 1.45;
      const l = [ex + Math.cos(ang + Math.PI / 2) * hw, ey + Math.sin(ang + Math.PI / 2) * hw], r = [ex - Math.cos(ang + Math.PI / 2) * hw, ey - Math.sin(ang + Math.PI / 2) * hw];
      head.setAttribute('points', [tip, l, r].map(q => q.join(',')).join(' ')); head.setAttribute('fill', col);
      g.append(line, head);
      if (a.onclick) { g.style.pointerEvents = 'visiblePainted'; g.style.cursor = 'pointer'; g.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); a.onclick(); }); }
      if (a.title) { const t = document.createElementNS(NS, 'title'); t.textContent = a.title; g.append(t); }
      s.append(g);
      if (a.label != null) labels.push({ a, x: x1 + (ex - x1) * 0.62, y: y1 + (ey - y1) * 0.62, col });
    }
    for (const L of labels) { // labels on top
      const g = document.createElementNS(NS, 'g');
      const txt = String(L.a.label), wd = Math.max(46, txt.length * 15 + 14);
      const rect = document.createElementNS(NS, 'rect');
      Object.entries({ x: L.x - wd / 2, y: L.y - 17, width: wd, height: 34, rx: 17, fill: '#111d', stroke: L.col, 'stroke-width': 3 }).forEach(([k, v]) => rect.setAttribute(k, v));
      const t = document.createElementNS(NS, 'text');
      Object.entries({ x: L.x, y: L.y + 8, 'text-anchor': 'middle', 'font-size': 23, 'font-weight': 700, fill: '#fff', 'font-family': 'system-ui,sans-serif' }).forEach(([k, v]) => t.setAttribute(k, v));
      t.textContent = txt;
      g.append(rect, t);
      if (L.a.onclick) { g.style.pointerEvents = 'visiblePainted'; g.style.cursor = 'pointer'; g.addEventListener('pointerdown', ev => { ev.stopPropagation(); ev.preventDefault(); L.a.onclick(); }); }
      s.append(g);
    }
  }
  canMove(color) {
    if (!this.interactive || this.movable === 'none') return false;
    if (this.movable === 'turn') return color === this.chess.turn();
    return color === this.movable && color === this.chess.turn();
  }
  _sqFromEvent(e) {
    const r = this.grid.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / (r.width / 8)), y = Math.floor((e.clientY - r.top) / (r.height / 8));
    if (x < 0 || y < 0 || x > 7 || y > 7) return null;
    return this.squares()[y * 8 + x];
  }
  _cancelDrag() {
    const d = this.drag; this.drag = null;
    if (d && d.ghost) { d.ghost.remove(); if (d.img) d.img.style.opacity = ''; this.render(); }
    Board.sweep();
  }
  _down(e) {
    if (this.drag) this._cancelDrag(); // a second finger or click while dragging: end the first drag cleanly
    if (e.button === 2) { this.marks = {}; this.render(); return; }
    const sq = this._sqFromEvent(e); if (!sq) return;
    const p = this.chess.get(sq);
    if (this.selected && this.selected !== sq) {
      const ok = this.chess.moves({ square: this.selected, verbose: true }).some(m => m.to === sq);
      if (ok) { const from = this.selected; this.selected = null; this._attempt(from, sq); return; }
    }
    if (p && this.canMove(p.color)) {
      this.selected = sq; this.render();
      const img = $(`[data-sq="${sq}"] .pc`, this.grid);
      if (img) {
        const r = img.getBoundingClientRect();
        this.drag = { from: sq, img, ghost: null, sx: e.clientX, sy: e.clientY, w: r.width, id: e.pointerId };
        try { this.grid.setPointerCapture(e.pointerId); } catch (x) { } // keep getting the events even outside the board
      }
    } else { this.selected = null; this.render(); }
  }
  _moveDrag(e) {
    const d = this.drag; if (!d || (d.id != null && e.pointerId !== d.id)) return;
    if (e.buttons === 0 && e.pointerType === 'mouse') return this._cancelDrag(); // the button was released outside the window
    if (!d.ghost && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) {
      Board.sweep(); d.ghost = d.img.cloneNode(); d.ghost.className = 'ghost'; d.ghost._live = true; d.ghost.style.width = d.w + 'px';
      document.body.append(d.ghost); d.img.style.opacity = .3;
    }
    if (d.ghost) { d.ghost.style.left = (e.clientX - d.w / 2) + 'px'; d.ghost.style.top = (e.clientY - d.w / 2) + 'px'; }
  }
  _up(e) {
    const d = this.drag; if (!d || (d.id != null && e.pointerId !== d.id)) return;
    this.drag = null;
    if (d.ghost) {
      d.ghost.remove(); Board.sweep();
      const to = this._sqFromEvent(e);
      if (to && to !== d.from) { this.selected = null; this._dropped = d.from + to; this._attempt(d.from, to); }
      else this.render();
    }
  }
  async _attempt(from, to) {
    const legal = this.chess.moves({ square: from, verbose: true }).filter(m => m.to === to);
    if (!legal.length) { this.render(); return; }
    let promotion;
    if (legal[0].promotion) { promotion = await this.askPromotion(this.chess.get(from).color, to); if (!promotion) { this.render(); return; } }
    const mv = { from, to, promotion };
    if (this.opts.onUserMove) {
      const res = this.opts.onUserMove(mv, this);
      if (res === false) { this.render(); return; }
    } else this.play(mv);
  }
  /* which piece: a column of buttons at the promotion square, like the pawn would stand there. The tap that moved the
     pawn ends on this layer too, so only a tap that also begins here counts (else the choice closed at once). */
  askPromotion(color, to, kinds = ['q', 'n', 'r', 'b']) {
    if ((Store.data.settings || {}).autoQueen && kinds.length === 4) return Promise.resolve('q');
    const NM = { q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop', k: 'King' };
    return new Promise(res => {
      let armed = false; const old = this.el.querySelector('.promo'); if (old) old.remove();
      const done = v => { if (!ov.isConnected) return; ov.remove(); document.removeEventListener('keydown', key); res(v); };
      const key = e => { const k = e.key.toLowerCase(); if (e.key === 'Escape') done(null); else if (kinds.includes(k)) done(k); };
      const [x, y] = to ? this.sqCenter(to) : [450, 50], col = Math.min(7, Math.max(0, (x - 50) / 100)), top = y < 400;
      const ov = h('div', { class: 'promo', role: 'dialog', 'aria-label': T('Choose a piece') },
        h('div', { class: 'promobox', style: `left:${col * 12.5}%;${top ? 'top:0;' : 'bottom:0;flex-direction:column-reverse;'}` }, ...kinds.map(p =>
          h('button', { type: 'button', 'aria-label': T(NM[p]), title: T(NM[p]), onclick: ev => { ev.stopPropagation(); if (armed || ev.detail === 0) done(p); } }, h('img', { src: pieceSrc(color, p), alt: '', draggable: 'false' })))));
      ov.addEventListener('pointerdown', ev => { armed = true; ev.stopPropagation(); }, true);
      ov.addEventListener('click', () => { if (armed) done(null); });
      document.addEventListener('keydown', key);
      this.el.append(ov);
    });
  }
  play(mv, opts = {}) {
    let m;
    const before = this.squareRects();
    try { m = this.chess.move(mv); } catch (e) { return null; }
    if (!m) return null;
    this.lastMove = { from: m.from, to: m.to }; this.selected = null; this.arrows = []; this.displayChess = null;
    for (const k in this.marks) if (this.marks[k] === 'idea') delete this.marks[k];
    Sound.forMove(m, this.chess); this.render();
    if (opts.animate !== false) this.animate(m, before, this._dropped === m.from + m.to);
    this._dropped = null;
    return m;
  }
  undo() {
    const before = this.squareRects();
    const m = this.chess.undo(); const hist = this.chess.history({ verbose: true }); const l = hist[hist.length - 1]; this.lastMove = l ? { from: l.from, to: l.to } : null; this.render();
    if (m) this.animate({ ...m, from: m.to, to: m.from, captured: null, flags: m.flags.includes('k') || m.flags.includes('q') ? m.flags : '' }, before, false, true);
    return m;
  }
  squareRects() { const r = {}; this.grid.querySelectorAll('.sq').forEach(d => { r[d.dataset.sq] = d.getBoundingClientRect(); }); return r; }
  /* the moved piece, the castling rook and a captured piece: js/anim.js draws them in the style the player chose */
  animate(m, before, dropped, back) { if (!Board.reduced()) PieceFx.move(this, m, dropped, back); }
  static reduced() { return matchMedia('(prefers-reduced-motion: reduce)').matches || (typeof Store !== 'undefined' && Store.data && Store.data.settings.animate === false); }
}
const uciToMove = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const moveToUci = m => m.from + m.to + (m.promotion || '');

/* ---------------- Engine (Stockfish WASM in a worker) ---------------- */
const Engine = {
  w: null, ready: false, queue: Promise.resolve(), listeners: [], failed: false,
  init() {
    if (this.w || this.failed) return;
    try {
      this.w = new Worker('engine/stockfish-19-lite-single.js');
      this.w.onmessage = e => { const l = typeof e.data === 'string' ? e.data : ''; this.listeners.slice().forEach(f => f(l)); };
      this.w.onerror = () => { this.failed = true; showEngineWarning(); };
      this.post('uci'); this.post('setoption name Hash value 32'); this.post('isready');
    } catch (e) { this.failed = true; showEngineWarning(); }
  },
  post(s) { this.w && this.w.postMessage(s); },
  /* analyse: returns {score (cp, from side to move), mate, best, pv, lines[]} */
  analyse(fen, { depth = 12, movetime = null, multipv = 1, elo = null, skill = null, chess960 = false } = {}) {
    this.init();
    const job = () => new Promise(resolve => {
      if (this.failed) return resolve(null);
      const lines = {};
      const f = l => {
        if (l.startsWith('info') && l.includes(' pv ')) {
          const mp = +(l.match(/multipv (\d+)/) || [0, 1])[1];
          const sc = l.match(/score (cp|mate) (-?\d+)/);
          if (sc && !l.includes('lowerbound') && !l.includes('upperbound')) {
            const pv = l.split(' pv ')[1].trim().split(' ');
            lines[mp] = { cp: sc[1] === 'cp' ? +sc[2] : (+sc[2] > 0 ? 10000 - +sc[2] : -10000 - +sc[2]), mate: sc[1] === 'mate' ? +sc[2] : null, pv, depth: +(l.match(/ depth (\d+)/) || [0, 0])[1] };
          }
        } else if (l.startsWith('bestmove')) {
          this.listeners = this.listeners.filter(x => x !== f);
          const best = l.split(' ')[1];
          const L = Object.keys(lines).sort((a, b) => a - b).map(k => lines[k]);
          resolve({ best: best === '(none)' ? null : best, score: L[0] ? L[0].cp : 0, mate: L[0] ? L[0].mate : null, pv: L[0] ? L[0].pv : [], lines: L });
        }
      };
      this.listeners.push(f);
      this.post('ucinewgame');
      if (elo) { this.post('setoption name UCI_LimitStrength value true'); this.post('setoption name UCI_Elo value ' + Math.max(1320, Math.min(3190, elo))); }
      else this.post('setoption name UCI_LimitStrength value false');
      this.post('setoption name Skill Level value ' + (skill == null ? 20 : skill));
      this.post('setoption name MultiPV value ' + multipv);
      this.post('setoption name UCI_Chess960 value ' + (chess960 ? 'true' : 'false'));
      this.post('position fen ' + fen);
      this.post(movetime ? 'go movetime ' + movetime : 'go depth ' + depth);
    });
    const p = this.queue.then(job);
    this.queue = p.catch(() => { });
    return p;
  }
};
function showEngineWarning() {
  if ($('#engineWarn')) return;
  document.body.append(h('div', { id: 'engineWarn', class: 'banner' },
    'The Stockfish engine could not start. Open the app with start.bat (it runs a small local server) instead of double-clicking index.html. Tactics and openings still work without it.'));
}
const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1);
const fmtScore = (cp, mate) => mate != null ? (mate > 0 ? '#' : '#-') + Math.abs(mate) : (cp > 0 ? '+' : '') + (cp / 100).toFixed(1);

/* ---------------- Tablebase (Lichess, free, up to 7 pieces) ---------------- */
const TB = {
  cache: {},
  pieces(fen) { return fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length; },
  async probe(fen) {
    if (this.pieces(fen) > 7) return null;
    if (this.cache[fen]) return this.cache[fen];
    try {
      const r = await fetch('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(fen));
      if (!r.ok) return null;
      const j = await r.json(); this.cache[fen] = j; return j;
    } catch (e) { return null; }
  }
};

/* ---------------- Openings name lookup ---------------- */
function openingName(chess) {
  const hist = chess.history();
  const c = new Chess(); let name = null;
  for (const m of hist) {
    c.move(m);
    const epd = c.fen().split(' ').slice(0, 4).join(' ');
    if (window.OPENINGS && OPENINGS[epd]) name = OPENINGS[epd];
  }
  return name; // [eco, name]
}
