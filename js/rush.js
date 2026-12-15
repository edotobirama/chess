/* Puzzle Rush (3 min / 3 strikes), Survival, and the Weekly Challenge. Plus achievements. */
'use strict';
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function weekId(d = new Date()) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return t.getUTCFullYear() + '-W' + String(Math.ceil(((t - y) / DAY + 1) / 7)).padStart(2, '0'); }
const Rush = {
  mode: 'rush', board: null, running: false, timer: null,
  get R() { return Store.data.records; },
  render(root) {
    const R = this.R, wk = weekId(), W = (R.weekly || {})[wk];
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'rBoard' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('h2', {}, '⚡ ' + T('Puzzle Rush')),
          h('div', { class: 'seg' }, ...[['rush', '⏱ 3 min'], ['survival', '❤ ' + T('Survival')], ['weekly', '🏆 ' + T('Weekly challenge')]].map(([m, l]) => h('button', { class: this.mode === m ? 'on' : '', onclick: () => { this.stop(); this.mode = m; App.go('rush'); } }, l))),
          h('p', { class: 'small' }, this.mode === 'rush' ? T('Solve as many puzzles as you can in 3 minutes. Three mistakes and you are out. Puzzles get harder as you go.')
            : this.mode === 'survival' ? T('No clock. Three mistakes and you are out. How far can you go?')
              : T('10 fixed puzzles, the same for everyone this week. Score = puzzles solved, then speed. Week') + ' ' + wk),
          h('div', { class: 'stats' }, stat(T('Score'), h('span', { id: 'rScore' }, '0')), stat(T('Strikes'), h('span', { id: 'rStrikes' }, '')), stat(this.mode === 'rush' ? T('Time') : T('Puzzle'), h('span', { id: 'rTime' }, this.mode === 'rush' ? '3:00' : '–'))),
          h('div', { id: 'rMsg' }),
          h('button', { class: 'btn primary', id: 'rStart', onclick: () => this.start() }, '▶ ' + T('Start'))),
        h('div', { class: 'card' }, h('h3', {}, T('Personal bests')),
          h('div', { class: 'stats' }, stat('⏱ ' + T('Rush'), R.rush || 0), stat('❤ ' + T('Survival'), R.survival || 0), stat('🏆 ' + T('This week'), W ? W.solved + '/10 · ' + W.secs + 's' : '–')),
          h('div', { id: 'rBoardLb' }, window.Cloud && Cloud.user ? h('button', { class: 'btn', onclick: () => Cloud.showLeaderboard(this.mode, $('#rBoardLb')) }, T('Show global leaderboard')) : h('p', { class: 'small muted' }, T('Connect cloud sync in Settings to compete on global leaderboards.')))))));
    this.board = new Board($('#rBoard'), { movable: 'none', onUserMove: mv => this.userMove(mv) });
  },
  start() {
    this.stop(); this.running = true; this.score = 0; this.strikes = 0; this.idx = 0; this.t0 = Date.now(); this.left = 180;
    $('#rStart').style.display = 'none'; $('#rMsg').innerHTML = '';
    if (this.mode === 'weekly') {
      const rnd = seeded(weekId().split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7));
      const pool = PUZZLES.filter(p => p[3] >= 1500 && p[3] <= 2300);
      this.set = [...Array(10)].map((_, i) => pool[Math.floor(rnd() * pool.length)]).sort((a, b) => a[3] - b[3]);
    }
    if (this.mode === 'rush') this.timer = setInterval(() => { this.left = 180 - (Date.now() - this.t0) / 1000; const s = Math.max(0, Math.ceil(this.left)); $('#rTime') && ($('#rTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')); if (this.left <= 0) this.end(); }, 200);
    this.next();
  },
  stop() { clearInterval(this.timer); this.running = false; },
  pickNext() {
    if (this.mode === 'weekly') return this.set[this.idx];
    const target = (Track.on() ? 500 : 1300) + this.score * (this.mode === 'rush' ? 45 : 35);
    const cand = []; for (const p of PUZZLES) { if (Math.abs(p[3] - target) < 60 && p[2].split(' ').length <= 6) cand.push(p); if (cand.length > 200) break; }
    return cand[Math.floor(Math.random() * cand.length)] || PUZZLES[0];
  },
  next() {
    if (!this.running) return;
    if (this.mode === 'weekly' && this.idx >= 10) return this.end();
    const p = this.p = this.pickNext(); this.moves = p[2].split(' '); this.step = 1;
    const c = new Chess(p[1]); const m = c.move(uciToMove(this.moves[0]));
    this.board.flip(c.turn()); this.board.setFen(c.fen(), { from: m.from, to: m.to }); this.board.movable = c.turn();
    if (this.mode !== 'rush') $('#rTime').textContent = this.mode === 'weekly' ? (this.idx + 1) + '/10' : p[3];
  },
  userMove(mv) {
    if (!this.running) return false;
    const exp = this.moves[this.step]; const t = new Chess(this.board.fen()); let m; try { m = t.move(mv); } catch (e) { return false; }
    if (moveToUci(mv) === exp || (mv.from + mv.to === exp.slice(0, 4) && !exp[4]) || t.isCheckmate()) {
      this.board.play(mv); this.step++;
      if (this.step >= this.moves.length || t.isCheckmate()) { this.score++; Sound.good(); $('#rScore').textContent = this.score; this.idx++; setTimeout(() => this.next(), 250); }
      else setTimeout(() => { this.board.play(uciToMove(this.moves[this.step])); this.step++; }, 200);
      return true;
    }
    Sound.bad(); this.strikes++; this.idx++;
    $('#rStrikes').textContent = '✗'.repeat(this.strikes);
    if (this.strikes >= 3 && this.mode !== 'weekly') { this.end(); return false; }
    setTimeout(() => this.next(), 300); return false;
  },
  end() {
    if (!this.running) return; this.stop(); this.board.movable = 'none';
    const R = this.R; let rec = false; const secs = Math.round((Date.now() - this.t0) / 1000);
    if (this.mode === 'weekly') { R.weekly = R.weekly || {}; const wk = weekId(); const prev = R.weekly[wk]; if (!prev || this.score > prev.solved || (this.score === prev.solved && secs < prev.secs)) { R.weekly[wk] = { solved: this.score, secs }; rec = true; } }
    else if (this.score > (R[this.mode] || 0)) { R[this.mode] = this.score; rec = true; }
    Store.logActivity('rush'); Store.save();
    if (window.Cloud && Cloud.user) Cloud.submitScore(this.mode === 'weekly' ? 'weekly:' + weekId() : this.mode, this.score, secs);
    $('#rMsg').innerHTML = `<div class="branchend"><b>${T('Finished!')} ${this.score}</b> ${rec ? '🎉 ' + T('New personal best!') : ''}</div>`;
    $('#rStart').style.display = ''; $('#rStart').textContent = '↻ ' + T('Again');
  }
};

