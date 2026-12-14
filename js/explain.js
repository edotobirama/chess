/* Move explainer: says in plain words what a move does and why (captures, threats, forks, pins, development,
   centre, king safety, pawn structure, prophylaxis), and, with Stockfish, whether it was best, what was
   stronger and what the opponent will answer. Used by books, opening courses, lessons and the explorer. */
'use strict';
const Explain = (() => {
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const NM = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const SIDE = c => c === 'w' ? 'White' : 'Black';
  const FILES = 'abcdefgh';
  const sq = (f, r) => FILES[f] + (r + 1);
  const fr = s => [s.charCodeAt(0) - 97, +s[1] - 1];
  const CENTRE = ['d4', 'e4', 'd5', 'e5'];
  const DIRS = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]], k: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] };
  DIRS.q = DIRS.k;

  /* ---------- board helpers (work on a plain 8x8 map so turn does not matter) ---------- */
  function map(c) { const m = {}; for (const row of c.board()) for (const p of row) if (p) m[p.square] = { type: p.type, color: p.color }; return m; }
  // squares a piece on s attacks (sliding stops at the first piece)
  function attacks(m, s) {
    const p = m[s]; if (!p) return [];
    const [f, r] = fr(s), out = [];
    if (p.type === 'p') { const d = p.color === 'w' ? 1 : -1; for (const df of [-1, 1]) { const nf = f + df, nr = r + d; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(sq(nf, nr)); } return out; }
    const slide = 'brq'.includes(p.type);
    for (const [df, dr] of DIRS[p.type]) {
      let nf = f + df, nr = r + dr;
      while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { const t = sq(nf, nr); out.push(t); if (!slide || m[t]) break; nf += df; nr += dr; }
    }
    return out;
  }
  function attackersOf(m, target, color) { return Object.keys(m).filter(s => m[s].color === color && attacks(m, s).includes(target)); }
  const val = p => V[p.type];
  // static exchange on square t for the side `by` that starts capturing (simple swap list)
  function see(m, t, by) {
    m = { ...m }; let side = by; const gains = []; let onSq = m[t]; if (!onSq) return 0;
    let d = 0;
    while (true) {
      const atk = attackersOf(m, t, side).sort((a, b) => val(m[a]) - val(m[b]));
      if (!atk.length) break;
      const a = atk[0];
      gains[d] = (d ? -gains[d - 1] : 0) + val(onSq);
      if (onSq.type === 'k') break;
      onSq = m[a]; m[t] = m[a]; delete m[a]; side = side === 'w' ? 'b' : 'w'; d++;
      if (d > 12) break;
    }
    while (--d > 0) gains[d - 1] = -Math.max(-gains[d - 1], gains[d]);
    return gains[0] || 0;
  }
  // value the side `by` can win by capturing on t right now (>0 means the piece on t is really en prise)
  function enPrise(m, t, by) { if (!m[t] || m[t].color === by) return 0; return Math.max(0, see(m, t, by)); }
  function lineBehind(m, from, through) { // piece directly behind `through` seen from `from`
    const [f1, r1] = fr(from), [f2, r2] = fr(through);
    const df = Math.sign(f2 - f1), dr = Math.sign(r2 - r1);
    let nf = f2 + df, nr = r2 + dr;
    while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { const t = sq(nf, nr); if (m[t]) return t; nf += df; nr += dr; }
    return null;
  }
  const isPassed = (m, s) => {
    const p = m[s]; if (!p || p.type !== 'p') return false; const [f, r] = fr(s); const d = p.color === 'w' ? 1 : -1;
    for (let df = -1; df <= 1; df++) for (let nr = r + d; nr >= 0 && nr < 8; nr += d) { const nf = f + df; if (nf < 0 || nf > 7) continue; const q = m[sq(nf, nr)]; if (q && q.type === 'p' && q.color !== p.color) return false; }
    return true;
  };
  const pawnsOnFile = (m, file, color) => Object.keys(m).filter(s => s[0] === file && m[s].type === 'p' && (!color || m[s].color === color));
  const isIsolated = (m, s) => { const f = s.charCodeAt(0) - 97, c = m[s].color; return ![f - 1, f + 1].some(nf => nf >= 0 && nf < 8 && pawnsOnFile(m, FILES[nf], c).length); };
  const kingSq = (m, c) => Object.keys(m).find(s => m[s].type === 'k' && m[s].color === c);
  const mobility = (m, s) => attacks(m, s).filter(t => !m[t] || m[t].color !== m[s].color).length;
  const phase = m => Object.values(m).filter(p => p.type !== 'k' && p.type !== 'p').reduce((a, p) => a + Math.min(4, V[p.type] / 2), 0); // ~0 endgame, ~25 opening
  const homeSq = { w: { n: ['b1', 'g1'], b: ['c1', 'f1'] }, b: { n: ['b8', 'g8'], b: ['c8', 'f8'] } };
  const list = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const pn = (p, s) => `${NM[p.type]} on ${s}`;
  const moveLabel = (mv, color) => (color === 'b' ? '...' : '') + mv.san;

  /* ---------- the static explanation ---------- */
  function facts(fen, move) {
    const c0 = new Chess(fen); let mv;
    try { mv = c0.move(move); } catch (e) { return null; }
    if (!mv) return null;
    const c1 = new Chess(c0.fen());
    const m0 = map(new Chess(fen)), m1 = map(c1);
    const me = mv.color, op = me === 'w' ? 'b' : 'w';
    const out = []; const tags = new Set();
    const add = (t, tag, w = 1) => { out.push({ t, w }); if (tag) tags.add(tag); };
    const ph = phase(m0), opening = ph >= 18 && +fen.split(' ')[5] <= 15, endgame = ph <= 8;
    const piece = m1[mv.to];

    // 1. mate, check, castling, promotion, capture
    if (c1.isCheckmate()) add('It is checkmate.', 'mate', 10);
    if (mv.flags.includes('k') || mv.flags.includes('q')) add(`Castles ${mv.flags.includes('k') ? 'kingside' : 'queenside'}: the king gets to safety and the rook comes towards the centre.`, 'castle', 5);
    if (mv.promotion) add(`Promotes the pawn to a ${NM[mv.promotion]}.`, 'promote', 8);
    if (mv.captured) {
      const capV = V[mv.captured];
      const back = enPrise(m1, mv.to, op); // can they win material back on that square?
      const wasDefended = attackersOf(m0, mv.to, op).length > 0;
      if (mv.flags.includes('e')) add('Captures en passant.', 'capture', 4);
      if (!wasDefended && capV >= 1) add(`Wins the undefended ${NM[mv.captured]} on ${mv.to}.`, 'wins', 7);
      else if (capV > V[mv.piece]) add(`Captures the ${NM[mv.captured]} on ${mv.to} with a ${NM[mv.piece]}: a profitable trade.`, 'wins', 6);
      else if (back > 0 && capV === V[mv.piece]) add(`Trades ${NM[mv.piece]}s on ${mv.to}.`, 'trade', 3);
      else if (back > 0 && capV < V[mv.piece]) add(`Takes the ${NM[mv.captured]} on ${mv.to}, giving up the ${NM[mv.piece]} for it (a sacrifice or an exchange).`, 'sac', 6);
      else add(`Captures the ${NM[mv.captured]} on ${mv.to}.`, 'capture', 4);
    }
    if (c1.inCheck() && !c1.isCheckmate()) {
      const checkers = attackersOf(m1, kingSq(m1, op), me);
      if (checkers.length > 1) add('Double check: the king must move.', 'check', 6);
      else if (checkers.length && checkers[0] !== mv.to) add(`Discovered check from the ${pn(m1[checkers[0]], checkers[0])}.`, 'check', 6);
      else add('Gives check.', 'check', 3);
    }

    // 2. new threats made by this move (by the moved piece, or discovered behind it)
    const threatsBefore = new Set(), threatsAfter = [];
    for (const t of Object.keys(m0)) if (m0[t].color === op && m0[t].type !== 'k' && enPrise(m0, t, me) > 0) threatsBefore.add(t);
    for (const t of Object.keys(m1)) {
      if (m1[t].color !== op || m1[t].type === 'k') continue;
      const gain = enPrise(m1, t, me);
      if (gain > 0 && !threatsBefore.has(t)) threatsAfter.push({ t, gain, p: m1[t], byMoved: attacks(m1, mv.to).includes(t) });
    }
    const attackedByMoved = attacks(m1, mv.to).filter(t => m1[t] && m1[t].color === op);
    const kingHit = attackedByMoved.find(t => m1[t].type === 'k');
    const forkTargets = attackedByMoved.filter(t => m1[t].type !== 'k' && (V[m1[t].type] > V[piece.type] || !attackersOf(m1, t, op).length || enPrise(m1, t, me) > 0));
    if (!c1.isCheckmate() && forkTargets.length + (kingHit ? 1 : 0) >= 2 && enPrise(m1, mv.to, op) < V[piece.type]) {
      add(`Fork: the ${NM[piece.type]} attacks ${list([...(kingHit ? ['the king'] : []), ...forkTargets.map(t => 'the ' + pn(m1[t], t))])} at the same time.`, 'fork', 8);
    } else if (threatsAfter.length) {
      const best = threatsAfter.sort((a, b) => b.gain - a.gain)[0];
      const how = best.byMoved ? '' : ' (a discovered attack)';
      add(`Threatens to win the ${pn(best.p, best.t)}${how}.`, 'threat', 5);
    } else {
      const hit = attackedByMoved.filter(t => m1[t].type !== 'k' && m1[t].type !== 'p' && !(m0[t] && attackersOf(m0, t, me).length));
      if (hit.length && !mv.captured) add(`Attacks the ${pn(m1[hit[0]], hit[0])}, gaining time.`, 'attack', 2);
    }

    // 3. pins and skewers along the moved piece's lines
    if ('brq'.includes(piece.type)) {
      for (const t of attackedByMoved) {
        if (m1[t].type === 'k') continue;
        const behind = lineBehind(m1, mv.to, t);
        if (behind && m1[behind].color === op && V[m1[behind].type] > V[m1[t].type] && 'kqr'.includes(m1[behind].type) && (m1[t].type !== 'p' || m1[behind].type === 'k')) {
          add(`Pins the ${pn(m1[t], t)} to the ${NM[m1[behind].type]} behind it.`, 'pin', 5); break;
        }
        if (behind && m1[behind].color === op && V[m1[t].type] > V[m1[behind].type] && m1[t].type !== 'p' && !attackersOf(m1, behind, op).length) {
          add(`Skewer: the ${pn(m1[t], t)} must move, and then the ${NM[m1[behind].type]} behind it falls.`, 'skewer', 6); break;
        }
      }
    }

    // the weak f7 / f2 square next to an uncastled king
    if ('bq'.includes(piece.type) && opening) {
      const weak = op === 'b' ? 'f7' : 'f2', k = kingSq(m1, op);
      if (attacks(m1, mv.to).includes(weak) && m1[weak] && m1[weak].type === 'p' && (k === (op === 'b' ? 'e8' : 'e1')) && attackersOf(m1, weak, op).every(s => m1[s].type === 'k'))
        add(`Aims at ${weak}, the weakest square in the opponent's camp: only the king defends it.`, 'f7', 3);
    }
    // 4. defence: moved out of attack, defends a threatened piece, stops a threat
    const myThreatenedBefore = Object.keys(m0).filter(s => m0[s].color === me && m0[s].type !== 'k' && enPrise(m0, s, op) > 0);
    if (myThreatenedBefore.includes(mv.from) && !mv.captured && enPrise(m1, mv.to, op) === 0) add(`Saves the ${NM[mv.piece]}, which was under attack.`, 'save', 4);
    const stillThreatened = Object.keys(m1).filter(s => m1[s].color === me && m1[s].type !== 'k' && enPrise(m1, s, op) > 0);
    const fixed = myThreatenedBefore.filter(s => s !== mv.from && m1[s] && !stillThreatened.includes(s));
    if (fixed.length && !mv.captured) add(`Defends the ${pn(m1[fixed[0]], fixed[0])}.`, 'defend', 4);
    if (new Chess(fen).inCheck()) add('Gets out of check.', 'evade', 2);

    // 5. something left hanging?
    const hanging = stillThreatened.filter(s => (!myThreatenedBefore.includes(s) || s === mv.to) && !(s === mv.to && mv.captured && V[mv.captured] >= V[mv.piece])).map(s => ({ s, g: enPrise(m1, s, op) })).sort((a, b) => b.g - a.g);
    if (hanging.length && !tags.has('mate') && hanging[0].g >= 1) add(`Careful: it leaves the ${pn(m1[hanging[0].s], hanging[0].s)} en prise.`, 'hangs', 5);

    // 6. development, centre, king safety (mostly opening)
    if (!tags.has('castle')) {
      if (['n', 'b'].includes(mv.piece) && homeSq[me][mv.piece].includes(mv.from)) add(`Develops the ${NM[mv.piece]} towards the centre.`, 'develop', opening ? 3 : 1);
      const ctrl = attacks(m1, mv.to).filter(t => CENTRE.includes(t));
      if (mv.piece === 'p' && CENTRE.includes(mv.to)) add(`Puts a pawn in the centre on ${mv.to}.`, 'centre', opening ? 3 : 1);
      else if (ctrl.length && opening && mv.piece !== 'k') add(`Controls the central square${ctrl.length > 1 ? 's' : ''} ${list(ctrl)}.`, 'centre', 2);
      if (mv.piece === 'q' && opening && +fen.split(' ')[5] <= 6 && !mv.captured && !tags.has('threat')) add('Brings the queen out early, where it can be chased by enemy pieces.', 'earlyq', 1);
    }
    // castling preparation
    const canCastleSoon = (c, col) => { const ks = col === 'w' ? ['f1', 'g1'] : ['f8', 'g8']; const qs = col === 'w' ? ['b1', 'c1', 'd1'] : ['b8', 'c8', 'd8']; const mm = map(c); return { k: ks.every(s => !mm[s]), q: qs.every(s => !mm[s]) }; };
    const rights = fen.split(' ')[2];
    const myK = me === 'w' ? 'K' : 'k', myQ = me === 'w' ? 'Q' : 'q';
    const cb = canCastleSoon(new Chess(fen), me), ca = canCastleSoon(c1, me);
    if (rights.includes(myK) && !cb.k && ca.k && mv.piece !== 'k') add('Clears the way to castle kingside.', 'precastle', 2);
    else if (rights.includes(myQ) && !cb.q && ca.q && mv.piece !== 'k') add('Clears the way to castle queenside.', 'precastle', 1);

    // 7. pawn moves: prophylaxis, structure, opening lines
    if (mv.piece === 'p') {
      const covers = attacks(m1, mv.to);
      const denied = [], soft = [];
      for (const t of covers) {
        if (m1[t]) continue;
        // an enemy pawn could have advanced to t
        const [tf, trk] = fr(t), d = op === 'w' ? -1 : 1;
        const p1 = m1[sq(tf, trk + d)], p2 = trk + 2 * d >= 0 && trk + 2 * d < 8 ? m1[sq(tf, trk + 2 * d)] : null;
        const sim = (from, t) => { const mm = { ...m1 }; mm[t] = mm[from]; delete mm[from]; return see(mm, t, me); };
        const pushFrom = (p1 && p1.type === 'p' && p1.color === op) ? sq(tf, trk + d) : (p2 && p2.type === 'p' && p2.color === op && !m1[sq(tf, trk + d)] && ((op === 'w' && trk + 2 * d === 1) || (op === 'b' && trk + 2 * d === 6))) ? sq(tf, trk + 2 * d) : null;
        if (pushFrom) { const g = sim(pushFrom, t); if (g > 0) denied.push((op === 'b' ? '...' : '') + t); else if (g === 0) soft.push((op === 'b' ? '...' : '') + t); }
        // an enemy minor piece could have jumped there
        const minors = Object.keys(m1).filter(s => m1[s].color === op && 'nb'.includes(m1[s].type) && attacks(m1, s).includes(t));
        if (minors.length && sim(minors[0], t) > 0) denied.push(`${op === 'b' ? '...' : ''}${m1[minors[0]].type.toUpperCase()}${t}`);
      }
      const early = +fen.split(' ')[5] <= 3;
      if (early) { denied.length = 0; soft.length = 0; }
      if (denied.length && !tags.has('threat') && !mv.captured) add(`Prophylaxis: it takes away ${denied.length > 1 ? 'squares' : 'a square'} from the opponent and stops ${list([...new Set(denied)].slice(0, 2))}.`, 'prophylaxis', 2);
      else if (soft.length && !tags.has('threat') && !mv.captured) add(`Discourages ${list(soft.slice(0, 2))}: if the opponent plays it anyway, the pawns are exchanged and lines open.`, 'prophylaxis', 1);
      // king's luft
      const k = kingSq(m1, me);
      if (k && (k[1] === (me === 'w' ? '1' : '8')) && Object.values(m1).some(p => p.color === op && 'rq'.includes(p.type)) && Math.abs(fr(k)[0] - fr(mv.to)[0]) <= 1 && Math.abs(fr(k)[1] - fr(mv.to)[1]) <= 2 && !opening && !tags.has('prophylaxis')) add('Gives the king an escape square (luft), so a back-rank mate is no longer possible.', 'luft', 1);
      if (isPassed(m1, mv.to) && !isPassed(m0, mv.from) && !endgame) add(`Creates a passed pawn on ${mv.to}.`, 'passed', 3);
      else if (isPassed(m1, mv.to) && endgame) add(`Pushes the passed pawn: it is now ${me === 'w' ? 8 - fr(mv.to)[1] - 1 : fr(mv.to)[1]} step${(me === 'w' ? 8 - fr(mv.to)[1] - 1 : fr(mv.to)[1]) === 1 ? '' : 's'} from queening.`, 'passed', 4);
      // lines opened for own bishops/queen
      const before = Object.keys(m0).filter(s => m0[s].color === me && 'bq'.includes(m0[s].type)).reduce((a, s) => a + mobility(m0, s), 0);
      const after = Object.keys(m1).filter(s => m1[s].color === me && 'bq'.includes(m1[s].type)).reduce((a, s) => a + mobility(m1, s), 0);
      if (after - before >= 3 && !tags.has('develop')) add('Opens a diagonal for the bishop and queen.', 'lines', 1);
      if (mv.captured) {
        const iso = Object.keys(m1).filter(s => m1[s].type === 'p' && m1[s].color === op && isIsolated(m1, s) && !(m0[s] && isIsolated(m0, s)));
        if (iso.length) add(`Leaves the opponent with an isolated pawn on ${iso[0]}.`, 'structure', 2);
        const dbl = FILES.split('').find(f => pawnsOnFile(m1, f, me).length > 1 && pawnsOnFile(m0, f, me).length <= 1);
        if (dbl) add(`Accepts doubled pawns on the ${dbl}-file for open lines.`, 'structure', 1);
      }
    } else if (mv.captured && mv.captured !== 'p') {
      // recapturing with a piece may leave doubled pawns for the opponent? (ignore)
    }

    // 8. rooks: open files and the seventh rank
    if (piece.type === 'r' || piece.type === 'q') {
      const file = mv.to[0];
      const mine = pawnsOnFile(m1, file, me).length, theirs = pawnsOnFile(m1, file, op).length;
      if (piece.type === 'r' && mv.from[0] !== file) { if (!mine && !theirs) add(`Puts the rook on the open ${file}-file.`, 'file', 3); else if (!mine) add(`Puts the rook on the half-open ${file}-file, pressing on the ${theirs ? 'pawn there' : 'file'}.`, 'file', 2); }
      const sev = me === 'w' ? '7' : '2';
      if (mv.to[1] === sev && mv.from[1] !== sev && piece.type === 'r') add('The rook reaches the seventh rank, where it attacks pawns and hems in the king.', 'seventh', 3);
      if (piece.type === 'r' && !opening) {
        const pass = Object.keys(m1).filter(s => m1[s].type === 'p' && isPassed(m1, s) && s[0] === file);
        if (pass.length) { const p = pass[0]; const behind = (m1[p].color === 'w') === (fr(mv.to)[1] < fr(p)[1]); if (behind) add(`The rook goes behind the passed pawn on ${p}, the best place for it.`, 'tarrasch', 3); }
      }
      if (piece.type === 'r' && mv.from[1] === mv.to[1] && (mv.to[1] === '1' || mv.to[1] === '8')) {
        const rooks = Object.keys(m1).filter(s => m1[s].type === 'r' && m1[s].color === me);
        if (rooks.length === 2 && rooks[0][1] === rooks[1][1] && !attacks(m0, rooks.find(r => r !== mv.to)).includes(mv.from) && attacks(m1, mv.to).includes(rooks.find(r => r !== mv.to))) add('Connects the rooks.', 'connect', 1);
      }
    }

    // 9. knights and outposts
    if (piece.type === 'n') {
      const [f, r] = fr(mv.to); const adv = me === 'w' ? r >= 3 : r <= 4;
      const pawnGuard = attackersOf(m1, mv.to, me).some(s => m1[s].type === 'p');
      const d = me === 'w' ? 1 : -1;
      const canBeHit = [f - 1, f + 1].some(nf => { if (nf < 0 || nf > 7) return false; for (let nr = r + d; nr >= 0 && nr < 8; nr += d) { const q = m1[sq(nf, nr)]; if (q && q.type === 'p' && q.color === op) return true; } return false; });
      if (adv && pawnGuard && !canBeHit) add(`Lands on ${mv.to}, an outpost: no enemy pawn can ever chase the knight away.`, 'outpost', 4);
    }

    // 10. king moves in the endgame
    if (piece.type === 'k' && endgame && !tags.has('castle')) {
      const pawns = Object.keys(m1).filter(s => m1[s].type === 'p');
      const dist = (a, b) => Math.max(Math.abs(fr(a)[0] - fr(b)[0]), Math.abs(fr(a)[1] - fr(b)[1]));
      const opK = kingSq(m1, op);
      if (opK && dist(mv.to, opK) === 2 && (mv.to[0] === opK[0] || mv.to[1] === opK[1])) add('Takes the opposition: the kings face each other with one square between, and the other king must give way.', 'opposition', 4);
      else if (pawns.length) {
        const near = p => Math.min(...pawns.map(s => dist(p, s)));
        if (near(mv.to) < near(mv.from)) add('Activates the king: in the endgame the king is a fighting piece.', 'kingact', 2);
      }
    }

    // 11. offers a trade
    if (!mv.captured && piece.type !== 'p' && piece.type !== 'k') {
      const same = attackersOf(m1, mv.to, op).filter(s => m1[s].type === piece.type);
      if (same.length && attackersOf(m1, mv.to, me).length && !tags.has('hangs')) add(`Offers a trade of ${NM[piece.type]}s.`, 'offer', 1);
    }

    // 12. fallback: activity
    if (!out.length || out.every(o => o.w <= 1)) {
      if (piece.type !== 'p' && piece.type !== 'k') {
        const b = mobility(m0, mv.from), a = mobility(m1, mv.to);
        if (a > b) add(`Improves the ${NM[piece.type]}: it now controls ${a} squares instead of ${b}.`, 'improve', 1);
        else add(`Repositions the ${NM[piece.type]} to ${mv.to}.`, 'regroup', 0.5);
      } else if (piece.type === 'p') add(`Advances the pawn to ${mv.to}, gaining space.`, 'space', 0.5);
      else add(`Moves the king to ${mv.to}.`, 'kmove', 0.5);
    }
    if (tags.has('mate')) { out.length = 0; out.push({ t: mv.captured ? `Captures on ${mv.to} with checkmate.` : 'Checkmate.', w: 10 }); }
    out.sort((a, b) => b.w - a.w);
    return { san: mv.san, move: mv, color: me, points: out.map(o => o.t), tags: [...tags], text: out.slice(0, 3).map(o => o.t).join(' ') };
  }

  /* ---------- with the engine ---------- */
  const cache = {};
  const fromMover = (r, fen) => r ? (r.mate != null ? (r.mate > 0 ? 10000 - r.mate : -10000 - r.mate) : r.score) : 0;
  function verdict(loss, isBest) {
    if (isBest || loss <= 15) return { k: 'best', w: 'the best move' };
    if (loss <= 40) return { k: 'good', w: 'a good move' };
    if (loss <= 100) return { k: 'inacc', w: 'an inaccuracy' };
    if (loss <= 250) return { k: 'mistake', w: 'a mistake' };
    return { k: 'blunder', w: 'a blunder' };
  }
  const evalWords = cp => { // cp from White's view
    const a = Math.abs(cp), s = cp > 0 ? 'White' : 'Black';
    if (a >= 9000) return `${s} has a forced mate`;
    if (a < 35) return 'the position is equal';
    if (a < 90) return `${s} is slightly better`;
    if (a < 200) return `${s} is clearly better`;
    if (a < 500) return `${s} is winning`;
    return `${s} is completely winning`;
  };
  function pvSan(fen, pv, n = 4) { const c = new Chess(fen); const out = []; for (const u of (pv || []).slice(0, n)) { try { const m = c.move(uciToMove(u)); out.push(m); } catch (e) { break; } } return out; }
  function fmtLine(fen, moves) { const ply = fen.split(' ')[1] === 'w' ? 0 : 1; let n = +fen.split(' ')[5]; return moves.map((m, i) => { const w = (i + ply) % 2 === 0; const s = (w ? n + '.' : (i === 0 ? n + '...' : '')) + m.san; if (!w) n++; return s; }).join(' '); }

  async function deep(fen, move, { depth = 14, alt = true } = {}) {
    const key = fen + '|' + (typeof move === 'string' ? move : JSON.stringify(move)) + '|' + depth;
    if (cache[key]) return cache[key];
    const f = facts(fen, move); if (!f) return null;
    const res = { ...f, fen };
    if (typeof Engine === 'undefined' || Engine.failed) return cache[key] = res;
    const c1 = new Chess(fen); c1.move(f.move);
    const [before, after] = [await Engine.analyse(fen, { depth, multipv: 3 }), c1.isGameOver() ? null : await Engine.analyse(c1.fen(), { depth })];
    if (!before) return cache[key] = res;
    const sgn = f.color === 'w' ? 1 : -1;
    const bestCp = fromMover(before);
    const playedCp = after ? -fromMover(after) : (c1.isCheckmate() ? 10000 : 0);
    const isBest = before.best === f.move.from + f.move.to + (f.move.promotion || '');
    const loss = Math.max(0, bestCp - playedCp);
    res.loss = loss; res.isBest = isBest; res.verdict = verdict(loss, isBest);
    res.evalWhite = sgn * playedCp; res.evalWords = evalWords(res.evalWhite);
    res.evalText = fmtScore(res.evalWhite, after && after.mate != null ? -sgn * after.mate : null);
    if (!isBest && before.best) {
      const bm = new Chess(fen).move(uciToMove(before.best));
      if (bm) { const bf = facts(fen, bm.san); res.better = { san: bm.san, cp: sgn * bestCp, why: bf ? bf.text : '', line: fmtLine(fen, pvSan(fen, before.pv, 5)) }; }
    }
    if (after && after.pv && after.pv.length) {
      const reply = pvSan(c1.fen(), after.pv, 4);
      if (reply.length) { const rf = facts(c1.fen(), reply[0].san); res.reply = { san: reply[0].san, why: rf ? rf.text : '', line: fmtLine(c1.fen(), reply) }; }
    }
    return cache[key] = res;
  }
  // a readable paragraph (HTML) and a speakable string
  function render(r, { opp = true } = {}) {
    if (!r) return { html: '', say: '' };
    const label = (r.color === 'b' ? '…' : '') + r.san;
    const parts = [`<p><b>${esc(label)}</b>: ${esc(r.text)}</p>`]; const say = [r.text];
    if (r.verdict) {
      const cls = { best: 'good', good: 'good', inacc: 'warn', mistake: 'bad', blunder: 'bad' }[r.verdict.k];
      parts.push(`<p class="small"><span class="pill ${cls === 'good' ? 'ok' : cls === 'warn' ? 'warn' : ''}">${esc(r.verdict.w)}</span> Stockfish: ${esc(r.evalText)}, ${esc(r.evalWords)}.</p>`);
      say.push(`Stockfish rates it ${r.verdict.w}; ${r.evalWords}.`);
    }
    if (r.better && r.loss > 40) { parts.push(`<p class="small">Stronger was <b>${esc(r.better.san)}</b>. ${esc(r.better.why)} <span class="muted mono">${esc(r.better.line)}</span></p>`); say.push(`Stronger was ${sanWords(r.better.san)}. ${r.better.why}`); }
    if (r.reply && opp) { parts.push(`<p class="small">Best answer: <b>${esc(r.reply.san)}</b>. ${esc(r.reply.why)} <span class="muted mono">${esc(r.reply.line)}</span></p>`); say.push(`The best answer is ${sanWords(r.reply.san)}. ${r.reply.why}`); }
    return { html: parts.join(''), say: say.join(' ') };
  }
  return { facts, deep, render, evalWords, fmtLine, pvSan, see: (fen, s, by) => see(map(new Chess(fen)), s, by) };
})();
window.Explain = Explain;
