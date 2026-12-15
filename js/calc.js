/* Calculation trainer: blindfold ladder and full-line entry. Trains seeing the whole line before you move. */
'use strict';
const Calc = {
  mode: 'blind', board: null, p: null, step: 0, line: [], fails: 0, timer: null,
  get S() { return Store.data.calc; },
  render(root) {
    const S = this.S;
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'cBoard' }), h('div', { class: 'progress' }, h('div', { id: 'cBar' }))),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('h2', {}, T('Calculation trainer')), h('div', {}, h('span', { class: 'muted small' }, T('Level') + ' '), h('b', { class: 'big' }, S.level))),
          h('div', { class: 'seg' },
            h('button', { class: this.mode === 'blind' ? 'on' : '', onclick: () => { this.mode = 'blind'; App.go('calc'); } }, '🙈 ' + T('Blindfold ladder')),
            h('button', { class: this.mode === 'line' ? 'on' : '', onclick: () => { this.mode = 'line'; App.go('calc'); } }, '🧠 ' + T('Full line'))),
          h('p', { class: 'small' }, this.mode === 'blind'
            ? T('Memorise the position. When the pieces disappear, play the solution on the empty board. The opponent\'s replies are only announced in text. Every solved puzzle moves you up a level: more moves to see and less time to look.')
            : T('Pieces stay visible but the board will NOT move. Enter your whole solution: your moves, with the opponent\'s forced replies added automatically in text. You get feedback only at the end, just like calculating in a real game.')),
          h('div', { id: 'cInfo' }), h('div', { class: 'mono', id: 'cLine' })),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => this.peek() }, '👁 ' + T('Peek (counts as a miss)')),
          h('button', { class: 'btn', onclick: () => this.giveUp() }, T('Show solution')),
          h('button', { class: 'btn primary', onclick: () => this.next() }, T('Next') + ' →')),
        h('div', { class: 'card small muted' }, T('Best level reached') + ': ' + S.best + ' · ' + T('Tip: say the moves out loud, and picture each square\'s colour and which pieces attack it.')))));
    this.board = new Board($('#cBoard'), { onUserMove: mv => { this.userMove(mv); return true; } });
    this.next();
  },
  pick() {
    const L = this.S.level;
    const userMoves = 1 + Math.floor((L - 1) / 3); // L1-3: 1 move, L4-6: 2, L7-9: 3, L10+: 4
    const target = (Track.on() ? 700 : 1300) + L * 70;
    const cand = [];
    for (const p of PUZZLES) { const n = p[2].split(' ').length; if (Math.floor(n / 2) === userMoves && Math.abs(p[3] - target) < 150) cand.push(p); if (cand.length > 300) break; }
    if (!cand.length) for (const p of PUZZLES) if (Math.floor(p[2].split(' ').length / 2) >= userMoves) { cand.push(p); if (cand.length > 50) break; }
    return cand[Math.floor(Math.random() * cand.length)];
  },
  next() {
    clearInterval(this.timer); this.done = false; this.peeked = false;
    const p = this.p = this.pick(); const mv = p[2].split(' ');
    const c = new Chess(p[1]); const first = c.move(uciToMove(mv[0]));
    this.moves = mv; this.step = 1; this.line = []; this.start = c.fen(); this.user = c.turn();
    this.board.flip(this.user); this.board.movable = this.user; this.board.hidePieces = false; this.board.noDots = true;
    this.board.setFen(c.fen(), { from: first.from, to: first.to });
    if (this.mode === 'line') this.board.displayChess = new Chess(c.fen());
    $('#cLine').textContent = '';
    const secs = Math.max(4, 16 - this.S.level);
    const who = this.user === 'w' ? T('White') : T('Black');
    $('#cInfo').innerHTML = `<div class="tomove ${this.user === 'w' ? 'white' : 'black'}">${who} ${T('to move')} · ${Math.floor(mv.length / 2)} ${T('move(s) to find')}</div>`;
    if (this.mode === 'blind') {
      let left = secs; const bar = $('#cBar');
      this.board.movable = 'none';
      this.timer = setInterval(() => {
        if (App.page !== 'calc' || !$('#cInfo')) { clearInterval(this.timer); return; }
        left -= 0.1; if (bar) bar.style.width = (100 * left / secs) + '%';
        if (left <= 0) { clearInterval(this.timer); this.board.hidePieces = true; this.board.movable = this.user; this.board.render(); $('#cInfo').append(h('p', { class: 'calc' }, T('Pieces hidden. Play your move!'))); }
      }, 100);
    } else { const bar = $('#cBar'); if (bar) bar.style.width = '0'; }
  },
  userMove(mv) {
    if (this.done) return;
    const c = this.board.chess; let m; try { m = new Chess(c.fen()).move(mv); } catch (e) { return; }
    const exp = this.moves[this.step];
    const ok = moveToUci(mv) === exp || (mv.from + mv.to === exp.slice(0, 4) && !exp[4]) || (() => { const t = new Chess(c.fen()); t.move(mv); return t.isCheckmate(); })();
    this.line.push({ san: m.san, ok });
    // apply move internally without revealing the position
    const keepDisp = this.mode === 'line' ? this.board.displayChess : null;
    c.move(mv); this.board.lastMove = this.mode === 'line' ? null : { from: m.from, to: m.to }; this.step++;
    if (this.mode === 'blind' && !ok) return this.finish(false);
    let reply = '';
    if (this.step < this.moves.length) { const r = c.move(uciToMove(this.moves[this.step])); reply = r.san; this.step++; this.line.push({ san: r.san, opp: true }); }
    this.board.displayChess = keepDisp; this.board.selected = null; this.board.render();
    $('#cLine').textContent = this.line.map(x => (x.opp ? '…' : '') + x.san).join('  ');
    if (reply && this.mode === 'blind') $('#cInfo').append(h('p', {}, T('Opponent replies') + ': ', h('b', {}, reply)));
    if (this.step >= this.moves.length || (this.mode === 'line' && !ok && false)) return this.finish(this.line.filter(x => !x.opp).every(x => x.ok));
  },
  finish(ok) {
    this.done = true; clearInterval(this.timer);
    const S = this.S;
    if (ok && !this.peeked) { S.level++; S.best = Math.max(S.best, S.level); this.fails = 0; Sound.good(); }
    else { this.fails++; Sound.bad(); if (this.fails >= 2) { S.level = Math.max(1, S.level - 1); this.fails = 0; } }
    S.solved = (S.solved || 0) + (ok ? 1 : 0);
    Store.logActivity('calc'); Store.save();
    this.board.hidePieces = false; this.board.displayChess = null; this.board.setFen(this.start);
    this.showSolution(ok);
  },
  showSolution(ok) {
    const c = new Chess(this.start); const sol = [];
    for (let i = 1; i < this.moves.length; i++) sol.push(c.move(uciToMove(this.moves[i])).san);
    $('#cInfo').append(h('p', { class: ok ? 'good' : 'bad' }, ok ? '✓ ' + T('Correct! Level up.') : '✗ ' + T('Not this time.'), ' ', T('Solution') + ': ', h('b', { class: 'notr' }, sol.join(' '))),
      h('a', { href: 'https://lichess.org/training/' + this.p[0], target: '_blank', rel: 'noopener', class: 'small' }, T('open on Lichess')));
    const c2 = new Chess(this.start); const arr = []; const m = c2.move(uciToMove(this.moves[1])); arr.push({ from: m.from, to: m.to });
    this.board.setArrows(arr);
  },
  peek() { if (this.done) return; this.peeked = true; this.board.hidePieces = false; this.board.render(); setTimeout(() => { if (!this.done && this.mode === 'blind') { this.board.hidePieces = true; this.board.render(); } }, 1500); },
  giveUp() { if (this.done) return; this.finish(false); }
};
window.Calc = Calc;
