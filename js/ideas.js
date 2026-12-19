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
        return !adx && (dy === dir || (dy === 2 * dir && fy === home) || (dy * dir > 0 && dy * dir <= 3)); }
    }
    return false;
  },
  pathClear(c, from, to) { // nothing in between (for sliding pieces)
    const fx = from.charCodeAt(0), fy = +from[1], tx = to.charCodeAt(0), ty = +to[1];
    const sx = Math.sign(tx - fx), sy = Math.sign(ty - fy); let x = fx + sx, y = fy + sy, n = 0;
    while ((x !== tx || y !== ty) && n++ < 8) { if (c.get(String.fromCharCode(x) + y)) return false; x += sx; y += sy; }
    return true;
  },
  // find which piece the token means: a legal move first, else the nearest piece that could get there
  resolve(fen, tok, color) {
    const c = this.withTurn(fen, color); if (!c) return null;
    if (tok.startsWith('O-O')) { const r = color === 'w' ? '1' : '8'; return c.get('e' + r) && c.get('e' + r).type === 'k' ? [{ from: 'e' + r, to: (tok === 'O-O' ? 'g' : 'c') + r, legal: true }] : null; }
    const m = /^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])((?:-[a-h][1-8])*)$/.exec(tok.replace(/[+#!?]/g, ''));
    if (!m) return null;
    const type = (m[1] || 'p').toLowerCase(), dfile = m[2], drank = m[3], cap = !!m[4];
    const route = [m[5], ...(m[6] ? m[6].slice(1).split('-') : [])];
    // a route that starts on the piece's square: "Nd2-f1-g3", "a5-a4" (the pawn already stands on a5)
    const first = c.get(route[0]);
    if (route.length > 1 && first && first.type === type && first.color === color && !dfile) return route.slice(1).map((to, i) => ({ from: route[i], to, legal: i === 0 }));
    const target = route[0];
    const legal = c.moves({ verbose: true }).filter(x => x.piece === type && x.to === target && (!dfile || x.from[0] === dfile) && (!drank || x.from[1] === drank));
    let from = legal.length ? legal[0].from : null, isLegal = !!legal.length;
    if (!from) {
      const cands = [];
      for (const row of c.board()) for (const p of row) if (p && p.type === type && p.color === color && (!dfile || p.square[0] === dfile) && (!drank || p.square[1] === drank)
        && this.reach(type, color, p.square, target, cap) && (type === 'n' || type === 'k' || type === 'p' || this.pathClear(c, p.square, target))) cands.push(p.square);
      if (cands.length !== 1) return null; // unclear which piece: better no arrow than a wrong one
      from = cands[0];
    }
    const segs = [{ from, to: target, legal: isLegal }];
    for (let i = 1; i < route.length; i++) segs.push({ from: route[i - 1], to: route[i], legal: false });
    return segs;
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
    if (!nf) { try { const p = c.get(from); if (!p) return null; c.remove(from); c.remove(to); c.put(p, to); nf = c.fen(); } catch (e) { return null; } }
    const parts = nf.split(' '); parts[1] = color === 'w' ? 'b' : 'w'; parts[3] = '-';
    try { new Chess(parts.join(' ')); } catch (e) { return null; }
    return parts.join(' ');
  },
  // draw on a Board, keeping any arrows passed in `keep`
  show(board, text, opts = {}) {
    if (!board) return { arrows: [] };
    const r = this.parse(board.fen(), text, opts);
    board.marks = { ...(opts.keepMarks ? board.marks : {}), ...r.marks }; board.render();
    board.setArrows([...(opts.keep || []), ...r.arrows]);
    return r;
  }
};
window.BoardIdeas = BoardIdeas;
