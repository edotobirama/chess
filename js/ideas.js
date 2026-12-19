/* Ideas on the board: turn the moves, routes and squares named in an explanation ("...Nc5 and ...Bd7",
   "Nd2-f1-g3", "the e4 break", "the d5-square") into arrows and highlighted squares on the current position.
   Convention used in all texts: Black's moves carry "...", White's moves do not. */
'use strict';
const BoardIdeas = {
  RE: /(\.\.\.|…)?(?<![\w\-/])(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:-[a-h][1-8])*|[a-h]x[a-h][1-8]|[a-h][1-8](?:-[a-h][1-8])*)(?![\w])/g,
  COL: { me: 'rgba(46,160,67,.78)', them: 'rgba(225,110,40,.82)', line: 'rgba(80,140,230,.7)' },
  withTurn(fen, color) { const p = fen.split(' '); p[1] = color; p[3] = '-'; try { return new Chess(p.join(' ')); } catch (e) { return null; } },
  // squares a piece of this type could reach from `from` on an empty board (pawns: pushes and captures)
  reach(type, color, from, to, capture) {
    const fx = from.charCodeAt(0), fy = +from[1], tx = to.charCodeAt(0), ty = +to[1], dx = tx - fx, dy = ty - fy, adx = Math.abs(dx), ady = Math.abs(dy);
    if (!adx && !ady) return false;
    switch (type) {
      case 'n': return (adx === 1 && ady === 2) || (adx === 2 && ady === 1);
      case 'b': return adx === ady;
      case 'r': return !adx || !ady;
      case 'q': return adx === ady || !adx || !ady;
      case 'k': return adx <= 1 && ady <= 1;
      case 'p': { const dir = color === 'w' ? 1 : -1, home = color === 'w' ? 2 : 7;
        if (capture) return adx === 1 && dy === dir;
        return !adx && (dy === dir || (dy === 2 * dir && fy === home)); }
    }
    return false;
  },
  // a pawn taking on an empty square: only en passant, with the enemy pawn beside it ("b4 ...cxb3")
  epVictim(c, from, to, color) { const q = c.get(to[0] + from[1]); return !!(q && q.type === 'p' && q.color !== color && from[1] === (color === 'w' ? '5' : '4')); },
  pathClear(c, from, to) { // nothing in between (for sliding pieces)
    const fx = from.charCodeAt(0), fy = +from[1], tx = to.charCodeAt(0), ty = +to[1];
    const sx = Math.sign(tx - fx), sy = Math.sign(ty - fy); let x = fx + sx, y = fy + sy, n = 0;
    while ((x !== tx || y !== ty) && n++ < 8) { if (c.get(String.fromCharCode(x) + y)) return false; x += sx; y += sy; }
    return true;
  },
  // find which piece the token means: a legal move first, else the nearest piece that could get there
  resolve(fen, tok, color, o = {}) { // o.walk: the words say the piece travels ("the king walks to h6", a route): several moves allowed
    const c = this.withTurn(fen, color); if (!c) return null;
    if (tok.startsWith('O-O')) { // only when it can really happen: king and rook at home, nothing in between
      const r = color === 'w' ? '1' : '8', long = tok.startsWith('O-O-O'), k = c.get('e' + r), rk = c.get((long ? 'a' : 'h') + r);
      if (!k || k.type !== 'k' || k.color !== color || !rk || rk.type !== 'r' || rk.color !== color) return null;
      if ((long ? ['b', 'c', 'd'] : ['f', 'g']).some(f => c.get(f + r))) return null;
      return [{ from: 'e' + r, to: (long ? 'c' : 'g') + r, legal: true }];
    }
    const m = /^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])((?:-[a-h][1-8])*)$/.exec(tok.replace(/[+#!?]/g, ''));
    if (!m) return null;
    const type = (m[1] || 'p').toLowerCase(), cap = !!m[4]; let dfile = m[2], drank = m[3];
    let route = [m[5], ...(m[6] ? m[6].slice(1).split('-') : [])];
    // "Bg4xf3", "Bd7-c6" written with a square the piece is not on yet: go there first, then on
    if (dfile && drank) { const q = c.get(dfile + drank); if (!(q && q.type === type && q.color === color)) { route = [dfile + drank, ...route]; dfile = drank = undefined; } }
    // a route that starts on the piece's square: "Nd2-f1-g3", "a5-a4" (the pawn already stands on a5)
    const first = c.get(route[0]);
    if (route.length > 1 && first && first.type === type && first.color === color && (!dfile || !drank)) return route.slice(1).map((to, i) => ({ from: route[i], to, legal: i === 0 }));
    const target = route[0];
    { const t0 = c.get(target); if (t0 && t0.color === color) return null; } // a square of its own piece: no move goes there
    { const tl = c.get(route[route.length - 1]); if (route.length > 1 && tl && tl.type === type && tl.color === color) return null; } // "...Nd8-e6" with the knight already on e6
    // a pawn move written without "x" goes straight ("g4" is never hxg4); a capture needs something to take
    if (type === 'p' && !cap && !dfile) dfile = target[0];
    let legal = c.moves({ verbose: true }).filter(x => x.piece === type && x.to === target && (!dfile || x.from[0] === dfile) && (!drank || x.from[1] === drank) && !(type === 'p' && !cap && x.from[0] !== target[0]));
    if (o.avoid && legal.length > 1) { const l2 = legal.filter(x => !o.avoid.includes(x.from)); if (l2.length) legal = l2; } // "...Rb8 and ...Rc8": the other rook
    let from = legal.length ? legal[0].from : null, isLegal = !!legal.length;
    if (!from) {
      const cands = [];
      for (const row of c.board()) for (const p of row) if (p && p.type === type && p.color === color && (!dfile || p.square[0] === dfile) && (!drank || p.square[1] === drank)
        && this.reach(type, color, p.square, target, cap) && (type === 'n' || type === 'k' || this.pathClear(c, p.square, target)) && !(type === 'p' && !cap && c.get(target)) && !(type === 'p' && cap && !c.get(target) && !this.epVictim(c, p.square, target, color))) cands.push(p.square);
      if (o.avoid && cands.length > 1) { const c2 = cands.filter(q => !o.avoid.includes(q)); if (c2.length) cands.splice(0, cands.length, ...c2); }
      if (cands.length > 1) { // two pieces could go there: take the nearer one
        const d = q => Math.max(Math.abs(q.charCodeAt(0) - target.charCodeAt(0)), Math.abs(+q[1] - +target[1]));
        cands.sort((x, y) => d(x) - d(y));
      }
      if (!cands.length) {
        if (!o.walk && route.length === 1) return null; // no invented journeys for a plain move like "Ng3"
        // a piece that needs several moves ("the king walks to h6", "the pawn runs to a8", "...Nb6-c4" from d7): step by step
        const walk = type === 'k' || type === 'p' ? this.walk(c, type, color, target, dfile) : this.path(c, type, color, target);
        if (!walk) return null;
        return [...walk, ...route.slice(1).map((to, i) => ({ from: route[i], to, legal: false }))];
      }
      from = cands[0];
    }
    const segs = [{ from, to: target, legal: isLegal }];
    for (let i = 1; i < route.length; i++) segs.push({ from: route[i - 1], to: route[i], legal: false });
    return segs;
  },
  // knights: the shortest tour (up to three jumps); bishops, rooks, queens: two moves via a free square
  path(c, type, color, target) {
    const own = []; for (const row of c.board()) for (const p of row) if (p && p.type === type && p.color === color) own.push(p.square);
    const sq = (x, y) => String.fromCharCode(x) + y, X = q => q.charCodeAt(0), Y = q => +q[1];
    const tgt = c.get(target); if (tgt && tgt.color === color) return null;
    if (type === 'n') {
      let best = null;
      for (const from of own) {
        const prev = { [from]: null }, q = [from], depth = { [from]: 0 };
        while (q.length && !(target in prev)) { const cur = q.shift(); if (depth[cur] >= 3) continue;
          for (const [dx, dy] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) { const nx = X(cur) + dx, ny = Y(cur) + dy; if (nx < 97 || nx > 104 || ny < 1 || ny > 8) continue; const n = sq(nx, ny); if (n in prev) continue; const occ = c.get(n); if (occ && (occ.color === color || n !== target)) continue; prev[n] = cur; depth[n] = depth[cur] + 1; q.push(n); } }
        if (target in prev && (!best || depth[target] < best.d)) { const segs = []; for (let t = target; prev[t]; t = prev[t]) segs.unshift({ from: prev[t], to: t, legal: false }); best = { d: depth[target], segs }; }
      }
      return best ? best.segs : null;
    }
    if (!'brq'.includes(type)) return null;
    for (const from of own) for (let x = 97; x <= 104; x++) for (let y = 1; y <= 8; y++) {
      const mid = sq(x, y); if (mid === from || mid === target || c.get(mid)) continue;
      if (!this.reach(type, color, from, mid) || !this.pathClear(c, from, mid) || !this.reach(type, color, mid, target) || !this.pathClear(c, mid, target)) continue;
      return [{ from, to: mid, legal: false }, { from: mid, to: target, legal: false }];
    }
    return null;
  },
  walk(c, type, color, target, dfile) {
    if (type !== 'k' && type !== 'p') return null;
    const own = []; for (const row of c.board()) for (const p of row) if (p && p.type === type && p.color === color && (!dfile || p.square[0] === dfile)) own.push(p.square);
    let from;
    if (type === 'k') from = own[0];
    else { const dir = color === 'w' ? 1 : -1; const f = own.filter(q => q[0] === target[0] && (+target[1] - +q[1]) * dir > 0); if (f.length !== 1) return null; from = f[0]; }
    if (!from) return null;
    if (type === 'k' && /^e[18]$/.test(from) && /^[cg][18]$/.test(target) && from[1] === target[1]) return null; // that is castling, not a walk
    const segs = [];
    if (type === 'k') { // the shortest walk around its own pieces
      const sq = (x, y) => String.fromCharCode(x) + y, prev = { [from]: null }, q = [from];
      while (q.length && !(target in prev)) { const cur = q.shift(); const x = cur.charCodeAt(0), y = +cur[1];
        for (const [dx, dy] of [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 97 || nx > 104 || ny < 1 || ny > 8) continue; const n = sq(nx, ny); if (n in prev) continue; const occ = c.get(n); if (occ && occ.color === color) continue; prev[n] = cur; q.push(n); } }
      if (!(target in prev)) return null;
      for (let t = target; prev[t]; t = prev[t]) segs.unshift({ from: prev[t], to: t, legal: false });
      return segs.length > 1 && segs.length <= 7 ? segs : null;
    }
    let x = from.charCodeAt(0), y = +from[1]; const tx = target.charCodeAt(0), ty = +target[1];
    while ((x !== tx || y !== ty) && segs.length < 8) {
      const nx = x, ny = y + Math.sign(ty - y);
      const sq = String.fromCharCode(nx) + ny; const occ = c.get(sq); if (occ) return null;
      segs.push({ from: String.fromCharCode(x) + y, to: sq, legal: false }); x = nx; y = ny;
    }
    return segs.length > 1 ? segs : null;
  },
  /* text -> { arrows, marks }. opts: me ('w'|'b': whose moves are green), skip (a SAN not to draw, e.g. the move just played), max */
  parse(fen, text, opts = {}) {
    const arrows = [], marks = {}, seen = new Set(), me = opts.me || 'w', max = opts.max || 5;
    if (!text || !fen) return { arrows, marks };
    const re = new RegExp(this.RE.source, 'g'); let m, lastMove = -99;
    while ((m = re.exec(text)) && arrows.length < max) {
      const tok = m[2], dots = !!m[1];
      const after = text.slice(re.lastIndex, re.lastIndex + 12), before = text.slice(Math.max(0, m.index - 14), m.index).toLowerCase();
      if (/^\s*diagonal/.test(after) && /^[a-h][1-8]-[a-h][1-8]$/.test(tok)) { const [a, b] = tok.split('-'); arrows.push({ from: a, to: b, color: this.COL.line, width: 9 }); continue; }
      if (/^-(square|file|rank|pawn|knight|bishop|rook|queen|king|point)/.test(after) || /^(-|\s)(hole|outpost|square)/.test(after)) { if (Object.keys(marks).length < 4) marks[tok.slice(0, 2)] = 'idea'; continue; }
      if (opts.skip && tok.replace(/[+#]/g, '') === opts.skip.replace(/[+#]/g, '')) continue;
      const bare = /^[a-h][1-8]$/.test(tok);
      // a lone square in prose ("controls d5") is a square, unless the words around it make it a pawn move
      if (bare && !dots && !/(prepare|play|push|break|meet|threat|wants?|aim[s]? for|go for)\s*$/.test(before) && !/^\s*(break|push|advance|thrust|lever|comes)/.test(after) && !(m.index - lastMove <= 7 && /(and|or|then|,)\s*$/.test(before))) {
        if (/\b(on|to|square|controls?|hits?|attacks?|watch(es)?|covers?|guards?|eyes?|at)\s*(the\s*)?$/.test(before) && Object.keys(marks).length < 4) marks[tok] = 'idea';
        continue;
      }
      const color = dots ? 'b' : 'w';
      const segs = this.resolve(fen, tok, color); if (!segs) { if (bare && Object.keys(marks).length < 4) marks[tok] = 'idea'; continue; }
      lastMove = re.lastIndex;
      for (const s of segs) {
        const k = s.from + s.to; if (seen.has(k)) continue; seen.add(k);
        arrows.push({ from: s.from, to: s.to, color: color === me ? this.COL.me : this.COL.them, dash: !s.legal, width: 13, title: (dots ? '…' : '') + tok });
      }
    }
    return { arrows, marks };
  },
  // the position after a plan move (the side to move is ignored: plans skip the opponent's replies)
  place(fen, from, to, color) {
    const c = this.withTurn(fen, color); if (!c) return null;
    let nf = null;
    try { const m = c.move({ from, to, promotion: 'q' }); if (m) nf = c.fen(); } catch (e) { }
    if (!nf) { try { const p = c.get(from); if (!p) return null; const own = c.get(to); if (own && own.color === p.color) return null;
      if (p.type === 'p' && from[0] !== to[0] && !c.get(to)) c.remove(to[0] + from[1]); // en passant
      c.remove(from); c.remove(to); c.put(p, to);
      // castling placed by hand (the rights may be gone in the FEN): the rook comes along
      if (p.type === 'k' && from[0] === 'e' && (to[0] === 'g' || to[0] === 'c') && from[1] === to[1]) { const rf = (to[0] === 'g' ? 'h' : 'a') + to[1], rt = (to[0] === 'g' ? 'f' : 'd') + to[1], rk = c.get(rf); if (rk && rk.type === 'r') { c.remove(rf); c.put(rk, rt); } }
      nf = c.fen(); } catch (e) { return null; } }
    const parts = nf.split(' '); parts[1] = color === 'w' ? 'b' : 'w'; parts[3] = '-';
    try { new Chess(parts.join(' ')); } catch (e) { return null; }
    return parts.join(' ');
  },
  // draw on a Board, keeping any arrows passed in `keep`
  show(board, text, opts = {}) {
    if (!board) return { arrows: [] };
    const r = this.parse(board.fen(), text, opts);
    board.marks = { ...(opts.keepMarks ? board.marks : {}), ...r.marks }; board.render();
    // opts.linesOnly: moves are played on a board elsewhere, so arrows here only mark lines (diagonals, files)
    board.setArrows([...(opts.keep || []), ...(opts.linesOnly ? r.arrows.filter(a => a.color === this.COL.line) : r.arrows)]);
    return r;
  }
};
window.BoardIdeas = BoardIdeas;
