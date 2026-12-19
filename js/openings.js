/* Openings: a course library you choose from, your own repertoire (empty until you add to it),
   and a trainer that explains every move, the opponent's other options and the plans. */
'use strict';
const LEGACY_LINES = { L00: 'italian-1', L01: 'italian-2', L02: 'italian-3', L03: 'italian-4', L04: 'italian-5', L05: 'italian-6', L06: 'italian-7', L07: 'alapin-1', L08: 'alapin-2', L09: 'alapin-3', L10: 'alapin-4', L11: 'alapin-5', L12: 'alapin-6', L13: 'french_adv-1', L14: 'french_adv-2', L15: 'french_adv-3', L16: 'caro_adv_w-1', L17: 'caro_adv_w-2', L18: 'scandi_w-1', L19: 'scandi_w-2', L20: 'scandi_w-3', L21: 'scandi_w-4', L22: 'pirc_w-1', L23: 'pirc_w-2', L24: 'alekhine_w-1', L25: 'alekhine_w-2', L26: 'caro-1', L27: 'caro-2', L28: 'caro-3', L29: 'caro-4', L30: 'caro-5', L31: 'caro-6', L32: 'caro-7', L33: 'caro-8', L34: 'caro-9', L35: 'caro-10', L36: 'qgd-1', L37: 'qgd-2', L38: 'qgd-3', L39: 'qgd-4', L40: 'qgd-5', L41: 'qgd-6', L42: 'qgd-7', L43: 'qgd-8', L44: 'qgd-9', L45: 'english_b-1', L46: 'english_b-2' };
const COURSE_GROUPS = [
  ['White', 'For White', c => c.side === 'w'],
  ['e4', 'For Black against 1.e4', c => c.side === 'b' && /1\.e4/.test(c.group)],
  ['d4', 'For Black against 1.d4, 1.c4 and 1.Nf3', c => c.side === 'b' && !/1\.e4/.test(c.group)]
];
const PACKAGES = [
  { id: 'e4', side: 'w', title: '1.e4 (complete)', desc: 'Italian Game, plus an answer to every Black defence: Alapin vs the Sicilian, Advance vs the French and Caro-Kann, and lines vs the Scandinavian, Pirc, Modern and Alekhine.', courses: ['italian', 'alapin', 'french_adv', 'caro_adv_w', 'scandi_w', 'pirc_w', 'alekhine_w'] },
  { id: 'qg', side: 'w', title: '1.d4: Queen\'s Gambit', desc: 'The classical 1.d4 d5 2.c4, with the Declined, Accepted, Slav, Semi-Slav, Cambridge Springs, Albin, Tarrasch and Chigorin, plus the Dutch, Budapest and Englund.', courses: ['qg_w', 'd4_rest'] },
  { id: 'london', side: 'w', title: '1.d4: London System', desc: 'One set-up against everything: easy to learn and solid.', courses: ['london_w'] },
  { id: 'e5', side: 'b', vs: 'e4', title: '1...e5', desc: 'Classical open games: Italian, Ruy Lopez (Berlin and Closed), Scotch, Four Knights, King\'s Gambit, Vienna, plus the Evans, Scotch Gambit, Ponziani, Bishop\'s Opening, Centre Game and Danish.', courses: ['e5_b', 'e5_gambits'] },
  { id: 'caro', side: 'b', vs: 'e4', title: 'Caro-Kann', desc: 'Rock-solid: Advance, Classical, Exchange, Panov and all side lines.', courses: ['caro'] },
  { id: 'qgd', side: 'b', vs: 'd4', title: 'Queen\'s Gambit Declined', desc: 'Classical and solid, plus the London, Colle, Catalan, Jobava and gambits.', courses: ['qgd', 'english_b', 'flank_b'] },
  { id: 'kid', side: 'b', vs: 'd4', title: 'King\'s Indian', desc: 'Fighting chess: let White build a centre, then attack it and the king. Classical, Fianchetto, Sämisch, Four Pawns and Averbakh.', courses: ['kid', 'kid2', 'english_b', 'flank_b'] },
  { id: 'ruy', side: 'w', title: '1.e4: Ruy Lopez and Scotch', desc: 'The two big classical answers to 1...e5. Add them to your 1.e4 to replace or vary the Italian.', courses: ['ruy', 'scotch'] },
  { id: 'catalan', side: 'w', title: '1.d4: Catalan', desc: 'd4, c4 and g3: long-term pressure on the long diagonal, with the same fianchetto against the King\'s Indian, Grünfeld, Benoni, Benko and the Bogo-Indian check.', courses: ['catalan', 'indian_w', 'd4_rest'] },
  { id: 'najdorf', side: 'b', vs: 'e4', title: 'Sicilian Najdorf', desc: 'The fighting Sicilian: every White 6th move (Be3, Bg5, Be2, Bc4, h3, f3, f4, g3) and the anti-Sicilians: 3.Bb5+, Alapin, Smith-Morra, Grand Prix and Closed.', courses: ['najdorf', 'najdorf2', 'antisic_b'] },
  { id: 'french', side: 'b', vs: 'e4', title: 'French Defence', desc: 'A solid pawn chain and counterplay: Advance, Classical (4.e5 and 4.Bg5), Tarrasch, Exchange and the King\'s Indian Attack.', courses: ['french_b'] },
  { id: 'scandi', side: 'b', vs: 'e4', title: 'Scandinavian', desc: 'Hit e4 on move one and develop easily: 3.Nc3 Qa5 and 3.Nf3.', courses: ['scandi_b'] },
  { id: 'slav', side: 'b', vs: 'd4', title: 'Slav Defence', desc: 'Protect d5 with ...c6 and develop the bishop to f5: main line, 4.e3 and the Exchange.', courses: ['slav', 'english_b', 'flank_b'] },
  { id: 'nimzo', side: 'b', vs: 'd4', title: 'Nimzo-Indian', desc: 'Pin the c3-knight and fight for e4: Rubinstein, Classical, Sämisch, 4.f3 and Leningrad. Against 3.Nf3 the Queen\'s Indian, and the Queen\'s Gambit Declined for the rest.', courses: ['nimzo', 'nimzo2', 'qgd', 'english_b', 'flank_b'] },
  { id: 'sic2', side: 'w', title: '1.e4: 2.Nf3 against the Sicilian', desc: 'A classical alternative to the Alapin: the Rossolimo and Moscow (Bb5 lines) and the Open Sicilian against 2...e6.', courses: ['sicilian_w'] },
  { id: 'vienna', side: 'w', title: '1.e4: Vienna Game', desc: '2.Nc3 and an early f4: the Vienna Gambit, plus answers to 2...Nc6 and 2...Bc5. A sharp alternative to the Italian.', courses: ['vienna'] },
  { id: 'english', side: 'w', title: '1.c4: English Opening', desc: 'Fianchetto and play on the queenside: Reversed Sicilian, Symmetrical and the Botvinnik set-up.', courses: ['english'] },
  { id: 'tromp', side: 'w', title: '1.d4: Trompowsky', desc: '2.Bg5 against 1...Nf6: dodge the King\'s Indian, Grünfeld and Nimzo with little theory.', courses: ['tromp'] },
  { id: 'petrov', side: 'b', vs: 'e4', title: 'Petrov Defence', desc: 'Counterattack e4 with 2...Nf6: the most solid answer to 1.e4, with the classical 5.d4, 5.Nc3 and 3.d4.', courses: ['petrov'] },
  { id: 'accel', side: 'b', vs: 'e4', title: 'Sicilian Accelerated Dragon', desc: 'The Dragon bishop without the Yugoslav Attack: the ...b5 trick, the Maróczy Bind and the Rossolimo.', courses: ['accel'] },
  { id: 'grunfeld', side: 'b', vs: 'd4', title: 'Grünfeld Defence', desc: 'Let White build a big centre, then destroy it: the Exchange, the Russian System, 3.f3, 4.Bf4 and the fianchetto.', courses: ['grunfeld', 'english_b', 'flank_b'] },
  { id: 'dutch', side: 'b', vs: 'd4', title: 'Dutch: Leningrad', desc: '1...f5 and a kingside fianchetto: main line, 2.Bg5 and the Staunton Gambit.', courses: ['dutch'] },
  { id: 'benko', side: 'b', vs: 'd4', title: 'Benko Gambit', desc: 'Give a pawn for lasting pressure on the a- and b-files: accepted and declined.', courses: ['benko', 'english_b', 'flank_b'] }
];
const Openings = {
  view: 'list', line: null, idx: 0, board: null, errors: 0, queue: [], course: null,
  courses() { return window.COURSES || []; },
  courseById(id) { return this.courses().find(c => c.id === id); },
  lineById(id) {
    for (const c of this.courses()) { const l = c.lines.find(x => x.id === id); if (l) return this.shape(c, l); }
    return (Store.data.openings.custom || []).find(x => x.id === id) || null;
  },
  shape(c, l) { return Object.assign(l, { side: c.side, chapter: c.name, course: c.id, note: (l.plans && (c.side === 'w' ? l.plans.w : l.plans.b)) || '' }); },
  migrate() {
    const O = Store.data.openings;
    if (O._v2) return; O._v2 = true;
    O.mine = O.mine || [];
    for (const [old, nu] of Object.entries(LEGACY_LINES)) {
      if (O.srs[old]) { O.srs[nu] = O.srs[nu] || O.srs[old]; delete O.srs[old]; if (!O.mine.includes(nu)) O.mine.push(nu); }
    }
    Store.save();
  },
  mineIds() { this.migrate(); return Store.data.openings.mine || (Store.data.openings.mine = []); },
  inRep(id) { return this.mineIds().includes(id); },
  all() { const L = this.mineIds().map(id => this.lineById(id)).filter(Boolean); return (Premium.locked('courses') ? L.filter(l => this.isFree(l)) : L).concat(Store.data.openings.custom || []); },
  card(id) { return Store.data.openings.srs[id]; },
  due(side) { return this.all().filter(l => (!side || l.side === side) && this.card(l.id) && SRS.isDue(this.card(l.id))); },
  unlearned(side) { return this.all().filter(l => (!side || l.side === side) && !this.card(l.id)); },
  isFree(l) { if (!l || l.custom) return true; const c = this.courseById(l.course); return !c || c.lines[0].id === l.id; },
  freeId(id) { const l = this.lineById(id); return this.isFree(l); },
  addLines(ids) {
    if (Premium.locked('courses')) { const keep = ids.filter(id => this.freeId(id)); if (keep.length < ids.length) setTimeout(() => toast(`⭐ ${T('Added the free line. Premium adds the other')} ${ids.length - keep.length} ${T('lines too.')}`, 5000), 400); ids = keep; }
    const M = this.mineIds(); ids.forEach(id => { if (!M.includes(id)) M.push(id); }); Store.save();
  },
  removeLines(ids) { Store.data.openings.mine = this.mineIds().filter(id => !ids.includes(id)); Store.save(); },
  addCourse(cid) { const c = this.courseById(cid); if (c) this.addLines(c.lines.map(l => l.id)); },
  courseInRep(c) { const n = c.lines.filter(l => this.inRep(l.id)).length; return n === c.lines.length ? 'all' : n ? 'some' : 'none'; },
  pgn(moves, max = 99, start = 0) {
    return moves.slice(0, max * 2).map((m, i) => { const k = i + start; return (k % 2 === 0 ? (k / 2 + 1) + '.' : (i === 0 ? Math.floor(k / 2) + 1 + '...' : '')) + m; }).join(' ') + (moves.length > max * 2 ? ' …' : '');
  },
  // the trainer stays under Train when it was opened from Opening drills
  pg() { return this.home === 'drills' && this.view === 'train' ? 'drills' : 'openings'; },
  render(root, args = {}) {
    if (args.view) this.view = args.view;
    if (args.course) { this.course = args.course; this.view = 'course'; }
    if (this.view === 'add') return this.renderAdd(root);
    if (this.view === 'train') return this.renderTrainer(root);
    if (this.view === 'course') return this.renderCourse(root);
    if (this.view === 'tree') return RepTree.render(root);
    if (this.view === 'library') return this.renderLibrary(root);
    return this.renderList(root);
  },
  tabs(cur) {
    const t = (k, label) => h('button', { class: cur === k ? 'on' : '', onclick: () => { this.view = k; App.go(this.pg()); } }, T(label));
    return h('div', { class: 'seg', role: 'tablist' }, t('list', 'My repertoire'), t('library', 'Course library'), t('add', '+ Add your own line'));
  },
  /* ---------- My repertoire ---------- */
  renderList(root) {
    const mine = this.all();
    if (Queue.session) root.append(h('div', { class: 'card hero' }, h('b', {}, T('Opening lines done.')), ' ', Queue.continueButton()));
    root.append(this.tabs('list'));
    if (!mine.length) return root.append(this.picker());
    const dueN = this.due().length, newN = this.unlearned().length;
    root.append(h('div', { class: 'card' },
      h('h2', {}, T('My repertoire')),
      h('p', { class: 'muted' }, `${mine.length} ${T('lines you chose. Only these are drilled in your daily review.')}`),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn primary', disabled: !dueN, onclick: () => this.startQueue(this.due()) }, `${T('Review due lines')} (${dueN})`),
        h('button', { class: 'btn', disabled: !newN, onclick: () => this.startQueue(this.unlearned().slice(0, 3), 'study') }, `${T('Learn 3 new lines')} (${newN} ${T('left')})`),
        h('button', { class: 'btn', onclick: () => { this.view = 'library'; App.go(this.pg()); } }, T('Add more openings'))),
      h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
        ...['w', 'b'].filter(sd => mine.some(l => l.side === sd)).flatMap(sd => [
          h('button', { class: 'btn', onclick: () => RepTree.open({ side: sd }) }, '🌳 ' + T(sd === 'w' ? 'My White tree' : 'My Black tree')),
          h('button', { class: 'btn', onclick: () => RepTree.open({ side: sd }, 'recall') }, '🧠 ' + T(sd === 'w' ? 'Recall all my White lines' : 'Recall all my Black lines'))]))));
    const byCourse = {};
    for (const l of mine) (byCourse[l.course || 'custom'] ||= []).push(l);
    for (const [cid, lines] of Object.entries(byCourse)) {
      const c = this.courseById(cid);
      root.append(h('div', { class: 'card' },
        h('div', { class: 'row between wrap' }, h('h3', {}, c ? (c.side === 'w' ? '♔ ' : '♚ ') + c.name : T('My own lines')),
          c ? h('div', { class: 'row gap wrap' }, h('button', { class: 'btn tiny primary', onclick: () => this.drillCourse(cid) }, '🎯 ' + T('Drill')), h('button', { class: 'btn tiny', onclick: () => RepTree.open({ course: cid }) }, '🌳 ' + T('Tree')), h('button', { class: 'btn tiny', onclick: () => RepTree.open({ course: cid }, 'recall') }, '🧠 ' + T('Recall')), h('button', { class: 'btn tiny', onclick: () => App.go('openings', { course: cid }) }, T('Open course')),
            h('button', { class: 'btn tiny', onclick: () => { if (confirm(T('Remove this whole opening from your repertoire? Your progress is kept if you add it again.'))) { this.removeLines(c.lines.map(l => l.id)); App.go(this.pg()); } } }, T('Remove'))) : ''),
        h('div', { class: 'lines' }, ...lines.map(l => this.lineRow(l, true)))));
    }
  },
  lineRow(l, mine) {
    const c = this.card(l.id);
    const st = !c ? 'new' : SRS.isDue(c) ? 'due' : 'ok';
    const lk = this.isFree(l) ? '' : Premium.lock('courses');
    return h('div', { class: 'line' + (lk ? ' locked' : '') },
      mine ? h('span', { class: 'pill ' + (st === 'new' ? '' : st === 'due' ? 'warn' : 'ok') }, st === 'new' ? T('new') : st === 'due' ? T('due') : '✓ ' + SRS.days(c) + 'd') : '',
      h('b', { class: 'lname' }, l.name + lk),
      h('span', { class: 'muted small mono lmoves' }, ' ' + this.pgn(l.moves, 6)),
      h('span', { class: 'lbtns' },
        l.why ? h('button', { class: 'btn tiny', title: T('Narrated lesson: every move explained, with the other options'), onclick: () => this.watch(l) }, '▶ ' + T('Watch')) : '',
        h('button', { class: 'btn tiny', title: T('Play through it with explanations'), onclick: () => this.startQueue([l], 'study') }, '📖 ' + T('Study')),
        h('button', { class: 'btn tiny', title: T('Find the moves yourself; the opponent varies'), onclick: () => this.startQueue([l], 'drill') }, '🎯 ' + T('Drill')),
        !l.custom && !mine ? (this.inRep(l.id) ? h('button', { class: 'btn tiny', onclick: () => { this.removeLines([l.id]); App.go(this.pg()); } }, '✓ ' + T('In repertoire')) : h('button', { class: 'btn tiny primary', onclick: () => { this.addLines([l.id]); toast(T('Added to your repertoire')); App.go(this.pg()); } }, '+ ' + T('Add'))) : '',
        l.custom ? h('button', { class: 'link small', onclick: () => { if (confirm(T('Delete this custom line?'))) { Store.data.openings.custom = Store.data.openings.custom.filter(x => x.id !== l.id); Store.save(); App.go(this.pg()); } } }, T('delete')) : ''));
  },
  picker() {
    const box = h('div', { class: 'card hero' },
      h('h2', {}, T('Build your repertoire')),
      h('p', {}, T('Your repertoire is empty: nothing is drilled until you choose it. Pick what you actually play (or want to learn). You can open any course first to see it, and change your mind later.')));
    const grp = (title, list) => h('div', { class: 'pickgrp' }, h('h3', {}, T(title)), h('div', { class: 'pkgs' }, ...list.map(p => {
      const has = p.courses.every(id => { const c = this.courseById(id); return c && this.courseInRep(c) === 'all'; });
      return h('div', { class: 'pkg' + (has ? ' on' : '') },
        h('b', {}, T(p.title)), h('p', { class: 'small muted' }, T(p.desc)),
        h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn tiny' + (has ? '' : ' primary'), onclick: () => { if (has) p.courses.forEach(id => this.removeLines(this.courseById(id).lines.map(l => l.id))); else p.courses.forEach(id => this.addCourse(id)); App.go(this.pg()); } }, has ? '✓ ' + T('Added') : '+ ' + T('Add to my repertoire')),
          h('button', { class: 'btn tiny', onclick: () => App.go('openings', { course: p.courses[0] }) }, T('Look first'))));
    })));
    box.append(
      grp('With White I play', PACKAGES.filter(p => p.side === 'w')),
      grp('Against 1.e4 I play', PACKAGES.filter(p => p.vs === 'e4')),
      grp('Against 1.d4 I play', PACKAGES.filter(p => p.vs === 'd4')),
      h('p', { class: 'small muted' }, T('Prefer to choose line by line, or play something not listed? Use the Course library, or add your own line.')));
    return box;
  },
  /* ---------- library ---------- */
  renderLibrary(root) {
    root.append(this.tabs('library'),
      h('p', { class: 'muted' }, T('Every course explains each move for both sides, shows what to do when the opponent plays something else, and ends with the plans. Open a course to watch or study it; add the lines you want to your repertoire.')));
    for (const [, title, f] of COURSE_GROUPS) {
      const list = this.courses().filter(f); if (!list.length) continue;
      root.append(h('div', { class: 'card' }, h('h3', {}, T(title)), h('div', { class: 'coursegrid' }, ...list.map(c => {
        const st = this.courseInRep(c);
        return h('div', { class: 'coursecard' },
          h('div', { class: 'mini', html: miniBoard(this.fenAfter(c.lines[0].moves.slice(0, Math.min(c.lines[0].moves.length, 6)))) }),
          h('div', { class: 'cc' }, h('b', {}, c.name), h('div', { class: 'small muted' }, `${c.group} · ${c.lines.length} ${T('lines')}`),
            h('p', { class: 'small' }, c.summary),
            h('div', { class: 'row gap wrap' },
              h('button', { class: 'btn tiny primary', onclick: () => App.go('openings', { course: c.id }) }, T('Open course')),
              st === 'all' ? h('span', { class: 'pill ok' }, '✓ ' + T('in your repertoire')) : h('button', { class: 'btn tiny', onclick: () => { this.addCourse(c.id); toast(T('Added to your repertoire')); App.go(this.pg()); } }, st === 'some' ? T('Add the rest') : '+ ' + T('Add all lines')))));
      }))));
    }
  },
  fenAfter(moves) { const c = new Chess(); moves.forEach(m => { try { c.move(m); } catch (e) { } }); return c.fen(); },
  renderCourse(root) {
    const c = this.courseById(this.course); if (!c) { this.view = 'library'; return this.renderLibrary(root); }
    c.lines.forEach(l => this.shape(c, l));
    const st = this.courseInRep(c);
    root.append(
      h('div', { class: 'row gap wrap', style: 'margin-bottom:10px' }, h('button', { class: 'btn', onclick: () => { this.view = 'library'; App.go(this.pg()); } }, '← ' + T('Course library'))),
      h('div', { class: 'card hero' },
        h('div', { class: 'small muted' }, c.group), h('h2', {}, c.name),
        ...c.intro.map(p => h('p', {}, p)),
        h('div', { class: 'plans' },
          h('div', {}, h('b', {}, '♔ ' + T('White\'s plans')), h('p', { class: 'small' }, c.plans.w || '')),
          h('div', {}, h('b', {}, '♚ ' + T('Black\'s plans')), h('p', { class: 'small' }, c.plans.b || ''))),
        h('div', { class: 'row gap wrap' },
          h('button', { class: 'btn primary', onclick: () => this.watch(c.lines[0]) }, '▶ ' + T('Start with the first lesson')),
          h('button', { class: 'btn', title: T('Every line of this opening, in random order; the opponent only varies inside this opening'), onclick: () => this.drillCourse(c.id) }, '🎯 ' + T('Drill this opening')),
          h('button', { class: 'btn', onclick: () => RepTree.open({ course: c.id }) }, '🌳 ' + T('All lines as one tree')),
          h('button', { class: 'btn', onclick: () => RepTree.open({ course: c.id }, 'recall') }, '🧠 ' + T('Recall the whole course')),
          st === 'all' ? h('button', { class: 'btn', onclick: () => { this.removeLines(c.lines.map(l => l.id)); App.go(this.pg()); } }, '✓ ' + T('In your repertoire (remove)')) : h('button', { class: 'btn', onclick: () => { this.addCourse(c.id); toast(T('Added to your repertoire')); App.go(this.pg()); } }, '+ ' + T('Add the whole course to my repertoire')))),
      h('div', { class: 'card' }, h('h3', {}, T('Lines')), h('p', { class: 'small muted' }, T('Watch = narrated lesson with every alternative. Study = play through it with explanations; you may also try your own moves and see what happens. Drill = find the moves yourself while the opponent varies its replies.')),
        h('div', { class: 'lines' }, ...c.lines.map(l => this.lineRow(l, false)))));
  },
  watch(l) { if (!this.isFree(l) && !Premium.gate('courses')) return; const c = this.courseById(l.course); Lessons.open(LessonLib.courseLine(c, l)); Lessons.playing = true; App.go('lessons', { view: 'player' }); },
  /* ---------- trainer: study (explanations shown) and drill (find the moves, opponent varies) ---------- */
  startQueue(lines, mode = 'drill') {
    if (mode === true) mode = 'study';
    if (lines.some(l => !this.isFree(l)) && !Premium.gate('courses')) return;
    this.home = App.page === 'drills' ? 'drills' : 'openings';
    this.queue = lines.slice(); this.mode = mode; this.view = 'train'; this.nextLine(); App.go(this.pg());
  },
  nextLine() { this.line = this.queue.shift() || null; this.idx = 0; this.errors = 0; this.offline = null; this.sideline = null; },
  renderTrainer(root) {
    if (!this.line) { this.view = 'list'; return this.renderList(root); }
    const l = this.line;
    const c = l.course ? this.courseById(l.course) : null;
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'oBoard' }),
        h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
          h('button', { class: 'btn', onclick: () => this.showMove() }, T('Show move')),
          h('button', { class: 'btn', onclick: () => this.restart() }, T('Restart line')),
          h('button', { class: 'btn', onclick: () => App.go('play', { fen: this.board.fen(), orientation: l.side }) }, T('Play from here')),
          h('button', { class: 'btn primary', onclick: () => { this.nextLine(); App.go(this.pg()); } }, this.queue.length ? `${T('Next line')} (${this.queue.length})` : T('Done')))),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('div', {}, h('div', { class: 'small muted' }, (l.side === 'w' ? T('You play White') : T('You play Black')) + ' · ' + (c ? c.name : l.chapter)), h('h2', {}, l.name)),
            h('button', { class: 'link', onclick: () => { if (this.home === 'drills') { this.view = 'list'; this.line = null; return App.go('drills'); } this.view = c ? 'course' : 'list'; App.go(this.pg()); } }, '← ' + T('back'))),
          h('div', { class: 'seg' }, ...[['study', 'Study'], ['drill', 'Drill']].map(([k, lab]) => h('button', { class: this.mode === k ? 'on' : '', onclick: () => { this.mode = k; App.go(this.pg()); } }, T(lab)))),
          h('div', { id: 'oStatus' }),
          h('div', { id: 'oWhy', class: 'why' }),
          h('div', { class: 'mono small olist', id: 'oMoves' })),
        h('div', { class: 'card', id: 'oAlts' }),
        h('div', { class: 'card small muted' }, this.mode === 'study'
          ? T('STUDY: the green arrow shows the course move and the panel says why. Want to know what happens after a different move? Just play it: the app explains it with Stockfish, then you can go back.')
          : T('DRILL: find the moves yourself. The opponent does not always play the main line: sometimes it picks one of the other options, and you must know the answer. Clean runs push the next review further out.')))));
    this.board = new Board($('#oBoard'), { orientation: l.side, movable: l.side, onUserMove: mv => this.userMove(mv) });
    this.restart();
  },
  restart() { this.idx = 0; this.offline = null; this.sideline = null; this.board.setFen(new Chess().fen()); this.board.movable = this.line.side; $('#oWhy').innerHTML = ''; this.advance(); },
  userTurn() { return (this.idx % 2 === 0) === (this.line.side === 'w'); },
  /* ---------- which openings a course covers: a drill never leaves them ---------- */
  GENERIC: new Set(["King's Pawn Game", "Queen's Pawn Game", "King's Knight Opening", "Indian Defense", "Zukertort Opening", "Horwitz Defense", "Van't Kruijs Opening", "Hungarian Opening", "Mieses Opening", "Saragossa Opening"]),
  famOf(n) { // "Queen's Pawn Game: London System" -> "London System"; "Italian Game: Two Knights" -> "Italian Game"
    if (!n) return null; const p = n[1].split(':').map(x => x.trim());
    if (!this.GENERIC.has(p[0])) return p[0];
    const v = p[1] && p[1].split(',')[0].trim(); return v && v !== 'Normal Variation' ? v : null;
  },
  famsAlong(moves) { const c = new Chess(), out = new Set(); for (const m of moves) { try { c.move(m); } catch (e) { break; } const f = this.famOf(OPENINGS[c.fen().split(' ').slice(0, 4).join(' ')]); if (f) out.add(f); } return out; },
  scopeOf(cid) {
    this._scope ||= {}; if (this._scope[cid]) return this._scope[cid];
    const c = this.courseById(cid); const s = new Set(); if (c) for (const l of c.lines) for (const f of this.famsAlong(l.moves)) s.add(f);
    return this._scope[cid] = s;
  },
  // true when the opponent's deviation at ply i keeps the game inside the openings this course teaches
  inScope(l, i, o) {
    if (!l.course || !window.OPENINGS) return true;
    const moves = l.moves.slice(0, i).concat([o.alt, o.reply]);
    const c = new Chess(); let n = null; for (const m of moves) { try { c.move(m); } catch (e) { return false; } n = OPENINGS[c.fen().split(' ').slice(0, 4).join(' ')] || n; }
    const f = this.famOf(n), scope = this.scopeOf(l.course);
    return !!f && [...scope].some(x => f === x || f.includes(x) || x.includes(f));
  },
  drillOptions(i) { return this.options(i).filter(o => this.inScope(this.line, i, o)); },
  // drill every line of one opening (your repertoire lines of it, or the whole course if none are in it yet)
  drillCourse(cid) {
    const c = this.courseById(cid); if (!c) return;
    let lines = c.lines.filter(l => this.inRep(l.id)); if (!lines.length) lines = c.lines.slice();
    if (Premium.locked('courses')) lines = lines.filter(l => this.isFree(l));
    lines.forEach(l => this.shape(c, l));
    this.startQueue(lines.sort(() => Math.random() - .5), 'drill');
  },
  // all opponent options at ply i: authored alternatives first, then engine ones
  options(i) {
    const l = this.line; const out = [];
    for (const a of ((l.alts || {})[i] || [])) out.push({ alt: a[0], reply: a[1], why: a[2], ev: a[3], cont: a[4] || [], authored: true });
    for (const a of ((l.auto || {})[i] || [])) out.push({ alt: a[0], reply: a[1], why: '', ev: a[2], cont: a[3] || [] });
    return out;
  },
  showWhy(i, played) {
    const l = this.line; const el = $('#oWhy'); if (!el) return;
    const san = played || l.moves[i]; const w = (l.why || [])[i] || '';
    const mover = i % 2 === 0 ? 'White' : 'Black';
    const fenB = this.fenAfter(l.moves.slice(0, i));
    let text = w;
    if (!text) { const f = Explain.facts(fenB, san); text = f ? f.text : ''; }
    el.innerHTML = `<p><span class="pill">${T(mover)}</span> <b class="mvbig">${esc(san)}</b> ${esc(text)}</p>`;
    const wn = (l.whynot || {})[i];
    if (wn && this.mode === 'study') el.insertAdjacentHTML('beforeend', wn.map(x => `<p class="small"><b>${T('Why not')} ${esc(x[0])}?</b> ${esc(x[1])}${x[2] && x[2].length ? ` <span class="muted mono">${esc(this.pgn(x[2], 3, i + 1))}</span>` : ''}</p>`).join(''));
  },
  showAlts(i) {
    const box = $('#oAlts'); if (!box) return;
    const l = this.line; const opts = this.options(i);
    if (this.mode !== 'study' || !opts.length) { box.style.display = 'none'; return; }
    box.style.display = '';
    const them = i % 2 === 0 ? T('White') : T('Black');
    const fenB = this.fenAfter(l.moves.slice(0, i));
    box.innerHTML = '';
    box.append(h('h3', {}, `${T('If')} ${them} ${T('plays something else here')}`),
      h('p', { class: 'small muted' }, `${T('Main line')}: ${l.moves[i]}. ${T('Tap an option to see it on the board.')}`),
      ...opts.map(o => {
        let why = o.why;
        if (!why) { try { const c = new Chess(fenB); c.move(o.alt); const f = Explain.facts(c.fen(), o.reply); why = f ? f.text : ''; } catch (e) { } }
        const row = h('div', { class: 'altrow' },
          h('div', {}, h('b', { class: 'mono' }, (i % 2 ? '…' : '') + o.alt), ' → ', h('b', { class: 'mono good' }, o.reply), ' ', h('span', { class: 'small muted' }, `(${fmtScore(o.ev)})`)),
          h('div', { class: 'small' }, why, o.cont && o.cont.length ? h('span', { class: 'muted mono' }, ' ' + T('Then') + ': ' + o.cont.join(' ')) : ''));
        row.addEventListener('click', () => {
          const c = new Chess(fenB); const a = c.move(o.alt); const r = c.move(o.reply);
          this.board.setFen(fenB); this.board.setArrows([{ from: a.from, to: a.to, color: 'rgba(230,140,30,.9)' }, { from: r.from, to: r.to, color: 'rgba(46,160,67,.9)' }]);
          $$('.altrow.on').forEach(x => x.classList.remove('on')); row.classList.add('on');
          this.previewing = true; $('#oStatus').innerHTML = `<p class="small">${T('Preview')}: ${esc(o.alt)} ${T('and your answer')} ${esc(o.reply)}. <button class="btn tiny" id="oBackPrev">${T('Back to the line')}</button></p>`;
          $('#oBackPrev').onclick = () => { this.previewing = false; this.board.setFen(fenB); $$('.altrow.on').forEach(x => x.classList.remove('on')); this.advance(true); };
        });
        return row;
      }));
  },
  advance(noAuto) {
    const l = this.line; if (!$('#oMoves')) return;
    $('#oMoves').innerHTML = l.moves.map((m, i) => `<span class="${i < this.idx ? 'pl' : ''}${i === this.idx - 1 ? ' cur' : ''}">${i % 2 === 0 ? (i / 2 + 1) + '.' : ''}${esc(m)}</span>`).join(' ');
    if (this.sideline) return;
    if (this.idx >= l.moves.length) return this.complete();
    if (!this.userTurn()) {
      $('#oAlts').style.display = 'none';
      if (noAuto) return;
      const i = this.idx;
      setTimeout(() => {
        if (this.line !== l || this.idx !== i) return;
        // drill: sometimes the opponent leaves the main line
        const opts = this.drillOptions(i);
        if (this.mode === 'drill' && opts.length && Math.random() < 0.35) {
          const o = opts[Math.floor(Math.random() * opts.length)];
          this.board.play(o.alt); this.sideline = o; this.board.movable = l.side;
          $('#oStatus').innerHTML = `<p class="warn">${T('The opponent left the main line with')} <b>${esc(o.alt)}</b>. ${T('Find the best answer.')}</p>`;
          return;
        }
        this.board.play(l.moves[i]); this.idx++; this.showWhy(i); this.advance();
      }, 450);
      return;
    }
    const on = openingName(this.board.chess);
    $('#oStatus').innerHTML = `<p>${on ? '<span class="muted small">' + esc(on[0] + ' ' + on[1]) + '</span><br>' : ''}${T('Your move.')}</p>`;
    if (this.mode === 'study') {
      this.arrow();
      // what the course move does, before you play it
      if (this.idx > 0) this.showAlts(this.idx - 1);
      const w = (l.why || [])[this.idx];
      if (w) $('#oStatus').insertAdjacentHTML('beforeend', `<p class="small"><b class="good">${esc(l.moves[this.idx])}</b>: ${esc(w)}</p>`);
    }
  },
  arrow() { const c = new Chess(this.board.fen()); const m = c.move(this.line.moves[this.idx]); this.board.setArrows([{ from: m.from, to: m.to }]); },
  userMove(mv) {
    if (this.explaining) return false;
    const c = new Chess(this.board.fen());
    let m; try { m = c.move(mv); } catch (e) { return false; }
    if (!m) return false;
    if (this.previewing) { this.previewing = false; this.board.setFen(this.fenAfter(this.line.moves.slice(0, this.idx))); return false; }
    // answering a sideline in the drill
    if (this.sideline) {
      const o = this.sideline;
      if (m.san === o.reply) {
        this.board.play(mv); Sound.good();
        const f = o.why || (Explain.facts(new Chess(c.fen()).fen(), o.reply) || {}).text || '';
        $('#oStatus').innerHTML = `<p class="good">✓ ${T('Correct!')} ${esc(o.reply)}</p><p class="small">${esc(o.why || '')}</p>`;
        this.sideline = null; this.idx = this.line.moves.length; this.complete(true); return true;
      }
      this.errors++; Sound.bad();
      this.explainOther(mv, m, o.reply);
      return false;
    }
    const exp = this.line.moves[this.idx];
    if (m.san === exp) { this.board.play(mv); const i = this.idx; this.idx++; this.showWhy(i); $('#oAlts').style.display = 'none'; this.advance(); return true; }
    if (this.mode === 'drill') this.errors++;
    Sound.bad();
    this.explainOther(mv, m, exp);
    return false;
  },
  // the user played something other than the course move: say what it does and what happens next
  async explainOther(mv, m, exp) {
    const fen = this.board.fen();
    const st = $('#oStatus');
    st.innerHTML = `<p class="bad">${esc(m.san)} ${T('is not the course move.')} ${T('Let me show you what happens after it…')}</p>`;
    this.explaining = true;
    this.board.play(mv);
    try {
      const r = await Explain.deep(fen, m.san, { depth: 13 });
      if (this.line == null || !$('#oStatus')) return;
      const R = Explain.render(r);
      const cmp = await Explain.deep(fen, exp, { depth: 13 });
      st.innerHTML = R.html + (cmp && cmp.evalText ? `<p class="small">${T('The course move')} <b>${esc(exp)}</b>: ${esc(cmp.text)} <span class="muted">(${esc(cmp.evalText)})</span></p>` : '') +
        `<button class="btn tiny" id="oUndo">↶ ${T('Take it back')}</button>`;
      if (r && r.reply) { const cc = new Chess(this.board.fen()); try { const rm = cc.move(r.reply.san); this.board.setArrows([{ from: rm.from, to: rm.to, color: 'rgba(210,70,60,.85)' }]); } catch (e) { } }
    } finally { this.explaining = false; }
    const u = $('#oUndo'); if (u) u.onclick = () => { this.board.undo(); this.board.setArrows([]); if (this.sideline) { st.innerHTML = `<p>${T('Find the best answer to')} ${esc(this.sideline.alt)}.</p>`; } else this.advance(); };
  },
  showMove() {
    if (this.mode === 'drill') this.errors++;
    if (this.sideline) { const c = new Chess(this.board.fen()); const m = c.move(this.sideline.reply); this.board.setArrows([{ from: m.from, to: m.to }]); return; }
    this.arrow();
  },
  complete(side) {
    const l = this.line, S = Store.data.openings.srs;
    const ok = this.errors === 0 || this.mode === 'study';
    if (this.inRep(l.id) || l.custom) { if (!S[l.id]) Store.logActivity('newLines'); S[l.id] = SRS.review(S[l.id], ok); }
    Store.logActivity('openingLines'); Store.save();
    Sound.good();
    const c = l.course ? this.courseById(l.course) : null;
    const pl = l.plans || (c && c.plans) || {};
    const ev = (l.evals || [])[l.moves.length - 1];
    $('#oAlts').style.display = '';
    $('#oAlts').innerHTML = '';
    $('#oAlts').append(h('h3', {}, T('Where you end up')),
      ev != null ? h('p', {}, `Stockfish: ${fmtScore(ev)}, ${Explain.evalWords(ev)}.`) : '',
      pl.w ? h('p', {}, h('b', {}, '♔ ' + T('White\'s plan') + ': '), pl.w) : '', pl.b ? h('p', {}, h('b', {}, '♚ ' + T('Black\'s plan') + ': '), pl.b) : '',
      l.trap ? h('p', { class: 'warnbox' }, '⚠ ' + l.trap) : '', ...this.afterTheory(l));
    const rep = this.inRep(l.id) || l.custom;
    $('#oStatus').insertAdjacentHTML('beforeend', `<p class="${ok ? 'good' : 'bad'}">${side ? T('Sideline handled!') : ok ? '✓ ' + T('Line complete!') : T('Done, with') + ' ' + this.errors + ' ' + T('mistake(s). It comes back tomorrow.')} ${rep ? T('Next review in') + ' ' + SRS.days(S[l.id]) + ' ' + T('day(s).') : ''}</p>`);
    if (Queue.session && !this.queue.length) $('#oStatus').append(Queue.continueButton());
    if (!rep) $('#oStatus').append(h('button', { class: 'btn tiny primary', onclick: e => { this.addLines([l.id]); e.target.replaceWith(h('span', { class: 'pill ok' }, '✓ ' + T('Added'))); } }, '+ ' + T('Add this line to my repertoire')));
  },
  // what happens after the course line ends: the ideas, what masters play here, and model games
  afterTheory(l) {
    const out = [], M = l.master, pct = (a, n) => Math.round(100 * a / Math.max(1, n));
    if (l.ideas && l.ideas.length) {
      out.push(h('h3', {}, T('After the theory: ideas')));
      out.push(h('ol', { class: 'ideas' }, ...l.ideas.map(([t, d, demo]) => h('li', {}, h('b', {}, t), ' ', d,
        demo && demo.length ? h('div', { class: 'small muted' }, T('For example') + ': ', h('button', { class: 'btn tiny', onclick: () => this.showDemo(l, demo) }, '▶ ' + demo.join(' '))) : ''))));
    }
    if (M && M.n >= 5) {
      out.push(h('h3', {}, T('In master games')));
      out.push(h('p', { class: 'small' }, `${M.n.toLocaleString()} ${T('games reached this position')}: ${T('White wins')} ${pct(M.w, M.n)}%, ${T('draws')} ${pct(M.d, M.n)}%, ${T('Black wins')} ${pct(M.b, M.n)}%.`));
      if (M.moves && M.moves.length) out.push(h('p', { class: 'small' }, T('Most played next') + ': ', ...M.moves.map(([san, n, w, d, b], i) => h('span', {}, (i ? ', ' : ''), h('b', {}, san), ` (${n.toLocaleString()}, ${T('White scores')} ${pct(w + d / 2, n)}%)`))));
      if (M.games && M.games.length) out.push(h('p', { class: 'small' }, T('Model games') + ': ', ...M.games.map(([id, wn, bn, yr, win], i) => h('span', {}, (i ? '; ' : ''), h('a', { href: 'https://lichess.org/' + id, target: '_blank', rel: 'noopener' }, `${wn} – ${bn}`), ` ${yr || ''} ${win === 'white' ? '1-0' : win === 'black' ? '0-1' : '½-½'}`))));
    }
    return out;
  },
  // play an idea's demo moves on the board from the line's end position, then go back
  showDemo(l, demo) {
    const ch = new Chess(); l.moves.forEach(m => ch.move(m)); const start = ch.fen();
    this.board.setFen(start); let i = 0;
    const bEl = $('#oBoard'); if (bEl && bEl.getBoundingClientRect().top < 0) bEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const step = () => { if (i >= demo.length) { setTimeout(() => this.board.setFen(start), 1600); return; } try { this.board.play(demo[i++]); } catch (e) { return; } setTimeout(step, 900); };
    setTimeout(step, 500);
  },
  /* ---------- custom lines ---------- */
  renderAdd(root) {
    let side = 'w';
    root.append(this.tabs('add'), h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'aBoard' })),
      h('div', { class: 'side' }, h('div', { class: 'card' },
        h('h2', {}, T('Add your own line')),
        h('p', { class: 'small muted' }, T('Play both sides\' moves on the board, or paste the moves (e.g. 1.d4 Nf6 2.c4 e6). Each move gets an automatic explanation in Study mode, and Stockfish can tell you what happens after other moves.')),
        h('label', {}, T('I play') + ' ', h('select', { id: 'aSide', onchange: e => { side = e.target.value; this.addBoard.flip(side); } }, h('option', { value: 'w' }, T('White')), h('option', { value: 'b' }, T('Black')))),
        h('input', { id: 'aName', placeholder: T('Line name, e.g. "vs Dutch: Staunton Gambit"') }),
        h('input', { id: 'aChapter', placeholder: T('Chapter (optional)') }),
        h('textarea', { id: 'aPgn', rows: 3, placeholder: T('Moves (optional, replaces board moves)') }),
        h('textarea', { id: 'aNote', rows: 3, placeholder: T('Your notes: the plan, key ideas, traps') }),
        h('div', { class: 'mono small', id: 'aMoves' }),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => { this.addBoard.undo(); upd(); } }, T('Undo')),
          h('button', { class: 'btn primary', onclick: () => save() }, T('Save line')))))));
    this.addBoard = new Board($('#aBoard'), { onUserMove: mv => { this.addBoard.play(mv); upd(); } });
    const upd = () => $('#aMoves').textContent = this.pgn(this.addBoard.chess.history());
    const save = () => {
      let moves = this.addBoard.chess.history();
      const txt = $('#aPgn').value.trim();
      if (txt) { const c = new Chess(); try { c.loadPgn(txt); moves = c.history(); } catch (e) { return toast(T('Could not read those moves.')); } }
      if (moves.length < 2) return toast(T('Play at least 2 moves.'));
      const id = 'C' + Date.now().toString(36);
      Store.data.openings.custom.push({ id, custom: true, side: $('#aSide').value, chapter: $('#aChapter').value || 'My lines', name: $('#aName').value || 'Custom line', moves, note: $('#aNote').value, plans: $('#aNote').value ? { [$('#aSide').value]: $('#aNote').value } : null });
      Store.save(); toast(T('Line saved')); this.view = 'list'; App.go(this.pg());
    };
  }
};
// the old global name now means "the lines in your repertoire"
Object.defineProperty(window, 'REPERTOIRE', { get: () => Openings.all(), configurable: true });
