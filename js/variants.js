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
    const g = this.chess;
    if (g.elem) $$('.sq', this.grid).forEach(d => { const e = g.elemAt(d.dataset.sq); if (e && d.querySelector('.pc')) d.append(h('span', { class: 'elem el-' + e, title: { l: 'Lightning', w: 'Water', f: 'Fire', a: 'Air', e: 'Earth' }[e] }, VChess.ELEM_ICON[e])); });
    if (g.frozen && g.frozen.length) for (const i of g.frozen) { const d = $(`[data-sq="${VChess.sqName(i)}"]`, this.grid); if (d) { d.classList.add('frozen'); d.append(h('span', { class: 'spellmark' }, '❄️')); } }
    if (g.shield != null && g.shield >= 0) { const d = $(`[data-sq="${VChess.sqName(g.shield)}"]`, this.grid); if (d) { d.classList.add('shielded'); d.append(h('span', { class: 'spellmark' }, '🛡️')); } }
    if (this.pickMarks) for (const [sq, cls] of Object.entries(this.pickMarks)) { const d = $(`[data-sq="${sq}"]`, this.grid); if (d) d.classList.add(cls); }
    if (this.opts.onRender) this.opts.onRender(this);
  }
  pick(t) { this.dropPick = this.dropPick === t ? null : t; this.selected = null; this.render(); }
  _down(e) {
    if (this.opts.picking && this.opts.picking()) { const sq = this._sqFromEvent(e); if (sq) this.opts.onPick(sq); return; }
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
        h('img', { src: pieceSrc(color, p), onclick: ev => { ev.stopPropagation(); ov.remove(); res(p); } })));
      ov.addEventListener('click', () => { ov.remove(); res(null); });
      this.el.append(ov);
    });
  }
  play(mv) {
    let m; const before = this.squareRects();
    try { m = this.chess.move(mv); } catch (e) { return null; }
    if (!m) return null;
    const to = m.castle ? (m._m ? VChess.sqName(m._m.to) : m.to) : m.to;
    this.lastMove = m.from === '@' ? { from: m.to, to: m.to } : { from: m.from, to };
    this.selected = null; this.arrows = []; this.dropPick = null;
    Sound.forMove(m, this.chess); this.render();
    if (m.from !== '@' && !m.swap && !this.R.atomic) this.animate({ from: m.from, to, captured: m.captured, color: m.color, flags: m.castle && !this.chess.c960 ? (to[0] === 'g' ? 'k' : 'q') : '' }, before, this._dropped === m.from + m.to);
    else if (m.swap) { this.animate({ from: m.from, to: m.to, flags: '' }, before, false); this.animate({ from: m.to, to: m.from, flags: '' }, before, false); }
    this._dropped = null;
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
  }, h('img', { src: pieceSrc(color, t), alt: t }), P[t] > 1 ? h('b', {}, P[t]) : '') : ''), Object.values(P).some(x => x) ? '' : h('span', { class: 'small muted' }, T('empty pocket')));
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
      ...[['Fantasy modes', ([, v]) => v.war || v.drunk || v.spells || v.elements], ['Classic variants', ([k, v]) => k !== 'standard' && !(v.war || v.drunk || v.spells || v.elements)]].flatMap(([title, f]) => [h('h3', { style: 'margin-top:14px' }, T(title)),
      h('div', { class: 'vgrid' }, ...Object.entries(VChess.VARIANTS).filter(f).map(([k, v]) => {
        const st = S[k];
        return h('button', { class: 'vcard', onclick: () => { this.key = k; this.view = 'setup'; App.go('variants'); } },
          h('span', { class: 'vicon' }, v.icon || '♟'), h('b', {}, T(v.name)), h('span', { class: 'small muted' }, T(v.short)),
          st ? h('span', { class: 'small' }, `${st.w || 0}W ${st.d || 0}D ${st.l || 0}L`) : '');
      }))])));
  },
  renderSetup(root) {
    const v = VChess.VARIANTS[this.key];
    const seg = (val, opts, set) => h('div', { class: 'seg' }, ...opts.map(([k, l]) => h('button', { class: val === k ? 'on' : '', onclick: () => { set(k); App.go('variants'); } }, T(l))));
    root.append(h('div', { class: 'card' },
      h('div', { class: 'crumbs small' }, h('a', { href: '#', onclick: e => { e.preventDefault(); this.view = 'list'; App.go('variants'); } }, '← ' + T('All variants'))),
      h('h2', {}, (v.icon ? v.icon + ' ' : '') + T(v.name)),
      h('p', {}, T(v.short)),
      h('ul', {}, ...v.rules.map(r => h('li', {}, T(r)))),
      v.elements ? Variants.elemLegend() : '',
      h('h3', {}, T('Opponent')),
      (v.war && (this.mode = 'bot'), seg(this.mode === 'online' && v.local ? (this.mode = 'bot') : this.mode, v.war ? [['bot', 'Computer']] : v.local ? [['bot', 'Computer'], ['friend', 'Friend on this device']] : [['bot', 'Computer'], ['friend', 'Friend on this device'], ['online', 'Online']], k => this.mode = k)),
      this.mode === 'bot' ? h('div', {}, h('div', { class: 'small muted' }, T('Strength')), seg(this.level, [[1, 'Easy'], [2, 'Medium'], [3, 'Hard'], [4, 'Expert']], k => this.level = k)) : '',
      this.mode !== 'online' ? h('div', {}, h('div', { class: 'small muted' }, T('I play')), seg(this.color, [['w', 'White'], ['b', 'Black'], ['r', 'Random']], k => this.color = k)) : '',
      this.mode === 'online'
        ? h('p', {}, h('button', { class: 'btn primary', onclick: () => App.go('online', { variant: this.key }) }, T('Find an opponent online')))
        : h('p', {}, h('button', { class: 'btn primary', onclick: () => this.start() }, T('Start game')))));
  },
  start() {
    this.game = new VChess(this.key);
    this.me = this.color === 'r' ? (Math.random() < .5 ? 'w' : 'b') : this.color;
    this.result = null; this.view = 'game'; this.started = Date.now(); this.spellArm = null; this.war = null; this.botSpellCd = 0;
    App.go('variants');
  },
  renderGame(root) {
    if (this.game.R.war) return this.renderWar(root);
    const g = this.game, v = g.R, bot = this.mode === 'bot';
    const orient = bot ? this.me : (this.flipAuto ? g.turn() : (this.orient || 'w'));
    const top = h('div', { id: 'vTop' }), bottom = h('div', { id: 'vBottom' });
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, top, h('div', { id: 'vBoard' }), bottom),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('h2', {}, (v.icon ? v.icon + ' ' : '') + T(v.name)),
          h('div', { id: 'vStatus' }),
          v.spells ? h('div', { id: 'vSpells', class: 'spells' }) : '', v.elements ? Variants.elemLegend(true) : '',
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
      picking: () => !!(this.spellArm && this.spellArm.waiting), onPick: sq => this.spellPick(sq),
      onUserMove: mv => {
        if (this.thinking || this.result) return false;
        if (this.spellArm && this.spellArm.sq && !this.spellArm.waiting) mv = { ...mv, spell: { type: this.spellArm.type, sq: this.spellArm.sq } };
        if (g.R.drunk) { const d = this.stumble(g, mv); if (d.stumbled) { mv = d.spell ? { ...d.mv, spell: mv.spell } : d.mv; toast('🍺 ' + d.text, 3500); } }
        if (!this.board.play(mv)) return false;
        this.spellArm = null; this.board.pickMarks = null; this.board.render();
        this.upd(); this.maybeBot(); return true; } });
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
    this.pockets(); if (g.R.spells) this.spellPanel();
    const hist = g.history();
    if ($('#vMoves')) $('#vMoves').textContent = g.R.fog && !st.over ? T('Moves are hidden in the fog until the game ends.') : hist.map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m).join(' ');
    let msg;
    if (st.over) {
      msg = `<p><b>${st.winner ? (st.winner === 'w' ? T('White wins') : T('Black wins')) : T('Draw')}</b> · ${T(st.reason)}</p>`;
      this.finish(st);
    } else msg = `<p class="muted">${g.turn() === 'w' ? T('White to move') : T('Black to move')}${g.inCheck() ? ' · ' + T('check!') : ''}</p>`;
    $('#vStatus').innerHTML = this.result && this.result.resigned ? `<p><b>${T('You resigned.')}</b></p>` : msg;
  },
  finish(st) {
    if (this.result) return;
    if (this.war) clearTimeout(this.war.timer);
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
    if (uci) {
      let mv = uci.startsWith('swap:') ? uci : uciToMove(uci);
      if (typeof mv === 'object' && g.R.spells) { const sp = this.botSpell(g, mv); if (sp) mv = { ...mv, spell: sp }; }
      if (g.R.drunk && typeof mv === 'object') { const d = this.stumble(g, mv); if (d.stumbled) { mv = d.mv; toast('🍺 ' + d.text.replace(T('Your'), T('The computer\'s')), 3500); } }
      if (!this.board.play(mv) && typeof mv === 'object' && mv.spell) { delete mv.spell; this.board.play(mv); }
    }
    this.upd();
  },
  /* ---------- War: both armies move on their own; you set the battle plan and give three direct orders ---------- */
  STANCES: [['attack', '⚔️ Attack', 'Pieces push forward and look for fights.'], ['defend', '🛡️ Defend', 'Pieces stay close to the king and keep each other protected.'], ['hunt', '🎯 Hunt the king', 'Every piece heads for the enemy king.'], ['centre', '⛰️ Hold the centre', 'Pieces fight for the four centre squares.']],
  renderWar(root) {
    const g = this.game;
    if (!this.war) this.war = { stance: 'attack', enemy: ['attack', 'hunt', 'centre', 'defend'][Math.floor(Math.random() * 4)], speed: 'normal', paused: false, orders: 3, ordering: false, log: [] };
    const W = this.war;
    const seg = (val, opts, set) => h('div', { class: 'seg' }, ...opts.map(([k, l]) => h('button', { class: val === k ? 'on' : '', title: (opts.find(o => o[0] === k)[2] || ''), onclick: () => { set(k); this.warPanel(); } }, T(l))));
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'vTop' }), h('div', { id: 'vBoard' }), h('div', { id: 'vBottom' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('h2', {}, '⚔️ ' + T('War')),
          h('div', { id: 'vStatus' }),
          h('div', { class: 'aplabel' }, T('Your battle plan')), h('div', { id: 'warStance' }),
          h('div', { class: 'aplabel', style: 'margin-top:8px' }, T('Speed')), h('div', { id: 'warSpeed' }),
          h('div', { class: 'row gap wrap', style: 'margin-top:10px' }, h('button', { class: 'btn', id: 'warPause', onclick: () => { W.paused = !W.paused; this.warPanel(); if (!W.paused) this.warTick(); } }), h('button', { class: 'btn primary', id: 'warOrder', onclick: () => { W.ordering = true; this.warPanel(); this.warTick(); } })),
          h('div', { class: 'warlog small', id: 'warLog' })),
        h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn', onclick: () => { clearTimeout(W.timer); this.war = null; this.start(); } }, T('New battle')),
          h('button', { class: 'btn', onclick: () => { clearTimeout(W.timer); this.view = 'setup'; App.go('variants'); } }, T('Change settings')),
          h('button', { class: 'btn', onclick: () => { this.board.flip(); this.pockets(); } }, T('Flip board'))),
        h('details', { class: 'card small' }, h('summary', {}, T('Rules')), h('ul', {}, ...g.R.rules.map(r => h('li', {}, T(r))))))));
    this.board = new VBoard($('#vBoard'), { game: g, orientation: this.me, movable: 'none',
      onUserMove: mv => { if (!W.ordering || g.turn() !== this.me || this.result) return false; if (!this.board.play(mv)) return false; W.orders--; W.ordering = false; this.warLog(this.board.chess.history({ verbose: true }).slice(-1)[0], true); this.board.movable = 'none'; this.upd(); this.warPanel(); clearTimeout(W.timer); W.timer = setTimeout(() => this.warTick(), 500); return true; } });
    this._seg = seg; this.upd(); this.warPanel();
    clearTimeout(W.timer); W.timer = setTimeout(() => this.warTick(), 900);
  },
  warPanel() {
    const W = this.war; if (!W || !$('#warStance')) return;
    $('#warStance').replaceChildren(this._seg(W.stance, this.STANCES, k => W.stance = k));
    $('#warSpeed').replaceChildren(this._seg(W.speed, [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast']], k => W.speed = k));
    const st = this.STANCES.find(x => x[0] === W.stance), en = this.STANCES.find(x => x[0] === W.enemy);
    $('#warPause').textContent = W.paused ? '▶ ' + T('Resume') : '⏸ ' + T('Pause');
    const ob = $('#warOrder'); ob.disabled = !W.orders || W.ordering || !!this.result; ob.textContent = W.ordering ? '⏳ ' + T('Your order is next') : `📯 ${T('Give a direct order')} (${W.orders} ${T('left')})`;
    if (!this.result) $('#vStatus').innerHTML = `<p class="small">${esc(T(st[2]))}</p><p class="small muted">${T('Enemy general')}: <b>${esc(T(en[1]))}</b></p>` + (W.ordering && this.game.turn() === this.me ? `<p class="good"><b>${T('Your order: move any of your pieces.')}</b></p>` : '');
  },
  warLog(m, order) {
    const W = this.war; if (!m || !$('#warLog')) return;
    const N = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }, mine = m.color === this.me;
    const who = (mine ? T('Your') : T('Enemy')) + ' ' + T(N[m.piece]);
    const txt = m.captured ? `${who} ${T('captures the')} ${T(N[m.captured])} ${T('on')} ${m.to}!` : `${who} ${T('moves to')} ${m.to}`;
    W.log.unshift(`<div class="${mine ? 'good' : ''}${m.captured ? ' cap' : ''}">${order ? '📯 ' : ''}${esc(txt)}</div>`); W.log = W.log.slice(0, 8);
    $('#warLog').innerHTML = W.log.join('');
  },
  warTick() {
    const W = this.war, g = this.game; if (!W || this.game !== g || App.page !== 'variants' || this.result) return;
    clearTimeout(W.timer);
    if (g.isGameOver()) { this.upd(); return; }
    if (W.paused) return;
    const side = g.turn();
    if (side === this.me && W.ordering) { this.board.movable = this.me; this.warPanel(); return; }
    // the enemy general changes plan now and then
    if (side !== this.me && Math.random() < 0.06) W.enemy = this.STANCES[Math.floor(Math.random() * 4)][0];
    const mv = this.general(g, side === this.me ? W.stance : W.enemy, side === this.me ? 3 : [0, 7, 4, 2, 1][this.level || 2]);
    if (mv) { const m = this.board.play(mv); this.warLog(m); }
    this.upd(); this.warPanel();
    W.timer = setTimeout(() => this.warTick(), { slow: 1400, normal: 800, fast: 330 }[W.speed]);
  },
  // a simple general: material, safety and the battle plan, plus a little chance
  general(g, stance, noise) {
    const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 50 }, me = g.turn(), opp = me === 'w' ? 'b' : 'w', fwd = me === 'w' ? 1 : -1;
    const idx = VChess.sqIdx, dist = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 3) - (b >> 3)));
    let best = null, bestS = -1e9;
    for (const m of g.moves({ verbose: true })) {
      let sc = 0; const from = idx(m.from), to = idx(m.to);
      if (m.captured === 'k') return m;
      if (m.captured) sc += V[m.captured] * (stance === 'defend' ? 9 : 12);
      const myK0 = g.kingSq(me), enK = g.kingSq(opp);
      g.move(m);
      const myK = g.kingSq(me);
      { const k = g._keys[g._keys.length - 1]; let n = 0; for (const x of g._keys) if (x === k) n++; if (n > 1) sc -= 25 * (n - 1); }
      if (myK >= 0 && g.attacked(myK, opp)) sc -= 400;
      if (enK >= 0 && g.attacked(enK, me)) sc += stance === 'hunt' ? 40 : 18;
      if (g.attacked(to, opp)) sc -= V[m.piece] * (g.attacked(to, me) ? 4 : 9);
      // pieces left hanging elsewhere
      for (let i = 0; i < 64; i++) { const p = g.board[i]; if (!p || i === to || (p === p.toUpperCase() ? 'w' : 'b') !== me) continue; const t = p.toLowerCase(); if (t !== 'k' && g.attacked(i, opp) && !g.attacked(i, me)) sc -= V[t] * 2; }
      g.undo();
      const adv = ((to >> 3) - (from >> 3)) * fwd;
      if (stance === 'attack') sc += adv * (m.piece === 'k' ? -3 : 2.5);
      if (stance === 'defend' && myK0 >= 0) sc += (dist(from, myK0) - dist(to, myK0)) * 3 - Math.max(0, adv) * 1.5;
      if (stance === 'hunt' && enK >= 0) sc += (dist(from, enK) - dist(to, enK)) * 4;
      if (stance === 'centre') sc += ([27, 28, 35, 36].includes(to) ? 7 : [18, 19, 20, 21, 26, 29, 34, 37, 42, 43, 44, 45].includes(to) ? 3 : 0) - ([27, 28, 35, 36].includes(from) ? 5 : 0);
      if (m.piece === 'k' && !m.captured) sc -= 4;
      sc += Math.random() * (2 + noise * 2);
      if (sc > bestS) { bestS = sc; best = m; }
    }
    return best ? { from: best.from, to: best.to, promotion: best.promotion } : null;
  },
  /* ---------- Drunk chess: a 1 in 3 chance the piece lands on another square it can reach ---------- */
  stumble(g, mv) {
    if (!g.R.drunk || typeof mv !== 'object' || !mv.from || Math.random() >= 1 / 3) return { mv, stumbled: false };
    const p = g.get(mv.from); if (!p || p.type === 'k') return { mv, stumbled: false };
    const all = g.moves({ square: mv.from, verbose: true }).filter(m => m.to !== mv.to && !m.castle);
    if (!all.length) return { mv, stumbled: false };
    const dist = m => Math.max(Math.abs(m.to.charCodeAt(0) - mv.to.charCodeAt(0)), Math.abs(+m.to[1] - +mv.to[1]));
    const near = all.filter(m => dist(m) <= 1), pool = near.length ? near : all;
    const m = pool[Math.floor(Math.random() * pool.length)];
    const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
    return { mv: { from: m.from, to: m.to, promotion: m.promotion || mv.promotion }, stumbled: true, spell: !!mv.spell, text: `${T('Your')} ${T(names[p.type])} ${T('stumbled to')} ${m.to} ${T('instead of')} ${mv.to}!` };
  },
  /* ---------- Spell chess ---------- */
  spellPanel() {
    const box = $('#vSpells'); if (!box) return;
    const g = this.game, bot = this.mode === 'bot', side = bot ? this.me : g.turn(), left = (g.spellsLeft || {})[side] || '';
    const A = this.spellArm, myTurn = g.turn() === side && !this.result && !this.thinking;
    const btn = (k, type, icon, name) => h('button', { class: 'btn tiny' + (A && A.type === type ? ' primary' : ''), disabled: !left.includes(k) || !myTurn, title: T(name), onclick: () => this.armSpell(type) }, icon + ' ' + T(name) + (left.includes(k) ? '' : ' ✓'));
    const opp = side === 'w' ? 'b' : 'w', oleft = (g.spellsLeft || {})[opp] || '';
    box.replaceChildren(h('div', { class: 'small muted' }, (bot ? T('Your spells') : (side === 'w' ? T('White\'s spells') : T('Black\'s spells'))) + ` · ${T('opponent has')}: ${['f', 's', 'x'].filter(k => oleft.includes(k)).map(k => ({ f: '❄️', s: '🛡️', x: '🔄' })[k]).join(' ') || T('none')}`),
      h('div', { class: 'row gap wrap' }, btn('f', 'freeze', '❄️', 'Freeze'), btn('s', 'shield', '🛡️', 'Shield'), btn('x', 'swap', '🔄', 'Swap')),
      A ? h('p', { class: 'small' }, h('b', {}, this.spellHint()), ' ', h('button', { class: 'link', onclick: () => { this.spellArm = null; this.board.pickMarks = null; this.board.render(); this.spellPanel(); } }, T('cancel'))) : '');
  },
  spellHint() {
    const A = this.spellArm; if (!A) return '';
    if (A.type === 'freeze') return A.waiting ? T('Tap the centre of the 3×3 area to freeze.') : `❄️ ${T('Freeze ready on')} ${A.sq}: ${T('now make your move, the spell is cast with it.')}`;
    if (A.type === 'shield') return A.waiting ? T('Tap one of your pieces (not the king) to shield.') : `🛡️ ${T('Shield ready on')} ${A.sq}: ${T('now make your move, the spell is cast with it.')}`;
    return A.a ? `🔄 ${T('Now tap the piece to swap with')} ${A.a}.` : T('Tap the first of your two pieces to swap.');
  },
  armSpell(type) { this.spellArm = { type, waiting: true }; this.board.pickMarks = null; this.board.selected = null; this.board.render(); this.spellPanel(); },
  spellPick(sq) {
    const A = this.spellArm, g = this.game; if (!A) return;
    const side = this.mode === 'bot' ? this.me : g.turn(), p = g.get(sq);
    if (A.type === 'freeze') {
      A.sq = sq; A.waiting = false; const m = {}; const f = sq.charCodeAt(0), r = +sq[1];
      for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) { const ff = f + df, rr = r + dr; if (ff >= 97 && ff <= 104 && rr >= 1 && rr <= 8) m[String.fromCharCode(ff) + rr] = 'pickarea'; }
      this.board.pickMarks = m;
    } else if (A.type === 'shield') {
      if (!p || p.color !== side || p.type === 'k') return toast(T('Pick one of your own pieces, not the king.'));
      A.sq = sq; A.waiting = false; this.board.pickMarks = { [sq]: 'pickarea' };
    } else {
      if (!p || p.color !== side) return toast(T('Pick one of your own pieces.'));
      if (!A.a) { A.a = sq; this.board.pickMarks = { [sq]: 'pickarea' }; }
      else {
        const mv = { from: A.a, to: sq, swap: true };
        this.spellArm = null; this.board.pickMarks = null;
        if (!this.board.play(mv)) { toast(T('That swap is not allowed (same kind of piece, a frozen piece, a pawn on the first or last rank, or it leaves your king in check).'), 4500); this.board.render(); this.spellPanel(); return; }
        this.upd(); this.maybeBot(); return;
      }
    }
    this.board.render(); this.spellPanel();
  },
  // the computer's spells: shield a valuable piece that is attacked, freeze the piece that attacks
  botSpell(g, mv) {
    const me = g.turn(), left = (g.spellsLeft || {})[me] || ''; if (!left.replace('x', '') || g.history().length < 8 || Math.random() < 0.5) return null;
    const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, opp = me === 'w' ? 'b' : 'w';
    const c = new VChess(g.variant, g.fen()); let after; try { c.move(mv); after = c; } catch (e) { return null; }
    // after my move, which of my pieces can the opponent win?
    const threats = after.moves({ verbose: true }).filter(m => m.captured && V[m.captured] >= 3 && V[m.captured] > V[m.piece]);
    if (!threats.length) return null;
    const t = threats.sort((a, b) => V[b.captured] - V[a.captured])[0];
    if (left.includes('s')) { const sq = t.to === mv.to ? mv.from : t.to; return { type: 'shield', sq }; }
    if (left.includes('f')) return { type: 'freeze', sq: t.from };
    return null;
  },
  elemLegend(small) {
    const I = VChess.ELEM_ICON, N = { l: 'Lightning', w: 'Water', f: 'Fire', a: 'Air', e: 'Earth' };
    return h('div', { class: 'elemlegend' + (small ? ' small' : '') }, ...VChess.ELEM.split('').flatMap((e, i) => [h('span', { class: 'el-chip el-' + e, title: T(N[e]) }, I[e] + (small ? '' : ' ' + T(N[e]))), h('span', { class: 'muted' }, '▶')]), h('span', { class: 'el-chip el-l' }, I.l), small ? '' : h('div', { class: 'small muted' }, T('Each element captures the next one; the next one can never capture it back.')));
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
