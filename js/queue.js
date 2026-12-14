/* Due today: reviews that are due (FSRS: puzzles, your-game puzzles, opening lines, endgames)
   plus a small daily allowance of NEW material, sized to your minutes per day, so there is always a plan. */
'use strict';
const Queue = {
  session: false,
  quota() {
    const s = Math.max(0.5, (Store.data.profile.minutes || 60) / 60);
    return { puzzles: Math.round(10 * s), lines: s >= 1 ? 2 : 1, lessons: 1, endgames: 1 };
  },
  todayLog() { return Store.data.log[today()] || {}; },
  nextLesson() {
    const done = Store.data.lessons || {};
    const n = Object.keys(done).length;
    if (this._nl && this._nl.n === n) return this._nl.l;
    let l = null; try { l = Curriculum.firstUndone(); } catch (e) { }
    this._nl = { n, l }; return l;
  },
  nextNewEndgame() {
    const E = Store.data.endgames;
    const order = (window.EGCOURSE || []).flatMap(c => c.lessons.map(l => l.id));
    const id = order.find(id => !(E[id] && E[id].solved)); return id ? (window.ENDGAMES || []).find(e => e.id === id) || (LessonLib.egLesson(id)) : null;
  },
  counts() {
    const E = Store.data.endgames, L = this.todayLog(), Q = this.quota();
    const c = {
      mine: Tactics.dueMine().length,
      repeat: Tactics.dueRepeats().length,
      lines: Openings.due().length,
      endgames: (window.ENDGAMES || []).filter(e => E[e.id] && E[e.id].card && SRS.isDue(E[e.id].card)).length
    };
    const rep = Openings.all().length;
    c.newLines = rep ? Math.max(0, Math.min(Openings.unlearned().length, Q.lines - (L.newLines || 0))) : 0;
    c.pickOpenings = rep ? 0 : (L.pickedOpenings ? 0 : 1);
    c.newLesson = this.nextLesson() && !(L.lessons >= Q.lessons) ? 1 : 0;
    c.newEndgame = this.nextNewEndgame() && !(L.endgames >= Q.endgames) ? 1 : 0;
    c.puzzles = Math.max(0, Q.puzzles - (L.puzzles || 0));
    c.reviews = c.mine + c.repeat + c.lines + c.endgames;
    c.fresh = c.newLines + c.pickOpenings + c.newLesson + c.newEndgame + (c.puzzles ? 1 : 0);
    return c;
  },
  total() { const c = this.counts(); return c.reviews + c.fresh; },
  render(root) {
    const c = this.counts(), Q = this.quota(), L = this.todayLog();
    const row = (icon, label, n, desc, go, shown) => h('div', { class: 'task' + (n ? '' : ' done'), onclick: n ? () => { this.session = true; go(); } : null, role: n ? 'button' : null, tabindex: n ? '0' : null },
      h('span', { class: 'box' }, n ? '' : '✓'), h('span', { class: 'grow' }, icon + ' ' + T(label), h('div', { class: 'small muted' }, T(desc))), h('b', {}, shown != null ? shown : n));
    const lesson = this.nextLesson(), eg = this.nextNewEndgame();
    root.append(Streak.card(true), h('div', { class: 'card hero' },
      h('h2', {}, T('Due today')),
      h('p', {}, T('First the reviews: everything you learned comes back just before you would forget it. Then a little new material every day, sized to your minutes per day.')),
      h('div', { class: 'big' }, c.reviews + c.fresh ? `${c.reviews} ${T('reviews')} · ${c.fresh} ${T('new')}` : T('All clear for today! 🎉')),
      c.reviews + c.fresh ? h('button', { class: 'btn primary', style: 'margin-top:10px', onclick: () => { this.session = true; this.next(); } }, '▶ ' + T(c.reviews ? 'Start review session' : 'Start today\'s session')) : ''),
      h('div', { class: 'card' }, h('h3', {}, T('New today')),
        row('🧩', 'Rated puzzles', c.puzzles, `${Math.min(L.puzzles || 0, Q.puzzles)} / ${Q.puzzles} ${T('done today')}`, () => { Tactics.mode = 'rated'; App.go('tactics'); }, c.puzzles ? `${c.puzzles} ${T('left')}` : 0),
        c.pickOpenings ? row('♞', 'Choose your openings', 1, 'Pick what you play; new lines then arrive here every day', () => { Store.logActivity('pickedOpenings'); Openings.view = 'list'; App.go('openings'); })
          : row('📖', 'New opening lines', c.newLines, Openings.all().length ? `${Openings.unlearned().length} ${T('lines in your repertoire not learned yet')}` : '', () => Openings.startQueue(Openings.unlearned().slice(0, c.newLines), 'study')),
        row('🎬', 'Next lesson', c.newLesson, lesson ? lesson.title : T('All lessons watched'), () => Lessons.play(lesson)),
        row('♚', 'New endgame', c.newEndgame, eg ? eg.title : T('All endgames solved'), () => App.go('endgames', { id: eg.id }))),
      c.reviews ? h('div', { class: 'card' }, h('h3', {}, T('Reviews')),
                row('🎯', 'Puzzles from your own games', c.mine, 'Mistakes Stockfish found in your games', () => { Tactics.mode = 'mine'; App.go('tactics'); }),
        row('🔁', 'Puzzles to repeat', c.repeat, 'Puzzles you missed (Woodpecker method)', () => { Tactics.mode = 'repeat'; App.go('tactics'); }),
        row('♞', 'Opening lines', c.lines, 'Your repertoire, move by move', () => Openings.startQueue(Openings.due())),
        row('♔', 'Endgames', c.endgames, 'Positions you solved before, against the tablebase', () => this.nextEndgame())) : '',
      c.reviews ? '' : h('p', { class: 'small muted' }, T('No reviews yet: they appear here as you solve puzzles, learn opening lines and win endgames, each coming back just before you would forget it.')),
      h('div', { class: 'card small muted' }, T('Tip: you will forget about 10% of review items on their due date. That is the target: just hard enough to make memory stick. Change the amount of new material with "Minutes per day" in Settings.')));
  },
  next() {
    const c = this.counts();
    if (c.mine) { Tactics.mode = 'mine'; return App.go('tactics'); }
    if (c.repeat) { Tactics.mode = 'repeat'; return App.go('tactics'); }
    if (c.lines) return Openings.startQueue(Openings.due());
    if (c.endgames) return this.nextEndgame();
    if (c.newLines) return Openings.startQueue(Openings.unlearned().slice(0, c.newLines), 'study');
    if (c.newLesson) return Lessons.play(this.nextLesson());
    if (c.newEndgame) return App.go('endgames', { id: this.nextNewEndgame().id });
    if (c.puzzles) { Tactics.mode = 'rated'; return App.go('tactics'); }
    if (c.pickOpenings) { Store.logActivity('pickedOpenings'); this.session = false; Openings.view = 'list'; return App.go('openings'); }
    this.session = false; toast(T('Today\'s session is complete! 🎉')); Store.logActivity('reviewDone'); App.go('queue');
  },
  nextEndgame() {
    const E = Store.data.endgames;
    const e = ENDGAMES.find(x => E[x.id] && E[x.id].card && SRS.isDue(E[x.id].card));
    if (!e) return this.next();
    App.go('endgames', { id: e.id });
  },
  continueButton() { return this.session ? h('button', { class: 'btn primary', onclick: () => this.next() }, T('Continue today\'s session') + ' →') : ''; }
};
window.Queue = Queue;
