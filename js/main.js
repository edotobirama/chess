/* Dashboard, training plan, roadmap, library, settings, router */
'use strict';
const STAGES = [
  { from: 0, to: 1000, name: 'Beginner stage A · up to 1000: learn what wins games', goals: [
    ['basics', 8, 'All 8 Chess basics lessons watched'], ['tactics', 800, 'Puzzle rating 800+'], ['vision', 15, 'Score 15+ in Find the square'], ['gamesAnalysed', 3, '3 of your own games analysed']],
    focus: 'Learn the basic checkmates, never leave a piece hanging, and solve easy puzzles every day. Play slow games (15+10 or longer) so you have time to check every move.' },
  { from: 1000, to: 1400, name: 'Beginner stage B · 1000 → 1400: stop giving pieces away', goals: [
    ['tactics', 1200, 'Puzzle rating 1200+'], ['blunderRate', 2.5, 'Under 2.5 blunders per game (last 10)'], ['gamesAnalysed', 10, '10 of your games analysed'], ['linesLearned', 3, '3 opening lines learned']],
    focus: 'The three-question routine before every move (what is threatened, checks-captures-threats, is anything undefended). Forks and pins in Tactics. One simple opening for White and one for Black.' },
  { from: 1400, to: 1800, name: 'Stage C · 1400 → 1800: tactics, plans and endgames', goals: [
    ['tactics', 1600, 'Puzzle rating 1600+'], ['endLevel', 1, 'All Level 1 endgames mastered'], ['linesLearned', 10, '10 repertoire lines learned'], ['gamesAnalysed', 25, '25 games analysed'], ['blunderRate', 1.5, 'Under 1.5 blunders per game']],
    focus: 'Daily tactics, the basic endgames, and a small repertoire you understand. Start reviewing every game: your own mistakes are the best lessons.' },
  { from: 1800, to: 2000, name: 'Stage 1 · 1800 → 2000: stop giving things away', goals: [
    ['tactics', 1900, 'Puzzle rating 1900+'], ['endLevel', 1, 'All Level 1 endgames mastered'], ['linesLearned', 20, '20 repertoire lines learned'], ['gamesAnalysed', 20, '20 of your own games analysed'], ['blunderRate', 1.0, 'Under 1 blunder per game (last 10)']],
    focus: 'Blunder-checking (CCT before every move), tactics volume, basic endgames, and a stable repertoire. Most 1800s lose because of tactics, not strategy.' },
  { from: 2000, to: 2200, name: 'Stage 2 · 2000 → 2200: calculation and technique', goals: [
    ['tactics', 2150, 'Puzzle rating 2150+'], ['endLevel', 2, 'All Level 2 endgames mastered'], ['linesLearned', 47, 'Whole built-in repertoire learned'], ['gamesAnalysed', 60, '60 games analysed'], ['blunderRate', 0.6, 'Under 0.6 blunders per game']],
    focus: 'Calculation mode puzzles (visualisation), rook endgames, converting advantages, and studying annotated classic games (Capablanca, Rubinstein, Karpov).' },
  { from: 2200, to: 2400, name: 'Stage 3 · 2200 → 2400: strategy and depth', goals: [
    ['tactics', 2400, 'Puzzle rating 2400+'], ['endLevel', 3, 'All Level 3 endgames mastered'], ['gmcalc', 10, 'All 10 lessons of Calculation for masters'], ['gmstrat', 10, 'All 10 lessons of Grandmaster strategy'], ['champions', 15, '15 games of the champions'], ['gamesAnalysed', 150, '150 games analysed'], ['blunderRate', 0.4, 'Under 0.4 blunders per game']],
    focus: 'Play OTB tournaments (FIDE rated). Deep self-analysis of every tournament game BEFORE you use the engine. Expand the repertoire (Open Sicilian as White). Pawn structures and prophylaxis.' },
  { from: 2400, to: 9999, name: 'Stage 4 · 2400+: the way to grandmaster', goals: [
    ['endLevel', 4, 'All Level 4 endgames mastered'], ['gmend', 30, 'All 30 master endgames'], ['champions', 31, 'All 31 games of the champions'], ['gamesAnalysed', 300, '300 games analysed']],
    focus: 'The grandmaster title needs a FIDE rating of 2500 and norms from strong tournaments, so play as many of them as you can. At home: every opening course at depth 7, the master endgames until you find each move without thinking, a coach or a strong sparring partner (trade lessons), opening preparation for specific opponents, and physical fitness for long events.' }
];
function progressMetrics() {
  const D = Store.data;
  const S = D.openings.srs;
  const linesLearned = Object.values(S).filter(c => (c.s || 0) >= 3).length;
  const levelDone = L => ENDGAMES.filter(e => e.level === L).every(e => (D.endgames[e.id] || {}).solved >= 2);
  let endLevel = 0; for (let L = 1; L <= 4; L++) { if (levelDone(L)) endLevel = L; else break; }
  const A = Object.values(D.games.analyzed).sort((a, b) => b.date - a.date);
  const last = A.slice(0, 10);
  const blunderRate = last.length ? last.reduce((s, g) => s + g.counts.blunder, 0) / last.length : null;
  const basics = (window.BEGINNER_LESSONS || []).filter(l => (D.lessons || {})['c-' + l.id]).length;
  const vision = Math.max(0, ...Object.entries((D.vision || {}).best || {}).filter(([k]) => k.startsWith('find')).map(([, v]) => v));
  const watched = p => Object.keys(D.lessons || {}).filter(k => k.startsWith(p)).length; // lessons of the master units, by the start of their id
  return { tactics: D.tactics.rating, linesLearned, endLevel, gamesAnalysed: A.length, blunderRate, basics, vision, champions: watched('c-ch_'), gmend: watched('c-me_'), gmstrat: watched('c-gs_'), gmcalc: watched('c-gc_') };
}
function goalMet(m, [k, v]) { return k === 'blunderRate' ? (m[k] != null && m[k] < v && m.gamesAnalysed >= 10) : m[k] >= v; }
function dailyPlan() {
  const mins = Store.data.profile.minutes || 60;
  const L = Store.data.log[today()] || {};
  const dueLines = Openings.due().length, dueRep = Tactics.dueRepeats().length, dueMine = Tactics.dueMine().length;
  const scale = mins / 60;
  const tasks = [
    { key: 'puzzles', target: Math.round(20 * scale) + Math.min(dueRep + dueMine, 15), label: `Solve ${Math.round(20 * scale) + Math.min(dueRep + dueMine, 15)} puzzles`, go: () => { Tactics.mode = dueMine ? 'mine' : dueRep ? 'repeat' : 'rated'; App.go('tactics'); }, mins: Math.round(25 * scale) },
    REPERTOIRE.length ? { key: 'openingLines', target: Math.max(2, Math.min(dueLines, Math.round(6 * scale)) || 2), label: `Drill ${Math.max(2, Math.min(dueLines, Math.round(6 * scale)) || 2)} opening lines`, go: () => App.go('openings'), mins: Math.round(10 * scale) }
      : { key: 'openingLines', target: 1, label: 'Learn an opening line', go: () => { Openings.view = 'library'; App.go('openings'); }, mins: Math.round(10 * scale) },
    { key: 'endgames', target: mins >= 45 ? 2 : 1, label: mins >= 45 ? '2 endgames' : '1 endgame', go: () => App.go('endgames'), mins: Math.round(10 * scale) },
    { key: 'lessons', target: 1, label: 'Watch a lesson', go: () => App.go('lessons'), mins: Math.round(10 * scale) },
    { key: 'gamesAnalysed', target: 1, label: 'Play a game and review it', go: () => App.go(Store.data.profile.chesscom || Store.data.profile.lichess ? 'review' : 'play'), mins: Math.round(15 * scale), daily: mins >= 45 }
  ].filter(t => t.daily !== false);
  // your most frequent kind of mistake (from analysed games: online, imported and against Stockfish) becomes part of today's work
  let leak = null;
  try { if (!Premium.locked('mine')) { const S = Patterns.summary(20), top = S.top[0]; if (top && top[1] >= 3) leak = top[0]; } } catch (e) { }
  if (leak) {
    const L = LEAKS[leak], why = `(${T('your top leak')}: ${T(L.label).toLowerCase()})`;
    if (leak === 'endgameTech') { const t = tasks.find(x => x.key === 'endgames'); if (t) { t.target += 1; t.label = `${t.target} ${T('endgame positions vs the tablebase')} ${why}`; } }
    else if (leak === 'opening') { const t = tasks.find(x => x.key === 'openingLines'); if (t) { t.target += 2; t.label = `${T('Drill')} ${t.target} ${T('opening lines')} ${why}`; } }
    else if (MOTIF_THEMES.includes(L.theme)) {
      const n = Math.max(5, Math.round(8 * scale));
      tasks.splice(1, 0, { key: 'th_' + L.theme, target: n, label: `${T('Fix your top leak')}: ${T(L.label).toLowerCase()}. ${T('Solve')} ${n} ${T(THEME_NAMES[L.theme] || L.theme)} ${T('puzzles')}`, go: () => { Tactics.mode = 'theme'; Tactics.theme = L.theme; App.go('tactics'); }, mins: Math.round(10 * scale) });
    }
  }
  if (Track.on()) tasks.splice(1, 1, { key: 'vision', target: 2, label: 'Play 2 board-vision games (squares, colours, piece reach)', go: () => { Vision.mode = null; App.go('vision'); }, mins: 5 });
  return tasks.map(t => ({ ...t, done: Math.min(L[t.key] || 0, t.target) }));
}
function streak() { return Streak.current(); }
const Dashboard = {
  deps() { const st = Shell.styleId(); return st === 'board' ? ['puzzles'] : st === 'analyst' ? ['structures'] : []; },
  render(root) {
    if (!Store.data.profile.name) {
      const ph = $('#pagehead'); if (ph) { const t = ph.querySelector('h1'), d = ph.querySelector('.desc'); if (t) t.textContent = T('Welcome') + ' 👋'; if (d) d.textContent = T('Two quick steps and your training plan is ready.'); }
      root.append(this.onboarding()); return;
    }
    const st = Shell.styleId();
    if (st === 'board') HomeBoard.render(root);
    else if (st === 'sheet') HomeSheet.render(root);
    else if (st === 'journey') HomeJourney.render(root);
    else if (st === 'analyst') HomeAnalyst.render(root);
    else this.renderHall(root);
    // a clear starting point for your level: complete beginners and masters get their own lessons first
    try {
      const r = +Store.data.profile.currentRating || 1200, done = Store.data.lessons || {};
      const fsDone = Curriculum.lessonsOf('firststeps').every(l => done[l.key]), mcDone = Curriculum.lessonsOf('master').every(l => done[l.key]);
      const card = r < 1000 && !fsDone ? [ '🌱', T('New to chess? Start here'), T('Eight short lessons: the board, how each piece moves, capturing and getting out of check. Then the Chess basics unit.'), 'firststeps' ]
        : r >= 2100 && !mcDone ? [ '👑', T('Master class'), T('Réti\'s king walk, the Saavedra underpromotion and Fischer\'s Game of the Century: lessons for strong players.'), 'master' ] : null;
      if (card) root.insertBefore(h('div', { class: 'card hero startcard' }, h('h3', {}, card[0] + ' ' + card[1]), h('p', { class: 'small' }, card[2]),
        h('button', { class: 'btn primary', onclick: () => { const l = Curriculum.lessonsOf(card[3]).find(x => !done[x.key]) || Curriculum.lessonsOf(card[3])[0]; Lessons.play({ ...l, unit: card[3] }); } }, '▶ ' + T('Start'))), root.children[0] || null);
    } catch (e) { console.warn(e); }
    // a changed privacy policy is announced once to people who already used the app
    try {
      const V = '2026-12-25', S = Store.data.settings;
      if (S.policySeen !== V) {
        if (!Object.keys(Store.data.log || {}).length) { S.policySeen = V; Store.save(); }
        else {
          const ok = () => { S.policySeen = V; Store.save(); note.remove(); };
          const note = h('div', { class: 'card policynote', role: 'status' }, h('p', { class: 'small', style: 'margin:0 0 8px' }, T('Our privacy policy has changed. It now explains online games, Google sign-in, invites and reports in plain words.')),
            h('div', { class: 'row gap wrap' }, h('a', { class: 'btn tiny', href: 'legal/privacy.html', target: '_blank', rel: 'noopener', onclick: ok }, T('Read it')), h('button', { class: 'btn tiny', onclick: ok }, T('OK'))));
          root.prepend(note);
        }
      }
    } catch (e) { console.warn(e); }
    // your strengths and weekly plan: second on Home once we know your username, otherwise near the end
    try { const c = Insights.card(); if (Insights.me()) root.insertBefore(c, root.children[1] || null); else { const t = root.querySelector('.tiles'); root.insertBefore(c, t ? t.nextSibling : null); } } catch (e) { console.warn(e); }
  },
  renderHall(root) {
    const D = Store.data, P = D.profile, m = progressMetrics();
    const stage = STAGES.find(s => P.currentRating < s.to) || STAGES[STAGES.length - 1];
    const plan = dailyPlan(); const due = Queue.total();
    const done = plan.filter(t => t.done >= t.target).length;
    const nextTask = plan.find(t => t.done < t.target);
    const pct = Math.max(0, Math.min(100, 100 * (P.currentRating - P.startRating) / Math.max(1, P.goal - P.startRating)));
    const week = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - (13 - i) * DAY).toISOString().slice(0, 10); const L = D.log[d] || {}; return [d.slice(5), (L.puzzles || 0), (L.openingLines || 0) + (L.endgames || 0) * 2 + (L.gamesAnalysed || 0) * 3 + (L.lessons || 0) * 2]; });
    const max = Math.max(10, ...week.map(w => w[1] + w[2]));
    const HW = (D.assignments || []).filter(a => a.items.some(i => !i.done));
    const startSession = () => { if (due) { Queue.session = true; Queue.next(); } else if (nextTask) nextTask.go(); else App.go('tactics'); };
    const tile = (page, label, sub) => h('a', { class: 'tile', href: '#' + page, onclick: e => { e.preventDefault(); App.resetPage(page); App.go(page); } }, svgIcon(PAGE[page].icon), h('div', {}, h('b', {}, T(label)), h('small', {}, sub)));
    const egSolved = Object.values(D.endgames).filter(x => x.solved).length;
    let hasLeaks = false; try { hasLeaks = Premium.locked('mine') || Patterns.summary().total > 0; } catch (e) { }
    root.append(
      h('div', { class: 'hello' },
        h('div', {}, h('div', { class: 'who' }, T(stage.name))),
        h('div', { class: 'ratingtrack' },
          h('div', { class: 'nums' }, h('span', { class: 'muted' }, P.startRating), h('b', {}, P.currentRating), h('span', { class: 'muted' }, T('goal') + ' ' + P.goal)),
          h('div', { class: 'track' }, h('i', { style: `width:${pct}%` })))),
      h('section', { class: 'clock', 'aria-label': T("Today's session") },
        h('div', { class: 'face due' }, h('div', { class: 'n' }, due), h('div', { class: 't' }, due ? T('to do today') : T('all done for today'))),
        h('div', { class: 'face' }, h('div', { class: 'n' }, `${done}/${plan.length}`), h('div', { class: 't' }, `${T('tasks done')} · 🔥 ${streak()}`)),
        h('div', { class: 'go' }, h('button', { class: 'btn primary', onclick: startSession }, '▶ ' + (due ? T('Start today\'s session') : nextTask ? T('Continue today’s plan') : T('Extra training'))))),
      Streak.card(false),
      ...HW.map(a => h('div', { class: 'card' }, h('h3', {}, T('Homework') + ': ' + a.title), Coach.assignmentCard(a))),
      h('div', { class: 'homecols' },
        h('div', { class: 'card' }, h('h3', {}, T("Today's plan")),
          ...plan.map(t => h('div', { class: 'task ' + (t.done >= t.target ? 'done' : ''), onclick: t.go },
            h('span', { class: 'box' }, t.done >= t.target ? '✓' : ''), h('span', { class: 'grow' }, T(t.label)), h('span', { class: 'muted small' }, `${t.done}/${t.target} · ~${t.mins} min`)))),
        h('details', { class: 'card more goals' }, h('summary', {}, h('b', {}, T('Goals for this stage')), h('span', { class: 'pill' }, `${stage.goals.filter(gl => goalMet(m, gl)).length}/${stage.goals.length}`)),
          ...stage.goals.map(gl => h('div', { class: 'goal ' + (goalMet(m, gl) ? 'done' : '') }, (goalMet(m, gl) ? '✓ ' : '○ ') + T(gl[2]))),
          h('button', { class: 'link small', style: 'margin-top:8px', onclick: () => App.go('roadmap') }, T('See the full roadmap')))),
      h('div', { class: 'sectionlabel' }, T('Jump to')),
      h('div', { class: 'tiles' },
        tile('tactics', 'Tactics', `${T('Puzzle rating')} ${Math.round(D.tactics.rating)}`),
        tile('endgames', 'Endgames', `${egSolved} / ${ENDGAMES.length} ${T('solved')}`),
        tile('lessons', 'Lessons', `${Object.keys(D.lessons || {}).length} ${T('watched')}`),
        tile('books', 'Books', `${Books.builtin.length} ${T('classic books with live boards')}`),
        tile('explorer', 'Opening explorer', T('Every named opening, evaluated')),
        tile('review', 'My games', `${m.gamesAnalysed} ${T('analysed')}`),
        tile('calc', 'Calculation', `${T('Level')} ${D.calc.level}`),
        tile('rush', 'Puzzle Rush', `${T('Best')} ${D.records.rush || 0}`)),
      h('div', { class: 'homecols' },
        hasLeaks ? h('div', { class: 'card' }, h('h3', {}, T('Your top leaks')), Patterns.card(3)) : '',
        !week.some(w => w[1] + w[2]) ? '' : h('div', { class: 'card' }, h('h3', {}, T('Last 14 days')),
          h('div', { class: 'week' }, ...week.map(([d, a, b]) => h('div', { class: 'wk', title: d },
            h('div', { class: 'bar b2', style: `height:${b / max * 60}px` }), h('div', { class: 'bar b1', style: `height:${a / max * 60}px` }), h('span', {}, d.slice(3))))),
          h('p', { class: 'small muted' }, '▮ ' + T('puzzles') + '  ▮ ' + T('other training')))));
  },
  onboarding() {
    const P = Store.data.profile;
    const D = this._draft || (this._draft = { name: '', cc: '', r: P.currentRating, g: P.goal, m: 60 });
    const keep = (k, el) => { el.addEventListener('input', () => D[k] = el.value); return el; };
    const field = (label, el, hint) => h('label', { class: 'obf' }, h('span', { class: 'obl' }, T(label), hint ? h('small', {}, ' ' + T(hint)) : ''), el);
    const mins = h('div', { class: 'seg obmins', role: 'radiogroup', 'aria-label': T('Minutes per day') }, ...[30, 45, 60, 90, 120, 180].map(v =>
      h('button', { type: 'button', class: D.m === v ? 'on' : '', role: 'radio', 'aria-checked': String(D.m === v), onclick: e => { D.m = v; $$('.obmins button').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-checked', 'false'); }); e.currentTarget.classList.add('on'); e.currentTarget.setAttribute('aria-checked', 'true'); } }, String(v))));
    const go = () => {
      P.name = (D.name || '').trim() || 'Player'; P.chesscom = (D.cc || '').trim(); P.currentRating = P.startRating = +D.r || 1800; P.goal = +D.g || 2200; P.minutes = +D.m || 60;
      Store.data.tactics.rating = Math.max(400, P.currentRating - 200); Track.apply(); this._draft = null; Store.save(true); Shell.build(); App.go('dashboard');
    };
    return h('div', { class: 'onboard' },
      h('section', { class: 'card obform' },
        h('div', { class: 'obstep' }, '1'), h('h2', {}, T('About you')),
        h('p', { class: 'muted' }, T('Four quick answers and you get a daily plan built around your level and time.')),
        field('Your name', keep('name', h('input', { id: 'oName', placeholder: T('e.g. Rahul'), value: D.name, autocomplete: 'given-name' }))),
        field('chess.com username', keep('cc', h('input', { id: 'oCC', placeholder: 'username', value: D.cc, autocomplete: 'off' })), '(optional)'),
        h('div', { class: 'obf' }, h('span', { class: 'obl' }, T('Your level'), h('small', {}, ' ' + T('(sets your rating; change it below if you know it)'))),
          h('div', { class: 'seg oblevel' }, ...[[600, 'New to chess'], [1100, 'Beginner'], [1500, 'Club player'], [1900, 'Strong']].map(([v, l]) => h('button', { type: 'button', class: +D.r === v ? 'on' : '', onclick: ev => { D.r = v; D.g = v < 1000 ? 1200 : v < 1400 ? 1500 : v < 1800 ? 1900 : 2200; const r = $('#oR'), g = $('#oG'); if (r) r.value = D.r; if (g) g.value = D.g; $$('.oblevel button').forEach(b => b.classList.toggle('on', b === ev.currentTarget)); } }, T(l))))),
        h('div', { class: 'obrow' },
          field('Current rating', keep('r', h('input', { id: 'oR', type: 'number', inputmode: 'numeric', value: D.r }))),
          field('Goal rating', keep('g', h('input', { id: 'oG', type: 'number', inputmode: 'numeric', value: D.g })))),
        h('div', { class: 'obf' }, h('span', { class: 'obl' }, T('Minutes per day')), mins),
        h('button', { class: 'btn primary obgo', onclick: go }, T('Create my plan') + ' →')),
      h('section', { class: 'card oblook' },
        h('div', { class: 'obstep' }, '2'), h('h2', {}, T('Pick a look')),
        h('p', { class: 'muted' }, T('Changes apply right away. You can change them any time from the palette button at the top.')),
        Appearance.panel()));
  }
};
/* ---------- helpers shared by the home screens ---------- */
function homeData() {
  const D = Store.data, P = D.profile, m = progressMetrics();
  const stage = STAGES.find(s => P.currentRating < s.to) || STAGES[STAGES.length - 1];
  const plan = dailyPlan(), due = Queue.total(), qc = Queue.counts();
  const nextTask = plan.find(t => t.done < t.target);
  const pct = Math.max(0, Math.min(100, 100 * (P.currentRating - P.startRating) / Math.max(1, P.goal - P.startRating)));
  const startSession = () => { if (due) { Queue.session = true; Queue.next(); } else if (nextTask) nextTask.go(); else App.go('tactics'); };
  return { D, P, m, stage, plan, due, qc, nextTask, pct, startSession, done: plan.filter(t => t.done >= t.target).length };
}
const dayNo = () => Math.floor(Date.now() / DAY);
function staticBoard(el, fen, last, orient) { const b = new Board(el, { interactive: false, movable: 'none', orientation: orient || 'w' }); b.setFen(fen, last || null); b.movable = 'none'; return b; }
function bar0(pct) { return h('div', { class: 'bar0' }, h('i', { style: `width:${Math.max(0, Math.min(100, pct))}%` })); }
const qOpen = {
  mine: () => { Queue.session = true; Tactics.mode = 'mine'; App.go('tactics'); },
  repeat: () => { Queue.session = true; Tactics.mode = 'repeat'; App.go('tactics'); },
  lines: () => { Queue.session = true; Openings.startQueue(Openings.due()); },
  endgames: () => { Queue.session = true; Queue.nextEndgame(); }
};
function stylePicker(apply) {
  const cur = Shell.styleId();
  return h('div', { class: 'stylegrid', role: 'radiogroup', 'aria-label': T('Style') }, ...STYLES.map(st => {
    const [bg, nav, line, acc] = st.sw;
    const card = h('button', { class: 'stylecard' + (st.id === cur ? ' on' : ''), role: 'radio', 'aria-checked': String(st.id === cur), onclick: e => {
      if (apply) Shell.setStyle(st.id);
      else { const S = Store.data.settings; S.style = st.id; S.theme = st.mode; S.board = st.board; Shell.applyTheme(); $$('.stylecard').forEach(c => { c.classList.remove('on'); c.setAttribute('aria-checked', 'false'); }); card.classList.add('on'); card.setAttribute('aria-checked', 'true'); }
    } },
      h('div', { class: 'pv', style: `background:${bg}` },
        st.id === 'board' || st.id === 'sheet' ? '' : h('div', { class: 'nav', style: `background:${nav};${st.id === 'analyst' ? 'width:10%' : ''}` }),
        h('div', { class: 'body' }, st.id === 'board' || st.id === 'sheet' ? h('div', { class: 'ln', style: `background:${nav};height:12px` }) : '', h('div', { class: 'ln', style: `background:${line};width:60%` }),
          h('div', { class: 'blk' }, h('div', { style: `flex:1;border-radius:4px;background:${st.id === 'board' ? 'repeating-conic-gradient(#b07a50 0 25%, #eed9b6 0 50%) 0 0/25% 25%' : nav}` }), h('div', { class: 'acc', style: `background:${acc}` })))),
      h('div', { class: 'tx' }, h('b', {}, T(st.name)), h('small', {}, T(st.desc))));
    return card;
  }));
}

/* ---------- B. Board First: the next puzzle fills the screen ---------- */
const HomeBoard = {
  next() {
    if (this._n && !Store.data.tactics.seen[this._n.p[0]]) return this._n;
    Tactics.index(); let n;
    const mine = Tactics.dueMine(), rep = Tactics.dueRepeats().filter(id => Tactics.byId[id] != null);
    if (mine.length) { const mp = mine[0]; n = { p: ['mine:' + mp.id, mp.fen, mp.best, 0, 'fromMyGame', mp], mode: 'mine', title: T('Next up: a mistake from one of your games') }; }
    else if (rep.length) n = { p: PUZZLES[Tactics.byId[rep[0]]], mode: 'repeat', title: T('Next up: a puzzle you missed before') };
    else { const m = Tactics.mode; Tactics.mode = 'rated'; n = { p: Tactics.pick(), mode: 'rated', title: T('Next up: a new puzzle at your level') }; Tactics.mode = m; }
    return this._n = n;
  },
  render(root) {
    const { D, P, plan, due, qc, startSession, stage } = homeData();
    const n = this.next(), p = n.p, mine = n.mode === 'mine';
    const c = new Chess(p[1]); let last = null;
    if (!mine) { const mv = c.move(uciToMove(p[2].split(' ')[0])); last = { from: mv.from, to: mv.to }; }
    const side = c.turn();
    const solve = () => { Tactics.mode = n.mode; Tactics.forced = p; Queue.session = n.mode !== 'rated'; this._n = null; App.go('tactics'); };
    const bEl = h('div');
    const qr = (icon, t, sub, k) => h('a', { class: 'qrow' + (qc[k] ? '' : ' zero'), href: '#queue', onclick: e => { e.preventDefault(); if (qc[k]) qOpen[k](); else App.go('queue'); } }, svgIcon(icon), h('span', { class: 't' }, h('b', {}, T(t)), h('small', {}, T(sub))), h('span', { class: 'n' }, qc[k]));
    const course = (t, sub, pct, go) => h('div', { class: 'course', role: 'link', tabindex: 0, onclick: go, onkeydown: e => { if (e.key === 'Enter') go(); } }, h('b', {}, T(t)), h('small', {}, sub), bar0(pct));
    const egSolved = Object.values(D.endgames).filter(x => x.solved).length;
    const learned = Object.values(D.openings.srs).filter(c => (c.s || 0) >= 3).length;
    const watched = Object.keys(D.lessons || {}).length;
    root.append(h('div', { class: 'homev' },
      h('section', { class: 'main', 'aria-label': T('Next up') },
        h('div', { class: 'hb-title' }, h('h2', {}, n.title), h('span', { class: 'muted' }, due ? `${due} ${T('due today')}` : T('Nothing due: fresh puzzles'))),
        h('div', { class: 'hb-board', role: 'button', tabindex: 0, 'aria-label': T('Solve this puzzle'), onclick: solve, onkeydown: e => { if (e.key === 'Enter') solve(); } }, bEl),
        h('div', { class: 'hb-actions' },
          h('span', { class: 'tomove ' + (side === 'w' ? 'white' : 'black') }, side === 'w' ? T('White to move') : T('Black to move')),
          h('span', { class: 'grow' }),
          h('button', { class: 'btn primary', onclick: solve }, T('Solve it')),
          due ? h('button', { class: 'btn', onclick: startSession }, T('Start the whole session')) : h('button', { class: 'btn', onclick: () => App.go('rush') }, T('Puzzle Rush')))),
      h('aside', { class: 'aside' },
        h('div', { class: 'minihead' }, T('Due today')),
        qr('target', 'Puzzles to repeat', 'Woodpecker review', 'repeat'), qr('chart', 'From your own games', 'Mistakes Stockfish found', 'mine'),
        qr('list', 'Opening lines', 'Your repertoire, move by move', 'lines'), qr('king', 'Endgames', 'Against the tablebase', 'endgames'),
        h('div', { class: 'minihead', style: 'margin-top:10px' }, T('Continue learning')),
        h('div', { class: 'courses' },
          course('Endgames', `${egSolved} / ${ENDGAMES.length} ${T('solved')}`, 100 * egSolved / ENDGAMES.length, () => App.go('endgames')),
          course('My repertoire', REPERTOIRE.length ? `${learned} / ${REPERTOIRE.length} ${T('lines learned')}` : T('Choose your openings'), REPERTOIRE.length ? 100 * learned / REPERTOIRE.length : 0, () => App.go('openings')),
          course('Lessons', `${watched} ${T('watched')}`, Math.min(100, watched * 4), () => App.go('lessons')),
          course('Books', `${Books.builtin.length} ${T('classic books')}`, 0, () => App.go('books'))),
        h('p', { class: 'small muted', style: 'margin:4px 0 0' }, `${T('Rating')} ${P.currentRating}, ${T('goal')} ${P.goal}. ${T('Puzzle rating')} ${Math.round(D.tactics.rating)}. ${plan.filter(t => t.done >= t.target).length}/${plan.length} ${T("of today's tasks done")}.`))));
    staticBoard(bEl, c.fen(), last, side);
  }
};

/* ---------- C. Scoresheet: today's work as a scoresheet ---------- */
const HomeSheet = {
  render(root) {
    const { D, P, m, plan, due, stage, nextTask, startSession } = homeData();
    const tick = () => svgIcon('check');
    const rows = plan.map((t, i) => h('tr', { class: 'click' + (t.done >= t.target ? ' done' : ''), onclick: t.go },
      h('td', { class: 'no' }, i + 1), h('td', {}, T(t.label)), h('td', { class: 'r' }, t.target), h('td', { class: 'r dn' }, t.done), h('td', { class: 'r muted tm' }, `${t.mins} ${T('min')}`), h('td', { class: 'tick' }, t.done >= t.target ? tick() : '')));
    const hist = (D.tactics.history || []).filter(x => x[0] > Date.now() - 30 * DAY);
    const pts = hist.length > 1 ? hist : [[Date.now() - DAY, Math.round(D.tactics.rating)], [Date.now(), Math.round(D.tactics.rating)]];
    const lo = Math.min(...pts.map(x => x[1])) - 10, hi = Math.max(...pts.map(x => x[1])) + 10;
    const step = Math.max(1, Math.floor(pts.length / 60)); const sp = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    const poly = sp.map((x, i) => `${(i / Math.max(1, sp.length - 1) * 300).toFixed(1)},${(68 - (x[1] - lo) / Math.max(1, hi - lo) * 62).toFixed(1)}`).join(' ');
    const delta = Math.round(pts[pts.length - 1][1] - pts[0][1]);
    const spark = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); spark.setAttribute('class', 'spark'); spark.setAttribute('viewBox', '0 0 300 70'); spark.setAttribute('preserveAspectRatio', 'none'); spark.setAttribute('role', 'img'); spark.setAttribute('aria-label', T('Puzzle rating over 30 days'));
    spark.innerHTML = `<line x1="0" y1="69" x2="300" y2="69" stroke="var(--line)"/><polyline fill="none" stroke="var(--brass)" stroke-width="2.5" vector-effect="non-scaling-stroke" points="${poly}"/>`;
    const eg = ENDGAMES[dayNo() % ENDGAMES.length]; const bEl = h('div');
    const nIdx = plan.indexOf(nextTask);
    root.append(h('div', { class: 'homev' },
      h('section', { class: 'main sheetcard' },
        h('div', { class: 'row between wrap gap', style: 'align-items:baseline' }, h('h2', {}, T("Today's scoresheet")), h('span', { class: 'muted' }, `${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })} · ${P.minutes} ${T('min plan')}`)),
        h('p', { class: 'muted small', style: 'margin:4px 0 0' }, T(stage.name)),
        h('div', { style: 'overflow-x:auto;margin-top:14px' }, h('table', { class: 'scoretbl' },
          h('thead', {}, h('tr', {}, h('th', {}, T('No.')), h('th', {}, T('Training')), h('th', { class: 'r' }, T('Target')), h('th', { class: 'r' }, T('Done')), h('th', { class: 'r tm' }, T('Time')), h('th', {}, ''))),
          h('tbody', {}, ...rows))),
        h('div', { class: 'row gap wrap', style: 'margin-top:18px' },
          due ? h('button', { class: 'btn primary', onclick: startSession }, `${T('Start review session')} (${due})`) : '',
          nextTask ? h('button', { class: due ? 'btn' : 'btn primary', onclick: nextTask.go }, `${T('Continue with no.')} ${nIdx + 1}`) : h('span', { class: 'good' }, T('Every task is done for today.')),
          h('button', { class: 'btn', onclick: () => App.go('settings') }, T('Change minutes per day')))),
      h('aside', { class: 'aside' },
        h('section', { class: 'sheetcard' }, h('h3', { style: 'margin:0' }, T('Rating')),
          h('div', { class: 'row gap', style: 'align-items:baseline;margin-top:6px' }, h('span', { class: 'ratingbig' }, P.currentRating), h('span', { class: 'muted' }, `${T('goal')} ${P.goal}`)),
          spark, h('p', { class: 'small muted', style: 'margin:0' }, `${T('Puzzle rating')} ${Math.round(D.tactics.rating)}, ${delta >= 0 ? '+' : ''}${delta} ${T('in 30 days')}.`)),
        h('section', { class: 'sheetcard' }, h('h3', { style: 'margin:0 0 6px' }, T('Goals for this stage')),
          ...stage.goals.map(gl => { const ok = goalMet(m, gl); return h('div', { class: 'goalrow' + (ok ? ' done' : '') }, h('span', { class: 'mk' }, ok ? '✓' : ''), h('span', {}, T(gl[2]))); }),
          h('button', { class: 'link small', style: 'margin-top:8px;padding:0', onclick: () => App.go('roadmap') }, T('See the full roadmap'))),
        h('section', { class: 'sheetcard' }, h('h3', { style: 'margin:0 0 10px' }, T('Endgame of the day')),
          h('div', { class: 'potd', role: 'button', tabindex: 0, onclick: () => App.go('endgames', { id: eg.id }), onkeydown: e => { if (e.key === 'Enter') App.go('endgames', { id: eg.id }); } }, bEl),
          h('p', { class: 'small', style: 'margin:10px 0 0' }, h('b', {}, T(eg.title)), ' · ', h('span', { class: 'muted' }, T(eg.goal === 'draw' ? 'Hold the draw' : 'Play and win'))))) ));
    staticBoard(bEl, eg.fen, null, eg.fen.split(' ')[1]);
  }
};

/* ---------- D. Journey: a level path, quests and streaks ---------- */
const HomeJourney = {
  unit: null,
  render(root) {
    const { D, P, plan, pct } = homeData();
    const E = D.endgames;
    const levels = [...new Set(ENDGAMES.map(e => e.level))].sort();
    const doneIn = L => ENDGAMES.filter(e => e.level === L && (E[e.id] || {}).solved).length;
    if (this.unit == null) this.unit = levels.find(L => doneIn(L) < ENDGAMES.filter(e => e.level === L).length) || levels[levels.length - 1];
    const L = this.unit, list = ENDGAMES.filter(e => e.level === L);
    const curIdx = list.findIndex(e => !(E[e.id] || {}).solved);
    const NAMES = { 1: 'Must-know basics', 2: 'Club essentials', 3: 'Expert technique', 4: 'Master technique', 5: 'Practical conversions' };
    const zig = [0, 70, 110, 70, 0, -70, -110, -70];
    const nodes = list.map((e, i) => {
      const s = (E[e.id] || {}).solved || 0;
      const cls = s >= 2 ? 'star' : s ? 'done' : i === curIdx ? 'now' : 'todo';
      const ic = cls === 'star' ? 'star' : cls === 'done' ? 'check' : cls === 'now' ? 'king' : 'lock';
      return h('button', { class: 'node ' + cls, style: `--z:${zig[i % zig.length]}`, onclick: () => App.go('endgames', { id: e.id }), 'aria-label': `${T(e.title)}: ${cls === 'todo' ? T('not started') : cls === 'now' ? T('next') : T('solved')}` },
        h('span', { class: 'disc' }, svgIcon(ic === 'lock' && i > curIdx + 2 ? 'lock' : ic === 'lock' ? 'king' : ic)), h('span', {}, T(e.title)));
    });
    const weekly = (D.records.weekly || {})[weekId()];
    const quest = t => h('div', { class: 'quest' + (t.done >= t.target ? ' done' : ''), role: 'button', tabindex: 0, onclick: t.go, onkeydown: e => { if (e.key === 'Enter') t.go(); } },
      h('div', { class: 'top' }, h('span', {}, T(t.label.replace(/ \(.*\)$/, ''))), h('span', {}, `${t.done}/${t.target}`)), bar0(100 * t.done / t.target));
    const sk = streak();
    root.append(h('div', { class: 'homev' },
      h('section', { class: 'main', 'aria-label': T('Endgame path') },
        h('div', { class: 'hj-tabs', role: 'tablist' }, ...levels.map(l => h('button', { class: l === L ? 'on' : '', role: 'tab', 'aria-selected': String(l === L), onclick: () => { this.unit = l; App.go('dashboard'); } }, `${T('Level')} ${l}`))),
        h('div', { class: 'hj-unit' }, h('div', {}, h('small', {}, `${T('Level')} ${L} · ${doneIn(L)} ${T('of')} ${list.length} ${T('done')}`), h('b', {}, T(NAMES[L] || 'Endgames'))),
          h('button', { class: 'btn', onclick: () => App.go('endgames') }, T('Guide'))),
        h('div', { class: 'hj-path' }, ...nodes)),
      h('aside', { class: 'aside' },
        h('div', { class: 'statpair' },
          h('div', {}, svgIcon('flame'), h('div', {}, h('b', {}, sk), h('small', {}, T('day streak')))),
          h('div', {}, svgIcon('target'), h('div', {}, h('b', {}, Math.round(D.tactics.rating)), h('small', {}, T('puzzle rating'))))),
        h('section', { class: 'card', style: 'margin:0;display:flex;flex-direction:column;gap:10px' }, h('h3', { style: 'margin:0' }, T('Daily quests')), ...plan.map(quest)),
        h('section', { class: 'suncard' }, h('h3', {}, T('Weekly challenge')),
          h('p', {}, weekly ? `${T('10 puzzles, the same for everyone this week. Your best:')} ${weekly.solved} / 10.` : T('10 puzzles, the same for everyone this week. You have not tried it yet.')),
          h('button', { class: 'btn', onclick: () => { Rush.mode = 'weekly'; App.go('rush'); } }, weekly ? T('Try again') : T('Start'))),
        h('section', { class: 'card', style: 'margin:0' }, h('h3', {}, `${T('Road to')} ${P.goal}`), bar0(pct), h('p', { class: 'small muted', style: 'margin:8px 0 0' }, `${P.currentRating} ${T('now')}.`)))));
  }
};

/* ---------- E. Analyst: queue, board + engine, stats at once ---------- */
const HomeAnalyst = {
  render(root) {
    const { D, P, m, plan, due, qc, startSession, stage } = homeData();
    const S = (window.STRUCTURES || [])[dayNo() % Math.max(1, (window.STRUCTURES || []).length)];
    const c = new Chess(); const sans = [];
    if (S) for (const mv of S.moves) { try { sans.push(c.move(mv).san); } catch (e) { break; } }
    const hist = c.history({ verbose: true }); const lm = hist[hist.length - 1];
    const ql = (t, n, go) => h('div', { class: 'qline' + (n ? '' : ' done'), role: 'button', tabindex: 0, onclick: go, onkeydown: e => { if (e.key === 'Enter') go(); } }, h('span', {}, T(t)), h('b', { class: n ? 'hot' : '' }, n));
    const bEl = h('div'); const evalI = h('i', { style: 'flex:50' }); const evalW = h('i', { style: 'flex:50;background:transparent' });
    const lines = h('div', {}, h('div', { class: 'small muted' }, T('Analysing…')));
    const openS = () => { if (!S) return; Lessons.ready(() => { Lessons.open(LessonLib.structure(S)); Lessons.playing = true; App.go('lessons', { view: 'player' }); }); };
    const moveText = h('div', { class: 'movetext' }, ...sans.map((sn, i) => [i % 2 === 0 ? (i / 2 + 1) + '. ' : '', i === sans.length - 1 ? h('span', { class: 'last' }, sn) : sn + ' ']).flat());
    const week = [...Array(14)].map((_, i) => { const d = new Date(Date.now() - (13 - i) * DAY).toISOString().slice(0, 10); const L = D.log[d] || {}; return Object.values(L).reduce((a, b) => a + b, 0); });
    const wmax = Math.max(5, ...week);
    root.append(h('div', { class: 'ha' },
      h('section', { class: 'q panel', 'aria-label': T('Queue') }, h('h3', {}, T('Queue')),
        ql('Repeat puzzles', qc.repeat, qOpen.repeat), ql('From my games', qc.mine, qOpen.mine), ql('Opening lines', qc.lines, qOpen.lines), ql('Endgames', qc.endgames, qOpen.endgames),
        h('div', { class: 'hr' }),
        ...plan.map(t => h('div', { class: 'qline' + (t.done >= t.target ? ' done' : ''), role: 'button', tabindex: 0, onclick: t.go }, h('span', {}, T(t.label.replace(/ \(.*\)$/, ''))), h('b', {}, `${t.done}/${t.target}`))),
        h('button', { class: 'btn primary', style: 'width:100%;justify-content:center;margin-top:10px', onclick: startSession }, due ? `${T('Run queue')} (${due})` : T('Continue today’s plan'))),
      h('section', { class: 'b', 'aria-label': T('Structure of the day') },
        h('div', { class: 'evalwrap' }, h('div', { class: 'evalbar', 'aria-hidden': 'true' }, evalI, evalW), h('div', { class: 'bd', role: 'button', tabindex: 0, 'aria-label': T('Open the lesson'), onclick: openS }, bEl)),
        h('div', { class: 'panel', style: 'margin-top:10px' }, h('h3', {}, S ? `${T('Structure of the day')}: ${S.title}` : T('Structure of the day')), moveText)),
      h('section', { class: 'r' },
        h('div', { class: 'panel' }, h('h3', {}, T('Stockfish, 3 best lines')), lines),
        h('div', { class: 'panel' }, h('h3', {}, T('Your top leaks')), Patterns.card(3)),
        h('div', { class: 'panel' }, h('h3', {}, T('Activity, 14 days')),
          h('div', { class: 'week', style: 'height:60px;margin-top:4px' }, ...week.map(v => h('div', { class: 'wk' }, h('div', { class: 'bar b1', style: `height:${v / wmax * 54}px;background:var(--brass)` }))))),
        h('div', { class: 'panel' }, h('h3', {}, T('Stage goals')), ...stage.goals.map(gl => h('div', { class: 'qline' + (goalMet(m, gl) ? ' done' : '') }, h('span', {}, T(gl[2])), h('b', {}, goalMet(m, gl) ? '✓' : '')))))));
    staticBoard(bEl, c.fen(), lm ? { from: lm.from, to: lm.to } : null, S ? S.orientation : 'w');
    const fen = c.fen(), tok = App._tok;
    Engine.analyse(fen, { depth: 14, multipv: 3 }).then(r => {
      if (App._tok !== tok || !r) { if (!r) lines.innerHTML = '<div class="small muted">' + T('Engine not available.') + '</div>'; return; }
      const white = c.turn() === 'w' ? 1 : -1;
      const wcp = r.lines[0] ? r.lines[0].cp * white : 0; const wp = winPct(wcp);
      evalI.style.flex = String(100 - wp); evalW.style.flex = String(wp);
      if (S && S.orientation === 'b') { evalI.style.order = 2; }
      lines.innerHTML = '';
      r.lines.forEach(L => {
        const cc = new Chess(fen); const out = [];
        for (const u of L.pv.slice(0, 6)) { try { const mv = cc.move(uciToMove(u)); const n = Math.ceil(cc.history().length / 2); out.push((mv.color === 'w' ? '' : '') + mv.san); } catch (e) { break; } }
        const sc = L.mate != null ? fmtScore(0, L.mate * white) : Math.abs(L.cp) < 5 ? '0.0' : fmtScore(L.cp * white);
        lines.append(h('div', { class: 'pvline' }, h('b', { class: L.cp * white > 20 ? 'good' : L.cp * white < -20 ? 'bad' : '' }, sc), out.join(' ')));
      });
    });
  }
};

const Roadmap = {
  render(root) {
    root.append(h('div', { class: 'card' }, h('h2', {}, 'Roadmap: from beginner to master'),
      h('p', {}, 'Be honest with yourself: becoming a master as an adult takes years of steady, deliberate work. It\'s possible, and the path is clear. Every stage has measurable goals; the dashboard tracks them for you.'),
      ...STAGES.map(s => h('div', { class: 'stage' }, h('h3', {}, s.name), h('p', {}, s.focus), h('ul', {}, ...s.goals.map(g => h('li', {}, g[2])))))),
      h('div', { class: 'card' }, h('h3', {}, 'Weekly rhythm (60 min/day example)'),
        h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Day'), h('th', {}, 'Main block (35 min)'), h('th', {}, 'Second block (25 min)')),
          ...[['Mon', 'Tactics: Rated + Repeat', 'Opening drill'], ['Tue', 'Calculation mode puzzles (slow, no moving until sure)', 'Endgame academy'], ['Wed', 'Long game (15+10)', 'Self-analysis, then engine review'],
            ['Thu', 'Tactics: weakest theme', 'Opening drill + read the plan notes'], ['Fri', 'Endgame academy + endgame puzzles', 'Classic master game: guess the move (Lichess study)'],
            ['Sat', '2 long games', 'Review both games'], ['Sun', 'Repeat queue + My games puzzles', 'Rest / light blitz for fun']].map(r => h('tr', {}, ...r.map(c => h('td', {}, c)))))),
      h('div', { class: 'card' }, h('h3', {}, 'Rules that separate improvers from everyone else'),
        h('ol', {}, ...['Before EVERY move in a game: what does my opponent threaten? Then list checks, captures and threats for both sides.',
          'Don\'t move in puzzles until you have calculated the whole line. A fast wrong answer trains bad habits.',
          'Analyse every serious game yourself before using the engine, and write down what you thought during the game.',
          'Play mostly long time controls. Blitz is fine for fun, but it doesn\'t build calculation.',
          'Learn opening PLANS and typical structures (IQP, Caro structures, Carlsbad), not just moves.',
          'When you lose, find the ONE lesson, and turn it into a puzzle or an endgame drill.',
          'Sleep, exercise and tournament stamina matter more than you think at 2000+.'].map(t => h('li', {}, t)))));
  }
};
const Library = {
  render(root) {
    const L = [
      ['Free training sites', [
        ['Lichess Practice (endgames, checkmates, tactics)', 'https://lichess.org/practice'],
        ['Lichess Opening Explorer (masters database)', 'https://lichess.org/analysis#explorer'],
        ['Lichess Studies: search "model games", "Capablanca", "pawn structures"', 'https://lichess.org/study'],
        ['Lichess Coordinate trainer (board vision)', 'https://lichess.org/training/coordinate'],
        ['ChessTempo (free tactics + endgame training)', 'https://chesstempo.com'],
        ['Lichess Learn (fundamentals)', 'https://lichess.org/learn']]],
      ['Public-domain books (free, legal)', [
        ['▶ Read Capablanca\'s Chess Fundamentals INSIDE this app (interactive boards + read-aloud)', '#books'],
        ['Capablanca: Chess Fundamentals (1921)', 'https://www.gutenberg.org/ebooks/33870'],
        ['Project Gutenberg chess books (Staunton, Lasker, Morphy and more)', 'https://www.gutenberg.org/ebooks/search/?query=chess']]],
      ['Free video courses (YouTube)', [
        ['Daniel Naroditsky: speedrun series (instructive thinking aloud)', 'https://www.youtube.com/@DanielNaroditskyGM'],
        ['John Bartholomew: Chess Fundamentals / Climbing the Rating Ladder', 'https://www.youtube.com/@JohnBartholomewChess'],
        ['Hanging Pawns: opening and middlegame structures', 'https://www.youtube.com/@HangingPawns'],
        ['ChessNetwork', 'https://www.youtube.com/@ChessNetwork']]],
      ['Find OTB tournaments', [['FIDE rating & calendar', 'https://ratings.fide.com'], ['All India Chess Federation', 'https://aicf.in']]]
    ];
    root.append(h('div', { class: 'card' }, h('h2', {}, 'Free library'),
      h('p', { class: 'small muted' }, 'Everything here is free and legal. Classic games and pre-1929 books are in the public domain.')),
      ...L.map(([t, items]) => h('div', { class: 'card' }, h('h3', {}, t), h('ul', {}, ...items.map(([n, u]) => h('li', {}, u.startsWith('#') ? h('a', { href: u, onclick: e => { e.preventDefault(); App.go(u.slice(1)); } }, n) : h('a', { href: u, target: '_blank', rel: 'noopener' }, n)))))));
  }
};
const Settings = {
  render(root) {
    const D = Store.data, S = D.settings, P = D.profile;
    const sec = (title, desc, ...kids) => h('section', { class: 'card' }, h('h3', {}, T(title)), desc ? h('p', { class: 'small muted' }, T(desc)) : '', ...kids);
    const field = (label, input) => h('label', {}, h('span', {}, T(label)), input);
    const sel = (val, opts, on) => h('select', { onchange: e => on(e.target.value) }, ...opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, T(l))));
    const voiceSel = (() => { const s = h('select', { onchange: e => { S.voiceName = e.target.value; Store.save(); Voice.speak('This is how I sound.', 1); } }); const fill = () => { s.innerHTML = ''; s.append(h('option', { value: '' }, T('Automatic'))); ('speechSynthesis' in window ? speechSynthesis.getVoices() : []).filter(v => /^(en|hi)/i.test(v.lang)).forEach(v => s.append(h('option', { value: v.name, selected: v.name === S.voiceName }, (v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s+Online\s+\(Natural\)/, '').replace(/\s+-\s+.*$/, '') + ' · ' + v.lang)))); }; fill(); if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fill; return s; })();
    root.append(h('div', { class: 'grid2' },
      h('div', {},
        sec('Profile', 'Your plan and goals are built from these.', h('div', { class: 'form' },
          field('Name', h('input', { value: P.name, onchange: e => { P.name = e.target.value; Store.save(); } })),
          field('Current rating', h('input', { type: 'number', value: P.currentRating, style: 'width:110px', onchange: e => { P.currentRating = +e.target.value; Track.apply(); Store.save(); } })),
          field('Goal rating', h('input', { type: 'number', value: P.goal, style: 'width:110px', onchange: e => { P.goal = +e.target.value; Store.save(); } })),
          field('Minutes per day', sel(P.minutes, [30, 45, 60, 90, 120, 180].map(v => [v, String(v)]), v => { P.minutes = +v; Store.save(); })),
          field('chess.com username', h('input', { value: P.chesscom || '', onchange: e => { P.chesscom = e.target.value.trim(); Store.save(); } })),
          field('Lichess username', h('input', { value: P.lichess || '', onchange: e => { P.lichess = e.target.value.trim(); Store.save(); } })))),
        sec('Daily time limit', 'An alarm tells you when you have trained for the minutes per day you chose.', DayTimer.settings()),
        sec('Daily streak', 'A day counts when you meet your daily goal. Your streak shows in the top bar, on Home and on Due today.', Streak.settings()),
        sec('Appearance', 'Light or dark, the whole look of the app, board colours and book text size. Also in the palette button at the top.', Appearance.panel(), h('div', { class: 'form' },
          field('Sounds', h('input', { type: 'checkbox', checked: S.sound, onchange: e => { S.sound = e.target.checked; Store.save(); } })))),
        sec('Language and voice', 'Changes the menus, lessons and narration voice. Book texts stay in English.', h('div', { class: 'form' },
          field('Language', sel(P.lang || 'en', I18N.languages, v => { P.lang = v; Store.save(true); setTimeout(() => location.reload(), 300); })),
          field('Narration voice', voiceSel),
          field('Book reading speed', sel(S.readRate || 1, [0.8, 0.9, 1, 1.1, 1.25, 1.4].map(v => [v, v + '×']), v => { S.readRate = +v; Store.save(); })))),
        sec('Analysis', '', h('div', { class: 'form' },
          field('Game review depth', sel(S.depth, [[10, '10 (fast)'], [12, '12 (fast)'], [13, '13'], [15, '15 (precise)'], [18, '18 (slow, precise)']], v => { S.depth = +v; Store.save(); }))))),
      h('div', {},
        Premium.settingsCard(),
        window.Invite ? Invite.card() : '',
        Cloud.settingsCard(),
        sec('Backup', 'Your progress lives in this browser. Export a backup now and then, or to move to another device.', h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn', onclick: () => { const bl = new Blob([JSON.stringify(D)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(bl), download: `chess-backup-${today()}.json` }); document.body.append(a); a.click(); a.remove(); } }, T('Export backup')),
          h('label', { class: 'btn' }, T('Import backup'), h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: async e => { try { Store.data = JSON.parse(await e.target.files[0].text()); Store.normalise(); Store.save(true); toast(T('Backup restored')); App.go('dashboard'); } catch (er) { toast(T('Invalid backup file')); } } })),
          h('button', { class: 'btn danger', onclick: () => { if (confirm(T('Erase ALL progress? Export a backup first!'))) { localStorage.removeItem(Store.KEY); Store.data = null; Store.normalise(); Store.save(true); App.go('dashboard'); } } }, T('Erase all progress')))),
        sec('Install as an app', 'On your phone, open the hosted app in Chrome, then Menu → Add to Home screen. To publish on the Google Play Store, see ANDROID.md.'),
        sec('About', '', h('p', { class: 'small', html: ['About us:legal/about.html','Pricing:legal/index.html','FAQ:legal/faq.html','Terms:legal/terms.html','Privacy:legal/privacy.html','Refunds and cancellation:legal/refund.html','Delivery:legal/shipping.html','Contact:legal/contact.html','Delete your account:legal/delete-account.html'].map(x => { const [t, u] = x.split(':'); return `<a href="${u}" target="_blank">${T(t)}</a>`; }).join(' · ') })),
        sec('Credits and licences', '', h('p', { class: 'small muted', html: 'Puzzles: <a href="https://database.lichess.org/#puzzles" target="_blank">Lichess puzzle database</a> (CC0). Positions in the strategy and pawn-structure practice come from games broadcast on <a href="https://database.lichess.org/#broadcasts" target="_blank">Lichess</a> (CC BY-SA 4.0), with our own notes. Opening names: lichess-org/chess-openings (CC0). Engine: <a href="https://github.com/nmrugg/stockfish.js" target="_blank">Stockfish.js</a> (GPLv3). Tablebase and masters statistics: Lichess. Books: Project Gutenberg (public domain). Rules: chess.js (BSD-2). Pieces: Colin M.L. Burnett (GPLv2+; the Ice, Fire, Ocean, Jade, Gold, Neon and Sakura sets are recoloured from it), Merida by Armando Hernandez Marroquin (GPLv2+), Chessnut by Alexis Luengas (Apache-2.0), Fantasy, Spatial and Celtic by Maurizio Monge (MIT), MPChess by Maxime Chupin (GPLv3+), Firi by James Faure, Totoy by Kosal Sen and Papercut by Nikolay Anzarov (CC BY 4.0), Wooden by RhosGFX (CC0); via the lichess-org/lila repository. Book import: <a href="https://mozilla.github.io/pdf.js/" target="_blank">pdf.js</a> (Apache-2.0), <a href="https://github.com/naptha/tesseract.js" target="_blank">Tesseract.js</a> (Apache-2.0), JSZip (MIT). Fonts: Barlow, Manrope, Bricolage Grotesque, IBM Plex Sans, Lexend, Archivo, JetBrains Mono (SIL OFL).' })))));
  }
};
const DEPS = { tactics: ['puzzles'], calc: ['puzzles'], rush: ['puzzles'], queue: ['puzzles', 'courses'], explorer: ['tree', 'openings'], lessons: ['tree', 'openings', 'structures', 'courses'], books: [], review: ['openings', 'courses'], player: ['openings', 'courses'], openings: ['openings', 'courses'], drills: ['openings', 'courses'], guess: ['masters', 'openings'], scout: ['openings', 'tree'], coach: ['courses'], dashboard: [] };
const App = {
  page: 'dashboard',
  get pages() {
    return { dashboard: Dashboard, queue: Queue, achievements: Achievements, roadmap: Roadmap, tactics: Tactics, calc: Calc, vision: Vision, rush: Rush, guess: Guess, endgames: Endgames,
      lessons: Lessons, books: Books, explorer: Explorer, openings: Openings, drills: Drills, review: Review, player: Player, scout: Scout, play: Play, online: Online, variants: Variants, coach: Coach, library: Library, settings: Settings };
  },
  resetPage(k) { this._navReset = true; if (k === 'books') { Books.stop(); Books.book = null; } if (k === 'endgames') Endgames.cur = null; if (k === 'review') Review.cur = null; if (k === 'openings' || k === 'drills') { if (Openings.view === 'train') Openings.view = 'list'; Openings.home = null; } if (k === 'lessons') Lessons.lesson = null; if (k === 'guess') Guess.g = null; },
  async go(page, args = {}) {
    if (typeof Board !== 'undefined') Board.sweep(); // no floating piece from a drag on the page we are leaving
    if (!this.pages[page]) page = 'dashboard';
    if (Gate.needed(page)) { this.page = page; Gate.show(Gate.guest ? 'Create a free account to open the rest of the app.' : ''); return; }
    // the same page drawn again after a tap inside it (a toggle, a filter, a setting) keeps your place on the page
    const same = page === this.page && !Object.keys(args).length && !this._navReset, keepY = window.scrollY; this._navReset = false;
    if (same) args = { keepScroll: keepY };
    this.page = page; const token = this._tok = (this._tok || 0) + 1;
    document.onkeydown = null;
    if (page !== 'lessons') { Voice.cancel(); Lessons.playing = false; }
    if (page !== 'books' && Books.reading) Books.stop();
    if (page !== 'explorer' && Explorer.trainer) Explorer.trainer = null;
    if (page !== 'rush') Rush.stop();
    if (page !== 'calc') clearInterval(Calc.timer);
    Shell.closeSheet(); Shell.head(page); Shell.update();
    const root = $('#main'); root.innerHTML = '';
    const deps = page === 'dashboard' ? Dashboard.deps() : (DEPS[page] || []);
    if (deps.some(d => !Lazy.done[d])) {
      root.append(h('div', { class: 'card muted' }, T('Loading…')));
      await Lazy.need(deps);
      if (token !== this._tok) return;
      root.innerHTML = '';
    }
    try { this.pages[page].render(root, args); } catch (e) { console.error(e); root.append(h('div', { class: 'card bad' }, 'Error: ' + e.message)); }
    // the page header already shows the title: drop a duplicate first heading
    const label = (PAGE[page] ? T(PAGE[page].label) : '').toLowerCase();
    const first = root.querySelector('h2');
    const DUP = ['endgame academy', 'opening repertoire', 'calculation trainer', 'play  analyse', 'play & analyse', 'roadmap from 1800 to master', 'roadmap from beginner to master', 'free library', 'my games the most important training there is', 'scout & my repertoire', 'due today', 'coach', 'achievements', 'lessons', 'guess the move', 'puzzle rush'];
    if (first && DUP.includes(first.textContent.replace(/[^\p{L}\p{N}& ]/gu, '').replace(/\s+/g, ' ').trim().toLowerCase())) { const card = first.parentElement; first.remove(); if (card && card.classList.contains('card') && !card.textContent.trim()) card.remove(); }
    else if (first && label) { const t = first.textContent.replace(/[^\p{L}\p{N}& ]/gu, '').trim().toLowerCase(); if (t === label || label.includes(t) && t.length > 3) { const card = first.parentElement; first.remove(); if (card && card.classList.contains('card') && !card.textContent.trim()) card.remove(); } }
    // stay where you were (opening a unit), go to a given spot (back to a list), or start at the top
    if (args.keepScroll != null) window.scrollTo(0, args.keepScroll);
    else if (args.scrollTo) { const el = root.querySelector(args.scrollTo); if (el) { if (el.offsetHeight > innerHeight * 0.6) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (innerWidth <= 980 ? 64 : 12)); else el.scrollIntoView({ block: 'center' }); } else window.scrollTo(0, 0); }
    else window.scrollTo(0, 0);
    if (location.hash !== '#' + page) history.replaceState(null, '', '#' + page);
  },
  // the program and the course list on this device do not fit together (an update that arrived only in part): get everything new, once
  mismatch() { try { if (sessionStorage.getItem('cl_refreshed')) return; } catch (e) { return; } toast(T('Updating the app…'), 4000); this.refresh(); },
  async refresh() {
    try { sessionStorage.setItem('cl_refreshed', '1'); } catch (e) { }
    if (navigator.onLine === false) { toast(T('You are offline. Connect to the internet and try again.'), 4000); return; }
    try { Store.save(); for (const k of await caches.keys()) await caches.delete(k); const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update().catch(() => { }); } catch (e) { }
    location.reload();
  },
  async init() {
    Store.load();
    await Store.init();
    if (Store.data.profile.lang && Store.data.profile.lang !== 'en') await I18N.use(Store.data.profile.lang);
    try { Streak.settle(); } catch (e) { }
    Shell.build();
    Store.listeners.push(() => Shell.update());
    setTimeout(() => Streak.remind(), 4000); setInterval(() => { Streak.settle(); Streak.remind(); }, 600000);
    DayTimer.init(); AutoImport.init(); Track.apply(); setTimeout(() => Play.drain(), 20000);
    Cloud.init(); // reads a saved or just-returned session before its first network call, so the gate below sees it
    const p = location.hash.slice(1).split('&')[0];
    this.go(this.pages[p] ? p : 'dashboard');
    setTimeout(() => Engine.init(), 500);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      const had = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').catch(() => { });
      // a new version finished downloading in the background: offer to switch now
      let touched = false; for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { touched = true; }, { once: true, capture: true, passive: true });
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || $('#updBar')) return;
        if (!touched && performance.now() < 30000) { location.reload(); return; } // nothing was started yet: simply go on with the new version
        document.body.append(h('div', { id: 'updBar', class: 'updbar' }, '✨ ' + T('A new version of ChessLearner is ready.'), ' ', h('button', { class: 'btn tiny primary', onclick: () => location.reload() }, T('Update now')), h('button', { class: 'link', onclick: () => $('#updBar').remove() }, T('Later')))); });
    }
    // the opening courses load right after the first screen; then the due counts are refreshed
    Lazy.need(['courses']).then(() => { setTimeout(() => { const c = navigator.connection; if (!(c && c.saveData) && navigator.onLine !== false) Openings.keepMine(); }, 9000); Shell.update(); if (this.page === 'dashboard' && !document.querySelector('#main input:focus')) this.go('dashboard', { keepScroll: window.scrollY }); });
    // get the puzzles for your level ready in the background, so Tactics opens at once
    const idle = window.requestIdleCallback || (f => setTimeout(f, 1));
    setTimeout(() => idle(() => { const c = navigator.connection; if (!(c && c.saveData)) Lazy.need(['puzzles']); }), 3500);
  }
};
window.addEventListener('DOMContentLoaded', () => App.init());
window.addEventListener('hashchange', () => { const p = location.hash.slice(1); if (App.pages[p] && p !== App.page) App.go(p); });
