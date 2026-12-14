/* Opening Explorer: every named opening as a tree on one board, numbered eval arrows (click to play),
   masters statistics, key ideas, live engine, and a branch-by-branch trainer. */
'use strict';
const Explorer = {
  idx: null, path: [0], board: null, flip: false, engineOn: false, masters: {}, trainer: null,
  init() {
    if (this.idx) return;
    this.idx = {}; OTREE.nodes.forEach((n, i) => this.idx[n[0]] = i);
  },
  node(i) { const n = OTREE.nodes[i]; return { i, fen: n[0] + ' 0 1', name: n[1] >= 0 ? OTREE.names[n[1]].split('|') : null, ev: n[2], best: n[3], kids: n[4] }; },
  cur() { return this.node(this.path[this.path.length - 1]); },
  nameAt() { for (let k = this.path.length - 1; k >= 0; k--) { const n = this.node(this.path[k]); if (n.name) return n.name; } return null; },
  epdOf(fen) { return fen.split(' ').slice(0, 4).join(' '); },
  ideasFor(name) {
    if (!name) return null;
    const full = name[1];
    const parts = full.split(':'); const fam = parts[0].trim();
    const cands = Object.keys(OIDEAS).filter(k => full === k || full.startsWith(k + ':') || full.startsWith(k + ',') || full.startsWith(k));
    cands.sort((a, b) => b.length - a.length);
    const out = [];
    if (cands[0]) out.push([cands[0], OIDEAS[cands[0]]]);
    if (cands[0] && cands[0] !== fam && OIDEAS[fam]) out.push([fam, OIDEAS[fam]]);
    return out;
  },
  /* moves from the current node sorted best-first for side to move */
  kids(n) {
    const turn = n.fen.split(' ')[1];
    return n.kids.map(([san, ci]) => { const c = this.node(ci); return { san, ci, ev: c.ev, name: c.name }; })
      .sort((a, b) => turn === 'w' ? (b.ev - a.ev) : (a.ev - b.ev));
  },
  fmt(cp) { if (cp == null) return '?'; if (Math.abs(cp) > 9000) return (cp > 0 ? '#' : '-#'); return (cp > 0 ? '+' : '') + (cp / 100).toFixed(1); },
  quality(diff) { return diff <= 25 ? 'rgba(46,160,67,.85)' : diff <= 70 ? 'rgba(212,167,44,.85)' : 'rgba(210,70,60,.85)'; },
  render(root, args = {}) {
    this.init();
    if (args.fen) { const i = this.idx[this.epdOf(args.fen)]; if (i != null) this.path = this.pathTo(i) || [0]; }
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'xBoard' }),
        h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
          h('button', { class: 'btn', onclick: () => this.go(0) }, '⏮ Start'),
          h('button', { class: 'btn', onclick: () => this.back() }, '◀ Back'),
          h('button', { class: 'btn', onclick: () => { this.flip = !this.flip; this.board.flip(this.flip ? 'b' : 'w'); this.drawArrows(); } }, '⇅ Flip'),
          h('label', { class: 'chk', style: 'margin:0' }, h('input', { type: 'checkbox', checked: this.engineOn, onchange: e => { this.engineOn = e.target.checked; this.update(); } }), ' Live Stockfish'),
          h('button', { class: 'btn primary', onclick: () => this.openTrainer() }, '🎯 Train from here'))),
      h('div', { class: 'side' },
        h('div', { class: 'card', id: 'xHead' }),
        h('div', { class: 'card', id: 'xTrain', style: 'display:none' }),
        h('div', { class: 'card' }, h('h3', {}, 'Moves in this position'), h('div', { id: 'xMoves' }),
          h('p', { class: 'small muted' }, 'Eval = Stockfish (depth 15, + is good for White). Arrows: green = best, yellow = playable, red = dubious. Click an arrow or a row to play it. Masters = games from the Lichess masters database (2200+).')),
        h('div', { class: 'card', id: 'xIdeas' }),
        h('div', { class: 'card' }, h('h3', {}, 'Find an opening'),
          h('input', { id: 'xSearch', placeholder: 'Type a name: Najdorf, Caro-Kann Advance, London…', oninput: e => this.search(e.target.value) }),
          h('div', { id: 'xResults', class: 'small' })))));
    this.board = new Board($('#xBoard'), { orientation: this.flip ? 'b' : 'w', onUserMove: mv => this.userMove(mv) });
    this.update();
  },
  pathTo(target) { // BFS from root
    const prev = { 0: -1 }, q = [0];
    while (q.length) { const i = q.shift(); if (i === target) break; for (const [, c] of OTREE.nodes[i][4]) if (!(c in prev)) { prev[c] = i; q.push(c); } }
    if (!(target in prev)) return null;
    const p = []; for (let i = target; i !== -1; i = prev[i]) p.unshift(i); return p;
  },
  go(i) { this.path = this.pathTo(i) || [0]; this.offbook = null; this.update(); },
  back() { if (this.offbook) { this.offbook = null; } else if (this.path.length > 1) this.path.pop(); this.update(); },
  playKid(san) {
    const n = this.cur(); const k = n.kids.find(x => x[0] === san);
    if (k) { this.path.push(k[1]); this.offbook = null; Sound.move(); this.update(); }
  },
  userMove(mv) {
    if (this.trainer) return this.trainerMove(mv);
    const base = this.offbook ? this.offbook.fen : this.cur().fen;
    const c = new Chess(base); let m; try { m = c.move(mv); } catch (e) { return false; }
    const i = this.idx[this.epdOf(c.fen())];
    if (i != null && !this.offbook) { const p = this.pathTo(i); this.path = p; this.offbook = null; Sound.move(); this.update(); return true; }
    this.offbook = { fen: c.fen(), san: (this.offbook ? this.offbook.san + ' ' : '') + m.san, last: { from: m.from, to: m.to } };
    Sound.move(); this.update(); return true;
  },
  update() {
    const n = this.cur();
    const fen = this.offbook ? this.offbook.fen : n.fen;
    let last = null;
    if (!this.offbook && this.path.length > 1) { const p = this.node(this.path[this.path.length - 2]); const c = new Chess(p.fen); const san = p.kids.find(k => k[1] === n.i)[0]; const m = c.move(san); last = { from: m.from, to: m.to }; }
    this.board.setFen(fen, this.offbook ? this.offbook.last : last);
    this.drawArrows();
    this.renderHead(); this.renderMoves(); this.renderIdeas(); this.loadMasters(fen); if (this.engineOn) this.runEngine(fen);
  },
  movesText() {
    const sans = []; for (let k = 1; k < this.path.length; k++) { const p = this.node(this.path[k - 1]); sans.push([p.kids.find(x => x[1] === this.path[k])[0], k]); }
    return sans;
  },
  renderHead() {
    const el = $('#xHead'); if (!el) return; el.innerHTML = '';
    const nm = this.nameAt(); const n = this.cur();
    el.append(h('div', { class: 'row between' }, h('h2', {}, nm ? nm[1] : 'Starting position'), nm ? h('span', { class: 'pill' }, nm[0]) : ''),
      h('div', { class: 'mono small crumbs' }, ...this.movesText().map(([san, k], j) => h('span', { class: 'crumb', onclick: () => { this.path = this.path.slice(0, k + 1); this.offbook = null; this.update(); } }, (j % 2 === 0 ? (j / 2 + 1) + '.' : '') + san)),
        this.offbook ? h('span', { class: 'bad' }, ' ' + this.offbook.san + ' (out of book)') : ''),
      h('div', { class: 'evalbar-row' }, h('span', { class: 'muted small' }, 'Evaluation: '), h('b', {}, this.offbook ? '…' : this.fmt(n.ev)),
        h('span', { class: 'muted small' }, ' · ' + (n.kids.length ? n.kids.length + ' known continuations' : 'end of known theory: time for plans!'))));
  },
  drawArrows() {
    if (this.trainer) return;
    if (this.offbook) { this.board.setArrows(this.engineArrows || []); return; }
    const n = this.cur(); const ks = this.kids(n);
    if (!ks.length) { this.board.setArrows(this.engineArrows || []); return; }
    const turn = n.fen.split(' ')[1]; const bestEv = ks[0].ev;
    const arr = ks.slice(0, 7).map(k => {
      const c = new Chess(n.fen); const m = c.move(k.san);
      const diff = Math.abs(bestEv - k.ev);
      return { from: m.from, to: m.to, color: this.quality(diff), label: this.fmt(k.ev), onclick: () => this.playKid(k.san), title: k.san + (k.name ? ' · ' + k.name[1] : ''), width: 14 };
    });
    this.board.setArrows(arr.reverse().concat(this.engineArrows || []));
  },
  renderMoves() {
    const el = $('#xMoves'); if (!el) return; el.innerHTML = '';
    if (this.trainer) { el.append(h('p', { class: 'muted' }, 'Hidden while you train: no peeking!')); return; }
    const n = this.cur();
    if (this.offbook) { el.append(h('p', { class: 'muted' }, 'You left the known opening tree. Turn on Live Stockfish to see the best moves, or press Back.')); return; }
    const ks = this.kids(n); const ms = this.masters[this.epdOf(n.fen)];
    const msMap = {}; if (ms && ms.moves) ms.moves.forEach(m => msMap[m.san] = m);
    const rows = ks.map(k => ({ ...k, ms: msMap[k.san] }));
    if (ms && ms.moves) ms.moves.forEach(m => { if (!rows.find(r => r.san === m.san)) rows.push({ san: m.san, ev: null, ms: m, extra: true }); });
    const bestEv = ks.length ? ks[0].ev : 0;
    el.append(h('table', { class: 'tbl mvtbl' }, h('tr', {}, h('th', {}, 'Move'), h('th', {}, 'Eval'), h('th', {}, 'Masters'), h('th', {}, 'W / D / B'), h('th', {}, 'Leads to')),
      ...rows.map(r => {
        const tot = r.ms ? r.ms.white + r.ms.draws + r.ms.black : 0;
        const bar = tot ? h('div', { class: 'wdl' }, h('i', { class: 'w', style: `width:${100 * r.ms.white / tot}%` }), h('i', { class: 'd', style: `width:${100 * r.ms.draws / tot}%` }), h('i', { class: 'b', style: `width:${100 * r.ms.black / tot}%` })) : '';
        return h('tr', { class: 'click', onclick: () => r.extra ? this.userMove(this.sanToMove(n.fen, r.san)) : this.playKid(r.san) },
          h('td', {}, h('b', {}, r.san)), h('td', { style: r.ev != null ? 'color:' + this.quality(Math.abs(bestEv - r.ev)) : '' }, r.ev != null ? this.fmt(r.ev) : '–'),
          h('td', {}, tot ? tot.toLocaleString() : ''), h('td', { style: 'min-width:90px' }, bar), h('td', { class: 'small muted' }, r.name ? r.name[1].replace(/^[^:]+: ?/, '') || r.name[1] : (r.extra ? '(masters only)' : '')));
      })));
  },
  sanToMove(fen, san) { const c = new Chess(fen); const m = c.move(san); return { from: m.from, to: m.to, promotion: m.promotion }; },
  renderIdeas() {
    const el = $('#xIdeas'); if (!el) return; el.innerHTML = '';
    const ids = this.ideasFor(this.nameAt());
    el.append(h('h3', {}, '💡 Key ideas'));
    if (!ids || !ids.length) { el.append(h('p', { class: 'muted small' }, 'Pick a first move to see the ideas. General rules: fight for the centre, develop knights before bishops, castle early, don\'t move a piece twice without a reason, and connect your rooks.')); return; }
    for (const [k, v] of ids) {
      el.append(h('div', { class: 'idea' }, h('b', {}, k), h('p', {}, v[0]),
        v[1] ? h('p', {}, h('span', { class: 'tag w' }, 'White'), ' ' + v[1]) : '', v[2] ? h('p', {}, h('span', { class: 'tag b' }, 'Black'), ' ' + v[2]) : '', v[3] ? h('p', { class: 'warnbox small' }, '⚠ ' + v[3]) : ''));
    }
    el.append(h('button', { class: 'btn', onclick: () => App.go('lessons', { course: 'openings', name: this.nameAt() }) }, '▶ Watch the narrated lesson'));
  },
  async loadMasters(fen) {
    const k = this.epdOf(fen); if (this.masters[k] !== undefined) return;
    this.masters[k] = null;
    try {
      const r = await fetch('https://explorer.lichess.ovh/masters?moves=12&topGames=0&fen=' + encodeURIComponent(fen));
      if (r.ok) { this.masters[k] = await r.json(); if (App.page === 'explorer' && this.epdOf(this.offbook ? this.offbook.fen : this.cur().fen) === k) this.renderMoves(); }
    } catch (e) { }
  },
  async runEngine(fen) {
    this.engineArrows = [];
    const r = await Engine.analyse(fen, { depth: 16, multipv: 3 });
    if (!r || App.page !== 'explorer' || (this.offbook ? this.offbook.fen : this.cur().fen) !== fen) return;
    const sgn = fen.split(' ')[1] === 'w' ? 1 : -1;
    this.engineArrows = r.lines.map((L, j) => ({ ...uciToMove(L.pv[0]), color: 'rgba(40,110,220,.75)', dash: true, width: 10, label: (j ? '' : '★') + fmtScore(sgn * L.cp, L.mate != null ? sgn * L.mate : null), onclick: () => this.userMove(uciToMove(L.pv[0])) }));
    this.drawArrows();
  },
  search(q) {
    const el = $('#xResults'); el.innerHTML = ''; q = q.trim().toLowerCase(); if (q.length < 3) return;
    const hits = [];
    OTREE.nodes.forEach((n, i) => { if (n[1] >= 0 && OTREE.names[n[1]].toLowerCase().includes(q)) hits.push([i, OTREE.names[n[1]]]); });
    hits.sort((a, b) => a[1].length - b[1].length);
    el.append(...hits.slice(0, 15).map(([i, nm]) => h('div', { class: 'click res', onclick: () => this.go(i) }, nm.replace('|', ' · '))));
  },
  /* ---------------- Branch trainer ---------------- */
  openTrainer() {
    const el = $('#xTrain'); el.style.display = ''; el.innerHTML = '';
    const n = this.cur();
    el.append(h('h3', {}, '🎯 Branch trainer'),
      h('p', { class: 'small' }, 'The app plays EVERY known reply for the other side, one branch after another. You find the good moves for your side. Each branch ends when theory ends or the depth limit is reached, and you get the evaluation and the plan for that position.'),
      h('div', { class: 'row gap wrap' },
        h('label', {}, 'I play ', h('select', { id: 'tSide' }, h('option', { value: 'w', selected: !this.flip }, 'White'), h('option', { value: 'b', selected: this.flip }, 'Black'))),
        h('label', {}, 'Depth ', h('select', { id: 'tDepth' }, ...[[6, '3 moves'], [10, '5 moves'], [16, '8 moves'], [30, 'to the end of theory']].map(([v, l]) => h('option', { value: v, selected: v === 10 }, l)))),
        h('label', {}, 'Accept moves within ', h('select', { id: 'tTol' }, ...[[30, '0.3 pawns of best'], [60, '0.6 pawns'], [100, '1.0 pawn']].map(([v, l]) => h('option', { value: v, selected: v === 60 }, l))))),
      h('div', { class: 'row gap', style: 'margin-top:8px' }, h('button', { class: 'btn primary', onclick: () => this.startTrainer(+$('#tDepth').value, $('#tSide').value, +$('#tTol').value) }, 'Start'), h('button', { class: 'btn', onclick: () => this.stopTrainer() }, 'Close')),
      h('div', { id: 'tStatus' }));
  },
  startTrainer(depth, side, tol) {
    const start = this.path[this.path.length - 1];
    this.offbook = null;
    this.trainer = { start, startPath: this.path.slice(), side, depth, tol, stack: [], branches: 0, mistakes: 0, startPly: this.path.length - 1, done: false };
    this.flip = side === 'b'; this.board.flip(side); this.board.movable = side;
    this.board.setArrows([]); this.engineArrows = [];
    this.renderMoves();
    this.trainerStep();
  },
  stopTrainer() { this.trainer = null; this.board.movable = 'turn'; $('#xTrain').style.display = 'none'; this.update(); },
  tStatus(html) { const el = $('#tStatus'); if (el) el.innerHTML = html; },
  trainerStep() {
    const TS = this.trainer; if (!TS) return;
    const n = this.cur(); const turn = n.fen.split(' ')[1];
    this.board.setFen(n.fen); this.renderHead(); this.renderIdeas();
    const depthUsed = this.path.length - 1 - TS.startPly;
    const ks = this.kids(n);
    if (!ks.length || depthUsed >= TS.depth) return this.branchEnd(ks.length ? 'Depth limit reached.' : 'End of known theory.');
    if (turn === TS.side) {
      this.tStatus(`<p><b>Your move</b> (${turn === 'w' ? 'White' : 'Black'}). Branch ${TS.branches + 1} · mistakes so far: ${TS.mistakes}</p>`);
      this.board.movable = TS.side; return;
    }
    // opponent: take next unexplored reply at this node
    let fr = TS.stack.find(f => f.node === n.i);
    if (!fr) { fr = { node: n.i, kids: ks.map(k => k.san), idx: 0, plen: this.path.length }; TS.stack.push(fr); }
    const san = fr.kids[fr.idx];
    this.tStatus(`<p class="muted">Opponent plays <b>${san}</b> (reply ${fr.idx + 1} of ${fr.kids.length} here)</p>`);
    setTimeout(() => { if (this.trainer !== TS) return; this.playKidQuiet(san); this.trainerStep(); }, 600);
  },
  playKidQuiet(san) { const n = this.cur(); const k = n.kids.find(x => x[0] === san); if (k) { this.path.push(k[1]); Sound.move(); } },
  async trainerMove(mv) {
    const TS = this.trainer; const n = this.cur();
    const c = new Chess(n.fen); let m; try { m = c.move(mv); } catch (e) { return false; }
    const ks = this.kids(n); const best = ks[0];
    const sgn = TS.side === 'w' ? 1 : -1;
    const k = ks.find(x => x.san === m.san);
    if (k) {
      const loss = sgn * (best.ev - k.ev);
      if (loss <= TS.tol) { this.playKidQuiet(m.san); this.tStatus(`<p class="good">✓ ${m.san} (${this.fmt(k.ev)})${k.san !== best.san ? ' is fine; the top choice was ' + best.san : ''}</p>`); setTimeout(() => this.trainerStep(), 500); return true; }
      TS.mistakes++; Sound.bad();
      this.tStatus(`<p class="bad">✗ ${m.san} is a known move but evaluates ${this.fmt(k.ev)} (best: ${best.san} ${this.fmt(best.ev)}). Try again.</p>`);
      return false;
    }
    // not in the tree: ask the engine
    this.tStatus('<p class="muted">That move is not in the opening tree; checking with Stockfish…</p>');
    const r = await Engine.analyse(c.fen(), { depth: 14 });
    const ev = r ? (c.turn() === 'w' ? r.score : -r.score) : null;
    if (ev != null && sgn * (best.ev - ev) <= TS.tol) {
      this.board.play(mv);
      this.tStatus(`<p class="good">✓ ${m.san} is playable (${this.fmt(ev)}) but leaves known theory.</p>`);
      return this.branchEnd('You left the book with a good move.', ev);
    }
    TS.mistakes++; Sound.bad();
    this.tStatus(`<p class="bad">✗ ${m.san} evaluates ${ev == null ? '?' : this.fmt(ev)}; the best is ${best.san} (${this.fmt(best.ev)}). Try again.</p>`);
    return false;
  },
  branchEnd(reason, evOverride) {
    const TS = this.trainer; TS.branches++;
    const n = this.cur(); const ev = evOverride != null ? evOverride : n.ev;
    const nm = this.nameAt(); const ids = this.ideasFor(nm);
    const plan = ids && ids[0] ? (TS.side === 'w' ? ids[0][1][1] : ids[0][1][2]) : '';
    Sound.good(); Store.logActivity('openingLines');
    // find next branch
    let fr; while ((fr = TS.stack[TS.stack.length - 1]) && fr.idx >= fr.kids.length - 1) TS.stack.pop();
    const more = !!fr;
    this.tStatus(`<div class="branchend"><b>Branch ${TS.branches} complete.</b> ${reason}<br>Position: ${nm ? esc(nm[1]) : ''} · eval <b>${this.fmt(ev)}</b> (${Math.abs(ev) < 40 ? 'balanced' : (ev > 0) === (TS.side === 'w') ? 'you are better' : 'you are worse'})
      ${plan ? '<br><span class="small">Your plan here: ' + esc(plan) + '</span>' : ''}</div>`);
    const el = $('#tStatus');
    el.append(h('div', { class: 'row gap', style: 'margin-top:6px' }, more ? h('button', { class: 'btn primary', onclick: () => this.nextBranch() }, 'Next branch →') : h('span', { class: 'good' }, `🏁 All branches done! ${TS.branches} lines, ${TS.mistakes} mistakes.`),
      h('button', { class: 'btn', onclick: () => this.stopTrainer() }, 'Stop')));
    this.board.movable = 'none';
  },
  nextBranch() {
    const TS = this.trainer; const fr = TS.stack[TS.stack.length - 1];
    fr.idx++;
    this.path = this.path.slice(0, fr.plen);
    this.trainerStep();
  }
};
