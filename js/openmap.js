/* All openings as one map of moves with a board: 1.e4, then 1...e5, then 2.Nf3 ... Each step shows only the few choices of that
   position. A course is found at the position where it starts; inside a course the same map goes on down to its lessons. */
'use strict';
const OpenMap = {
  path: [],          // where you are in the map of all openings
  at: {},            // where you are inside each course
  /* the positions where a course is found: by itself the moves that all its lessons share; here the ones that need more than that */
  HOMES: {
    caro_adv_w: ['e4 c6 d4 d5 e5'], french_adv: ['e4 e6 d4 d5 e5'], najdorf2: ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'], grunfeld: ['d4 Nf6 c4 g6 Nc3 d5'],
    kid: ['d4 Nf6 c4 g6 Nc3 Bg7'], kid2: ['d4 Nf6 c4 g6 Nc3 Bg7'], benoni_b: ['d4 Nf6 c4 c5'],
    qgd: ['d4 d5 c4 e6', 'd4 d5 Nf3', 'd4 d5 Bf4', 'd4 d5 Nc3', 'd4 d5 Bg5', 'd4 d5 e4', 'd4 d5 e3']
  },
  // courses about several side lines: found at each of those moves
  SPREAD: ['e4_rest_w', 'd4_rest', 'e5_gambits', 'antisic_b', 'english_b', 'flank_b', 'd4sys_b', 'indian_w'],
  homes(c) {
    if (c._homes) return c._homes;
    if (this.HOMES[c.id]) return c._homes = this.HOMES[c.id].map(x => x.split(' '));
    const L = c.lines, a = L[0].moves; let k = 0;
    while (k < a.length && L.every(l => l.moves[k] === a[k])) k++;
    if (!this.SPREAD.includes(c.id)) return c._homes = [a.slice(0, k)];
    return c._homes = [...new Set(L.map(l => l.moves.slice(0, k + 1).join(' ')))].map(x => x.split(' '));
  },
  tree(side) {
    const n = Openings.courses().length; if (this._t && this._t.side === side && this._t.n === n) return this._t.root;
    const node = sans => ({ sans, kids: new Map(), here: [], all: new Set() }), root = node([]);
    for (const c of Openings.courses()) if (c.side === side) for (const home of this.homes(c)) {
      let nd = root; nd.all.add(c);
      home.forEach((m, i) => { if (!nd.kids.has(m)) nd.kids.set(m, node(home.slice(0, i + 1))); nd = nd.kids.get(m); nd.all.add(c); });
      nd.here.push(c);
    }
    this._t = { side, n, root }; return root;
  },
  side() { return Store.data.settings.openSide === 'b' ? 'b' : 'w'; },
  size(set) { let n = 0; set.forEach(c => { n += c.lines.length; }); return n; },
  // the name of a position: its own, else the one of the last named position before it
  name(sans) { for (let k = sans.length; k > 0; k--) { const n = Openings.nodeName(sans.slice(0, k)); if (n) return n; } return ''; },
  // "Italian Game: Giuoco Piano" under the title "Italian Game" is only "Giuoco Piano"
  strip(nm, here) { const f = (here || '').split(':')[0]; return nm && f && nm.startsWith(f + ': ') ? nm.slice(f.length + 2) : nm; },
  nLessons(n) { return `${n} ${T(n === 1 ? 'lesson' : 'lessons')}`; },
  nCourses(n) { return `${n} ${T(n === 1 ? 'course' : 'courses')}`; },

  /* ---------- the board with its list of choices ---------- */
  mount(root, o) {
    const bar = h('div', { class: 'row gap ombar' },
      h('button', { class: 'btn', id: 'omBack', onclick: () => this.back() }, '◀ ' + T('Back')),
      h('button', { class: 'btn', 'aria-label': T('Start'), title: T('Start'), onclick: () => this.go(o.start || []) }, '⏮'),
      h('button', { class: 'btn', 'aria-label': T('Turn the board'), title: T('Turn the board'), onclick: () => this.board.flip() }, '⇅'));
    root.append(h('div', { class: 'train omap', id: 'omap' }, h('div', { class: 'boardcol' }, h('div', { class: 'crumbs', id: 'omCrumbs' }), h('div', { id: 'omBoard' }), bar), h('div', { class: 'side', id: 'omSide', 'aria-live': 'polite' })));
    this.o = o; this.cur = null;
    this.board = new Board($('#omBoard'), { orientation: o.side, movable: 'turn', onUserMove: mv => this.userMove(mv) });
    this.go(o.path, true);
  },
  back() { const c = this.cur; if (c && c.up) this.go(c.up); else if (this.o.leave) this.o.leave(this.cur ? this.cur.path : []); },
  go(path, first) {
    const o = this.o, was = this.cur, v = o.view(path); this.cur = v; o.save(v.path);
    const c = new Chess(); let last = null; v.path.forEach(m => { const x = c.move(m); last = { from: x.from, to: x.to }; });
    this.board.setFen(c.fen(), last);
    this.board.setArrows(v.items.filter(x => x.san).map(x => { const y = new Chess(c.fen()).move(x.san); return { from: y.from, to: y.to, color: 'rgba(46,160,67,.6)' }; }));
    const cr = $('#omCrumbs'), sd = $('#omSide'); cr.innerHTML = ''; sd.innerHTML = '';
    cr.append(h('button', { class: 'link' + (v.path.length ? '' : ' on'), onclick: () => o.jump([]) }, T('Start')));
    v.path.forEach((m, i) => cr.append(h('button', { class: 'link mono' + (i === v.path.length - 1 ? ' on' : ''), onclick: () => o.jump(v.path.slice(0, i + 1)) }, i % 2 === 0 ? `${i / 2 + 1}.${m}` : m)));
    sd.append(...v.body);
    $('#omBack').disabled = !v.up && !o.leave;
    if (!first && was) { const m = $('#omap'); if (m && m.getBoundingClientRect().top < 0) m.scrollIntoView({ block: 'start' }); }
  },
  userMove(mv) {
    const c = new Chess(this.board.fen()); let m = null; try { m = c.move(mv); } catch (e) { }
    const x = m && this.cur.items.find(i => i.san === m.san);
    if (x) return x.go();
    if (m) toast(T('There is no lesson for this move here. The green arrows show the moves that have lessons.'), 3500);
    this.go(this.cur.path);
  },
  // one choice: the move, its name, and what is behind it
  row(o) {
    return h('div', { class: 'omrow' + (o.course ? ' oc' : ''), role: 'button', tabindex: 0, onclick: o.go, onkeydown: e => { if (e.key === 'Enter') o.go(); } },
      o.label ? h('b', { class: 'mono ommv' }, o.label) : '', h('span', { class: 'omt' }, h('b', {}, o.name), o.sub ? h('small', { class: 'muted' }, o.sub) : ''), o.mark ? h('span', { class: 'pill ok' }, o.mark) : '', h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'));
  },
  short(c) { return c.name.replace(/ \(as (White|Black)\)$/, ''); },
  courseRow(c, path, label) {
    const st = Openings.courseInRep(c), go = () => { delete this.at[c.id]; this.from = { id: c.id, path }; App.go('openings', { course: c.id }); };
    return this.row({ course: true, label, name: this.short(c), sub: `${T('Course')} · ${this.nLessons(c.lines.length)}`, mark: st === 'all' ? '✓' : '', go });
  },

  /* ---------- the map of all openings ---------- */
  renderAll(root) {
    const side = this.side();
    root.append(h('div', { class: 'row gap omtop' }, h('div', { class: 'seg', role: 'tablist', 'aria-label': T('You play') }, ...[['w', '♔ ' + T('I play White')], ['b', '♚ ' + T('I play Black')]].map(([k, lab]) =>
      h('button', { class: side === k ? 'on' : '', role: 'tab', 'aria-selected': String(side === k), onclick: () => { Store.data.settings.openSide = k; Store.save(); App.go(Openings.pg()); } }, lab))),
      h('button', { class: 'btn', title: T('Search an opening'), 'aria-label': T('Search an opening'), onclick: () => { Openings.libBy = 'name'; App.go(Openings.pg()); } }, '🔍 ', h('span', {}, T('By name')))));
    this.mount(root, { side, path: this.path, start: [], save: p => { this.path = p; }, jump: p => this.go(p), view: p => this.viewAll(this.tree(side), p) });
  },
  viewAll(tree, path) {
    let nd = tree; const p = []; for (const m of path) { const k = nd.kids.get(m); if (!k) break; nd = k; p.push(m); }
    const items = [], rows = [];
    const kids = [...nd.kids.entries()].sort((a, b) => this.size(b[1].all) - this.size(a[1].all)), here = this.name(p);
    for (const [san, kid] of kids) {
      const only = kid.all.size === 1 ? [...kid.all][0] : null, label = Openings.moveLabel(kid.sans);
      let k = kid; if (!only) while (!k.here.length && k.kids.size === 1) k = [...k.kids.values()][0]; // moves without a choice are played for you
      if (only) { let e = kid; while (e.kids.size) e = [...e.kids.values()][0]; const r = this.courseRow(only, e.sans, label); items.push({ san, go: () => r.click() }); rows.push(r); continue; }
      const nm = this.name(kid.sans), go = () => this.go(k.sans); items.push({ san, go });
      const cs = [...new Set([...kid.all].map(c => this.short(c).replace(/ \([^)]*\)/g, '').split(':')[0]))];
      rows.push(this.row({ label, name: this.strip([nm, this.name(k.sans)].find(x => x && x !== here), here) || cs.slice(0, 3).join(', ') + (cs.length > 3 ? '…' : ''), sub: this.nCourses(kid.all.size), go }));
    }
    const mine = (p.length % 2 === 0) === (this.o.side === 'w');
    const body = [h('h2', { class: 'omh' }, p.length ? here || Openings.moveLabel(p) : T(this.o.side === 'w' ? 'How do you want to start?' : 'What does White play?'))];
    if (nd.here.length) body.push(h('div', { class: 'omsec' }, T(nd.here.length === 1 ? 'The course for this position' : 'Courses for this position')), ...nd.here.map(c => this.courseRow(c, p)));
    if (rows.length) body.push(h('div', { class: 'omsec' }, T(mine ? 'Your next move' : p.length % 2 === 0 ? 'White\'s next move' : 'Black\'s next move')), ...rows);
    // one step back is the last position that had a choice
    let up = null; if (p.length) { let k = tree, q = []; const stops = [[]]; for (const m of p.slice(0, -1)) { k = k.kids.get(m); q = [...q, m]; if (k.here.length || k.kids.size > 1) stops.push(q); } up = stops[stops.length - 1]; }
    return { path: p, items, body, up };
  },

  /* ---------- inside one course: the same map, down to the lessons ---------- */
  lines(c) { const n = Depth.get(), all = Openings.showDeep ? c.lines : c.lines.filter(l => (l.level || 1) <= n); return all.length ? all : c.lines.slice(0, 1); },
  has(L, p) { return L.filter(l => p.every((m, i) => l.moves[i] === m)); },
  // play on while every lesson here plays the same move
  forward(L, p) { p = p.slice(); while (L.length > 1 && L.every(l => l.moves.length > p.length + 1 && l.moves[p.length] === L[0].moves[p.length])) p.push(L[0].moves[p.length]); return p; },
  home(c) {
    const L = this.lines(c), f = this.from && this.from.id === c.id ? this.from.path : null;
    for (const p of [f, ...this.homes(c)]) if (p && this.has(L, p).length) return p;
    return [];
  },
  renderCourse(root, c) {
    const home = this.home(c), up = p => { this.path = p; Store.data.settings.openSide = c.side; Openings.view = 'library'; Openings.libBy = 'moves'; App.go('openings'); };
    let common = 0; const L = this.lines(c); while (common < home.length && L.every(l => l.moves[common] === L[0].moves[common])) common++; // before this the course has no choice: the map of all openings takes over
    this.mount(root, { side: c.side, path: this.at[c.id] || home, start: home, save: p => { this.at[c.id] = p; }, leave: () => up(home),
      jump: p => p.length < common || !p.length ? up(p) : this.go(p), view: p => this.viewCourse(c, p, home) });
  },
  viewCourse(c, path, home) {
    const all = this.lines(c); let p = path.slice(); while (p.length && !this.has(all, p).length) p.pop();
    let L = this.has(all, p); p = this.forward(L, p);
    const items = [], rows = [], groups = new Map(), done = Store.data.lessons || {};
    for (const l of L) { const m = l.moves[p.length]; if (!groups.has(m)) groups.set(m, []); groups.get(m).push(l); }
    const lesson = (l, label) => {
      const go = () => Openings.watch(l);
      return Openings.lineRow(Openings.shape(c, l), false, false, { mv: label, seen: done['rep-' + l.id], freq: c.lines[0] !== l ? Rarity.at(l.freq, Math.max(Depth.get(), l.level || 1)) : null });
    };
    const first = L[0], here = this.name(p), few = L.length <= 4;
    for (const [san, g] of [...groups.entries()].sort((a, b) => b[1].includes(first) - a[1].includes(first) || b[1].length - a[1].length)) {
      const label = san ? Openings.moveLabel([...p, san]) : '';
      if (few || g.length === 1) { g.forEach(l => rows.push([1, lesson(l, label)])); if (san) items.push({ san, go: () => Openings.watch(g[0]) }); continue; }
      const q = this.forward(g, [...p, san]), nm = [this.name([...p, san]), this.name(q)].find(x => x && x !== here), go = () => this.go([...p, san]);
      items.push({ san, go }); rows.push([0, this.row({ label, name: this.strip(nm, here) || g[0].name.replace(/^[^:]+: /, ''), sub: this.nLessons(g.length), go })]);
    }
    rows.sort((a, b) => a[0] - b[0]);
    const mine = (p.length % 2 === 0) === (c.side === 'w'), inRep = L.every(l => Openings.inRep(l.id));
    const folders = rows.filter(r => !r[0]).map(r => r[1]), less = rows.filter(r => r[0]).map(r => r[1]);
    const body = [h('h2', { class: 'omh' }, here || this.short(c)), h('div', { class: 'small muted' }, this.nLessons(L.length) + ' ' + T('from this position')),
      h('div', { class: 'row gap wrap omact' }, h('button', { class: 'btn primary', onclick: () => Openings.watch(first) }, '▶ ' + T(L.length === 1 ? 'Start the lesson' : 'Start the main line')),
        h('button', { class: 'btn', onclick: () => Openings.startQueue(L.map(l => Openings.shape(c, l)), 'drill') }, '🎯 ' + T('Drill')),
        h('button', { class: 'btn' + (inRep ? ' ok' : ''), onclick: () => { if (inRep) Openings.removeLines(L.map(l => l.id)); else { Openings.addLines(L.map(l => l.id)); toast(T('Added to your repertoire')); } this.go(p); } }, inRep ? '✓ ' + T('In my repertoire') : '+ ' + T('Add to my repertoire')))];
    if (folders.length) body.push(h('div', { class: 'omsec' }, T(mine ? 'Your next move' : 'The opponent\'s next move')), ...folders);
    if (less.length) body.push(h('div', { class: 'omsec' }, T(less.length === 1 ? 'Lesson' : 'Lessons')), h('div', { class: 'lines' }, ...less));
    // what the opponent can play before the position where the course starts
    if (p.length >= home.length || !p.length) {
      const early = [];
      for (let i = 0; i < Math.min(home.length, p.length); i++) { const pre = p.slice(0, i), S = this.has(all, pre), alt = new Map(); S.forEach(l => { const m = l.moves[i]; if (m && m !== p[i]) alt.set(m, (alt.get(m) || 0) + 1); }); alt.forEach((n, m) => early.push([[...pre, m], n])); }
      if (early.length && this.same(p, this.forward(this.has(all, home), home))) body.push(h('div', { class: 'omsec' }, T('If the game goes another way before this')), h('div', { class: 'row gap wrap' }, ...early.sort((a, b) => b[1] - a[1]).map(([q, n]) => h('button', { class: 'btn tiny mono', title: this.name(q), onclick: () => this.go(q) }, `${Openings.moveLabel(q)} (${n})`))));
    }
    const hidden = c.lines.length - c.lines.filter(l => (l.level || 1) <= Depth.get()).length;
    if (hidden) body.push(h('button', { class: 'link small', style: 'margin-top:10px', onclick: () => { Openings.showDeep = !Openings.showDeep; this.go(p); } }, Openings.showDeep ? T('Hide the lessons for deeper levels') : `${T('Show the lessons for deeper levels')} (${hidden})`));
    let up = null; { let q = p.slice(0, -1); while (q.length) { const S = this.has(all, q); if (new Set(S.map(l => l.moves[q.length])).size > 1) { up = q; break; } q = q.slice(0, -1); } }
    if (this.same(p, this.forward(this.has(all, home), home))) up = null;
    return { path: p, items, body, up };
  },
  same(a, b) { return a.join(' ') === b.join(' '); }
};
