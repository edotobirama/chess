/* Tactics trainer: rated puzzles, theme drills, Woodpecker-style repetition, puzzles from your own games */
'use strict';
const THEME_NAMES = {
  fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discoveredAttack: 'Discovered attack', doubleCheck: 'Double check',
  sacrifice: 'Sacrifice', deflection: 'Deflection', attraction: 'Attraction', clearance: 'Clearance', interference: 'Interference',
  intermezzo: 'In-between move', quietMove: 'Quiet move', defensiveMove: 'Defensive move', zugzwang: 'Zugzwang', xRayAttack: 'X-ray',
  hangingPiece: 'Hanging piece', trappedPiece: 'Trapped piece', capturingDefender: 'Remove the defender', exposedKing: 'Exposed king',
  kingsideAttack: 'Kingside attack', queensideAttack: 'Queenside attack', attackingF2F7: 'Attack f2/f7', advancedPawn: 'Advanced pawn',
  promotion: 'Promotion', underPromotion: 'Underpromotion', backRankMate: 'Back-rank mate', smotheredMate: 'Smothered mate',
  mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', mateIn4: 'Mate in 4', mateIn5: 'Mate in 5+', mate: 'Checkmate',
  anastasiaMate: "Anastasia's mate", arabianMate: 'Arabian mate', bodenMate: "Boden's mate", hookMate: 'Hook mate', doubleBishopMate: 'Double-bishop mate',
  dovetailMate: 'Dovetail mate', operaMate: 'Opera mate', pillsburysMate: "Pillsbury's mate", killBoxMate: 'Kill-box mate', vukovicMate: 'Vukovic mate',
  endgame: 'Endgame', rookEndgame: 'Rook endgame', pawnEndgame: 'Pawn endgame', queenEndgame: 'Queen endgame', bishopEndgame: 'Bishop endgame',
  knightEndgame: 'Knight endgame', queenRookEndgame: 'Queen+rook endgame', opening: 'Opening', middlegame: 'Middlegame',
  crushing: 'Crushing', advantage: 'Advantage', equality: 'Equalize', enPassant: 'En passant', castling: 'Castling'
};
const MOTIF_THEMES = ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'sacrifice', 'deflection', 'attraction', 'clearance', 'interference', 'intermezzo', 'quietMove', 'defensiveMove', 'zugzwang', 'xRayAttack', 'hangingPiece', 'trappedPiece', 'capturingDefender', 'exposedKing', 'kingsideAttack', 'attackingF2F7', 'advancedPawn', 'promotion', 'backRankMate', 'smotheredMate', 'mateIn2', 'mateIn3', 'mateIn4', 'endgame', 'rookEndgame', 'pawnEndgame', 'queenEndgame', 'equality'];

