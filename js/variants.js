/* Variants: Chess960, Crazyhouse, Atomic, Antichess, King of the Hill, Three-check and more.
   Rules come from VChess (js/vchess.js); the computer is VBot in a worker (js/vbot-worker.js), Stockfish for Chess960. */
'use strict';

/* A Board that plays any variant: drops from the pocket, promotion to king, Fog of War */
class VBoard extends Board {
  constructor(el, opts = {}) {
    super(el, { ...opts, fen: undefined });
    this.chess = opts.game || new VChess(opts.variant || 'standard', opts.fen);
    this.viewer = opts.viewer || null; // Fog of War: whose eyes
    this.dropPick = null;
    this.render();
  }
  get R() { return this.chess.R || {}; }
  setGame(g) { this.chess = g; this.selected = null; this.dropPick = null; this.render(); }
  render() {
    const R = this.R, fog = R.fog && this.viewer && !this.reveal;
    let vis = null;
    if (fog) {
      vis = this.chess.visible(this.viewer);
      const g = this.chess;
      this.displayChess = { get: sq => vis.has(VChess.sqIdx(sq)) ? g.get(sq) : null, inCheck: () => false, turn: () => g.turn() };
      if (this.lastMove && !(vis.has(VChess.sqIdx(this.lastMove.to)))) this.lastMove = null;
    } else if (this.displayChess && this.displayChess.inCheck && !this.displayChess.load) this.displayChess = null;
    super.render();
    if (fog) $$('.sq', this.grid).forEach(d => { if (!vis.has(VChess.sqIdx(d.dataset.sq))) d.classList.add('fog'); });
    if (this.dropPick) {
      const ok = this.chess.dropSquares(this.dropPick);
      $$('.sq', this.grid).forEach(d => { if (ok.includes(d.dataset.sq)) d.append(h('span', { class: 'dot' })); });
    }
    if (this.opts.onRender) this.opts.onRender(this);
  }
  pick(t) { this.dropPick = this.dropPick === t ? null : t; this.selected = null; this.render(); }
  _down(e) {
    if (this.dropPick) {
      const sq = this._sqFromEvent(e), t = this.dropPick; this.dropPick = null;
      if (sq && this.canMove(this.chess.turn()) && this.chess.dropSquares(t).includes(sq)) {
        const mv = { drop: t, to: sq };
        if (this.opts.onUserMove) { if (this.opts.onUserMove(mv, this) === false) this.render(); } else this.play(mv);
        return;
      }
      this.render();
    }
    super._down(e);
  }
  askPromotion(color) {
    if (!this.R.promoteKing) return super.askPromotion(color);
    return new Promise(res => {
      const ov = h('div', { class: 'promo' }, ...['q', 'r', 'b', 'n', 'k'].map(p =>
        h('img', { src: `img/pieces/${color}${p.toUpperCase()}.svg`, onclick: ev => { ev.stopPropagation(); ov.remove(); res(p); } })));
      ov.addEventListener('click', () => { ov.remove(); res(null); });
      this.el.append(ov);
    });
  }
  play(mv) {
    let m;
    try { m = this.chess.move(mv); } catch (e) { return null; }
    if (!m) return null;
    this.lastMove = m.from === '@' ? { from: m.to, to: m.to } : { from: m.from, to: m.castle ? (m._m ? VChess.sqName(m._m.to) : m.to) : m.to };
    this.selected = null; this.arrows = []; this.dropPick = null;
    if (m.captured || this.R.atomic && m.captured) Sound.move(); else Sound.move();
    this.render();
    return m;
  }
  undo() { const m = this.chess.undo(); const hist = this.chess.history({ verbose: true }); const l = hist[hist.length - 1]; this.lastMove = l && l.from !== '@' ? { from: l.from, to: l.to } : null; this.render(); return m; }
}

/* pocket pieces (Crazyhouse) as clickable buttons */
function pocketBar(board, color, clickable) {
  const g = board.chess; if (!g.R.drops) return h('div');
  const P = g.pocket(color);
  return h('div', { class: 'pocket' }, ...['q', 'r', 'b', 'n', 'p'].map(t => P[t] ? h('button', {
    class: 'pk' + (board.dropPick === t && color === g.turn() ? ' on' : ''), disabled: !clickable || color !== g.turn(), title: T('Drop'),
    onclick: () => board.pick(t)
  }, h('img', { src: `img/pieces/${color}${t.toUpperCase()}.svg`, alt: t }), P[t] > 1 ? h('b', {}, P[t]) : '') : ''), Object.values(P).some(x => x) ? '' : h('span', { class: 'small muted' }, T('empty pocket')));
}

