/* Mistake patterns ("leaks"): classify every mistake in your analysed games, then drill the matching puzzle themes. */
'use strict';
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const LEAKS = {
  missedMate: { label: 'Missed a mate', theme: 'mateIn2', tip: 'Look for checks first, every move. Forcing moves come first.' },
  hungPiece: { label: 'Left a piece hanging', theme: 'hangingPiece', tip: 'Before every move: what can my opponent capture after it? Blunder-check!' },
  missedCapture: { label: 'Missed free material', theme: 'hangingPiece', tip: 'Scan every enemy piece: is it defended? Count attackers and defenders.' },
  missedFork: { label: 'Missed a fork / double attack', theme: 'fork', tip: 'Look for squares where one piece attacks two targets (knights especially).' },
  allowedFork: { label: 'Allowed a fork / double attack', theme: 'fork', tip: 'Check which squares the enemy knights and queen can jump to after your move.' },
  missedCheck: { label: 'Missed a forcing attack', theme: 'kingsideAttack', tip: 'Checks, captures, threats (CCT) for yourself, every move.' },
  allowedMate: { label: 'Walked into a mating attack', theme: 'mateIn2', tip: 'Watch your back rank and the squares around your king (luft!).' },
  endgameTech: { label: 'Endgame technique', theme: 'endgame', tip: 'Do the Endgame academy positions until they are automatic.' },
  opening: { label: 'Opening mistake', theme: 'opening', tip: 'Drill your repertoire and learn the plans, not just the moves.' },
  positional: { label: 'Strategic / positional error', theme: 'quietMove', tip: 'Ask "what is my plan?" and "what is the worst-placed piece?" Guess-the-move with master games helps here.' }
};
const Patterns = {
  attacksFrom(c, sq) { // squares attacked by the piece on sq (pseudo, using chess.js moves with turn hack)
    const p = c.get(sq); if (!p) return [];
    const fen = c.fen().split(' '); fen[1] = p.color; fen[3] = '-';
    let t; try { t = new Chess(fen.join(' ')); } catch (e) { return []; }
    return t.moves({ square: sq, verbose: true }).filter(m => m.captured).map(m => m.to);
  },
  isFork(fenAfter, sq) {
    const c = new Chess(fenAfter); const me = c.get(sq); if (!me) return false;
    const targets = this.attacksFrom(c, sq).map(s => c.get(s)).filter(Boolean);
    const big = targets.filter(t => t.type === 'k' || VAL[t.type] >= 3 && VAL[t.type] >= VAL[me.type] - 0);
    return big.length >= 2 || (c.inCheck() && targets.length >= 2);
  },
  classify(g, i) {
    // i = ply index of the mistake (move made from position i)
    const c0 = new Chess(); for (let k = 0; k < i; k++) c0.move(g.sans[k]);
    const fen = c0.fen(); const mover = c0.turn(); const sgn = mover === 'w' ? 1 : -1;
    const evB = sgn * g.evals[i], evA = sgn * g.evals[i + 1];
    const moveNo = Math.floor(i / 2) + 1;
    if (evB > 9000 && evA < 9000) return 'missedMate';
    if (evA < -9000) return 'allowedMate';
    const best = g.bests[i];
    let bestM = null; try { bestM = new Chess(fen).move(uciToMove(best)); } catch (e) { }
    const played = new Chess(fen); const pm = played.move(g.sans[i]);
    const reply = g.bests[i + 1]; let replyM = null; const afterReply = new Chess(played.fen());
    try { replyM = afterReply.move(uciToMove(reply)); } catch (e) { }
    if (replyM && replyM.captured && VAL[replyM.captured] >= 3) {
      if (this.isFork(afterReply.fen(), replyM.to)) return 'allowedFork';
      return 'hungPiece';
    }
    if (replyM && this.isFork(afterReply.fen(), replyM.to)) return 'allowedFork';
    if (bestM) {
      const after = new Chess(fen); after.move(bestM);
      if (this.isFork(after.fen(), bestM.to)) return 'missedFork';
      if (bestM.captured && VAL[bestM.captured] >= 3) return 'missedCapture';
      if (bestM.san.includes('+')) return 'missedCheck';
    }
    const mat = c0.board().flat().filter(Boolean).reduce((s, p) => s + (p.type === 'k' || p.type === 'p' ? 0 : VAL[p.type]), 0);
    if (mat <= 26) return 'endgameTech';
    if (moveNo <= 12) return 'opening';
    return 'positional';
  },
  forGame(g) {
    if (g.leaks && g.leaksV === 2) return g.leaks;
    const out = [];
    g.tags.forEach((t, i) => { if (t === 'mistake' || t === 'blunder') { try { out.push([this.classify(g, i), i]); } catch (e) { } } });
    g.leaks = out; g.leaksV = 2; return out;
  },
  summary(limit = 30) {
    const A = Object.values(Store.data.games.analyzed).filter(g => !g.spectator).sort((a, b) => b.date - a.date).slice(0, limit);
    const cnt = {}; let total = 0;
    A.forEach(g => this.forGame(g).forEach(([k]) => { cnt[k] = (cnt[k] || 0) + 1; total++; }));
    return { games: A.length, total, top: Object.entries(cnt).sort((a, b) => b[1] - a[1]) };
  },
  card(n = 4) {
    if (Premium.locked('mine')) return h('div', {}, h('p', { class: 'small muted' }, T('Premium finds the mistake you make most often (missed forks, hung pieces, missed mates…) and gives you the drill that fixes it.')),
      h('button', { class: 'btn small', onclick: () => Premium.paywall('mine') }, T('See my leaks') + Premium.lock('mine')));
    const S = this.summary();
    if (!S.total) return h('p', { class: 'muted small' }, T('Analyse a few of your games in My games, and your personal leaks will show up here.'));
    return h('div', {}, h('p', { class: 'small muted' }, `${T('From your last')} ${S.games} ${T('analysed games')} (${S.total} ${T('mistakes')}):`),
      ...S.top.slice(0, n).map(([k, v]) => h('div', { class: 'task', onclick: () => { Tactics.mode = 'theme'; Tactics.theme = LEAKS[k].theme; App.go('tactics'); } },
        h('span', { class: 'grow' }, h('b', {}, T(LEAKS[k].label)), h('div', { class: 'small muted' }, T(LEAKS[k].tip))),
        h('span', { class: 'pill warn' }, Math.round(100 * v / S.total) + '%'), h('span', { class: 'link' }, T('drill') + ' →'))));
  }
};
window.Patterns = Patterns;