const Tactics = {
  board: null, p: null, step: 0, mode: 'rated', theme: '', failed: false, start: 0, hintUsed: false,
  byId: null,
  index() { if (!this.byId) { this.byId = {}; PUZZLES.forEach((p, i) => this.byId[p[0]] = i); } },
  dueRepeats() {
    const TS = Store.data.tactics;
    return Object.entries(TS.srs).filter(([id, c]) => SRS.isDue(c)).map(([id]) => id);
  },
  dueMine() { return Premium.locked('mine') ? [] : Store.data.games.myPuzzles.filter(p => SRS.isDue(p.card)); },
  pick() {
    const TS = Store.data.tactics; this.index();
    if (window.Gate) Gate.guestPuzzle();
    if (this.forced) { const f = this.forced; this.forced = null; return f; }
    if (this.mode === 'repeat') {
      const due = this.dueRepeats();
      if (!due.length) return null;
      // puzzles still loading in the background are skipped for now (never deleted)
      const have = due.filter(id => this.byId[id] != null);
      if (!have.length) { if (PUZZLES._full) due.forEach(id => delete TS.srs[id]); return null; }
      const id = have[Math.floor(Math.random() * have.length)];
      return PUZZLES[this.byId[id]];
    }
    if (this.mode === 'mine') {
      const due = this.dueMine(); if (!due.length) return null;
      const mp = due[0];
      return ['mine:' + mp.id, mp.fen, mp.best, 0, 'fromMyGame', mp];
    }
    const target = TS.rating + (this.mode === 'stretch' ? 250 : 0);
    let pool = PUZZLES;
    if (this.mode === 'theme' && this.theme) pool = PUZZLES.filter(p => (' ' + p[4] + ' ').includes(' ' + this.theme + ' '));
    // binary search the rating-sorted list, then look in a window
    for (let width = 75; width < 3000; width *= 2) {
      const cand = [];
      for (const p of pool) { if (Math.abs(p[3] - target) <= width && !TS.seen[p[0]]) cand.push(p); if (cand.length > 400) break; }
      if (cand.length) return cand[Math.floor(Math.random() * cand.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  },
  render(root) {
    const TS = Store.data.tactics;
    if (this.mode === 'mine' && !Premium.gate('mine')) this.mode = 'rated';
    const themeOpts = MOTIF_THEMES.map(t => h('option', { value: t, selected: this.theme === t }, THEME_NAMES[t] || t));
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'tBoard' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('h2', {}, 'Tactics'), h('div', { class: 'big' }, h('span', { class: 'muted small' }, 'Puzzle rating '), h('b', { id: 'tRating' }, Math.round(TS.rating)))),
          h('div', { class: 'seg', id: 'tModes' },
            ...[['rated', 'Rated'], ['stretch', 'Stretch +250'], ['theme', 'Theme'], ['repeat', `Repeat (${this.dueRepeats().length})`], ['mine', Premium.locked('mine') ? 'My games' + Premium.lock('mine') : `My games (${this.dueMine().length})`]]
              .map(([m, l]) => h('button', { class: this.mode === m ? 'on' : '', onclick: () => { this.mode = m; App.go('tactics'); } }, l))),
          this.mode === 'theme' ? h('select', { onchange: e => { this.theme = e.target.value; this.next(); } }, h('option', { value: '' }, 'Choose a theme'), ...themeOpts) : '',
          h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: Store.data.settings.calcMode, onchange: e => { Store.data.settings.calcMode = e.target.checked; Store.save(); this.load(this.p); } }),
            ' Calculation mode: the opponent\'s last move is given in text only; picture it in your head.')),
        h('div', { class: 'card', id: 'tInfo' }),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => this.hint() }, 'Hint'),
          h('button', { class: 'btn', onclick: () => this.showSolution() }, 'Solution'),
          h('button', { class: 'btn', onclick: () => this.analyse() }, 'Analyse'),
          h('button', { class: 'btn primary', onclick: () => this.next() }, 'Next →')),
        h('div', { class: 'card small muted' }, h('b', {}, 'How to train: '),
          'Before you move, name every check, capture and threat for BOTH sides (CCT). Picture the whole line to the end. Any puzzle you miss comes back in Repeat on a spaced schedule (1, 3, 7, 16... days). That is the Woodpecker method: the same puzzles again and again until the patterns stick.')
      )));
    this.board = new Board($('#tBoard'), { onUserMove: mv => this.userMove(mv) });
    this.next();
  },
  next() {
    const p = this.pick();
    if (!p) { $('#tInfo').innerHTML = '<p>' + T('Nothing due here right now. Switch to Rated mode, or come back tomorrow.') + '</p>'; $('#tInfo').append(Queue.continueButton()); this.board.setFen(new Chess().fen()); this.board.movable = 'none'; return; }
    this.load(p);
  },
  load(p) {
    if (!p) return;
    this.p = p; this.step = 0; this.failed = false; this.hintUsed = false; this.done = false;
    const moves = p[2].split(' ');
    this.moves = moves;
    const c = new Chess(p[1]);
    const mine = p[0].startsWith('mine:');
    let lastSan = '';
    if (!mine) { const m = c.move(uciToMove(moves[0])); lastSan = m.san; this.step = 1; }
    this.userColor = c.turn();
    this.board.flip(this.userColor);
    this.board.movable = this.userColor;
    const calc = Store.data.settings.calcMode && !mine;
    if (calc) { this.board.setFen(p[1]); }
    else if (!mine) {
      this.board.setFen(p[1]);
      setTimeout(() => { if (this.p === p) { this.board.play(uciToMove(moves[0])); } }, 450);
    } else this.board.setFen(p[1]);
    if (calc) { this.board.chess.move(uciToMove(moves[0])); this.board.displayChess = new Chess(p[1]); this.board.render(); }
    this.start = Date.now();
    const info = $('#tInfo');
    info.innerHTML = '';
    info.append(
      h('div', { class: 'tomove ' + (this.userColor === 'w' ? 'white' : 'black') }, (this.userColor === 'w' ? 'White' : 'Black') + ' to move: find the best move'),
      calc ? h('p', { class: 'calc' }, `The board shows the position BEFORE the opponent's move. They just played `, h('b', {}, lastSan), '. Picture it and solve.') : '',
      mine ? h('p', {}, `From your game: `, h('b', {}, p[5].label || ''), '. In the game you played ', h('b', {}, p[5].played), '. Find something better.') : '',
      h('p', { class: 'muted small', id: 'tMeta' }, mine ? '' : `Puzzle ${p[0]} · rating hidden until solved`),
      h('div', { id: 'tMsg' }));
  },
  userMove(mv) {
    if (this.done) return false;
    const expected = this.moves[this.step];
    const c = new Chess(this.board.fen());
    let m; try { m = c.move(mv); } catch (e) { return false; }
    const isMate = c.isCheckmate();
    const mine = this.p[0].startsWith('mine:');
    if (mine) return this.userMoveMine(mv, m);
    if (moveToUci(mv) === expected || (expected && mv.from + mv.to === expected.slice(0, 4) && !expected[4]) || isMate) {
      this.board.play(mv); this.step++;
      if (this.step >= this.moves.length || isMate) return this.finish(true);
      $('#tMsg').innerHTML = '<p class="good">✓ Good, keep going…</p>';
      setTimeout(() => { this.board.play(uciToMove(this.moves[this.step])); this.step++; }, 350);
      return true;
    }
    // wrong
    this.board.play(mv); Sound.bad();
    if (!this.failed) { this.failed = true; this.rate(false); this.queueRepeat(false); }
    $('#tMsg').innerHTML = `<p class="bad">✗ ${m.san} is not it. Try again, or press Solution.</p>`;
    setTimeout(() => this.board.undo(), 700);
    return true;
  },
  async userMoveMine(mv, m) {
    const mp = this.p[5];
    const ok = moveToUci(mv) === mp.best;
    this.board.play(mv);
    if (ok) return this.finishMine(true, m.san);
    $('#tMsg').innerHTML = '<p class="muted">Checking with Stockfish…</p>';
    const r = await Engine.analyse(this.board.fen(), { depth: 12 });
    const loss = r ? (-r.score) : -9999;
    if (r && mp.bestScore != null && mp.bestScore - loss <= 40) return this.finishMine(true, m.san);
    Sound.bad(); this.failed = true;
    $('#tMsg').innerHTML = `<p class="bad">✗ ${m.san} isn't good enough (${fmtScore(loss)} vs ${fmtScore(mp.bestScore)}). Try again.</p>`;
    setTimeout(() => this.board.undo(), 700);
  },
  finishMine(ok, san) {
    const mp = this.p[5]; Sound.good();
    mp.card = SRS.review(mp.card, !this.failed && !this.hintUsed);
    Store.logActivity('puzzles'); Store.save(); this.done = true;
    $('#tMsg').innerHTML = `<p class="good">✓ ${san} works! ${this.failed ? 'It comes back soon.' : 'Next review in ' + SRS.days(mp.card) + ' days.'}</p>`;
  },
  rate(win) {
    const TS = Store.data.tactics, pr = this.p[3];
    if (this.mode === 'repeat') return;
    const K = TS.games < 30 ? 40 : TS.games < 150 ? 24 : 16;
    const exp = 1 / (1 + Math.pow(10, (pr - TS.rating) / 400));
    TS.rating += K * ((win ? 1 : 0) - exp); TS.games++;
    TS.seen[this.p[0]] = 1;
    TS.history.push([Date.now(), Math.round(TS.rating)]); if (TS.history.length > 3000) TS.history.shift();
    for (const th of this.p[4].split(' ')) {
      if (!MOTIF_THEMES.includes(th)) continue;
      const s = TS.themes[th] || (TS.themes[th] = { n: 0, ok: 0 }); s.n++; if (win) s.ok++;
    }
    Store.save();
    $('#tRating').textContent = Math.round(TS.rating);
  },
  finish(ok) {
    this.done = true; Sound.good();
    const TS = Store.data.tactics;
    const secs = Math.round((Date.now() - this.start) / 1000);
    if (!this.failed && !this.hintUsed) this.rate(true);
    else if (this.hintUsed && !this.failed) { this.failed = true; this.rate(false); this.queueRepeat(false); }
    if (!this.failed) this.queueRepeat(true);
    Store.logActivity('puzzles'); if (this.mode === 'theme' && this.theme) Store.logActivity('th_' + this.theme); Store.save();
    if (Queue.session && this.mode === 'rated' && !Queue.counts().puzzles && $('#tMsg')) setTimeout(() => $('#tMsg') && $('#tMsg').append(Queue.continueButton()), 0);
    const themes = this.p[4].split(' ').filter(t => THEME_NAMES[t]).map(t => THEME_NAMES[t]).join(', ');
    if (!$('#tMsg')) return true;
    $('#tMsg').innerHTML = `<p class="${this.failed ? 'bad' : 'good'}">${this.failed ? 'Solved with help. This one comes back tomorrow.' : '✓ Solved in ' + secs + 's!'}</p>`;
    $('#tMeta').innerHTML = `Puzzle rating <b>${this.p[3]}</b> · ${esc(themes)} · <a href="https://lichess.org/training/${this.p[0]}" target="_blank" rel="noopener">open on Lichess</a>`;
    return true;
  },
  queueRepeat(ok) {
    const TS = Store.data.tactics, id = this.p[0], card = TS.srs[id];
    if (!ok) TS.srs[id] = SRS.review(card, false);
    else if (card) { TS.srs[id] = SRS.review(card, true); if (TS.srs[id].s >= 60) delete TS.srs[id]; } // mastered
    Store.save();
  },
  hint() {
    if (this.done) return;
    const mv = this.p[0].startsWith('mine:') ? this.p[5].best : this.moves[this.step];
    if (!mv) return;
    this.hintUsed = true;
    this.board.marks = { [mv.slice(0, 2)]: 'hint' }; this.board.render();
  },
  showSolution() {
    if (this.done) return;
    if (!this.failed) { this.failed = true; if (!this.p[0].startsWith('mine:')) { this.rate(false); this.queueRepeat(false); } }
    const mine = this.p[0].startsWith('mine:');
    if (mine) { this.board.setArrows([{ ...uciToMove(this.p[5].best) }]); this.p[5].card = SRS.review(this.p[5].card, false); Store.save(); this.done = true; return; }
    const p0 = this.p;
    const play = () => {
      if (this.p !== p0 || App.page !== 'tactics' || !$('#tMsg')) return;
      if (this.step >= this.moves.length) return this.finish(false);
      this.board.play(uciToMove(this.moves[this.step])); this.step++;
      setTimeout(play, 650);
    };
    play();
  },
  analyse() { App.go('play', { fen: this.board.fen(), orientation: this.userColor }); }
};
