/* Play vs Stockfish (adjustable strength), from the start or from any position */
'use strict';
const Play = {
  board: null, color: 'w', elo: 1900, thinking: false, startFen: null,
  render(root, args = {}) {
    if (args.fen) { this.startFen = args.fen; this.color = args.orientation || 'w'; }
    if (!this.startFen) this.startFen = new Chess().fen();
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'pBoard' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('h2', {}, 'Play & analyse'),
          h('p', { class: 'small muted' }, 'Use this to: play out positions from your games and puzzles, practise converting won endgames, or test opening ideas. For real improvement, play LONG games (15+10 or slower) on chess.com or Lichess, then review them in My games.'),
          h('div', { class: 'row gap wrap' },
            h('label', {}, 'Engine strength ', h('select', { id: 'pElo', onchange: e => this.elo = +e.target.value },
              ...[600, 800, 1000, 1200, 1400, 1600, 1800, 1900, 2000, 2200, 2400, 2700, 3190].map(v => h('option', { value: v, selected: v === this.elo }, v === 3190 ? 'Max' : v < 1320 ? '~' + v : v)))),
            h('label', {}, 'I play ', h('select', { onchange: e => { this.color = e.target.value; this.board.flip(this.color); this.board.movable = this.color; this.maybeEngine(); } },
              h('option', { value: 'w', selected: this.color === 'w' }, 'White'), h('option', { value: 'b', selected: this.color === 'b' }, 'Black')))),
          h('div', { id: 'pStatus' }),
          h('div', { class: 'mono small', id: 'pMoves' })),
        h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn', onclick: () => { this.board.undo(); this.board.undo(); this.upd(); } }, 'Take back'),
          h('button', { class: 'btn', onclick: () => this.evaluate() }, 'Evaluate'),
          h('button', { class: 'btn', onclick: () => { this.startFen = new Chess().fen(); App.go('play'); } }, 'New game'),
          h('button', { class: 'btn', onclick: () => { navigator.clipboard && navigator.clipboard.writeText(this.board.fen()); toast('FEN copied'); } }, 'Copy FEN'),
          h('button', { class: 'btn', onclick: () => { const f = prompt('Paste a FEN'); if (f) { try { new Chess(f); this.startFen = f; App.go('play'); } catch (e) { toast('Invalid FEN'); } } } }, 'Load FEN')))));
    this.board = new Board($('#pBoard'), { fen: this.startFen, orientation: this.color, movable: this.color, onUserMove: mv => { if (this.thinking) return false; this.board.play(mv); this.upd(); this.maybeEngine(); return true; } });
    this.upd(); this.maybeEngine();
  },
  upd() {
    $('#pMoves').textContent = this.board.chess.history().map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + m).join(' ');
    const c = this.board.chess;
    $('#pStatus').innerHTML = c.isCheckmate() ? '<p><b>Checkmate.</b></p>' : c.isDraw() ? '<p><b>Draw.</b></p>' : '';
  },
  async maybeEngine() {
    const c = this.board.chess;
    if (c.isGameOver() || c.turn() === this.color || this.thinking) return;
    this.thinking = true; $('#pStatus').innerHTML = '<p class="muted">Stockfish is thinking…</p>';
    // below 1320 Stockfish's Elo limit stops, so the weakest levels use its Skill Level instead
    const weak = { 600: 0, 800: 2, 1000: 4, 1200: 7 }[this.elo];
    const r = await Engine.analyse(c.fen(), weak != null ? { movetime: 250, skill: weak } : { movetime: 700, elo: this.elo >= 3190 ? null : this.elo });
    this.thinking = false;
    if (r && r.best && App.page === 'play') { this.board.play(uciToMove(r.best)); this.upd(); }
  },
  async evaluate() {
    $('#pStatus').innerHTML = '<p class="muted">Analysing…</p>';
    const fen = this.board.fen(); const r = await Engine.analyse(fen, { depth: 18, multipv: 3 });
    if (!r) return;
    const sgn = fen.split(' ')[1] === 'w' ? 1 : -1;
    const lines = r.lines.map(L => { const c = new Chess(fen); const sans = []; for (const u of L.pv.slice(0, 6)) { try { sans.push(c.move(uciToMove(u)).san); } catch (e) { break; } } return `<b>${fmtScore(sgn * L.cp, L.mate != null ? sgn * L.mate : null)}</b> ${sans.join(' ')}`; });
    $('#pStatus').innerHTML = '<p class="small">' + lines.join('<br>') + '</p>';
    this.board.setArrows(r.best ? [uciToMove(r.best)] : []);
  }
};
