/* Board vision: quick timed games that build the picture of the board in your head.
   Find the square · Name the square · Light or dark (no board) · Piece reach. */
'use strict';
const Vision = {
  mode: null, side: 'w', score: 0, miss: 0, left: 0, timer: null, q: null, found: null, LEN: 30,
  MODES: [
    ['find', 'Find the square', 'A square name appears: tap it on a board without coordinates.', 30],
    ['name', 'Name the square', 'A square lights up: pick its name.', 30],
    ['color', 'Light or dark', 'No board at all: is the square light or dark?', 30],
    ['reach', 'Piece reach', 'Tap every square the piece attacks, then the next piece appears.', 60]
  ],
  data() { return Store.data.vision || (Store.data.vision = { best: {}, plays: 0 }); },
  sq(f, r) { return 'abcdefgh'[f] + (r + 1); },
  rnd() { return [Math.floor(Math.random() * 8), Math.floor(Math.random() * 8)]; },
  light(f, r) { return (f + r) % 2 === 1; },
  render(root) {
    this.stop();
    if (!this.mode) return this.renderMenu(root);
    const M = this.MODES.find(m => m[0] === this.mode);
    root.append(h('div', { class: 'vis' },
      h('div', { class: 'row between wrap vis-top' },
        h('button', { class: 'btn tiny', onclick: () => { this.stop(); this.mode = null; App.go('vision'); } }, '← ' + T('All games')),
        h('b', {}, T(M[1])),
        h('div', { class: 'vis-stats' }, h('span', { id: 'vScore' }, '✓ 0'), h('span', { id: 'vMiss', class: 'bad' }, '✗ 0'), h('span', { id: 'vTime', class: 'vis-time' }, M[3] + 's'))),
      h('div', { id: 'vQ', class: 'vis-q' + (this.mode === 'reach' || this.mode === 'name' ? ' long' : ''), 'aria-live': 'polite' }),
      h('div', { id: 'vStage' }),
      h('div', { id: 'vEnd' })));
    this.start(M[3]);
  },
  renderMenu(root) {
    const D = this.data();
    root.append(h('div', { class: 'card' }, h('p', { class: 'small muted', style: 'margin-top:0' }, T('Strong players see the board without looking. A few rounds a day of these quick games make the squares, their colours and the pieces\' reach automatic, which also makes calculation and blindfold visualisation easier.')),
      h('div', { class: 'row gap wrap' }, h('span', { class: 'small' }, T('Board seen from') + ':'),
        h('div', { class: 'seg', style: 'margin:0' }, ...[['w', T('White')], ['b', T('Black')]].map(([k, l]) => h('button', { class: this.side === k ? 'on' : '', onclick: () => { this.side = k; App.go('vision'); } }, l))))),
      h('div', { class: 'vis-menu' }, ...this.MODES.map(([k, name, desc, len]) => h('button', { class: 'card vis-card', onclick: () => { this.mode = k; App.go('vision'); } },
        h('b', {}, T(name)), h('span', { class: 'small muted' }, T(desc)),
        h('span', { class: 'small' }, `${len}s · ${T('best')}: ${(D.best[k + this.side] ?? '–')}`)))));
  },
  start(len) {
    this.score = 0; this.miss = 0; this.left = len; this.next();
    this.timer = setInterval(() => { this.left--; const t = $('#vTime'); if (t) t.textContent = this.left + 's'; if (this.left <= 0) this.finish(); if (App.page !== 'vision') this.stop(); }, 1000);
  },
  stop() { clearInterval(this.timer); this.timer = null; },
  upd() { const a = $('#vScore'), b = $('#vMiss'); if (a) a.textContent = '✓ ' + this.score; if (b) b.textContent = '✗ ' + this.miss; },
  good() { this.score++; Sound.good(); this.upd(); },
  bad() { this.miss++; Sound.bad(); this.upd(); },
  // an 8x8 board of buttons; files and ranks follow the chosen side
  board(onTap, opts = {}) {
    const g = h('div', { class: 'vis-board' + (opts.coords ? ' coords' : '') });
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const f = this.side === 'w' ? col : 7 - col, r = this.side === 'w' ? 7 - row : row;
      const b = h('button', { class: 'vsq ' + (this.light(f, r) ? 'l' : 'd'), 'data-sq': this.sq(f, r), 'aria-label': opts.coords ? this.sq(f, r) : T('square'), onclick: () => onTap(this.sq(f, r), b) });
      g.append(b);
    }
    return g;
  },
  flash(el, ok) { if (!el) return; el.classList.add(ok ? 'ok' : 'no'); setTimeout(() => el.classList.remove('ok', 'no'), 350); },
  next() {
    const st = $('#vStage'), q = $('#vQ'); if (!st) return; st.innerHTML = '';
    const [f, r] = this.rnd(), target = this.sq(f, r);
    if (this.mode === 'find') {
      q.textContent = target;
      st.append(this.board((s, el) => { const ok = s === target; this.flash(el, ok); ok ? this.good() : this.bad(); if (ok) setTimeout(() => this.next(), 120); }));
    } else if (this.mode === 'name') {
      q.textContent = T('Which square is lit?');
      const b = this.board(() => { }); b.querySelector(`[data-sq="${target}"]`).classList.add('lit'); st.append(b);
      const opts = new Set([target]); while (opts.size < 4) { const [a, c] = this.rnd(); if (Math.abs(a - f) + Math.abs(c - r) <= 3) opts.add(this.sq(a, c)); }
      st.append(h('div', { class: 'vis-opts' }, ...[...opts].sort(() => Math.random() - .5).map(o => h('button', { class: 'btn', onclick: e => { const ok = o === target; this.flash(e.currentTarget, ok); ok ? this.good() : this.bad(); setTimeout(() => this.next(), ok ? 120 : 500); } }, o))));
    } else if (this.mode === 'color') {
      q.textContent = target;
      const ans = this.light(f, r);
      st.append(h('div', { class: 'vis-opts two' },
        h('button', { class: 'btn vis-light', onclick: e => { this.flash(e.currentTarget, ans); ans ? this.good() : this.bad(); this.next(); } }, T('Light')),
        h('button', { class: 'btn vis-dark', onclick: e => { this.flash(e.currentTarget, !ans); !ans ? this.good() : this.bad(); this.next(); } }, T('Dark'))));
    } else if (this.mode === 'reach') {
      const p = ['n', 'b', 'r', 'q', 'n', 'b'][Math.floor(Math.random() * 6)];
      // the squares it attacks on an empty board
      const need = new Set();
      if (p === 'n') for (const [dx, dy] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) { const x = f + dx, y = r + dy; if (x >= 0 && x < 8 && y >= 0 && y < 8) need.add(this.sq(x, y)); }
      else for (const [dx, dy] of { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]], q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] }[p]) { let x = f + dx, y = r + dy; while (x >= 0 && x < 8 && y >= 0 && y < 8) { need.add(this.sq(x, y)); x += dx; y += dy; } }
      this.found = new Set();
      q.textContent = `${T('Tap every square the')} ${T({ n: 'knight', b: 'bishop', r: 'rook', q: 'queen' }[p])} ${T('attacks')} (${need.size})`;
      const b = this.board((s, el) => {
        if (s === target || this.found.has(s)) return;
        if (need.has(s)) { this.found.add(s); el.classList.add('hit'); this.score++; Sound.good(); this.upd(); if (this.found.size === need.size) setTimeout(() => this.next(), 250); }
        else { this.flash(el, false); this.bad(); }
      });
      const home = b.querySelector(`[data-sq="${target}"]`); home.append(h('img', { src: `img/pieces/w${p.toUpperCase()}.svg`, alt: p, draggable: 'false' })); home.classList.add('home');
      st.append(b);
    }
  },
  finish() {
    this.stop();
    const D = this.data(), key = this.mode + this.side;
    const net = Math.max(0, this.score - this.miss);
    const rec = net > (D.best[key] || 0); if (rec) D.best[key] = net;
    D.plays++; Store.logActivity('vision'); Store.save();
    const st = $('#vStage'), q = $('#vQ'); if (q) q.textContent = '';
    if (st) st.innerHTML = '';
    const e = $('#vEnd'); if (!e) return;
    e.append(h('div', { class: 'card vis-end' }, h('h2', {}, rec ? '🏆 ' + T('New best!') : T('Time!')),
      h('p', {}, `${this.score} ${T('right')}, ${this.miss} ${T('wrong')} → ${T('score')} ${net}`),
      h('p', { class: 'small muted' }, `${T('Best')}: ${D.best[key]} (${T(this.side === 'w' ? 'White' : 'Black')} ${T('side')})`),
      h('div', { class: 'row gap wrap', style: 'justify-content:center' }, h('button', { class: 'btn primary', onclick: () => App.go('vision') }, T('Again')), h('button', { class: 'btn', onclick: () => { this.mode = null; App.go('vision'); } }, T('Other games')))));
  }
};
window.Vision = Vision;