/* ---------------- Achievements ---------------- */
const BADGES = [
  ['first', '🐣', 'First steps', 'Solve your first puzzle', D => D.tactics.games >= 1],
  ['p100', '💯', 'Century', 'Solve 100 rated puzzles', D => D.tactics.games >= 100],
  ['p1000', '🧩', 'Puzzle machine', 'Solve 1,000 rated puzzles', D => D.tactics.games >= 1000],
  ['r1800', '📈', 'Sharp eye', 'Puzzle rating 1800', D => D.tactics.rating >= 1800],
  ['r2000', '🦅', 'Expert vision', 'Puzzle rating 2000', D => D.tactics.rating >= 2000],
  ['r2200', '👑', 'Master tactician', 'Puzzle rating 2200', D => D.tactics.rating >= 2200],
  ['r2400', '🔥', 'Grandmaster tactics', 'Puzzle rating 2400', D => D.tactics.rating >= 2400],
  ['s7', '📅', 'One week strong', '7-day training streak', () => streak() >= 7],
  ['s30', '🗓', 'Habit formed', '30-day training streak', () => streak() >= 30],
  ['s100', '🏛', 'Iron discipline', '100-day training streak', () => streak() >= 100],
  ['eg1', '♔', 'Endgame basics', 'Master all Level 1 endgames', () => progressMetrics().endLevel >= 1],
  ['eg3', '♚', 'Endgame expert', 'Master endgame Levels 1-3', () => progressMetrics().endLevel >= 3],
  ['l10', '📖', 'Repertoire builder', 'Learn 10 opening lines', () => progressMetrics().linesLearned >= 10],
  ['l47', '📚', 'Full repertoire', 'Learn all built-in opening lines', () => REPERTOIRE.length >= 10 && progressMetrics().linesLearned >= REPERTOIRE.length],
  ['g1', '🔍', 'Self-critic', 'Analyse your first game', D => Object.keys(D.games.analyzed).length >= 1],
  ['g25', '🧠', 'Student of my games', 'Analyse 25 games', D => Object.keys(D.games.analyzed).length >= 25],
  ['rush15', '⚡', 'Quick hands', 'Score 15 in Puzzle Rush', D => (D.records.rush || 0) >= 15],
  ['rush30', '🌩', 'Lightning', 'Score 30 in Puzzle Rush', D => (D.records.rush || 0) >= 30],
  ['calc5', '🙈', 'Blindfold', 'Reach calculation level 5', D => D.calc.best >= 5],
  ['calc10', '👁', 'Mind\'s eye', 'Reach calculation level 10', D => D.calc.best >= 10],
  ['guess', '🔮', 'Think like a master', 'Score 70%+ in Guess the move', D => Object.values(D.guess).some(g => g.pct >= 70)],
  ['book10', '📘', 'Bookworm', 'Read 10 book sections', D => Object.keys(D.books).filter(k => k.includes(':')).length >= 10],
  ['lessons10', '🎬', 'Attentive student', 'Watch 10 lessons', D => Object.keys(D.lessons).length >= 10],
  ['review', '✅', 'Clean slate', 'Clear the Due today queue', D => Object.values(D.log).some(l => l.reviewDone)],
];
const Achievements = {
  check() {
    const D = Store.data; if (!D) return; const A = D.achievements;
    for (const [id, icon, name, desc, test] of BADGES) {
      if (A[id]) continue;
      let ok = false; try { ok = test(D); } catch (e) { }
      if (ok) { A[id] = Date.now(); toast(`${icon} ${T('Achievement unlocked')}: ${T(name)}`, 4000); Sound.good(); }
    }
  },
  render(root) {
    this.check(); const A = Store.data.achievements; const n = BADGES.filter(b => A[b[0]]).length;
    root.append(h('div', { class: 'card hero' }, h('h2', {}, '🏅 ' + T('Achievements')), h('p', {}, `${n} / ${BADGES.length} ${T('unlocked')}`), h('div', { class: 'progress' }, h('div', { style: `width:${100 * n / BADGES.length}%;height:100%;background:var(--acc)` }))),
      h('div', { class: 'grid3' }, ...BADGES.map(([id, icon, name, desc]) => h('div', { class: 'badge ' + (A[id] ? 'got' : '') }, h('div', { class: 'bicon' }, icon), h('div', {}, h('b', {}, T(name)), h('div', { class: 'small muted' }, T(desc)), A[id] ? h('div', { class: 'small good' }, '✓ ' + new Date(A[id]).toLocaleDateString()) : '')))));
  }
};
window.Rush = Rush;
window.Achievements = Achievements;
