/* Opening drills (Train): your repertoire as drills. The trainer itself is the one in Openings; it stays on this page. */
const Drills = {
  render(root) {
    const O = Openings;
    if (O.view === 'train' && O.home === 'drills' && O.line) return O.renderTrainer(root);
    if (O.home === 'drills' && O.view === 'train') { O.view = 'list'; O.home = null; }
    const mine = O.all();
    if (Queue.session) root.append(h('div', { class: 'card hero' }, h('b', {}, T('Opening lines done.')), ' ', Queue.continueButton()));
    if (!mine.length) return root.append(h('div', { class: 'card hero' },
      h('h2', {}, T('Nothing to drill yet')),
      h('p', {}, T('Drills use the openings in your repertoire. Choose the openings you play first, then come back here.')),
      h('button', { class: 'btn primary', onclick: () => { App.resetPage('openings'); Openings.view = 'library'; App.go('openings'); } }, T('Choose my openings'))));
    const due = O.due(), fresh = O.unlearned(), learned = mine.filter(l => O.card(l.id));
    const shuffle = a => a.slice().sort(() => Math.random() - .5);
    root.append(h('div', { class: 'card' },
      h('h2', {}, T('Drill your openings')),
      h('p', { class: 'muted' }, T('Find the moves yourself. The opponent sometimes leaves the main line, so you learn the answers too.')),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn primary', disabled: !due.length, onclick: () => O.startQueue(due) }, `🎯 ${T('Due lines')} (${due.length})`),
        h('button', { class: 'btn', disabled: !learned.length, onclick: () => O.startQueue(shuffle(learned).slice(0, 10)) }, `🔀 ${T('10 random lines I know')}`),
        h('button', { class: 'btn', disabled: !fresh.length, onclick: () => O.startQueue(fresh.slice(0, 3), 'study') }, `📖 ${T('Learn 3 new lines')} (${fresh.length})`)),
      h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
        ...['w', 'b'].filter(sd => mine.some(l => l.side === sd)).flatMap(sd => [
          h('button', { class: 'btn', onclick: () => O.startQueue(shuffle(mine.filter(l => l.side === sd))) }, '🎯 ' + T(sd === 'w' ? 'All my White lines' : 'All my Black lines')),
          h('button', { class: 'btn', onclick: () => RepTree.open({ side: sd }, 'recall') }, '🧠 ' + T(sd === 'w' ? 'Recall my White tree' : 'Recall my Black tree'))]))));
    const byCourse = {};
    for (const l of mine) (byCourse[l.course || 'custom'] ||= []).push(l);
    root.append(h('div', { class: 'card' }, h('h3', {}, T('By opening')),
      h('div', { class: 'lines' }, ...Object.entries(byCourse).map(([cid, lines]) => {
        const c = O.courseById(cid), d = lines.filter(l => O.card(l.id) && SRS.isDue(O.card(l.id))).length;
        return h('div', { class: 'line' },
          h('b', { class: 'lname' }, c ? (c.side === 'w' ? '♔ ' : '♚ ') + c.name : T('My own lines')),
          h('span', { class: 'muted small' }, ` ${lines.length} ${T('lines')}` + (d ? ` · ${d} ${T('due')}` : '')),
          h('span', { class: 'lbtns' }, h('button', { class: 'btn tiny primary', onclick: () => c ? O.drillCourse(cid) : O.startQueue(shuffle(lines)) }, '🎯 ' + T('Drill'))));
      })),
      h('p', { class: 'small muted', style: 'margin-top:8px' }, T('To add or remove openings, go to Learn → Openings.'))));
  }
};
