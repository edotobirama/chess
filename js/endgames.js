/* Endgame trainer: essential theoretical positions vs perfect (tablebase) defence */
'use strict';
const Endgames = {
  cur: null, board: null, myMoves: 0, busy: false, promoted: false,
  render(root, args = {}) {
    this.sync();
    if (args.id) this.cur = ENDGAMES.find(e => e.id === args.id);
    if (!this.cur) return this.renderList(root);
    this.renderTrainer(root);
  },
  // lessons in the endgame course that are not yet in the practice list become practice positions too
  sync() {
    if (this._synced || !window.EGCOURSE) return; this._synced = true;
    for (const ch of EGCOURSE) for (const l of ch.lessons) if (!ENDGAMES.find(e => e.id === l.id)) ENDGAMES.push({ id: l.id, level: l.level || 2, title: l.title, fen: l.fen, goal: l.goal, concept: l.concept, hint: l.hint });
  },
  renderList(root) {
    this.sync();
    const E = Store.data.endgames;
    const tile = e => {
      const s = E[e.id] || {};
      return h('div', { class: 'eg ' + (s.solved ? 'done' : '') },
        h('div', { class: 'mini', html: miniBoard(e.fen), onclick: () => App.go('endgames', { id: e.id }) }),
        h('div', {}, h('b', {}, T(e.title)), h('div', { class: 'small muted' }, (e.goal === 'win' ? T('Win it') : T('Hold the draw')) + (s.solved ? ` · ✓ ×${s.solved}` : s.tries ? ` · ${s.tries} ${T('tries')}` : '')),
          h('div', { class: 'row gap', style: 'margin-top:6px' },
            LessonLib.egLesson(e.id) ? h('button', { class: 'btn tiny', onclick: ev => { ev.stopPropagation(); if (Curriculum.lockedEntry('eg-' + e.id) && !Premium.gate('lessons')) return; Lessons.ready(() => { Lessons.open(LessonLib.endgame(e)); Lessons.lesson.key = 'eg-' + e.id; Lessons.playing = true; App.go('lessons', { view: 'player' }); }); } }, '▶ ' + T('Lesson')) : '',
            h('button', { class: 'btn tiny primary', onclick: () => App.go('endgames', { id: e.id }) }, '♟ ' + T('Practice')))));
    };
    root.append(h('div', { class: 'card' },
      h('h2', {}, T('Endgame course')),
      h('p', {}, T('Chapter by chapter: watch the narrated lesson (the rules to remember, then the technique move by move), then practise the position against '), h('b', {}, T('perfect defence')),
        T(' from the Lichess 7-piece tablebase. You only pass if your technique is really correct.')),
      h('p', { class: 'small muted' }, T('More practice: Tactics → Theme → Endgame / Rook endgame / Pawn endgame.'))));
    for (const ch of (window.EGCOURSE || [])) {
      root.append(h('div', { class: 'card' }, h('h3', {}, T(ch.title)), h('p', { class: 'small muted' }, T(ch.intro)),
        h('div', { class: 'grid3' }, ...ch.lessons.map(l => ENDGAMES.find(e => e.id === l.id)).filter(Boolean).map(tile))));
    }
    const inCourse = new Set((window.EGCOURSE || []).flatMap(c => c.lessons.map(l => l.id)));
    const rest = ENDGAMES.filter(e => !inCourse.has(e.id));
    if (rest.length) root.append(h('div', { class: 'card' }, h('h3', {}, T('6. Practical endings from real games')), h('p', { class: 'small muted' }, T('Real positions to convert against perfect defence: rook and pawn endings where technique decides.')),
      h('div', { class: 'grid3' }, ...rest.map(tile))));
  },
  renderTrainer(root) {
    const e = this.cur;
    const side = e.fen.split(' ')[1];
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'eBoard' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('h2', {}, e.title), h('button', { class: 'link', onclick: () => { this.cur = null; App.go('endgames'); } }, '← all')),
          h('div', { class: 'tomove ' + (side === 'w' ? 'white' : 'black') }, `${side === 'w' ? 'White' : 'Black'} to play and ${e.goal === 'win' ? 'WIN' : 'DRAW'}`),
          h('p', { class: 'note' }, e.concept),
          h('div', { id: 'eStatus' })),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => { $('#eStatus').innerHTML = '<p>💡 ' + esc(e.hint) + '</p>'; } }, 'Hint'),
          h('button', { class: 'btn', onclick: () => this.takeback() }, 'Take back'),
          h('button', { class: 'btn', onclick: () => this.reset() }, 'Restart'),
          h('button', { class: 'btn', onclick: () => this.bestMove() }, 'Show best move')))));
    this.side = side;
    this.board = new Board($('#eBoard'), { orientation: side, movable: side, onUserMove: mv => { this.userMove(mv); return true; } });
    this.reset();
  },
  reset() {
    this.board.setFen(this.cur.fen); this.myMoves = 0; this.promoted = false; this.over = false; this.slips = 0;
    const E = Store.data.endgames; (E[this.cur.id] ||= {}).tries = (E[this.cur.id].tries || 0) + 1; Store.save();
    $('#eStatus').innerHTML = '<p class="muted">Your move.</p>';
  },
  takeback() {
    if (this.busy) return;
    const hist = this.board.chess.history();
    if (hist.length < 1) return;
    this.board.undo(); if (this.board.chess.turn() !== this.side) this.board.undo();
    this.myMoves = Math.max(0, this.myMoves - 1); this.over = false;
    $('#eStatus').innerHTML = '<p class="muted">Taken back. Your move.</p>';
  },
  async bestMove() {
    const tb = await TB.probe(this.board.fen());
    let u = tb && tb.moves && tb.moves[0] && tb.moves[0].uci;
    if (!u) { const r = await Engine.analyse(this.board.fen(), { depth: 18 }); u = r && r.best; }
    if (u) this.board.setArrows([uciToMove(u)]);
  },
  status(tb) { // category from side-to-move view -> our view
    if (!tb) return null;
    const c = tb.category; const ourTurn = this.board.chess.turn() === this.side;
    const flip = { win: 'loss', loss: 'win', 'cursed-win': 'blessed-loss', 'blessed-loss': 'cursed-win', draw: 'draw', 'maybe-win': 'maybe-loss', 'maybe-loss': 'maybe-win', unknown: 'unknown' };
    return ourTurn ? c : flip[c];
  },
  async userMove(mv) {
    if (this.busy || this.over) return;
    const before = this.board.fen();
    const m = this.board.play(mv); if (!m) return;
    if (m.promotion) this.promoted = true;
    this.myMoves++; this.busy = true;
    try {
      if (this.checkEnd()) return;
      const fen = this.board.fen();
      const tb = await TB.probe(fen);
      const goal = this.cur.goal;
      let st = this.status(tb);
      if (!tb) { // engine fallback (more than 7 pieces, or offline)
        const r = await Engine.analyse(fen, { depth: 16 });
        const ours = r ? -r.score : 0;
        st = ours > 250 ? 'win' : ours < -250 ? 'loss' : 'draw';
      }
      const ok = goal === 'win' ? st === 'win' : (st === 'draw' || st === 'win' || st === 'blessed-loss' || st === 'cursed-win');
      if (!ok) {
        Sound.bad();
        const tb0 = await TB.probe(before);
        const best = tb0 && tb0.moves && tb0.moves[0] ? tb0.moves[0].san : null;
        $('#eStatus').innerHTML = `<p class="bad">✗ ${m.san} ${goal === 'win' ? 'lets the win slip (it is a ' + st + ' now)' : 'loses'}.${best ? ' Correct was <b>' + best + '</b>.' : ''} Press "Take back" and try again.</p>`;
        this.over = true; this.slips = (this.slips || 0) + 1; return;
      }
      if (goal === 'win' && this.promoted && st === 'win') return this.success('Pawn promoted and the win is secure. Converted!');
      if (goal === 'draw' && this.myMoves >= 25) return this.success('You held for 25 moves with perfect defence against you. Drawn!');
      // opponent reply
      let reply;
      if (tb && tb.moves && tb.moves.length) {
        // tablebase moves are sorted best-first for the side to move
        reply = tb.moves[0].uci;
      } else { const r = await Engine.analyse(fen, { depth: 16 }); reply = r && r.best; }
      await new Promise(r => setTimeout(r, 300));
      if (reply) this.board.play(uciToMove(reply));
      if (this.checkEnd()) return;
      $('#eStatus').innerHTML = `<p class="good">✓ ${m.san}: still ${goal === 'win' ? 'winning' : 'holding'}. ${goal === 'win' && tb && tb.dtm ? '(mate in about ' + Math.ceil(Math.abs(tb.dtm) / 2) + ')' : ''}</p>`;
    } finally { this.busy = false; }
  },
  checkEnd() {
    const c = this.board.chess, goal = this.cur.goal;
    if (c.isCheckmate()) {
      const weWon = c.turn() !== this.side;
      if (weWon) return this.success('Checkmate!'), true;
      $('#eStatus').innerHTML = '<p class="bad">You got mated. Take back and try again.</p>'; this.over = true; return true;
    }
    if (c.isDraw() || c.isStalemate()) {
      if (goal === 'draw') return this.success('Draw secured (' + (c.isStalemate() ? 'stalemate' : c.isInsufficientMaterial() ? 'insufficient material' : 'repetition / 50-move rule') + ').'), true;
      $('#eStatus').innerHTML = '<p class="bad">It ended in a draw' + (c.isStalemate() ? ' (STALEMATE!)' : '') + ', but you needed a win. Take back and try again.</p>'; this.over = true; return true;
    }
    return false;
  },
  success(msg) {
    this.over = true; Sound.good();
    const E = Store.data.endgames, s = E[this.cur.id] ||= {};
    s.solved = (s.solved || 0) + 1; s.last = Date.now();
    s.card = SRS.review(s.card, true, this.slips ? 2 : 3);
    Store.logActivity('endgames'); Store.save();
    $('#eStatus').innerHTML = `<p class="good">🏆 ${msg} ${T('Next review in')} ${SRS.days(s.card)} ${T('days')}.</p>`;
    $('#eStatus').append(Queue.continueButton());
  }
};
function miniBoard(fen, orient) {
  // orient 'b': seen from Black's side
  const sq = [];
  fen.split(' ')[0].split('/').forEach((r, ri) => {
    let fi = 0;
    for (const ch of r) {
      if (/\d/.test(ch)) { for (let k = 0; k < +ch; k++) { sq.push(`<i class="${(ri + fi) % 2 ? 'd' : 'l'}"></i>`); fi++; } }
      else { const c = ch === ch.toUpperCase() ? 'w' : 'b'; sq.push(`<i class="${(ri + fi) % 2 ? 'd' : 'l'}"><img src="${pieceSrc(c, ch)}"></i>`); fi++; }
    }
  });
  return '<div class="mb">' + (orient === 'b' ? sq.reverse() : sq).join('') + '</div>';
}
