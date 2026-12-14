/* Guess the move: play through master games as one side and predict each move. Stockfish scores your guesses. */
'use strict';
const Guess = {
  g: null, side: 'w', ply: 0, board: null, score: 0, max: 0, log: [], busy: false, filter: '',
  render(root, args = {}) {
    if (args.game) this.start(args.game, args.side || 'w');
    if (!this.g) return this.renderList(root);
    this.renderGame(root);
  },
  renderList(root) {
    const G = Store.data.guess;
    const games = MASTERS.filter(x => !this.filter || (x.w + x.b + x.op + x.ev).toLowerCase().includes(this.filter.toLowerCase()));
    root.append(h('div', { class: 'card hero' }, h('h2', {}, '🔮 ' + T('Guess the move')),
      h('p', {}, T('The best way to absorb strategy: play through master games as if you were the master. Before each move, decide what you would play. Stockfish scores your guess against the master\'s move. Think about plans, not just tactics.')),
      h('div', { class: 'row gap wrap' }, h('input', { placeholder: T('Search player, opening, event…'), value: this.filter, oninput: e => { this.filter = e.target.value; clearTimeout(this._f); this._f = setTimeout(() => App.go('guess'), 300); } }),
        h('button', { class: 'btn primary', onclick: () => { const x = games[Math.floor(Math.random() * games.length)]; this.start(x, Math.random() < .5 ? 'w' : 'b'); App.go('guess'); } }, '🎲 ' + T('Random game')))),
      h('div', { class: 'card' }, h('table', { class: 'tbl' }, h('tr', {}, ...['', T('White'), T('Black'), T('Opening'), T('Event'), T('Your score'), ''].map(x => h('th', {}, x))),
        ...games.slice(0, 200).map(x => {
          const r = G[x.id];
          return h('tr', {}, h('td', {}, x.cap ? '📘' : ''), h('td', {}, `${x.w} ${x.we ? '(' + x.we + ')' : ''}`), h('td', {}, `${x.b} ${x.be ? '(' + x.be + ')' : ''}`), h('td', { class: 'small' }, x.op || ''),
            h('td', { class: 'small muted' }, `${x.ev || ''} ${x.dt || ''}`), h('td', {}, r ? r.pct + '%' : ''),
            h('td', {}, x.hero ? h('button', { class: 'link', onclick: () => { this.start(x, x.hero); App.go('guess'); } }, T('play as Capablanca')) : h('span', {}, h('button', { class: 'link', onclick: () => { this.start(x, x.res === '0-1' ? 'b' : 'w'); App.go('guess'); } }, T('play as winner')), ' ', h('button', { class: 'link small', onclick: () => { this.start(x, x.res === '0-1' ? 'w' : 'b'); App.go('guess'); } }, T('as loser')))));
        }))));
  },
  start(g, side) { this.g = g; this.side = side; this.moves = g.m.split(' '); this.ply = 0; this.score = 0; this.max = 0; this.log = []; this.done = false; },
  renderGame(root) {
    const g = this.g;
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'gsBoard' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('h2', { class: 'notr' }, `${g.w} – ${g.b}`), h('button', { class: 'link', onclick: () => { this.g = null; App.go('guess'); } }, '← ' + T('games'))),
          h('div', { class: 'small muted' }, `${g.ev || ''} ${g.dt || ''} · ${g.op || ''} · ${g.res}`),
          h('div', { class: 'tomove ' + (this.side === 'w' ? 'white' : 'black') }, T('You are') + ' ' + (this.side === 'w' ? g.w : g.b)),
          h('div', { class: 'stats' }, stat(T('Score'), h('span', { id: 'gsScore' }, '0')), stat(T('Moves guessed'), h('span', { id: 'gsN' }, '0')), stat(T('Match rate'), h('span', { id: 'gsPct' }, '–'))),
          h('div', { id: 'gsMsg' }), h('div', { class: 'mono small', id: 'gsMoves' })),
        h('div', { class: 'row gap' }, h('button', { class: 'btn', onclick: () => this.skip() }, T('Skip to next position')), h('button', { class: 'btn', onclick: () => App.go('play', { fen: this.board.fen(), orientation: this.side }) }, T('Analyse here'))),
        h('div', { class: 'card small muted' }, T('Scoring: master\'s move = 3 points; a move as good as it (within 0.3) = 2; playable (within 0.8) = 1. The first 6 moves are played automatically.')))));
    this.board = new Board($('#gsBoard'), { orientation: this.side, movable: this.side, onUserMove: mv => { this.guess(mv); return true; } });
    this.board.setFen(new Chess().fen());
    // auto-play the opening
    const c = this.board.chess; while (this.ply < 12 && this.ply < this.moves.length) { c.move(this.moves[this.ply]); this.ply++; }
    this.board.setFen(c.fen()); this.advance();
  },
  myTurn() { return (this.ply % 2 === 0) === (this.side === 'w'); },
  advance() {
    $('#gsMoves').textContent = this.moves.slice(0, this.ply).map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + m).join(' ');
    if (this.ply >= this.moves.length) return this.finish();
    if (!this.myTurn()) {
      setTimeout(() => { if (App.page !== 'guess') return; const m = this.board.play(this.moves[this.ply]); this.ply++; this.advance(); }, 500);
      return;
    }
    this.board.movable = this.side;
  },
  async guess(mv) {
    if (this.busy || this.done || !this.myTurn()) return;
    const fen = this.board.fen(); const c = new Chess(fen);
    let m; try { m = c.move(mv); } catch (e) { return; }
    const master = new Chess(fen).move(this.moves[this.ply]);
    this.busy = true; this.board.movable = 'none';
    let pts = 0, msg = '';
    if (m.san === master.san) { pts = 3; msg = `<p class="good">✓ ${T('Exactly the master\'s move!')} <b>${esc(m.san)}</b> +3</p>`; }
    else {
      $('#gsMsg').innerHTML = `<p class="muted">${T('You chose')} ${esc(m.san)}. ${T('Checking with Stockfish…')}</p>`;
      const a = await Engine.analyse(c.fen(), { depth: 12 });
      const c2 = new Chess(fen); c2.move(master.san);
      const b = await Engine.analyse(c2.fen(), { depth: 12 });
      const yours = a ? -a.score : 0, theirs = b ? -b.score : 0, diff = theirs - yours;
      pts = diff <= 30 ? 2 : diff <= 80 ? 1 : 0;
      msg = `<p class="${pts ? 'good' : 'bad'}">${T('You')}: <b>${esc(m.san)}</b> (${fmtScore(yours)}) · ${T('Master')}: <b>${esc(master.san)}</b> (${fmtScore(theirs)}) → +${pts}</p>`;
      if (diff < -30) msg += `<p class="good small">${T('Stockfish actually prefers your move!')}</p>`;
    }
    this.score += pts; this.max += 3; this.log.push([this.ply, m.san, master.san, pts]);
    $('#gsMsg').innerHTML = msg;
    if (m.san !== master.san) this.board.setArrows([{ from: master.from, to: master.to, color: 'rgba(40,110,220,.8)' }]);
    this.board.play(this.moves[this.ply]); this.ply++;
    $('#gsScore').textContent = this.score; $('#gsN').textContent = this.log.length; $('#gsPct').textContent = Math.round(100 * this.log.filter(x => x[3] === 3).length / this.log.length) + '%';
    this.busy = false; Store.logActivity('guess');
    this.advance();
  },
  skip() { if (this.busy || !this.myTurn()) return; this.board.play(this.moves[this.ply]); this.ply++; this.advance(); },
  finish() {
    if (this.done) return; this.done = true;
    const pct = this.max ? Math.round(100 * this.score / this.max) : 0;
    const G = Store.data.guess; const prev = G[this.g.id];
    G[this.g.id] = { pct: Math.max(pct, prev ? prev.pct : 0), last: Date.now() };
    Store.logActivity('guessGames'); Store.save();
    const lvl = pct >= 80 ? T('grandmaster-like understanding') : pct >= 65 ? T('master level') : pct >= 50 ? T('expert level') : pct >= 35 ? T('club level') : T('keep studying, and it will come');
    $('#gsMsg').innerHTML = `<div class="branchend"><b>${T('Game over')}: ${pct}%</b> (${this.score}/${this.max}) · ${lvl}</div>`;
  }
};
window.Guess = Guess;
