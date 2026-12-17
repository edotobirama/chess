/* Deep analysis of one game, on the device: the story of the game phase by phase, the pawn structure and what it means,
   each side's plans, the intention behind the key moves, the turning points with what was better, and lessons for both sides.
   Built from the Stockfish evaluations of the game review, the move explainer and the pawn-structure library. */
'use strict';
const Deep = {
  V: { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 },
  NM: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' },
  side: c => c === 'w' ? 'White' : 'Black',
  // the replay: positions before each ply, from the game's start
  positions(g) {
    const c = new Chess(); const fens = [c.fen()], moves = [];
    for (const s of g.sans) { const m = c.move(s); moves.push(m); fens.push(c.fen()); }
    return { fens, moves };
  },
  pieces(fen) { const c = new Chess(fen), out = []; for (const row of c.board()) for (const p of row) if (p) out.push(p); return out; },
  nonPawn(fen) { return this.pieces(fen).filter(p => p.type !== 'p' && p.type !== 'k').reduce((s, p) => s + this.V[p.type], 0); },
  material(fen, color) {
    const P = this.pieces(fen).filter(p => p.color === color), n = t => P.filter(p => p.type === t).length;
    const parts = [];
    for (const t of ['q', 'r', 'b', 'n']) { const k = n(t); if (k) parts.push((k > 1 ? k + ' ' : '') + T(this.NM[t] + (k > 1 ? 's' : ''))); }
    parts.push(`${n('p')} ${T(n('p') === 1 ? 'pawn' : 'pawns')}`);
    return parts.join(', ');
  },
  evalWords(cp) {
    const a = Math.abs(cp), who = cp > 0 ? T('White') : T('Black');
    if (a >= 9000) return `${who} ${T('is mating')}`;
    if (a < 50) return T('equal');
    if (a < 120) return `${who} ${T('is slightly better')}`;
    if (a < 300) return `${who} ${T('is clearly better')}`;
    return `${who} ${T('is winning')}`;
  },
  mn: i => Math.floor(i / 2) + 1, // move number of ply i
  mtxt(i, san) { return `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '...'}${san}`; },

  /* ---------- pawn structure ---------- */
  structure(fen) {
    const P = this.pieces(fen), pw = { w: [], b: [] };
    P.filter(p => p.type === 'p').forEach(p => pw[p.color].push(p.square));
    const files = c => pw[c].map(s => s.charCodeAt(0) - 97);
    const out = { w: {}, b: {} };
    for (const c of ['w', 'b']) {
      const f = files(c), o = c === 'w' ? 'b' : 'w', fo = files(o);
      const cnt = Array(8).fill(0); f.forEach(x => cnt[x]++);
      out[c].isolated = [...new Set(pw[c].filter(s => { const x = s.charCodeAt(0) - 97; return !cnt[x - 1] && !cnt[x + 1]; }).map(s => s[0]))];
      out[c].doubled = [...new Set(f.filter(x => cnt[x] > 1).map(x => 'abcdefgh'[x]))];
      out[c].passed = pw[c].filter(s => {
        const x = s.charCodeAt(0) - 97, r = +s[1];
        return !pw[o].some(t => { const tx = t.charCodeAt(0) - 97, tr = +t[1]; return Math.abs(tx - x) <= 1 && (c === 'w' ? tr > r : tr < r); });
      });
      out[c].halfOpen = [...Array(8).keys()].filter(x => !cnt[x] && fo.includes(x)).map(x => 'abcdefgh'[x]);
      out[c].space = pw[c].filter(s => c === 'w' ? +s[1] >= 5 : +s[1] <= 4).length;
      out[c].islands = cnt.reduce((s, v, i) => s + (v && !cnt[i - 1] ? 1 : 0), 0);
      out[c].count = pw[c].length;
    }
    const all = [...files('w'), ...files('b')];
    out.open = [...Array(8).keys()].filter(x => !all.includes(x)).map(x => 'abcdefgh'[x]);
    // kings and bishops
    for (const c of ['w', 'b']) {
      const k = P.find(p => p.type === 'k' && p.color === c), fk = k.square[0], back = c === 'w' ? '1' : '8';
      out[c].king = k.square[1] === back || k.square[1] === (c === 'w' ? '2' : '7') ? ('fgh'.includes(fk) ? 'kingside' : 'abc'.includes(fk) ? 'queenside' : 'centre') : 'active';
      out[c].bishops = P.filter(p => p.type === 'b' && p.color === c).length;
    }
    out.name = this.namedStructure(pw);
    return out;
  },
  // compare with the structures in the library (also with colours swapped)
  namedStructure(pw) {
    const S = window.STRUCTURES || []; let best = null;
    const key = (w, b) => new Set([...w.map(s => 'w' + s), ...b.map(s => 'b' + s)]);
    const flip = s => s[0] + (9 - +s[1]);
    if (pw.w.length + pw.b.length < 12) return null; // too few pawns left to call it a known structure
    const cur = key(pw.w, pw.b), curF = key(pw.b.map(flip), pw.w.map(flip));
    for (const st of S) {
      const c = new Chess(); for (const m of st.moves) { try { c.move(m); } catch (e) { break; } }
      const sp = { w: [], b: [] }; for (const row of c.board()) for (const p of row) if (p && p.type === 'p') sp[p.color].push(p.square);
      const ref = key(sp.w, sp.b);
      for (const [set, flipped] of [[cur, false], [curF, true]]) {
        const inter = [...set].filter(x => ref.has(x)).length, uni = new Set([...set, ...ref]).size;
        const j = inter / uni;
        if (j >= 0.75 && (!best || j > best.j)) best = { st, j, flipped };
      }
    }
    return best;
  },
  swapSides(t) { return t.replace(/\bWhite\b/g, '\u0000').replace(/\bBlack\b/g, 'White').replace(/\u0000/g, 'Black'); },

  /* ---------- plans from the position ---------- */
  plans(S, fen, phase) {
    const P = { w: [], b: [] };
    for (const c of ['w', 'b']) {
      const o = c === 'w' ? 'b' : 'w', me = S[c], op = S[o], add = t => P[c].push(t);
      if (phase !== 'endgame') {
        if (me.king !== 'centre' && op.king !== 'centre' && me.king !== op.king && me.king !== 'active' && op.king !== 'active')
          add(`${T('Kings on opposite sides')}: ${T('storm the')} ${T(op.king)} ${T('with the pawns, and open lines against the king fast. It is a race.')}`);
        if (op.king === 'centre') add(T('The enemy king is still in the centre: open the position (central pawn breaks, open files) before it castles.'));
        if (me.king === 'centre') add(T('Castle soon: your own king is still in the centre.'));
      }
      if (me.isolated.includes('d') && me.count >= 4) add(phase === 'endgame' ? T('Your isolated d-pawn is a weakness now: keep it protected and activate the king.') : T('You have an isolated d-pawn: play actively, keep pieces on, use the e5/c5 (or e4/c4) outposts and prepare the d-pawn push.'));
      if (op.isolated.includes('d') && op.count >= 4) add(T('Blockade the isolated d-pawn with a knight in front of it, trade pieces, and attack it in the endgame.'));
      const targets = [...op.isolated.filter(f => f !== 'd'), ...op.doubled].filter((v, i, a) => a.indexOf(v) === i);
      if (targets.length) add(`${T('Target the weak pawns on the')} ${targets.join(', ')}-${T(targets.length > 1 ? 'files' : 'file')}: ${T('attack them with rooks and pieces')}.`);
      if (me.halfOpen.length) add(`${T('Use the half-open')} ${me.halfOpen.join(', ')}-${T(me.halfOpen.length > 1 ? 'files' : 'file')}: ${T('put rooks there and press on the pawn at the end of it.')}`);
      if (S.open.length && phase !== 'endgame') add(`${T('Take the open')} ${S.open.join(', ')}-${T(S.open.length > 1 ? 'files' : 'file')} ${T('with a rook first.')}`);
      if (me.passed.length) add(`${T('Push your passed pawn')} (${me.passed.join(', ')}) ${T('with the pieces behind it.')}`);
      if (op.passed.length) add(`${T('Blockade and stop the enemy passed pawn')} (${op.passed.join(', ')}).`);
      if (me.bishops === 2 && op.bishops < 2) add(T('You have the bishop pair: open the position so the bishops have long diagonals.'));
      if (me.space >= op.space + 2) add(T('You have more space: keep it, avoid trades that free the opponent, and expand on the side where you are stronger.'));
      if (op.space >= me.space + 2) add(T('You are cramped: trade pieces and prepare a pawn break to free your position.'));
      if (phase === 'endgame') {
        add(T('Bring the king to the centre: in the endgame it is a strong piece.'));
        const maj = this.majority(fen, c); if (maj) add(`${T('Use your pawn majority on the')} ${T(maj)} ${T('to create a passed pawn.')}`);
      }
    }
    // the named structure brings its own plans
    if (S.name && phase !== 'endgame') {
      const st = S.name.st, txt = st.paras.slice(1, 3).map(p => S.name.flipped ? this.swapSides(p) : p);
      return { ...P, named: { title: st.title, id: st.id, text: txt } };
    }
    return P;
  },
  majority(fen, c) {
    const P = this.pieces(fen).filter(p => p.type === 'p'), side = (col, f) => P.filter(p => p.color === col && f(p.square.charCodeAt(0) - 97)).length;
    const o = c === 'w' ? 'b' : 'w', q = x => x <= 3, k = x => x >= 4;
    if (side(c, q) > side(o, q)) return 'queenside';
    if (side(c, k) > side(o, k)) return 'kingside';
    return null;
  },

  allowed(g, fens, i) {
    if (!g.bests || !g.bests[i + 1]) return null;
    try { const c = new Chess(fens[i + 1]), m = c.move(uciToMove(g.bests[i + 1])); const f = Explain.facts(fens[i + 1], m.san); return { san: m.san, i: i + 1, why: f ? f.points.filter(t => !/^(Develops|Controls|Prophylaxis|Opens a)/.test(t)).slice(0, 2).join(' ') : '' }; } catch (e) { return null; }
  },
  /* ---------- the whole report ---------- */
  build(g) {
    const { fens, moves } = this.positions(g), n = moves.length, E = g.evals;
    const wp = i => winPct(E[i] == null ? 0 : E[i]);
    // quality of every move, for both sides
    const q = moves.map((m, i) => {
      const before = m.color === 'w' ? wp(i) : 100 - wp(i), after = m.color === 'w' ? wp(i + 1) : 100 - wp(i + 1), d = Math.max(0, before - after);
      const isBest = g.bests && g.bests[i] && (m.from + m.to + (m.promotion || '')) === g.bests[i];
      // the engine's own move, or a move that keeps a winning position winning, is never a mistake
      const stillWinning = after >= 85;
      return { i, color: m.color, drop: d, best: !!isBest, tag: isBest || stillWinning ? '' : d >= 30 ? 'blunder' : d >= 20 ? 'mistake' : d >= 10 ? 'inaccuracy' : '' };
    });
    const acc = c => { const Q = q.filter(x => x.color === c); return Q.length ? Math.round(Q.reduce((s, x) => s + Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * x.drop) - 3.1669)), 0) / Q.length) : null; };
    const cnt = (c, t) => q.filter(x => x.color === c && x.tag === t).length;
    // phases
    const dev = (fen, c) => { const P = this.pieces(fen).filter(p => p.color === c), back = c === 'w' ? '1' : '8'; return P.filter(p => 'nb'.includes(p.type) && p.square[1] !== back).length + (P.find(p => p.type === 'k' && 'gc'.includes(p.square[0]) && p.square[1] === back) ? 2 : 0); };
    let opEnd = Math.min(n, 24);
    for (let i = 16; i <= Math.min(n, 24); i++) if (dev(fens[i], 'w') >= 4 && dev(fens[i], 'b') >= 4) { opEnd = i; break; }
    let egStart = null;
    for (let i = opEnd; i <= n; i++) if (this.nonPawn(fens[i]) <= 26) { egStart = i; break; }
    const mgEnd = egStart == null ? n : egStart;
    const phases = [{ id: 'opening', title: 'Opening', a: 0, b: opEnd }];
    if (mgEnd > opEnd) phases.push({ id: 'middlegame', title: 'Middlegame', a: opEnd, b: mgEnd });
    if (egStart != null && egStart < n) phases.push({ id: 'endgame', title: 'Endgame', a: egStart, b: n });
    // turning points: the biggest swings
    const swings = q.filter(x => x.drop >= 15 && x.tag).sort((a, b) => b.drop - a.drop).slice(0, 6).sort((a, b) => a.i - b.i).map(x => {
      const i = x.i, m = moves[i], f = Explain.facts(fens[i], m.san);
      let better = null;
      if (g.bests && g.bests[i]) { try { const bm = new Chess(fens[i]).move(uciToMove(g.bests[i])); if (bm.san !== m.san) { const bf = Explain.facts(fens[i], bm.san); better = { san: bm.san, why: bf ? bf.text : '' }; } } catch (e) { } }
      return { i, color: m.color, san: m.san, tag: x.tag || 'inaccuracy', drop: Math.round(x.drop), why: f ? f.text : '', allowed: this.allowed(g, fens, i), before: this.evalWords(E[i] || 0), after: this.evalWords(E[i + 1] || 0), better };
    });
    const swingSet = new Set(swings.map(s => s.i));
    // the intention behind characteristic moves (not the turning points)
    const PRIO = ['sac', 'fork', 'pin', 'skewer', 'outpost', 'passed', 'prophylaxis', 'structure', 'seventh', 'file', 'lines', 'centre', 'trade', 'castle', 'threat', 'attack'];
    const intents = [];
    for (const ph of phases) {
      const cand = [];
      for (let i = ph.a; i < ph.b; i++) {
        if (swingSet.has(i)) continue;
        const f = Explain.facts(fens[i], moves[i].san); if (!f) continue;
        const r = Math.min(...f.tags.map(t => PRIO.indexOf(t)).filter(x => x >= 0));
        if (isFinite(r)) cand.push({ i, r, f });
      }
      cand.sort((a, b) => a.r - b.r || a.i - b.i);
      const pick = []; for (const c of cand) { if (pick.length >= (ph.id === 'opening' ? 3 : 4)) break; if (!pick.some(p => Math.abs(p.i - c.i) < 3)) pick.push(c); }
      pick.sort((a, b) => a.i - b.i).forEach(c => intents.push({ phase: ph.id, i: c.i, color: moves[c.i].color, san: moves[c.i].san, why: c.f.text }));
    }
    // structure and plans at the start of the middlegame and of the endgame
    const snaps = [];
    if (phases.find(p => p.id === 'middlegame')) { const S = this.structure(fens[opEnd]); snaps.push({ phase: 'middlegame', i: opEnd, S, plans: this.plans(S, fens[opEnd], 'middlegame') }); }
    if (egStart != null && egStart < n) { const S = this.structure(fens[egStart]); snaps.push({ phase: 'endgame', i: egStart, S, plans: this.plans(S, fens[egStart], 'endgame') }); }
    // phase stories
    const story = phases.map(ph => {
      const sw = swings.filter(s => s.i >= ph.a && s.i < ph.b), caps = moves.slice(ph.a, ph.b).filter(m => m.captured).length;
      const st = { ...ph, from: this.mn(ph.a), to: this.mn(Math.max(ph.a, ph.b - 1)), start: this.evalWords(E[ph.a] || 0), end: this.evalWords(E[ph.b] == null ? E[E.length - 1] : E[ph.b]), swings: sw.length, caps };
      st.err = { w: q.filter(x => x.i >= ph.a && x.i < ph.b && x.color === 'w' && (x.tag === 'mistake' || x.tag === 'blunder')).length, b: q.filter(x => x.i >= ph.a && x.i < ph.b && x.color === 'b' && (x.tag === 'mistake' || x.tag === 'blunder')).length };
      if (ph.id === 'opening') {
        const S = this.structure(fens[ph.b]);
        st.text = `${g.opening ? T('The game opened with the') + ' ' + g.opening + '. ' : ''}${T('By move')} ${this.mn(ph.b)} ${T('White\'s king was')} ${T(S.w.king === 'centre' ? 'still in the centre' : 'castled ' + S.w.king)} ${T('and Black\'s')} ${T(S.b.king === 'centre' ? 'still in the centre' : 'castled ' + S.b.king)}. ${T('Out of the opening')}: ${st.end}.`;
      } else if (ph.id === 'endgame') {
        st.text = `${T('From move')} ${st.from} ${T('it is an endgame')}: ${T('White has')} ${this.material(fens[ph.a], 'w')}; ${T('Black has')} ${this.material(fens[ph.a], 'b')}. ${T('At the start of the endgame')}: ${st.start}.`;
      } else {
        st.text = `${T('From move')} ${st.from} ${T('to')} ${st.to}: ${caps} ${T('captures')}, ${T('the evaluation went from')} "${st.start}" ${T('to')} "${st.end}".`;
      }
      return st;
    });
    // where each side fell clearly behind (from that side's point of view, after its own move)
    const fell = {};
    for (const c of ['w', 'b']) {
      const sg = c === 'w' ? 1 : -1;
      // the last time this side's own move turned the game against it for good (it never got back above -1 pawn)
      for (let i = n - 1; i >= 0; i--) {
        if (moves[i].color !== c || !(sg * (E[i + 1] || 0) <= -150 && sg * (E[i] || 0) > -150)) continue;
        let held = true; for (let k = i + 1; k <= n; k++) if (sg * (E[k] == null ? -9999 : E[k]) > -100) { held = false; break; }
        if (held) fell[c] = i;
        break;
      }
    }
    // the result in one paragraph
    const res = g.result === 'win' ? (g.color === 'w' ? '1-0' : '0-1') : g.result === 'loss' ? (g.color === 'w' ? '0-1' : '1-0') : g.result === 'draw' ? '½-½' : '';
    const decisive = swings.slice().sort((a, b) => b.drop - a.drop)[0];
    const last = new Chess(fens[n]);
    const ending = last.isCheckmate() ? T('It ended in checkmate.') : last.isStalemate() ? T('It ended in stalemate.') : last.isDraw() ? T('It ended in a draw.') : '';
    const firstFall = [fell.w, fell.b].filter(x => x != null).sort((a, b) => a - b)[0];
    const slide = firstFall != null ? `${T(this.side(moves[firstFall].color === 'w' ? 'b' : 'w'))} ${T('got a clear advantage after')} ${this.mtxt(firstFall, moves[firstFall].san)}` : '';
    const summary = `${n ? T('A game of') + ' ' + this.mn(n - 1) + ' ' + T('moves') : ''}${res ? ' (' + res + ')' : ''}. ${decisive ? `${T('The decisive moment came on move')} ${this.mn(decisive.i)}: ${this.mtxt(decisive.i, decisive.san)} ${T('by')} ${T(this.side(decisive.color))} (${T(decisive.tag)}).${slide && firstFall < decisive.i ? ' ' + slide + '.' : ''}` : slide ? slide + `, ${T('without a single big blunder: small errors added up.')}` : T('Neither side made a serious mistake.')} ${ending}`;
    // lessons
    const lessons = {};
    for (const c of ['w', 'b']) {
      const L = [], errs = phases.map(ph => ({ ph, k: q.filter(x => x.i >= ph.a && x.i < ph.b && x.color === c && (x.tag === 'mistake' || x.tag === 'blunder')).length })).sort((a, b) => b.k - a.k);
      if (errs[0] && errs[0].k) L.push(`${T('Most mistakes came in the')} ${T(errs[0].ph.title.toLowerCase())}.`);
      if (fell[c] != null) {
        const i = fell[c], f = Explain.facts(fens[i], moves[i].san), ph = phases.find(p => i >= p.a && i < p.b);
        const al = this.allowed(g, fens, i);
        L.push(`${T('The game turned against')} ${T(this.side(c))} ${T('with')} ${this.mtxt(i, moves[i].san)}${ph ? ' (' + T(ph.title.toLowerCase()) + ')' : ''}.${al ? ' ' + T('It allowed') + ' ' + this.mtxt(al.i, al.san) + (al.why ? ': ' + al.why.replace(/\.$/, '') : '') + '.' : ''}${g.bests && g.bests[i] ? (() => { try { const bm = new Chess(fens[i]).move(uciToMove(g.bests[i])); return bm.san !== moves[i].san ? ' ' + T('Better was') + ' ' + bm.san + '.' : ''; } catch (e) { return ''; } })() : ''}`);
      }
      const kc = this.structure(fens[Math.min(n, opEnd)])[c].king;
      const lost = (g.result === 'win' && c !== g.color) || (g.result === 'loss' && c === g.color);
      if (kc === 'centre' && (lost || fell[c] != null)) L.push(T('The king stayed in the centre too long: castle early, especially when the centre opens.'));
      const big = swings.filter(s => s.color === c);
      const themes = big.map(s => (Explain.facts(fens[s.i], s.san) || { tags: [] }).tags).flat();
      if (themes.includes('hangs')) L.push(T('A piece was left unprotected: before each move, check what the opponent can capture.'));
      if (big.some(s => s.better && /fork|pin|skewer|mate|check/i.test(s.better.why))) L.push(T('A tactic was missed: look at every check, capture and threat first.'));
      if (!L.length) L.push(acc(c) >= 85 ? T('A clean game: well played.') : T('Small inaccuracies only: keep improving your pieces and look for the plan behind each move.'));
      if (lost && L.length === 1 && /clean game|Small inaccuracies/.test(L[0])) L[0] = T('Lost without one big blunder: many small inaccuracies added up. Slow down on the critical moves and check the opponent\'s threats.');
      lessons[c] = L;
    }
    return { n, acc: { w: acc('w'), b: acc('b') }, counts: { w: { b: cnt('w', 'blunder'), m: cnt('w', 'mistake'), i: cnt('w', 'inaccuracy') }, b: { b: cnt('b', 'blunder'), m: cnt('b', 'mistake'), i: cnt('b', 'inaccuracy') } }, phases: story, swings, intents, snaps, summary, lessons };
  },

  /* ---------- the page ---------- */
  async render(root, g, onJump) {
    await Lazy.need(['structures']).catch(() => { });
    let R; try { R = this.build(g); } catch (e) { console.warn('deep', e); root.append(h('p', { class: 'bad' }, T('This game could not be analysed in depth.'))); return; }
    const jump = i => h('button', { class: 'link', onclick: () => onJump && onJump(i + 1) }, this.mtxt(i, g.sans[i]));
    const sec = (title, ...kids) => h('section', { class: 'card deep-sec' }, h('h3', {}, title), ...kids);
    const sideRow = c => h('tr', {}, h('td', {}, (c === 'w' ? '♔ ' : '♚ ') + T(this.side(c))), h('td', {}, h('b', {}, R.acc[c] != null ? R.acc[c] + '%' : '–')), h('td', {}, R.counts[c].b), h('td', {}, R.counts[c].m), h('td', {}, R.counts[c].i));
    root.append(
      sec('📖 ' + T('The game in short'), h('p', {}, R.summary),
        h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, ''), h('th', {}, T('Accuracy')), h('th', {}, T('Blunders')), h('th', {}, T('Mistakes')), h('th', {}, T('Inaccuracies'))), sideRow('w'), sideRow('b'))),
      sec('🧭 ' + T('Phase by phase'), ...R.phases.map(ph => h('div', { class: 'deep-ph' },
        h('h4', {}, `${T(ph.title)} · ${T('moves')} ${ph.from}–${ph.to}`), h('p', {}, ph.text),
        ph.err.w + ph.err.b ? h('p', { class: 'small muted' }, `${T('Mistakes in this phase')}: ${T('White')} ${ph.err.w}, ${T('Black')} ${ph.err.b}`) : '',
        ...R.intents.filter(x => x.phase === ph.id).map(x => h('p', { class: 'small deep-int' }, jump(x.i), ` (${T(this.side(x.color))}): `, x.why))))),
      ...R.snaps.map(sn => sec(`♟ ${T('Structure and plans at the start of the')} ${T(sn.phase)} (${T('move')} ${this.mn(sn.i)})`,
        h('p', { class: 'small' }, this.structWords(sn.S)),
        sn.plans.named ? h('div', { class: 'deep-named' }, h('b', {}, T('This is a known structure') + ': ' + T(sn.plans.named.title)), ...sn.plans.named.text.map(t => h('p', { class: 'small' }, T(t))), h('button', { class: 'link small', onclick: () => App.go('lessons', { view: 'list', unit: 'structures' }) }, T('Study this structure') + ' →')) : '',
        h('div', { class: 'grid2 deep-plans' },
          h('div', {}, h('b', {}, '♔ ' + T('White\'s plans')), h('ul', { class: 'small' }, ...(sn.plans.w.length ? sn.plans.w : [T('Improve the worst-placed piece and keep the position safe.')]).map(t => h('li', {}, t)))),
          h('div', {}, h('b', {}, '♚ ' + T('Black\'s plans')), h('ul', { class: 'small' }, ...(sn.plans.b.length ? sn.plans.b : [T('Improve the worst-placed piece and keep the position safe.')]).map(t => h('li', {}, t))))))),
      sec('⚡ ' + T('Turning points'), R.swings.length ? h('div', {}, ...R.swings.map(s => h('div', { class: 'deep-tp' },
        h('p', {}, jump(s.i), ` · ${T(this.side(s.color))} · `, h('span', { class: s.tag === 'inaccuracy' ? '' : 'bad' }, T(s.tag)), ` · ${s.before} → ${s.after}`),
        s.why ? h('p', { class: 'small' }, h('b', {}, T('The idea') + ': '), s.why) : '',
        s.allowed ? h('p', { class: 'small' }, h('b', {}, `${T('But it allowed')} ${this.mtxt(s.allowed.i, s.allowed.san)}` + (s.allowed.why ? ': ' : '')), s.allowed.why) : '',
        s.better ? h('p', { class: 'small' }, h('b', {}, `${T('Better was')} ${s.better.san}` + (s.better.why ? ': ' : '')), s.better.why) : ''))) : h('p', { class: 'small muted' }, T('No big swings: both sides played a steady game.'))),
      sec('🎓 ' + T('Lessons'), h('div', { class: 'grid2' },
        h('div', {}, h('b', {}, '♔ ' + T('For White')), h('ul', { class: 'small' }, ...R.lessons.w.map(t => h('li', {}, t)))),
        h('div', {}, h('b', {}, '♚ ' + T('For Black')), h('ul', { class: 'small' }, ...R.lessons.b.map(t => h('li', {}, t)))))),
      h('p', { class: 'small muted' }, T('Made on your device from the Stockfish review of this game, the move explainer and the pawn-structure library. Plans are general guidance for the position type.')));
  },
  structWords(S) {
    const bits = [];
    for (const c of ['w', 'b']) {
      const s = S[c], w = [];
      if (s.isolated.length) w.push(`${T('isolated pawn')} ${s.isolated.join(', ')}`);
      if (s.doubled.length) w.push(`${T('doubled pawns')} ${s.doubled.join(', ')}`);
      if (s.passed.length) w.push(`${T('passed pawn')} ${s.passed.join(', ')}`);
      w.push(`${s.islands} ${T(s.islands === 1 ? 'pawn island' : 'pawn islands')}`);
      if (s.bishops === 2) w.push(T('the bishop pair'));
      w.push(`${T('king')}: ${T(s.king === 'centre' ? 'in the centre' : s.king === 'active' ? 'active' : 'castled ' + s.king)}`);
      bits.push(`${T(this.side(c))}: ${w.join(', ')}.`);
    }
    if (S.open.length) bits.push(`${T('Open files')}: ${S.open.join(', ')}.`);
    return bits.join(' ');
  }
};
window.Deep = Deep;
