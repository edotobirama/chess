/* Coach mode: students export progress reports, coaches compare students and send assignments.
   Works offline with files; with cloud sync on, reports and assignments go through a coach code. */
'use strict';
const Coach = {
  tab: 'student',
  report() {
    const D = Store.data, m = progressMetrics(), L = Patterns.summary();
    const hist = D.tactics.history; const step = Math.max(1, Math.floor(hist.length / 60));
    const days = [...Array(30)].map((_, i) => { const d = new Date(Date.now() - (29 - i) * DAY).toISOString().slice(0, 10); return [d, D.log[d] || {}]; });
    return {
      v: 1, at: Date.now(), name: D.profile.name || 'Student', chesscom: D.profile.chesscom, lichess: D.profile.lichess,
      rating: D.profile.currentRating, goal: D.profile.goal, metrics: m, puzzleRating: Math.round(D.tactics.rating),
      ratingHistory: hist.filter((_, i) => i % step === 0), streak: streak(), last30: days,
      leaks: L.top.map(([k, v]) => [k, v]), leakTotal: L.total, calcLevel: D.calc.best, rush: D.records.rush || 0,
      achievements: Object.keys(D.achievements).length, assignments: (D.assignments || []).map(a => ({ id: a.id, title: a.title, done: a.items.filter(i => i.done).length, total: a.items.length }))
    };
  },
  download(name, obj) { const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); a.remove(); },
  render(root) {
    const C = Store.data.coach || (Store.data.coach = { students: {}, code: '' });
    root.append(h('div', { class: 'card' }, h('h2', {}, '🧑‍🏫 ' + T('Coach')),
      h('div', { class: 'seg' }, h('button', { class: this.tab === 'student' ? 'on' : '', onclick: () => { this.tab = 'student'; App.go('coach'); } }, T('I am a student')), h('button', { class: this.tab === 'coach' ? 'on' : '', onclick: () => { this.tab = 'coach'; App.go('coach'); } }, T('I am a coach')))));
    if (this.tab === 'student') return this.renderStudent(root);
    this.renderCoach(root, C);
  },
  renderStudent(root) {
    const D = Store.data; const A = D.assignments || (D.assignments = []);
    root.append(h('div', { class: 'card' }, h('h3', {}, T('Share your progress with your coach')),
      h('p', { class: 'small' }, T('Your coach sees your ratings, training activity, weaknesses (leaks) and homework progress. Nothing else is shared.')),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn primary', onclick: () => this.download(`report-${(D.profile.name || 'student').replace(/\W+/g, '_')}-${today()}.json`, this.report()) }, '⬇ ' + T('Download report file')),
        h('button', { class: 'btn', onclick: () => this.printReport(this.report()) }, '🖨 ' + T('Printable report')),
        window.Cloud && Cloud.user ? h('span', {}, h('input', { id: 'coCode', placeholder: T('coach code'), value: D.coachCode || '' }), h('button', { class: 'btn', onclick: async () => { D.coachCode = $('#coCode').value.trim(); Store.save(); await Cloud.shareReport(D.coachCode, this.report()); } }, T('Send online'))) : h('span', { class: 'small muted' }, T('(Turn on cloud sync in Settings to send it online.)')))),
      h('div', { class: 'card' }, h('h3', {}, T('Homework from your coach')),
        h('label', { class: 'btn' }, '⬆ ' + T('Import assignment file'), h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: async e => { try { const a = JSON.parse(await e.target.files[0].text()); this.addAssignment(a); } catch (er) { toast(T('Invalid file')); } } })),
        window.Cloud && Cloud.user && D.coachCode ? h('button', { class: 'btn', onclick: async () => { const list = await Cloud.fetchAssignments(D.coachCode); list.forEach(a => this.addAssignment(a, true)); App.go('coach'); } }, T('Check online for homework')) : '',
        ...A.map(a => this.assignmentCard(a))));
  },
  addAssignment(a, quiet) {
    const A = Store.data.assignments || (Store.data.assignments = []);
    if (!a || !a.items) return toast(T('Invalid file'));
    if (A.some(x => x.id === a.id)) { if (!quiet) toast(T('Already imported')); return; }
    A.push(a); Store.save(); if (!quiet) { toast(T('Homework added')); App.go('coach'); }
  },
  itemLabel(it) {
    if (it.type === 'theme') return `${it.count} ${T('puzzles')}: ${T(THEME_NAMES[it.theme] || it.theme)}`;
    if (it.type === 'line') { const l = Openings.lineById(it.id); return T('Opening line') + ': ' + (l ? l.name : it.id); }
    if (it.type === 'endgame') { const e = ENDGAMES.find(x => x.id === it.id); return T('Endgame') + ': ' + (e ? e.title : it.id); }
    if (it.type === 'lesson') return T('Lesson') + ': ' + it.title;
    if (it.type === 'games') return `${T('Play and analyse')} ${it.count} ${T('long games')}`;
    if (it.type === 'text') return it.text;
    return it.type;
  },
  itemGo(it) {
    if (it.type === 'theme') { Tactics.mode = 'theme'; Tactics.theme = it.theme; return App.go('tactics'); }
    if (it.type === 'line') { const l = Openings.lineById(it.id); if (l) return Openings.startQueue([l], Openings.card(l.id) ? 'drill' : 'study'); }
    if (it.type === 'endgame') return App.go('endgames', { id: it.id });
    if (it.type === 'games') return App.go('review');
  },
  assignmentCard(a) {
    return h('div', { class: 'assign' }, h('div', { class: 'row between' }, h('b', {}, a.title), h('span', { class: 'small muted' }, a.due ? T('due') + ' ' + a.due : '')),
      a.note ? h('p', { class: 'small' }, a.note) : '',
      ...a.items.map(it => h('div', { class: 'task ' + (it.done ? 'done' : '') },
        h('span', { class: 'box', onclick: e => { e.stopPropagation(); it.done = !it.done; Store.save(); App.go('coach'); } }, it.done ? '✓' : ''),
        h('span', { class: 'grow', onclick: () => this.itemGo(it) }, this.itemLabel(it)))));
  },
  renderCoach(root, C) {
    const S = Object.values(C.students);
    root.append(h('div', { class: 'card' }, h('h3', {}, T('Your students')),
      h('div', { class: 'row gap wrap' },
        h('label', { class: 'btn' }, '⬆ ' + T('Import student report(s)'), h('input', { type: 'file', accept: '.json', multiple: true, style: 'display:none', onchange: async e => { for (const f of e.target.files) { try { const r = JSON.parse(await f.text()); if (r.v) C.students[r.name] = r; } catch (er) { } } Store.save(); App.go('coach'); } })),
        window.Cloud && Cloud.user ? h('span', {}, h('input', { id: 'coMine', placeholder: T('your coach code'), value: C.code || (C.code = Cloud.newCoachCode()) }), h('button', { class: 'btn', onclick: async () => { C.code = $('#coMine').value.trim(); Store.save(); const rs = await Cloud.fetchReports(C.code); rs.forEach(r => C.students[r.name] = r); Store.save(); App.go('coach'); } }, T('Fetch online reports'))) : ''),
      S.length ? h('table', { class: 'tbl' }, h('tr', {}, ...[T('Student'), T('Rating'), T('Puzzles'), T('Streak'), T('Lines'), T('Endgame lvl'), T('Games'), T('Top leak'), T('Homework'), T('Updated')].map(x => h('th', {}, x))),
        ...S.map(r => h('tr', {}, h('td', {}, h('b', {}, r.name)), h('td', {}, r.rating + ' → ' + r.goal), h('td', {}, r.puzzleRating), h('td', {}, r.streak + 'd'), h('td', {}, r.metrics.linesLearned),
          h('td', {}, r.metrics.endLevel), h('td', {}, r.metrics.gamesAnalysed), h('td', { class: 'small' }, r.leaks[0] ? T(LEAKS[r.leaks[0][0]].label) : '–'),
          h('td', { class: 'small' }, r.assignments.map(a => `${a.done}/${a.total}`).join(', ') || '–'), h('td', { class: 'small muted' }, new Date(r.at).toLocaleDateString()))))
        : h('p', { class: 'muted small' }, T('Ask your students to download their report (Coach → I am a student) and send you the file.'))),
      this.builder());
  },
  builder() {
    const items = this._items || (this._items = []);
    const add = it => { items.push(it); App.go('coach'); };
    return h('div', { class: 'card' }, h('h3', {}, T('Create homework')),
      h('div', { class: 'row gap wrap' }, h('input', { id: 'asTitle', placeholder: T('Title, e.g. "Week 12: forks and rook endings"'), style: 'flex:1' }), h('input', { id: 'asDue', type: 'date' })),
      h('textarea', { id: 'asNote', rows: 2, placeholder: T('Note to the student (optional)') }),
      h('div', { class: 'row gap wrap' },
        h('select', { id: 'asTheme' }, ...MOTIF_THEMES.map(t => h('option', { value: t }, T(THEME_NAMES[t] || t)))), h('input', { id: 'asCount', type: 'number', value: 20, style: 'width:70px' }),
        h('button', { class: 'btn', onclick: () => add({ type: 'theme', theme: $('#asTheme').value, count: +$('#asCount').value }) }, '+ ' + T('puzzles'))),
      h('div', { class: 'row gap wrap' },
        h('select', { id: 'asLine' }, ...Openings.courses().flatMap(c => c.lines.map(l => h('option', { value: l.id }, (c.side === 'w' ? '♔ ' : '♚ ') + c.name + ': ' + l.name)))), h('button', { class: 'btn', onclick: () => add({ type: 'line', id: $('#asLine').value }) }, '+ ' + T('opening line')),
        h('select', { id: 'asEg' }, ...ENDGAMES.map(e => h('option', { value: e.id }, e.title))), h('button', { class: 'btn', onclick: () => add({ type: 'endgame', id: $('#asEg').value }) }, '+ ' + T('endgame'))),
      h('div', { class: 'row gap wrap' }, h('input', { id: 'asText', placeholder: T('Free task, e.g. "Read Capablanca chapter 2"'), style: 'flex:1' }), h('button', { class: 'btn', onclick: () => add({ type: 'text', text: $('#asText').value }) }, '+ ' + T('task')),
        h('button', { class: 'btn', onclick: () => add({ type: 'games', count: 2 }) }, '+ ' + T('2 analysed games'))),
      h('ol', {}, ...items.map((it, i) => h('li', {}, this.itemLabel(it), ' ', h('button', { class: 'link small', onclick: () => { items.splice(i, 1); App.go('coach'); } }, '✕')))),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn primary', disabled: !items.length, onclick: () => { const a = this.makeAssignment(); this.download(`homework-${today()}.json`, a); } }, '⬇ ' + T('Download homework file')),
        window.Cloud && Cloud.user && (Store.data.coach || {}).code ? h('button', { class: 'btn', disabled: !items.length, onclick: async () => { await Cloud.publishAssignment(Store.data.coach.code, this.makeAssignment()); } }, T('Publish online to my students')) : ''));
  },
  makeAssignment() { return { id: 'A' + Date.now().toString(36), title: $('#asTitle').value || T('Homework'), due: $('#asDue').value, note: $('#asNote').value, items: this._items.map(x => ({ ...x })) }; },
  printReport(r) {
    const w = window.open('', '_blank');
    const rows = r.last30.map(([d, l]) => `<td title="${d}" style="background:${(l.puzzles || 0) + (l.openingLines || 0) ? '#6fbf73' : '#ddd'};width:14px;height:14px"></td>`).join('');
    w.document.write(`<html><head><title>Report ${esc(r.name)}</title><style>body{font-family:system-ui;padding:24px;max-width:800px}td,th{padding:4px 8px;text-align:left}h1{margin:0}</style></head><body>
      <h1>${esc(r.name)}: chess progress report</h1><p>${new Date(r.at).toLocaleDateString()} · rating ${r.rating} → goal ${r.goal}</p>
      <table><tr><th>Puzzle rating</th><td>${r.puzzleRating}</td><th>Streak</th><td>${r.streak} days</td></tr>
      <tr><th>Lines learned</th><td>${r.metrics.linesLearned}</td><th>Endgame level</th><td>${r.metrics.endLevel}/4</td></tr>
      <tr><th>Games analysed</th><td>${r.metrics.gamesAnalysed}</td><th>Blunders/game</th><td>${r.metrics.blunderRate == null ? '–' : r.metrics.blunderRate.toFixed(2)}</td></tr>
      <tr><th>Calculation level</th><td>${r.calcLevel}</td><th>Puzzle Rush best</th><td>${r.rush}</td></tr></table>
      <h3>Training days (last 30)</h3><table><tr>${rows}</tr></table>
      <h3>Main weaknesses</h3><ol>${r.leaks.slice(0, 5).map(([k, v]) => `<li>${esc(LEAKS[k].label)} (${v})</li>`).join('') || '<li>Not enough games analysed yet</li>'}</ol>
      <p style="color:#888">Generated by ${BRAND.name}</p><script>print()<\/script></body></html>`);
    w.document.close();
  }
};
window.Coach = Coach;