/* the bot in a worker, Stockfish for Chess960 */
const VBotClient = {
  w: null, n: 0, waiting: {},
  worker() {
    if (!this.w) { this.w = new Worker('js/vbot-worker.js'); this.w.onmessage = e => { const f = this.waiting[e.data.id]; delete this.waiting[e.data.id]; if (f) f(e.data.res); }; }
    return this.w;
  },
  async best(g, level) {
    if (g.variant === 'chess960' || (g.c960 && g.variant === 'standard')) {
      const skill = [0, 1, 5, 12, 20][level], movetime = [0, 150, 300, 700, 1500][level];
      const r = await Engine.analyse(g.uciFen(), { movetime, skill, chess960: true });
      if (r && r.best) return r.best;
    }
    return new Promise(res => { const id = ++this.n; this.waiting[id] = r => res(r && r.uci); this.worker().postMessage({ id, variant: g.variant, fen: g.fen(), level }); });
  }
};

const Variants = {
  view: 'list', key: null, mode: 'bot', level: 2, color: 'w', game: null, board: null, thinking: false, result: null,
  stats() { const s = Store.data.variants || (Store.data.variants = {}); return s; },
  render(root, args = {}) {
    if (args.variant && VChess.VARIANTS[args.variant]) { this.key = args.variant; this.view = 'setup'; }
    if (this.view === 'game' && this.game) return this.renderGame(root);
    if (this.view === 'setup' && this.key) return this.renderSetup(root);
    return this.renderList(root);
  },
  renderList(root) {
    const S = this.stats();
    root.append(h('div', { class: 'card' },
      h('h2', {}, T('Chess variants')),
      h('p', { class: 'small muted' }, T('Fun twists on chess. They train calculation, tactics and piece play in new ways. Play the computer, a friend on this device, or people online.')),
      h('div', { class: 'vgrid' }, ...Object.entries(VChess.VARIANTS).filter(([k]) => k !== 'standard').map(([k, v]) => {
        const st = S[k];
        return h('button', { class: 'vcard', onclick: () => { this.key = k; this.view = 'setup'; App.go('variants'); } },
          h('span', { class: 'vicon' }, v.icon || '♟'), h('b', {}, T(v.name)), h('span', { class: 'small muted' }, T(v.short)),
          st ? h('span', { class: 'small' }, `${st.w || 0}W ${st.d || 0}D ${st.l || 0}L`) : '');
      }))));
  },
  renderSetup(root) {
    const v = VChess.VARIANTS[this.key];
    const seg = (val, opts, set) => h('div', { class: 'seg' }, ...opts.map(([k, l]) => h('button', { class: val === k ? 'on' : '', onclick: () => { set(k); App.go('variants'); } }, T(l))));
    root.append(h('div', { class: 'card' },
      h('div', { class: 'crumbs small' }, h('a', { href: '#', onclick: e => { e.preventDefault(); this.view = 'list'; App.go('variants'); } }, '← ' + T('All variants'))),
      h('h2', {}, (v.icon ? v.icon + ' ' : '') + T(v.name)),
      h('p', {}, T(v.short)),
      h('ul', {}, ...v.rules.map(r => h('li', {}, T(r)))),
      h('h3', {}, T('Opponent')),
      seg(this.mode, [['bot', 'Computer'], ['friend', 'Friend on this device'], ['online', 'Online']], k => this.mode = k),
      this.mode === 'bot' ? h('div', {}, h('div', { class: 'small muted' }, T('Strength')), seg(this.level, [[1, 'Easy'], [2, 'Medium'], [3, 'Hard'], [4, 'Expert']], k => this.level = k)) : '',
      this.mode !== 'online' ? h('div', {}, h('div', { class: 'small muted' }, T('I play')), seg(this.color, [['w', 'White'], ['b', 'Black'], ['r', 'Random']], k => this.color = k)) : '',
      this.mode === 'online'
        ? h('p', {}, h('button', { class: 'btn primary', onclick: () => App.go('online', { variant: this.key }) }, T('Find an opponent online')))
        : h('p', {}, h('button', { class: 'btn primary', onclick: () => this.start() }, T('Start game')))));
  },
  start() {
    this.game = new VChess(this.key);
    this.me = this.color === 'r' ? (Math.random() < .5 ? 'w' : 'b') : this.color;
    this.result = null; this.view = 'game'; this.started = Date.now();
    App.go('variants');
  },
  renderGame(root) {
    const g = this.game, v = g.R, bot = this.mode === 'bot';
    const orient = bot ? this.me : (this.flipAuto ? g.turn() : (this.orient || 'w'));
    const top = h('div', { id: 'vTop' }), bottom = h('div', { id: 'vBottom' });
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, top, h('div', { id: 'vBoard' }), bottom),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('h2', {}, (v.icon ? v.icon + ' ' : '') + T(v.name)),
          h('div', { id: 'vStatus' }),
          h('div', { class: 'mono small movelist', id: 'vMoves' }),
          h('details', { class: 'small' }, h('summary', {}, T('Rules')), h('ul', {}, ...v.rules.map(r => h('li', {}, T(r)))))),
        h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn', onclick: () => this.takeBack() }, T('Take back')),
          h('button', { class: 'btn', onclick: () => this.resign() }, T('Resign')),
          h('button', { class: 'btn', onclick: () => { this.board.flip(); this.orient = this.board.orientation; this.pockets(); } }, T('Flip board')),
          !bot ? h('label', { class: 'small' }, h('input', { type: 'checkbox', checked: !!this.flipAuto, onchange: e => { this.flipAuto = e.target.checked; this.upd(); } }), ' ' + T('Turn the board each move')) : '',
          h('button', { class: 'btn', onclick: () => this.start() }, T('New game')),
          h('button', { class: 'btn', onclick: () => { this.view = 'setup'; App.go('variants'); } }, T('Change settings')),
          h('button', { class: 'btn', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(g.pgn({ White: this.name('w'), Black: this.name('b') })); toast(T('PGN copied')); } }, T('Copy PGN'))))));
    this.board = new VBoard($('#vBoard'), { game: g, orientation: orient, movable: bot ? this.me : 'turn', viewer: v.fog ? (bot ? this.me : g.turn()) : null,
      onUserMove: mv => { if (this.thinking || this.result) return false; if (!this.board.play(mv)) return false; this.upd(); this.maybeBot(); return true; } });
    this.upd(); this.maybeBot();
  },
  name(c) { return this.mode === 'bot' ? (c === this.me ? (Store.data.profile.name || T('You')) : T('Computer')) : (c === 'w' ? T('White') : T('Black')); },
  pockets() {
    const b = this.board, g = this.game, bot = this.mode === 'bot';
    const bottomC = b.orientation, topC = bottomC === 'w' ? 'b' : 'w';
    const line = c => h('div', { class: 'vside' }, h('span', { class: 'tag ' + c }, this.name(c)),
      g.R.checks ? h('span', { class: 'pill' }, `${'✚'.repeat(g.checksGiven[c])}${'·'.repeat(Math.max(0, g.R.checks - g.checksGiven[c]))} ${T('checks')}`) : '',
      pocketBar(b, c, !this.result && (!bot || c === this.me)));
    $('#vTop').replaceChildren(line(topC)); $('#vBottom').replaceChildren(line(bottomC));
  },
  upd() {
    const g = this.game, st = g.status();
    if (this.mode === 'friend' && this.flipAuto && !st.over && this.board.orientation !== g.turn()) this.board.flip(g.turn());
    if (g.R.fog && this.mode === 'friend') { this.board.viewer = g.turn(); }
    if (st.over) { this.board.reveal = true; this.board.render(); }
    this.pockets();
    const hist = g.history();
    $('#vMoves').textContent = g.R.fog && !st.over ? T('Moves are hidden in the fog until the game ends.') : hist.map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m).join(' ');
    let msg;
    if (st.over) {
      msg = `<p><b>${st.winner ? (st.winner === 'w' ? T('White wins') : T('Black wins')) : T('Draw')}</b> · ${T(st.reason)}</p>`;
      this.finish(st);
    } else msg = `<p class="muted">${g.turn() === 'w' ? T('White to move') : T('Black to move')}${g.inCheck() ? ' · ' + T('check!') : ''}</p>`;
    $('#vStatus').innerHTML = this.result && this.result.resigned ? `<p><b>${T('You resigned.')}</b></p>` : msg;
  },
  finish(st) {
    if (this.result) return;
    this.result = st; this.board.movable = 'none';
    if (this.mode !== 'bot') return;
    const S = this.stats(), s = S[this.game.variant] || (S[this.game.variant] = { w: 0, d: 0, l: 0 });
    if (!st.winner) s.d++; else if (st.winner === this.me) s.w++; else s.l++;
    Store.save();
  },
  async maybeBot() {
    const g = this.game;
    if (this.mode !== 'bot' || this.result || g.isGameOver() || g.turn() === this.me || this.thinking) return;
    this.thinking = true; $('#vStatus').innerHTML = `<p class="muted">${T('The computer is thinking…')}</p>`;
    const gameRef = g;
    let uci = null;
    try { uci = await VBotClient.best(g, this.level); } catch (e) { console.warn(e); }
    this.thinking = false;
    if (gameRef !== this.game || App.page !== 'variants') return;
    if (uci) this.board.play(uci);
    this.upd();
  },
  takeBack() {
    if (this.thinking || !this.game.history().length) return;
    this.result = null; this.board.reveal = false; this.board.movable = this.mode === 'bot' ? this.me : 'turn';
    this.board.undo(); if (this.mode === 'bot' && this.game.turn() !== this.me) this.board.undo();
    this.upd();
  },
  resign() {
    if (this.result || !this.game.history().length) return;
    const loser = this.mode === 'bot' ? this.me : this.game.turn();
    this.finish({ over: true, winner: loser === 'w' ? 'b' : 'w', reason: 'resignation' }); this.result.resigned = true;
    this.board.reveal = true; this.board.render(); this.upd();
  }
};
window.VBoard = VBoard; window.Variants = Variants; window.VBotClient = VBotClient;
