// Descriptive notation ("P-K4", "KtxB", "QR-Q1", "Castles") read against a position, for moves the book
// mentions that could not be linked ahead of time. Returns every legal reading; the caller decides what to show.
const DescNot = {
  FILES: { QR: 'a', QKt: 'b', QB: 'c', Q: 'd', K: 'e', KB: 'f', KKt: 'g', KR: 'h' },
  PIECE: { K: 'k', Q: 'q', R: 'r', B: 'b', Kt: 'n', N: 'n', P: 'p' },
  // text pattern of a move that is worth trying
  RE: /(?:\b|^)(?:Castles(?:\s*\((?:K|Q)\.?\s*R\.?\))?|O-O(?:-O)?|0-0(?:-0)?|(?:[KQ](?:R|Kt|B)?|R|Kt|B)?P?\s?(?:-|x|×)\s?(?:(?:[KQ](?:R|Kt|B)?|R|Kt|B)?\s?(?:[1-8]|sq)|(?:[KQ](?:R|Kt|B)?|R|Kt|B)?P|Kt|[KQRB](?![a-z])))(?:\s?(?:ch|\+))?/g,
  parse(tok) {
    let t = tok.replace(/\s+/g, '').replace(/(ch|\+|mate|[!?.,;:])+$/g, '').replace(/×/g, 'x').replace(/0/g, 'O');
    if (/^Castles/.test(t)) return { castle: /\(Q/.test(t) ? 'q' : /\(K/.test(t) ? 'k' : null };
    if (t === 'O-O-O') return { castle: 'q' };
    if (t === 'O-O') return { castle: 'k' };
    const m = t.match(/^((?:[KQ](?:R|Kt|B)?|R|Kt|B)?P|K|Q|[KQ]?(?:R|Kt|B))([-x])(.+)$/);
    if (!m) return null;
    const unit = s => { const u = s.match(/^([KQ])?(R|Kt|B)?(P)?$/); return u ? { side: u[1] || null, kind: u[2] || null, pawn: !!u[3] } : null; };
    const pc = unit(m[1]); if (!pc) return null;
    const type = pc.pawn ? 'p' : pc.kind ? this.PIECE[pc.kind] : this.PIECE[pc.side];
    const qual = pc.pawn ? (pc.side || '') + (pc.kind || '') : (pc.kind && pc.side ? pc.side : '');
    if (m[2] === '-') {
      const s = m[3].replace(/sq$/, '1').match(/^([KQ])?(R|Kt|B)?([1-8])$/); if (!s) return null;
      const f = (s[1] || '') + (s[2] || '');
      return { type, qual, pawn: pc.pawn, cap: false, files: f ? (this.FILES[f] ? [this.FILES[f]] : s[2] === 'R' ? ['a', 'h'] : s[2] === 'Kt' ? ['b', 'g'] : ['c', 'f']) : null, rank: +s[3] };
    }
    const c = m[3].match(/^([KQ])?(R|Kt|B)?(P)?([1-8])?$/); if (!c || !(c[1] || c[2] || c[3])) return null;
    const ctype = c[3] ? 'p' : c[2] ? this.PIECE[c[2]] : this.PIECE[c[1]];
    const cqual = c[3] ? (c[1] || '') + (c[2] || '') : (c[2] && c[1] ? c[1] : '');
    return { type, qual, pawn: pc.pawn, cap: true, ctype, cqual, cpawn: !!c[3], rank: c[4] ? +c[4] : null };
  },
  sideFiles(q) { return q === 'K' ? ['e', 'f', 'g', 'h'] : ['a', 'b', 'c', 'd']; },
  fileOk(qual, pawn, file) {
    if (!qual) return true;
    if (pawn) { const f = this.FILES[qual] || (qual === 'R' ? 'ah' : qual === 'Kt' ? 'bg' : qual === 'B' ? 'cf' : null); return f ? f.includes(file) : true; }
    return this.sideFiles(qual).includes(file);
  },
  readings(fen, tok) {
    const p = this.parse(tok); if (!p) return [];
    let c; try { c = new Chess(fen); } catch (e) { return []; }
    const color = c.turn(), out = [];
    for (const mv of c.moves({ verbose: true })) {
      if (p.castle !== undefined) {
        if (!/[kq]/.test(mv.flags)) continue;
        if (p.castle && !mv.flags.includes(p.castle)) continue;
        out.push(mv); continue;
      }
      if (/[kq]/.test(mv.flags) || mv.piece !== p.type) continue;
      if (!this.fileOk(p.qual, p.pawn, mv.from[0])) continue;
      const rel = r => color === 'w' ? r : 9 - r;
      if (p.cap) {
        if (!mv.captured) continue;
        if (mv.captured !== p.ctype) continue;
        const capFile = mv.to[0];
        if (!this.fileOk(p.cqual, p.cpawn, capFile)) continue;
        if (p.rank && rel(+mv.to[1]) !== p.rank) continue;
      } else {
        if (mv.captured) continue;
        if (p.files && !p.files.includes(mv.to[0])) continue;
        if (rel(+mv.to[1]) !== p.rank) continue;
      }
      if (mv.promotion && mv.promotion !== 'q') continue;
      out.push(mv);
    }
    if (p.castle === null && out.length === 2) return out.filter(m => m.flags.includes('k'));
    return out;
  },
  flip(fen) { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return f.join(' '); }
};
