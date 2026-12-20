/* Repertoire tree: every line of a course (or of your whole White / Black repertoire) merged into one
   organised tree. Browse it move by move with the reasons, see every branch, and "Recall" it:
   the app walks you through every branch in order and you play your side from memory. */
'use strict';
const RepTree = {
  scope: null, root: null, cur: null, board: null, mode: 'browse', rec: null,
  /* ---------- build ---------- */
  sourceLines(scope) {
    if (scope.course) { const c = Openings.courseById(scope.course); return c ? c.lines.map(l => Openings.shape(c, l)) : []; }
    return Openings.all().filter(l => l.side === scope.side);
  },
  // the tree holds what the lessons teach at your depth: deeper lines and side lines come with a deeper level
  depth() { return this.lv || Depth.get(); },
  build(scope) {
    const n = this.depth();
    const lines = this.sourceLines(scope).filter(l => l.custom || !l.level || l.level <= n);
    const side = scope.course ? (Openings.courseById(scope.course) || {}).side : scope.side;
    const root = { san: null, fen: new Chess().fen(), kids: [], ply: 0, lines: new Set(), parent: null };
    const child = (node, san, extra) => {
      let k = node.kids.find(x => x.san === san);
      if (!k) {
        const c = new Chess(node.fen); let m; try { m = c.move(san); } catch (e) { return null; }
        k = { ord: (this._ord = (this._ord || 0) + 1), san: m.san, from: m.from, to: m.to, fen: c.fen(), kids: [], ply: node.ply + 1, parent: node, lines: new Set(), why: '', kind: 'main', ...extra };
        node.kids.push(k);
      } else if (extra && extra.kind === 'main' && k.kind !== 'main') Object.assign(k, extra);
      return k;
    };
    for (const l of lines) {
      const c = l.custom ? null : Openings.courseById(l.course);
      const L = c ? LessonLib.lineAt(c, l, n) : { moves: l.moves, why: i => (l.why || [])[i] || '', alts: {} };
      let nd = root; root.lines.add(l.id);
      L.moves.forEach((san, i) => {
        const nx = child(nd, san, { kind: 'main' }); if (!nx) return;
        nx.why = nx.why || L.why(i) || ''; nx.lines.add(l.id);
        if (!nx.lineName) { nx.lineName = l.name; nx.course = l.chapter; }
        // the opponent's other options here, with your answer
        for (const a of (L.alts[i] || [])) {
          const an = child(nd, a.alt, { kind: 'alt' }); if (!an) continue;
          an.lines.add(l.id); an.altOf = an.altOf || l.name;
          const rn = child(an, a.reply, { kind: 'alt' }); if (rn) { rn.why = rn.why || a.why || ''; rn.lines.add(l.id); rn.ev = a.ev; }
        }
        nd = nx;
      });
      const n2 = nd;
      n2.endOf = (n2.endOf || []).concat(l.name);
      n2.plans = l.plans || n2.plans;
    }
    // main moves first, then authored sidelines
    const sort = n => { n.kids.sort((a, b) => (a.kind === 'main' ? 0 : 1) - (b.kind === 'main' ? 0 : 1) || a.ord - b.ord); n.kids.forEach(sort); };
    sort(root);
    return { root, side, lines };
  },
  leaves(n, out = []) { if (!n.kids.length) out.push(n); else n.kids.forEach(k => this.leaves(k, out)); return out; },
  path(n) { const p = []; while (n && n.san) { p.unshift(n); n = n.parent; } return p; },
  title(scope) { if (scope.course) { const c = Openings.courseById(scope.course); return c ? c.name : ''; } return scope.side === 'w' ? T('My White repertoire') : T('My Black repertoire'); },
  open(scope, mode = 'browse') { if (mode === 'recall' && !Premium.gate('recall')) return; this.scope = scope; this.mode = mode; this.cur = null; this.rec = null; Openings.view = 'tree'; App.go('openings'); },
  /* ---------- page ---------- */
  render(root) {
    if (!this.scope) { Openings.view = 'list'; return Openings.renderList(root); }
    const T0 = this.build(this.scope); this.tree = T0;
    if (!T0.lines.length) { root.append(h('div', { class: 'card' }, h('p', {}, T('No lines here yet. Add openings to your repertoire first.')), h('button', { class: 'btn', onclick: () => { Openings.view = 'library'; App.go('openings'); } }, T('Course library')))); return; }
    this.cur = this.cur && this.find(this.path(this.cur).map(n => n.san)) || T0.root;
    const leaves = this.leaves(T0.root).length;
    root.append(h('div', { class: 'row gap wrap', style: 'margin-bottom:10px' },
      h('button', { class: 'btn', onclick: () => { Openings.view = this.scope.course ? 'course' : 'list'; if (this.scope.course) Openings.course = this.scope.course; App.go('openings'); } }, '← ' + T('back')),
      h('div', { class: 'seg', style: 'margin:0' },
        h('button', { class: this.mode === 'browse' ? 'on' : '', onclick: () => { this.mode = 'browse'; this.rec = null; App.go('openings'); } }, '🌳 ' + T('Browse the tree')),
        h('button', { class: this.mode === 'revise' ? 'on' : '', title: T('Every variation played through in order, one branch after another'), onclick: () => { this.mode = 'revise'; this.rec = null; this.rv = null; App.go('openings'); } }, '⚡ ' + T('Revise all lines')),
        h('button', { class: this.mode === 'recall' ? 'on' : '', onclick: () => { if (!Premium.gate('recall')) return; this.mode = 'recall'; this.rec = null; App.go('openings'); } }, '🧠 ' + T('Recall every branch') + Premium.lock('recall'))),
      h('label', { class: 'small', style: 'display:flex;gap:6px;align-items:center' }, T('Depth'),
        h('select', { 'aria-label': T('Lesson depth'), onchange: e => { this.lv = +e.target.value; this.rv = null; this.rec = null; App.go('openings'); } },
          ...LESSON_DEPTHS.map(d => h('option', { value: d.n, selected: d.n === this.depth() }, Depth.label(d.n)))))),
      h('div', { class: 'train' },
        h('div', { class: 'boardcol' }, h('div', { id: 'rtBoard' }),
          this.mode === 'revise' ? h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
            // in revision the buttons under the board run the revision, so on a phone they are right under your thumb
            h('button', { class: 'btn', 'aria-label': T('Previous branch'), onclick: () => this.rvBranch(-1) }, '⏪'),
            h('button', { class: 'btn', 'aria-label': T('Back'), onclick: () => this.rvStep(-1) }, '◀'),
            h('button', { class: 'btn primary', id: 'rvPlay2', onclick: () => this.rvToggle() }, '▶ ' + T('Play')),
            h('button', { class: 'btn', 'aria-label': T('Forward'), onclick: () => this.rvStep(1) }, '▶'),
            h('button', { class: 'btn', 'aria-label': T('Next branch'), onclick: () => this.rvBranch(1) }, '⏩'),
            h('button', { class: 'btn', onclick: () => this.board.flip() }, '⇅')) :
          h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
            h('button', { class: 'btn', 'aria-label': T('Start'), onclick: () => this.go(T0.root) }, '⏮'),
            h('button', { class: 'btn', 'aria-label': T('Back'), onclick: () => this.cur.parent && this.go(this.cur.parent) }, '◀'),
            h('button', { class: 'btn', 'aria-label': T('Forward'), onclick: () => this.cur.kids[0] && this.go(this.cur.kids[0]) }, '▶'),
            h('button', { class: 'btn', 'aria-label': T('End of line'), onclick: () => { let n = this.cur; while (n.kids[0]) n = n.kids[0]; this.go(n); } }, '⏭'),
            h('button', { class: 'btn', onclick: () => this.board.flip() }, '⇅'),
            h('button', { class: 'btn', onclick: () => App.go('play', { fen: this.board.fen(), orientation: T0.side }) }, T('Play from here')))),
        h('div', { class: 'side' },
          h('div', { class: 'card' },
            h('div', { class: 'small muted' }, `${T0.side === 'w' ? T('You play White') : T('You play Black')} · ${T0.lines.length} ${T('lines')} · ${leaves} ${T('branches')}`),
            h('h2', {}, this.title(this.scope)),
            h('div', { id: 'rtInfo' })),
          this.mode === 'recall' ? h('div', { class: 'card', id: 'rtRecall' }) : this.mode === 'revise' ? h('div', { class: 'card', id: 'rtRevise' }) : '',
          this.mode !== 'recall' ? h('div', { class: 'card' }, h('div', { class: 'row between' }, h('h3', {}, T('The tree')), h('span', { class: 'small muted' }, T('tap a move'))), h('div', { class: 'rtree mono', id: 'rtTree' })) : '')));
    this.board = new Board($('#rtBoard'), { orientation: T0.side, movable: this.mode === 'recall' ? T0.side : this.mode === 'revise' ? 'none' : 'turn', onUserMove: mv => this.userMove(mv) });
    if (this.mode === 'recall') this.startRecall(); else if (this.mode === 'revise') { this.drawTree(); this.startRevise(); } else { this.drawTree(); this.go(this.cur); }
    this._keys && document.removeEventListener('keydown', this._keys);
    this._keys = e => { if (App.page !== 'openings' || Openings.view !== 'tree' || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (this.mode === 'revise') { const k = { ArrowRight: () => this.rvStep(1), ArrowLeft: () => this.rvStep(-1), ArrowDown: () => this.rvBranch(1), ArrowUp: () => this.rvBranch(-1), ' ': () => this.rvToggle() }[e.key]; if (k) { e.preventDefault(); k(); } return; }
      if (this.mode !== 'browse') return; if (e.key === 'ArrowLeft' && this.cur.parent) this.go(this.cur.parent); if (e.key === 'ArrowRight' && this.cur.kids[0]) this.go(this.cur.kids[0]); if (e.key === 'ArrowDown') { const p = this.cur.parent; if (p) { const i = p.kids.indexOf(this.cur); if (p.kids[i + 1]) this.go(p.kids[i + 1]); } } if (e.key === 'ArrowUp') { const p = this.cur.parent; if (p) { const i = p.kids.indexOf(this.cur); if (i > 0) this.go(p.kids[i - 1]); } } };
    document.addEventListener('keydown', this._keys);
  },
  find(sans) { let n = this.tree.root; for (const s of sans) { n = n.kids.find(k => k.san === s); if (!n) return null; } return n; },
  num(n) { return Math.floor((n.ply - 1) / 2) + 1 + (n.ply % 2 ? '.' : '…'); },
  /* the tree as nested variations: main continuation inline, other branches indented, each labelled */
  drawTree() {
    const el = $('#rtTree'); if (!el) return; el.innerHTML = '';
    const mv = (n, forceNum) => {
      const b = h('span', { class: 'rtm' + (n.kind === 'alt' ? ' alt' : '') + ((n.ply % 2 === 1) === (this.tree.side === 'w') ? ' mine' : ''), 'data-k': this.path(n).map(x => x.san).join(' '), onclick: () => this.go(n) }, (forceNum || n.ply % 2 === 1 ? this.num(n) + ' ' : '') + n.san);
      n._el = b; return b;
    };
    const line = (start, container) => {
      let row = h('div', { class: 'rtline' }); container.append(row);
      row.append(mv(start, true), ' ');
      let n = start, force = false;
      while (n.kids.length) {
        const [main, ...others] = n.kids;
        row.append(mv(main, force), ' '); force = false;
        if (others.length) {
          const box = h('div', { class: 'rtvars' });
          for (const o of others) {
            const vr = h('div', { class: 'rtvar' + (o.kind === 'alt' ? ' alt' : '') }, h('span', { class: 'rtlab' }, o.kind === 'alt' ? '↯ ' + T('if they play') : (o.course && main && o.course !== main.course ? o.course : (o.lineName || ''))));
            box.append(vr); line(o, vr);
          }
          container.append(box);
          if (main.kids.length) { row = h('div', { class: 'rtline' }); container.append(row); force = true; }
        }
        n = main;
      }
      if (n.endOf) row.append(h('span', { class: 'rtend' }, '■ ' + n.endOf.join(' / ')));
    };
    for (const k of this.tree.root.kids) { const vr = h('div', { class: 'rtvar top' }); el.append(vr); line(k, vr); }
  },
  go(n) {
    if (this.mode === 'revise' && this.rv) { this.rvStop(); const j = this.rv.F.findIndex(f => f.node === n); if (j >= 0 || !n.san) this.rvShow(n.san ? j : -1); return; }
    this.cur = n; const T0 = this.tree;
    this.board.setFen(n.fen, n.san ? { from: n.from, to: n.to } : null);
    this.board.setArrows(n.kids.map((k, i) => ({ from: k.from, to: k.to, color: i === 0 ? 'rgba(46,160,67,.85)' : k.kind === 'alt' ? 'rgba(230,140,30,.85)' : 'rgba(80,140,220,.85)' })));
    $$('#rtTree .rtm.on').forEach(e => e.classList.remove('on'));
    if (n._el) { n._el.classList.add('on'); const tr = $('#rtTree'); const r = n._el.getBoundingClientRect(), tr2 = tr.getBoundingClientRect(); if (r.top < tr2.top || r.bottom > tr2.bottom) tr.scrollTop += r.top - tr2.top - 60; }
    const info = $('#rtInfo'); if (!info) return;
    const who = n.ply % 2 === 1 ? T('White') : T('Black');
    let why = n.why;
    if (n.san && !why && n.parent) { const f = Explain.facts(n.parent.fen, n.san); why = f ? f.text : ''; }
    info.innerHTML = '';
    if (n.san) info.append(h('p', {}, h('span', { class: 'pill' }, who), ' ', h('b', { class: 'mvbig' }, this.num(n) + ' ' + n.san), ' ', why || ''));
    else info.append(h('p', { class: 'muted' }, T('Start position. The green arrow is the main move; blue arrows are other lines in this tree; orange arrows are the opponent\'s sidelines that you have an answer for.')));
    if (n.kind === 'alt') info.append(h('p', { class: 'small warn' }, T('Sideline: the opponent left the main line here.')));
    if (n.kids.length) {
      const mine = (n.ply % 2 === 0) === (T0.side === 'w');
      info.append(h('div', { class: 'small muted', style: 'margin:6px 0 4px' }, mine ? T('Your move here:') : T('The opponent can play:')),
        h('div', { class: 'row gap wrap' }, ...n.kids.map((k, i) => h('button', { class: 'btn tiny' + (i === 0 ? ' primary' : ''), onclick: () => this.go(k) }, (k.kind === 'alt' ? '↯ ' : '') + k.san + (k.lineName && n.kids.length > 1 && k.kind === 'main' ? ' · ' + k.lineName : '')))));
    } else {
      info.append(h('p', { class: 'small good' }, '■ ' + T('End of the line') + (n.endOf ? ': ' + n.endOf.join(' / ') : '')));
      if (n.plans && (n.plans.w || n.plans.b)) info.append(h('p', { class: 'small' }, h('b', {}, T('Plans') + ': '), T0.side === 'w' ? n.plans.w || '' : n.plans.b || ''));
    }
  },
  /* ---------- revise: every variation played through depth-first, automatically or step by step ---------- */
  rvFrames() {
    const F = [];
    const walk = n => n.kids.forEach((k, i) => { if (i > 0) F.push({ back: n, next: k }); F.push({ node: k }); walk(k); });
    walk(this.tree.root);
    let b = 1; F.forEach(f => { if (f.back) b++; f.branch = b; });
    return { F, branches: b };
  },
  startRevise() {
    const { F, branches } = this.rvFrames();
    const old = this.rv; const speed = (old && old.speed) || +(Store.data.settings.reviseSpeed || 1200);
    this.rv = { F, branches, i: -1, playing: false, speed, notes: old ? old.notes : Store.data.settings.reviseNotes !== false };
    this.rvPanel(); this.rvShow(-1);
  },
  rvPanel() {
    const R = this.rv, box = $('#rtRevise'); if (!box) return;
    box.innerHTML = '';
    box.append(h('h3', {}, '⚡ ' + T('Revise all lines')),
      h('p', { class: 'small muted' }, T('Every variation of the tree, played through in order: one line to its end, then back to the last branch point for the next one.')),
      h('div', { class: 'row gap wrap', style: 'align-items:center' },
        h('button', { class: 'btn', 'aria-label': T('Restart'), title: T('Restart'), onclick: () => { this.rvStop(); this.rvShow(-1); } }, '⏮'),
        h('button', { class: 'btn', 'aria-label': T('Previous branch'), title: T('Previous branch (↑)'), onclick: () => this.rvBranch(-1) }, '⏪'),
        h('button', { class: 'btn', 'aria-label': T('Back'), title: T('Back (←)'), onclick: () => this.rvStep(-1) }, '◀'),
        h('button', { class: 'btn primary', id: 'rvPlay', onclick: () => this.rvToggle() }, R.playing ? '⏸ ' + T('Pause') : '▶ ' + T('Play')),
        h('button', { class: 'btn', 'aria-label': T('Forward'), title: T('Forward (→)'), onclick: () => this.rvStep(1) }, '▶'),
        h('button', { class: 'btn', 'aria-label': T('Next branch'), title: T('Next branch (↓)'), onclick: () => this.rvBranch(1) }, '⏩'),
        h('select', { 'aria-label': T('Speed'), onchange: e => { R.speed = +e.target.value; Store.data.settings.reviseSpeed = R.speed; Store.save(); } },
          ...[[500, T('Very fast')], [900, T('Fast')], [1500, T('Normal')], [2600, T('Slow')]].map(([v, t]) => h('option', { value: v, selected: v === R.speed }, t))),
        h('label', { class: 'chk small', style: 'margin:0' }, h('input', { type: 'checkbox', checked: R.notes, onchange: e => { R.notes = e.target.checked; Store.data.settings.reviseNotes = R.notes; Store.save(); this.rvShow(R.i); } }), ' ' + T('Notes'))),
      h('div', { id: 'rvStat', class: 'small muted', style: 'margin-top:8px' }),
      bar0(0),
      h('div', { id: 'rvPath', class: 'mono small', style: 'margin-top:8px;line-height:1.7' }),
      h('div', { id: 'rvMsg', style: 'margin-top:6px' }));
  },
  rvShow(i, animate) {
    const R = this.rv; if (!R) return;
    R.i = Math.max(-1, Math.min(i, R.F.length - 1));
    const f = R.F[R.i], side = this.tree.side;
    const node = !f ? this.tree.root : f.node || f.back;
    if (f && f.node && animate && this.board.fen() === f.node.parent.fen) this.board.play(f.node.san);
    else this.board.setFen(node.fen, node.san ? { from: node.from, to: node.to } : null);
    this.board.setArrows(f && f.back ? [{ from: f.next.from, to: f.next.to, color: f.next.kind === 'alt' ? 'rgba(230,140,30,.85)' : 'rgba(80,140,220,.85)' }] : []);
    // the tree beside highlights where we are
    $$('#rtTree .rtm.on').forEach(e => e.classList.remove('on'));
    if (node._el) { node._el.classList.add('on'); const tr = $('#rtTree'); if (tr) { const r = node._el.getBoundingClientRect(), r2 = tr.getBoundingClientRect(); if (r.top < r2.top || r.bottom > r2.bottom) tr.scrollTop += r.top - r2.top - 60; } }
    const st = $('#rvStat'), path = $('#rvPath'), msg = $('#rvMsg'); if (!st) return;
    const b = f ? f.branch : 1;
    st.textContent = `${T('Branch')} ${b} / ${R.branches} · ${T('step')} ${R.i + 1} / ${R.F.length}`;
    const bar = st.nextElementSibling; if (bar && bar.firstChild) bar.firstChild.style.width = (100 * (R.i + 1) / R.F.length) + '%';
    path.innerHTML = '';
    const p = this.path(node);
    p.forEach((x, k) => { if (k && x.ply % 2 === 1) path.append(' '); path.append(h('span', { class: (x.kind === 'alt' ? 'rvalt' : '') + (k === p.length - 1 ? ' rvcur' : ''), style: k === p.length - 1 ? 'font-weight:700;text-decoration:underline' : x.kind === 'alt' ? 'color:var(--warn,#c80)' : '' }, (x.ply % 2 === 1 || k === 0 ? this.num(x) + ' ' : '') + x.san + ' ')); });
    msg.innerHTML = '';
    if (!f) { msg.append(h('p', { class: 'muted small' }, T('Press Play to run through every line, or step with the arrows.'))); return; }
    if (f.back) {
      const lab = f.next.kind === 'alt' ? T('Side line') : (f.next.lineName || '');
      msg.append(h('p', {}, h('b', {}, '↩ ' + T('Back to') + ' ' + (f.back.san ? this.num(f.back) + ' ' + f.back.san : T('the start')) + ': '), (f.next.kind === 'alt' ? '↯ ' : '') + this.num(f.next) + ' ' + f.next.san + (lab ? ' · ' + lab : '')));
      return;
    }
    const n = f.node, mine = (n.ply % 2 === 1) === (side === 'w');
    const label = n.kind === 'alt' ? '↯ ' + T('Side line') + (n.altOf ? ' · ' + n.altOf : '') : (n.lineName || '');
    msg.append(h('div', { class: 'small muted' }, label));
    msg.append(h('p', { style: 'margin:4px 0' }, h('span', { class: 'pill' + (mine ? ' ok' : '') }, mine ? T('You') : T('Opponent')), ' ', h('b', { class: 'mvbig' }, this.num(n) + ' ' + n.san), R.notes && n.why ? ' ' + n.why : ''));
    if (!n.kids.length) msg.append(h('p', { class: 'small good' }, '■ ' + T('End of the line') + (n.endOf ? ': ' + n.endOf.join(' / ') : '')));
  },
  rvDelay() { const R = this.rv, f = R.F[R.i]; if (!f) return 400; const n = f.node; return f.back ? R.speed * 1.2 : (n && !n.kids.length ? R.speed * 1.8 : R.speed) + (R.notes && n && n.why ? Math.min(2500, n.why.length * 12) * (R.speed / 1500) : 0); },
  rvTick() {
    const R = this.rv; if (!R || !R.playing || this.mode !== 'revise' || !$('#rtRevise')) return;
    if (R.i >= R.F.length - 1) { this.rvStop(); const m = $('#rvMsg'); if (m) m.append(h('p', { class: 'good' }, '🎉 ' + T('Every line revised.'))); Store.logActivity('openingLines'); return; }
    this.rvShow(R.i + 1, true);
    R.t = setTimeout(() => this.rvTick(), this.rvDelay());
  },
  rvToggle() { const R = this.rv; if (!R) return; if (R.playing) return this.rvStop(); if (R.i >= R.F.length - 1) this.rvShow(-1); R.playing = true; ['#rvPlay', '#rvPlay2'].forEach(id => { const b = $(id); if (b) b.textContent = '⏸ ' + T('Pause'); }); clearTimeout(R.t); R.t = setTimeout(() => this.rvTick(), 250); },
  rvStop() { const R = this.rv; if (!R) return; R.playing = false; clearTimeout(R.t); ['#rvPlay', '#rvPlay2'].forEach(id => { const b = $(id); if (b) b.textContent = '▶ ' + T('Play'); }); },
  rvStep(d) { const R = this.rv; if (!R) return; this.rvStop(); this.rvShow(R.i + d, d > 0); },
  rvBranch(d) {
    const R = this.rv; if (!R) return; this.rvStop();
    const cur = R.i < 0 ? 0 : R.F[R.i].branch, want = cur + d;
    if (want < 1) return this.rvShow(-1);
    const j = R.F.findIndex(f => f.branch === want); if (j >= 0) this.rvShow(j);
  },
  /* ---------- recall: every branch in order, you play your side ---------- */
  startRecall() {
    const leaves = this.leaves(this.tree.root);
    const S = Store.data.openings.treeRecall || (Store.data.openings.treeRecall = {});
    this.rec = { leaves, i: 0, errors: 0, missed: [], perfect: 0, key: this.scope.course || 'side-' + this.scope.side };
    this.recNext(true);
  },
  recNext(first) {
    const R = this.rec; const box = $('#rtRecall'); if (!box) return;
    if (R.i >= R.leaves.length) return this.recDone();
    const leaf = R.leaves[R.i]; R.path = this.path(leaf); R.branchErr = 0;
    // start from where this branch leaves the previous one, so you do not replay the same moves again and again
    let start = 0;
    if (!first && R.prevPath) { while (start < R.path.length - 1 && R.prevPath[start] === R.path[start]) start++; }
    R.pos = start;
    const at = start ? R.path[start - 1] : this.tree.root;
    this.board.setFen(at.fen, at.san ? { from: at.from, to: at.to } : null); this.board.setArrows([]);
    this.recStatus(start ? `${T('Branch')} ${R.i + 1}: ${T('continuing from')} ${this.num(at)} ${at.san}` : `${T('Branch')} ${R.i + 1}`);
    this.recAdvance();
  },
  recStatus(msg, cls) {
    const R = this.rec; const box = $('#rtRecall'); if (!box) return;
    box.innerHTML = '';
    box.append(h('h3', {}, T('Recall every branch')),
      h('p', { class: 'small muted' }, T('Play your moves from memory. The opponent plays every branch of the tree in turn, including the sidelines you learned. Wrong moves are shown and the lines go back into your review.')),
      h('div', { class: 'row gap wrap', style: 'align-items:center' }, h('b', {}, `${Math.min(R.i + 1, R.leaves.length)} / ${R.leaves.length}`), h('span', { class: 'small muted' }, `${T('branches')} · ${R.perfect} ${T('perfect')} · ${R.errors} ${T('mistakes')}`)),
      bar0(100 * R.i / R.leaves.length),
      h('p', { class: cls || '' }, msg),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn tiny', onclick: () => this.recHint() }, T('Show move')),
        h('button', { class: 'btn tiny', onclick: () => { this.rec.i++; this.rec.prevPath = this.rec.path; this.recNext(); } }, T('Skip branch'))));
  },
  recAdvance() {
    const R = this.rec, side = this.tree.side;
    if (R.pos >= R.path.length) {
      if (!R.branchErr) R.perfect++;
      const leaf = R.path[R.path.length - 1];
      Sound.good();
      this.recStatus(`✓ ${T('Branch done')}${leaf.endOf ? ': ' + leaf.endOf.join(' / ') : ''}.`, 'good');
      R.i++; R.prevPath = R.path;
      setTimeout(() => this.rec === R && this.recNext(), 900); return;
    }
    const n = R.path[R.pos]; const mine = (n.ply % 2 === 1) === (side === 'w');
    if (!mine) {
      setTimeout(() => { if (this.rec !== R) return; this.board.play(n.san); R.pos++; this.recAdvance(); }, 420);
    } else this.board.movable = side;
  },
  recHint() { const R = this.rec; if (!R || !R.path[R.pos]) return; const n = R.path[R.pos]; this.board.setArrows([{ from: n.from, to: n.to }]); R.branchErr++; },
  userMove(mv) {
    if (this.mode !== 'recall') {
      // browsing: a move that is in the tree follows it; any other move is explained
      const n = this.cur.kids.find(k => k.from === mv.from && k.to === mv.to);
      if (n) { this.go(n); return false; }
      const fen = this.cur.fen; const c = new Chess(fen); let m; try { m = c.move(mv); } catch (e) { return false; }
      this.board.play(mv);
      $('#rtInfo').innerHTML = `<p class="muted">${esc(m.san)}: ${T('not in this tree. Asking Stockfish…')}</p>`;
      Explain.deep(fen, m.san, { depth: 12 }).then(r => { if ($('#rtInfo')) { $('#rtInfo').innerHTML = Explain.render(r).html; $('#rtInfo').append(h('button', { class: 'btn tiny', onclick: () => this.go(this.cur) }, '↶ ' + T('Back to the tree'))); } });
      return false;
    }
    const R = this.rec; if (!R) return false;
    const n = R.path[R.pos]; if (!n) return false;
    if (mv.from === n.from && mv.to === n.to) { this.board.play(n.san); R.pos++; this.board.setArrows([]); this.recAdvance(); return true; }
    // a different move that is also in the tree (another of your lines) is not wrong, but this branch wants the other one
    const sib = n.parent && n.parent.kids.find(k => k.from === mv.from && k.to === mv.to);
    R.errors++; R.branchErr++; Sound.bad();
    for (const id of n.lines) { const S = Store.data.openings.srs; if (Openings.inRep(id) && S[id]) S[id] = SRS.review(S[id], false); }
    Store.save();
    this.recStatus(sib ? `${esc(sib.san)} ${T('is in your tree too, but this branch continues with another move. Try again.')}` : `✗ ${T('Not your move here. Try again (or press Show move).')}`, 'bad');
    if (R.branchErr >= 2) this.recHint();
    return false;
  },
  recDone() {
    const R = this.rec; Store.logActivity('openingLines');
    const S = Store.data.openings.treeRecall || (Store.data.openings.treeRecall = {});
    S[R.key] = { date: today(), branches: R.leaves.length, perfect: R.perfect, errors: R.errors };
    Store.save(); Sound.good();
    const box = $('#rtRecall'); box.innerHTML = '';
    box.append(h('h3', {}, '🎉 ' + T('Whole tree recalled')),
      h('p', {}, `${R.perfect} / ${R.leaves.length} ${T('branches without a mistake')}, ${R.errors} ${T('mistakes in total')}.`),
      R.errors ? h('p', { class: 'small muted' }, T('The lines where you went wrong are back in your review queue.')) : '',
      h('div', { class: 'row gap wrap' }, h('button', { class: 'btn primary', onclick: () => { this.rec = null; App.go('openings'); } }, T('Again')), h('button', { class: 'btn', onclick: () => { this.mode = 'browse'; this.rec = null; App.go('openings'); } }, T('Browse the tree'))),
      Queue.continueButton());
  }
};
window.RepTree = RepTree;
