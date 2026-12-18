/* VBot: a small computer opponent for every variant VChess knows (alpha-beta search with a variant-aware evaluation).
   Runs in a Web Worker (js/vbot-worker.js) so the page never freezes. Chess960 uses Stockfish instead (see variants.js). */
'use strict';
(function (root) {
  const V = root.VChess || (typeof require !== 'undefined' ? require('./vchess.js') : null);
  const VAL = { p: 100, n: 310, b: 330, r: 500, q: 900, k: 0 };
  const MATE = 100000;
  // small centre/advance bonuses (index from White's side: rank*8+file)
  const centre = i => { const f = i & 7, r = i >> 3; return 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5)); };
  const VBot = {
    evaluate(g) {
      const R = g.R, B = g.board, me = g._turn;
      let s = 0; const cnt = { w: {}, b: {} }, kings = { w: -1, b: -1 };
      for (let i = 0; i < 64; i++) {
        const p = B[i]; if (!p) continue;
        const c = p === p.toUpperCase() ? 'w' : 'b', t = p.toLowerCase(), sg = c === 'w' ? 1 : -1;
        cnt[c][t] = (cnt[c][t] || 0) + 1;
        let v = VAL[t];
        if (t === 'n' || t === 'b') v += centre(i) * 6;
        else if (t === 'p') {
          const adv = c === 'w' ? (i >> 3) - 1 : 6 - (i >> 3), file = i & 7, central = file >= 2 && file <= 5;
          if (R.pawnrace || R.horde || R.racing) v += adv * 18;
          else v += (central ? Math.min(adv, 3) * 8 : -Math.min(adv, 3) * 7) + (adv >= 4 ? (adv - 3) * 12 : 0); // centre pawns forward, flank pawns stay home
        }
        else if (t === 'q') v += centre(i) * 2;
        else if (t === 'k') { kings[c] = i; }
        s += sg * v;
      }
      if (R.drops) for (const c of ['w', 'b']) for (const t in g.pockets[c]) s += (c === 'w' ? 1 : -1) * g.pockets[c][t] * VAL[t] * 0.9;
      if (R.antichess) s = -s; // fewer pieces is better
      if (R.koth || R.racing) for (const c of ['w', 'b']) {
        const k = kings[c]; if (k < 0) continue;
        const bonus = R.koth ? (3.5 - Math.max(Math.abs((k & 7) - 3.5), Math.abs((k >> 3) - 3.5))) * 45 : (k >> 3) * 120;
        s += (c === 'w' ? 1 : -1) * bonus;
      }
      if (R.checks) s += (g.checksGiven.w - g.checksGiven.b) * (R.checks === 3 ? 220 : 110);
      if (R.extinction) for (const c of ['w', 'b']) for (const t of ['q', 'k', 'r', 'b', 'n']) if ((cnt[c][t] || 0) === 1) s -= (c === 'w' ? 1 : -1) * 120;
      if (!R.antichess && !R.koth && !R.racing && !R.fog && !R.extinction) {
        // a little king safety in the middlegame: stay home behind pawns
        for (const c of ['w', 'b']) { const k = kings[c]; if (k < 0) continue; const home = c === 'w' ? (k >> 3) === 0 : (k >> 3) === 7; if (home) s += (c === 'w' ? 1 : -1) * 15; }
      }
      return me === 'w' ? s : -s;
    },
    order(g, list) {
      const B = g.board;
      const sc = m => {
        if (m.capture) { const victim = m.enpassant ? 'p' : (B[m.to] || 'p').toLowerCase(), att = m.drop ? m.drop : (B[m.from] || 'p').toLowerCase(); return 10000 + VAL[victim] * 10 - VAL[att] / 10; }
        if (m.promotion) return 9000 + VAL[m.promotion];
        if (m.castle != null) return 500;
        return 0;
      };
      return list.map(m => [sc(m), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    },
    terminal(g, list, ply) {
      const st = g.variantEnd();
      if (st) return st.winner ? (st.winner === g._turn ? MATE - ply : -MATE + ply) : 0;
      if (!list.length) {
        if (g.R.antichess) return MATE - ply;
        if (g.R.royal && g.checked(g._turn)) return -MATE + ply;
        return 0;
      }
      return null;
    },
    quiesce(g, alpha, beta, ply, qd) {
      this.nodes++;
      if (g.variantEnd()) return this.terminal(g, [], ply);
      const stand = this.evaluate(g);
      if (qd <= 0) return stand;
      if (!g.R.antichess) { if (stand >= beta) return stand; if (stand > alpha) alpha = stand; }
      const c = g._turn, lazy = g.R.royal && !g.R.antichess;
      let list = (lazy ? g.pseudo(c) : g._gen()).filter(m => m.capture || m.promotion);
      if (g.R.antichess && list.length === 0) return stand;
      for (const m of this.order(g, list)) {
        const u = g._make(m);
        if (lazy && !g._legalAfter(c)) { g._unmake(u); continue; }
        const v = -this.quiesce(g, -beta, -alpha, ply + 1, qd - 1);
        g._unmake(u);
        if (v >= beta) return v;
        if (v > alpha) alpha = v;
      }
      return alpha;
    },
    search(g, depth, alpha, beta, ply) {
      this.nodes++;
      if ((this.nodes & 1023) === 0 && Date.now() > this.deadline) throw new Error('time');
      const end = g.variantEnd();
      if (end) return end.winner ? (end.winner === g._turn ? MATE - ply : -MATE + ply) : 0;
      if (depth <= 0) {
        // quiescence needs to know about mate/stalemate only when nothing can move: cheap check via the generator
        if (g.R.royal && g.checked(g._turn)) { const l = g._gen(); if (!l.length) return -MATE + ply; }
        return this.quiesce(g, alpha, beta, ply, 4);
      }
      // pseudo-legal moves, legality checked as they are made (antichess needs the full list for forced captures)
      const c = g._turn, lazy = g.R.royal && !g.R.antichess;
      const list = lazy ? g.pseudo(c) : g._gen();
      let best = -Infinity, legal = 0;
      for (const m of this.order(g, list)) {
        const u = g._make(m);
        if (lazy && !g._legalAfter(c)) { g._unmake(u); continue; }
        legal++;
        const v = -this.search(g, depth - 1, -beta, -alpha, ply + 1);
        g._unmake(u);
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      if (!legal) {
        if (g.R.antichess) return MATE - ply;
        if (g.R.royal && g.checked(c)) return -MATE + ply;
        return 0;
      }
      return best;
    },
    /* best move for the position: level 1 (easy) to 4 (hard). Returns {uci, score, depth} */
    best(variant, fen, level = 2, timeMs) {
      const g = new V(variant, fen);
      const list = g._legal(); if (!list.length) return null;
      const maxDepth = [1, 1, 2, 3, 5][level] || 2, margin = [300, 250, 25, 10, 0][level] || 0;
      this.deadline = Date.now() + (timeMs || [300, 400, 900, 2000, 3500][level] || 1000); this.nodes = 0;
      let scored = list.map(m => ({ m, v: 0 }));
      let reached = 0;
      for (let d = 1; d <= maxDepth; d++) {
        try {
          const out = [];
          for (const x of this.order(g, scored.map(s => s.m))) {
            const u = g._make(x);
            const v = -this.search(g, d - 1, -Infinity, Infinity, 1);
            g._unmake(u);
            out.push({ m: x, v });
          }
          scored = out.sort((a, b) => b.v - a.v); reached = d;
          if (scored[0].v > MATE - 100) break;
        } catch (e) { if (e.message !== 'time') throw e; break; }
      }
      // weaker levels pick at random among moves that are nearly as good
      const top = scored[0].v;
      const ok = scored.filter(s => top - s.v <= margin && !(s.v < -MATE + 100 && top > -MATE + 100));
      const pick = ok[Math.floor(Math.random() * ok.length)] || scored[0];
      return { uci: g.uci(pick.m), score: pick.v, depth: reached, nodes: this.nodes };
    }
  };
  root.VBot = VBot;
  if (typeof module !== 'undefined') module.exports = VBot;
})(typeof self !== 'undefined' ? self : this);
