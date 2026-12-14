/* Daily streak: a day counts when you meet your daily goal. Streak freezes (earned every 7 days, up to 2)
   protect the streak on a day you miss. Shown in the top bar, on Home and Due today; set up in Settings. */
'use strict';
const STREAK_GOALS = [
  ['any', 'Any training', 'One puzzle, line, lesson, endgame or book section counts.'],
  ['puzzles5', '5 puzzles', 'Solve at least 5 puzzles.'],
  ['puzzles10', '10 puzzles', 'Solve at least 10 puzzles.'],
  ['plan', 'Half of today\'s plan', 'Tick off at least half of the tasks on Home.'],
  ['session', 'Finish Due today', 'Complete the whole Due today session.']
];
const Streak = {
  get S() { const D = Store.data; const s = D.streak || (D.streak = { on: true, goal: 'any', freezes: 0, used: {}, best: 0, settled: null, remind: true }); s.used = s.used || {}; return s; },
  key(d) { return d.toISOString().slice(0, 10); },
  // did this day meet the goal?
  met(k) {
    const L = Store.data.log[k]; if (!L) return false;
    const g = this.S.goal;
    if (g === 'puzzles5') return (L.puzzles || 0) >= 5;
    if (g === 'puzzles10') return (L.puzzles || 0) >= 10;
    if (g === 'session') return (L.reviewDone || 0) >= 1;
    if (g === 'plan' && k === today()) { try { const p = dailyPlan(); return p.filter(t => t.done >= t.target).length * 2 >= p.length; } catch (e) { return false; } }
    if (g === 'plan') return Object.entries(L).filter(([k2, v]) => v > 0 && !['pickedOpenings'].includes(k2)).length >= 2;
    return Object.entries(L).some(([k2, v]) => v > 0 && k2 !== 'pickedOpenings');
  },
  kept(k) { return this.met(k) || !!this.S.used[k]; },
  // spend freezes on missed days since we last looked, and earn new ones
  settle() {
    const S = this.S, t = today();
    if (S.settled === t) return;
    const d = new Date(); d.setDate(d.getDate() - 1);
    const missed = [];
    for (let i = 0; i < 30; i++) { const k = this.key(d); if (S.settled && k < S.settled) break; if (this.kept(k)) break; missed.unshift(k); d.setDate(d.getDate() - 1); }
    // only protect a gap if there was a streak before it and enough freezes for the whole gap
    if (missed.length && missed.length <= S.freezes) {
      const before = new Date(missed[0]); before.setDate(before.getDate() - 1);
      if (this.kept(this.key(before))) { missed.forEach(k => S.used[k] = true); S.freezes -= missed.length; S.lastFreeze = missed[missed.length - 1]; }
    }
    S.settled = t; Store.save();
  },
  current() {
    if (!Store.data) return 0;
    let s = 0; const d = new Date();
    if (!this.kept(this.key(d))) d.setDate(d.getDate() - 1); // today is not over yet: the streak is still alive
    for (let i = 0; i < 4000; i++) { if (!this.kept(this.key(d))) break; s++; d.setDate(d.getDate() - 1); }
    return s;
  },
  todayDone() { return this.met(today()); },
  atRisk() { return !this.todayDone() && this.current() > 0; },
  // called after every training activity
  onActivity() {
    if (!Store.data || !this.S.on) return;
    const S = this.S, done = this.todayDone();
    if (done && S.celebrated !== today()) {
      S.celebrated = today();
      const n = this.current();
      if (n > (S.best || 0)) S.best = n;
      if (n > 0 && n % 7 === 0 && (S.freezes || 0) < 2 && S.earned !== today()) { S.freezes = (S.freezes || 0) + 1; S.earned = today(); setTimeout(() => toast(`🧊 ${T('You earned a streak freeze! It saves your streak if you miss a day.')}`, 5000), 2600); }
      Store.save();
      setTimeout(() => { toast(`🔥 ${n} ${T(n === 1 ? 'day streak! Come back tomorrow to keep it going.' : 'day streak! Daily goal done.')}`, 4000); try { Sound.good(); } catch (e) { } if (window.Shell) Shell.update(); }, 300);
    }
  },
  last(n = 7) { const out = []; const d = new Date(); d.setDate(d.getDate() - (n - 1)); for (let i = 0; i < n; i++) { const k = this.key(d); out.push({ k, day: d.toLocaleDateString(undefined, { weekday: 'narrow' }), met: this.met(k), frozen: !!this.S.used[k], today: k === today() }); d.setDate(d.getDate() + 1); } return out; },
  goalText() { const g = STREAK_GOALS.find(x => x[0] === this.S.goal) || STREAK_GOALS[0]; return T(g[1]); },
  /* the streak card: Home, Due today and the pop-up from the top bar */
  card(compact) {
    const S = this.S;
    if (!S.on) return compact ? '' : h('div', { class: 'card streakcard off' }, h('b', {}, '🔥 ' + T('Daily streak is off')), ' ', h('button', { class: 'btn tiny', onclick: () => { S.on = true; Store.save(); App.go(App.page); } }, T('Turn on')));
    const n = this.current(), done = this.todayDone();
    return h('div', { class: 'card streakcard' + (done ? ' done' : '') },
      h('div', { class: 'sk-main' },
        h('div', { class: 'sk-flame' + (done ? '' : ' dim') }, svgIcon('flame'), h('b', {}, String(n))),
        h('div', { class: 'sk-txt' },
          h('b', {}, `${n} ${T(n === 1 ? 'day streak' : 'day streak')}`),
          h('small', {}, done ? `✓ ${T('Today\'s goal done')} (${this.goalText()})` : n ? `${T('Keep it alive today')}: ${this.goalText()}` : `${T('Start a streak today')}: ${this.goalText()}`),
          h('small', { class: 'muted' }, `${T('Best')} ${Math.max(S.best || 0, n)} · 🧊 ${S.freezes || 0} ${T(S.freezes === 1 ? 'freeze' : 'freezes')}`))),
      h('div', { class: 'sk-week', 'aria-label': T('Last 7 days') }, ...this.last(7).map(d => h('div', { class: 'sk-day' + (d.met ? ' met' : d.frozen ? ' frozen' : '') + (d.today ? ' today' : ''), title: d.k }, h('span', {}, d.met ? '🔥' : d.frozen ? '🧊' : ''), h('small', {}, d.day)))),
      compact ? '' : h('div', { class: 'row gap wrap', style: 'margin-top:10px' },
        !done ? h('button', { class: 'btn primary', onclick: () => { Queue.session = true; Queue.next(); } }, T('Train now')) : '',
        h('button', { class: 'btn', onclick: () => App.go('settings') }, T('Streak settings'))));
  },
  open(anchor) {
    if (window.Appearance) Appearance.close();
    const bg = h('div', { class: 'appop-bg', onclick: e => { if (e.target === bg) bg.remove(); } });
    const pop = h('div', { class: 'appop', role: 'dialog', 'aria-label': T('Daily streak') },
      h('div', { class: 'row between', style: 'align-items:center' }, h('b', {}, T('Daily streak')), h('button', { class: 'iconbtn', 'aria-label': T('Close'), onclick: () => bg.remove() }, '✕')),
      this.card(false), this.settings());
    bg.append(pop); document.body.append(bg);
    if (anchor && innerWidth > 980) { const r = anchor.getBoundingClientRect(); pop.style.position = 'fixed'; pop.style.left = Math.max(8, Math.min(innerWidth - 390, r.left - 160)) + 'px'; pop.style.top = Math.min(r.bottom + 8, innerHeight - pop.offsetHeight - 8) + 'px'; }
  },
  settings() {
    const S = this.S;
    return h('div', { class: 'form streakset' },
      h('label', {}, h('span', {}, T('Daily streak')), h('input', { type: 'checkbox', checked: S.on, onchange: e => { S.on = e.target.checked; Store.save(); Shell.update(); } })),
      h('label', {}, h('span', {}, T('Daily goal')), h('select', { onchange: e => { S.goal = e.target.value; S.celebrated = null; Store.save(); Shell.update(); this.onActivity(); } }, ...STREAK_GOALS.map(([v, l]) => h('option', { value: v, selected: S.goal === v }, T(l))))),
      h('p', { class: 'small muted', style: 'margin:0' }, T((STREAK_GOALS.find(x => x[0] === S.goal) || STREAK_GOALS[0])[2]) + ' ' + T('You earn a streak freeze every 7 days (up to 2). A freeze is used by itself if you miss a day.')),
      h('label', {}, h('span', {}, T('Evening reminder in the app')), h('input', { type: 'checkbox', checked: S.remind !== false, onchange: e => { S.remind = e.target.checked; Store.save(); } })));
  },
  // a gentle nudge in the evening if the streak is at risk
  remind() {
    const S = this.S; if (!S.on || S.remind === false || S.reminded === today()) return;
    if (new Date().getHours() >= 19 && this.atRisk()) { S.reminded = today(); Store.save(); toast(`🔥 ${T('Your')} ${this.current()}-${T('day streak ends at midnight. A few minutes of training keeps it.')}`, 7000); }
  }
};
window.Streak = Streak;
// every training activity may complete today's goal
(() => { const orig = Store.logActivity.bind(Store); Store.logActivity = function (k, n) { orig(k, n); try { Streak.onActivity(); } catch (e) { } }; })();
