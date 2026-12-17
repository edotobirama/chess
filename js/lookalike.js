/* "Who do you play like?": your style measured from your games, compared with famous players.
   Each famous player is described on the same six scales (0-100) from their well-known style, plus their usual openings.
   It is a fun comparison of style, not of strength. */
'use strict';
const LEGENDS = [
  { id: 'tal', name: 'Mikhail Tal', era: 'World Champion 1960', s: { attack: 95, risk: 95, grind: 30, solid: 15, open: 90, gambit: 75 }, w: { e4: 0.85, d4: 0.1, c4: 0.05 }, be4: ['c5', 'e5'], bd4: ['Nf6'],
    blurb: 'The Magician from Riga: sacrifices, wild complications and attacks that were hard to calculate even for his opponents.', study: 'Sacrifice for the initiative, keep the position complicated and calculate the forcing lines.' },
  { id: 'morphy', name: 'Paul Morphy', era: '1850s, the first great master', s: { attack: 95, risk: 85, grind: 20, solid: 30, open: 100, gambit: 85 }, w: { e4: 1 }, be4: ['e5'], bd4: ['d5'],
    blurb: 'Lightning development, open lines and gambits: Morphy showed the world why time and activity matter.', study: 'Develop fast, open the centre when you are ahead in development, and never waste a tempo.' },
  { id: 'kasparov', name: 'Garry Kasparov', era: 'World Champion 1985-2000', s: { attack: 90, risk: 80, grind: 55, solid: 45, open: 75, gambit: 55 }, w: { e4: 0.5, d4: 0.4, c4: 0.1 }, be4: ['c5'], bd4: ['Nf6'],
    blurb: 'Dynamic energy, deep opening preparation and fierce attacks: the Najdorf and the King\'s Indian were his weapons.', study: 'Prepare sharp openings deeply and play for the initiative from the first moves.' },
  { id: 'alekhine', name: 'Alexander Alekhine', era: 'World Champion 1927-35, 1937-46', s: { attack: 90, risk: 80, grind: 60, solid: 45, open: 60, gambit: 40 }, w: { e4: 0.6, d4: 0.4 }, be4: ['e6', 'Nf6', 'e5'], bd4: ['d5', 'Nf6'],
    blurb: 'Combinations that grew out of deep strategic plans: Alekhine attacked on every part of the board.', study: 'Build pressure step by step, then strike with a combination when the pieces are ready.' },
  { id: 'firouzja', name: 'Alireza Firouzja', era: 'Today', s: { attack: 85, risk: 90, grind: 45, solid: 35, open: 70, gambit: 30 }, w: { e4: 0.7, d4: 0.2, Nf3: 0.1 }, be4: ['e5', 'c5'], bd4: ['Nf6'],
    blurb: 'Fearless and fast: sharp positions, kingside attacks and lots of decisive games.', study: 'Play for activity, keep pieces on the board and attack the king.' },
  { id: 'nakamura', name: 'Hikaru Nakamura', era: 'Today', s: { attack: 70, risk: 75, grind: 50, solid: 50, open: 60, gambit: 40 }, w: { e4: 0.45, d4: 0.3, Nf3: 0.15, c4: 0.1 }, be4: ['e5', 'c5'], bd4: ['Nf6'],
    blurb: 'A brilliant blitz player: quick intuition, practical choices and a love of fighting positions.', study: 'Trust your intuition in fast games, but keep the position practical and full of tricks.' },
  { id: 'anand', name: 'Viswanathan Anand', era: 'World Champion 2000-2013', s: { attack: 70, risk: 60, grind: 55, solid: 60, open: 75, gambit: 20 }, w: { e4: 0.75, d4: 0.25 }, be4: ['c5', 'e5'], bd4: ['d5', 'Nf6'],
    blurb: 'The Tiger of Madras: fast, natural development, superb preparation and sharp tactics when they matter.', study: 'Develop quickly and naturally, and look for the tactics that grow from active pieces.' },
  { id: 'fischer', name: 'Bobby Fischer', era: 'World Champion 1972', s: { attack: 70, risk: 75, grind: 70, solid: 60, open: 95, gambit: 25 }, w: { e4: 0.95, c4: 0.05 }, be4: ['c5'], bd4: ['Nf6'],
    blurb: 'Crystal-clear play: 1.e4 "best by test", the Najdorf, and endgames played to perfection.', study: 'Choose clear plans, play the best moves in open positions and convert small advantages.' },
  { id: 'carlsen', name: 'Magnus Carlsen', era: 'World Champion 2013-2023', s: { attack: 55, risk: 60, grind: 95, solid: 70, open: 50, gambit: 15 }, w: { e4: 0.4, d4: 0.3, Nf3: 0.2, c4: 0.1 }, be4: ['e5', 'c5'], bd4: ['Nf6', 'd5'],
    blurb: 'The great grinder: he plays on in positions others call a draw and squeezes wins out of tiny advantages.', study: 'Keep playing in equal endgames, improve your pieces slowly and make your opponent defend for a long time.' },
  { id: 'capablanca', name: 'José Raúl Capablanca', era: 'World Champion 1921-27', s: { attack: 35, risk: 40, grind: 90, solid: 85, open: 45, gambit: 10 }, w: { d4: 0.6, e4: 0.4 }, be4: ['e5'], bd4: ['d5'],
    blurb: 'Simplicity itself: clear positions, perfect technique and endgames that look effortless.', study: 'Simplify into endgames you understand, and study the classic endings.' },
  { id: 'karpov', name: 'Anatoly Karpov', era: 'World Champion 1975-85', s: { attack: 35, risk: 40, grind: 85, solid: 90, open: 40, gambit: 5 }, w: { e4: 0.55, d4: 0.35, c4: 0.1 }, be4: ['c6', 'e5'], bd4: ['Nf6', 'd5'],
    blurb: 'The boa constrictor: he took away every active plan from his opponent and slowly squeezed.', study: 'Play prophylaxis: ask what your opponent wants, stop it, and improve your worst piece.' },
  { id: 'kramnik', name: 'Vladimir Kramnik', era: 'World Champion 2000-2007', s: { attack: 30, risk: 25, grind: 75, solid: 95, open: 40, gambit: 5 }, w: { d4: 0.6, Nf3: 0.3, e4: 0.1 }, be4: ['e5'], bd4: ['d5', 'Nf6'],
    blurb: 'Deep strategy and rock-solid defence: he beat Kasparov with the Berlin Wall.', study: 'Choose solid openings, understand the pawn structure and play for small, lasting edges.' },
  { id: 'petrosian', name: 'Tigran Petrosian', era: 'World Champion 1963-69', s: { attack: 15, risk: 15, grind: 70, solid: 100, open: 20, gambit: 5 }, w: { Nf3: 0.4, d4: 0.35, c4: 0.25 }, be4: ['e6', 'c6'], bd4: ['Nf6', 'd5'],
    blurb: 'Iron Tigran: almost impossible to beat. He sensed danger long before it came and stopped it in advance.', study: 'Defend before you are attacked, and use exchange sacrifices to kill your opponent\'s play.' }
];
const STYLE_AXES = [
  ['attack', 'Attack', 'Pawn storms, queenside castling, checks, and wins by checkmate'],
  ['risk', 'Fighting spirit', 'How rarely your games end in a draw'],
  ['grind', 'Endgame grinding', 'How often you play long games and win them'],
  ['solid', 'Solidity', 'Early castling, no early queen adventures, and safe draws when needed'],
  ['open', 'Open games', '1.e4 and open replies (...e5, ...c5) rather than quieter set-ups'],
  ['gambit', 'Gambits', 'How often you play gambit openings']
];
const Lookalike = {
  // per game, from all its moves (computed when the games are downloaded)
  feat(sans, color) {
    const me = sans.filter((_, i) => (i % 2 === 0) === (color === 'w')), n = Math.max(1, me.length), first = me.slice(0, 20);
    return {
      c: +(me.filter(m => m.includes('+')).length / n).toFixed(3),
      q: me.some(m => m === 'O-O-O') ? 1 : 0, k: me.some(m => m.startsWith('O-O')) ? 1 : 0,
      e: me.slice(0, 6).some(m => m[0] === 'Q') ? 1 : 0,
      s: first.filter(m => /^[fgh]x?[a-h]?[45]/.test(m)).length >= 2 ? 1 : 0
    };
  },
  // your style on the six scales, from your rated games (at least 20 with move data)
  measure(G) {
    const S = G.filter(g => g.sf); const n = S.length;
    if (n < 20) return null;
    const avg = f => S.reduce((s, g) => s + f(g), 0) / n;
    const sc = (v, lo, hi) => Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo)));
    const wins = S.filter(g => g.res === 1), longG = S.filter(g => g.plies >= 120);
    const draw = avg(g => g.res === 0.5 ? 1 : 0);
    const W = S.filter(g => g.color === 'w' && g.first), B4 = S.filter(g => g.color === 'b' && g.first === 'e4' && g.reply);
    const gamb = avg(g => /gambit/i.test(g.opening || '') ? 1 : 0);
    const raw = { storm: avg(g => g.sf.s), ooo: avg(g => g.sf.q), chk: avg(g => g.sf.c), mateWins: wins.length ? wins.filter(g => g.how === 'mate').length / wins.length : 0,
      draw, long: longG.length / n, longScore: longG.length ? longG.reduce((s, g) => s + g.res, 0) / longG.length : 0.5,
      earlyQ: avg(g => g.sf.e), noCastle: avg(g => g.sf.k ? 0 : 1), e4: W.length ? W.filter(g => g.first === 'e4').length / W.length : 0.5,
      openReply: B4.length ? B4.filter(g => g.reply === 'e5' || g.reply === 'c5').length / B4.length : 0.5, gambit: gamb };
    // scales set from real games of club players and grandmasters (chess.com and Lichess, December 2026)
    const s = {
      attack: Math.round((sc(raw.storm, 0.04, 0.37) + sc(raw.ooo, 0, 0.2) + sc(raw.mateWins, 0.05, 0.25) + sc(raw.chk, 0.035, 0.07)) / 4),
      risk: Math.round(sc(1 - raw.draw, 0.85, 1)),
      grind: Math.round((sc(raw.long, 0, 0.3) + sc(raw.longScore, 0.3, 0.7)) / 2),
      solid: Math.round((sc(raw.draw, 0, 0.15) + sc(1 - raw.earlyQ, 0.72, 1) + sc(1 - raw.noCastle, 0.73, 0.91)) / 3),
      open: Math.round(100 * (0.6 * raw.e4 + 0.4 * raw.openReply)),
      gambit: Math.round(sc(raw.gambit, 0, 0.25))
    };
    const firsts = {}; W.forEach(g => { firsts[g.first] = (firsts[g.first] || 0) + 1; });
    const replies = {}; B4.forEach(g => { replies[g.reply] = (replies[g.reply] || 0) + 1; });
    const D4 = S.filter(g => g.color === 'b' && g.first === 'd4' && g.reply), rd4 = {}; D4.forEach(g => { rd4[g.reply] = (rd4[g.reply] || 0) + 1; });
    return { n, s, raw, firsts, nW: W.length, replies, nB4: B4.length, rd4, nD4: D4.length };
  },
  // closeness to each legend: the six scales (80%) and the openings (20%)
  match(st) {
    if (!st) return [];
    const out = LEGENDS.map(L => {
      const d = STYLE_AXES.reduce((s, [k]) => s + Math.abs(st.s[k] - L.s[k]), 0) / STYLE_AXES.length; // 0-100
      let op = 0, parts = 0;
      if (st.nW >= 5) { parts++; op += Object.entries(L.w).reduce((s, [m, p]) => s + Math.min(p, (st.firsts[m] || 0) / st.nW), 0); }
      if (st.nB4 >= 5) { parts++; op += L.be4.reduce((s, m) => s + (st.replies[m] || 0) / st.nB4, 0); }
      if (st.nD4 >= 5) { parts++; op += L.bd4.reduce((s, m) => s + (st.rd4[m] || 0) / st.nD4, 0); }
      const opSim = parts ? Math.min(1, op / parts) : 0.5;
      const pct = Math.round(0.8 * (100 - d) + 0.2 * 100 * opSim);
      // the scales where you are closest to them, for "why"
      const close = STYLE_AXES.map(([k, label]) => ({ k, label, gap: Math.abs(st.s[k] - L.s[k]), you: st.s[k], them: L.s[k] })).sort((a, b) => a.gap - b.gap);
      return { L, pct, opSim, close };
    });
    return out.sort((a, b) => b.pct - a.pct);
  },
  word(v) { return v >= 70 ? T('high') : v >= 40 ? T('medium') : T('low'); },
  card(r, compact) {
    const st = r.style, M = st ? this.match(st) : [];
    if (!M.length) return compact ? '' : h('section', { class: 'card' }, h('h3', {}, '🎭 ' + T('Who do you play like?')), h('p', { class: 'small muted' }, T('This needs at least 20 rated games from this period.')));
    const top = M[0], L = top.L;
    const mine = (() => { try { const m = Insights.me(); return !!m && r.key === m[0] + ':' + m[1].toLowerCase(); } catch (e) { return false; } })();
    const who = mine ? T('You') : r.user;
    if (compact) return h('button', { class: 'link small lk-line', onclick: () => { Player.rep = r; Player.tc = null; App.go('player'); setTimeout(() => { const c = $('.lk'); if (c) c.scrollIntoView({ behavior: 'smooth' }); }, 300); } },
      `🎭 ${T('You play like')} ${L.name} (${top.pct}%) →`);
    const why = top.close.slice(0, 3).map(c => `${T(c.label)}: ${who} ${c.you}, ${L.name.split(' ').pop()} ${c.them}`);
    const mono = L.name.split(' ').map(x => x[0]).slice(0, 2).join('');
    return h('section', { class: 'card lk' },
      h('h3', {}, '🎭 ' + (mine || !r.user ? T('Who do you play like?') : T('Who does') + ' ' + r.user + ' ' + T('play like?'))),
      h('div', { class: 'lk-top' }, h('div', { class: 'lk-mono', 'aria-hidden': 'true' }, mono),
        h('div', {}, h('div', { class: 'lk-name' }, L.name, ' ', h('span', { class: 'pill' }, top.pct + '% ' + T('match'))), h('div', { class: 'small muted' }, T(L.era)), h('p', { class: 'small', style: 'margin:6px 0 0' }, T(L.blurb)))),
      h('div', { class: 'grid2 lk-grid' },
        h('div', {}, h('b', { class: 'small' }, T('Why')), h('ul', { class: 'small lk-why' }, ...why.map(t => h('li', {}, t)), top.opSim >= 0.5 ? h('li', {}, T('Similar openings')) : '')),
        h('div', {}, h('b', { class: 'small' }, T('Learn from them')), h('p', { class: 'small', style: 'margin:4px 0 0' }, T(L.study)))),
      h('table', { class: 'tbl lk-tbl' }, h('tr', {}, h('th', {}, T('Style')), h('th', {}, who), h('th', {}, L.name.split(' ').pop())),
        ...STYLE_AXES.map(([k, label, help]) => h('tr', { title: T(help) }, h('td', {}, T(label), h('div', { class: 'small muted' }, T(help))), h('td', {}, h('b', {}, st.s[k])), h('td', { class: 'muted' }, L.s[k])))),
      h('p', { class: 'small muted', style: 'margin:8px 0 0' }, `${T('Also close')}: ${M.slice(1, 3).map(x => `${x.L.name} (${x.pct}%)`).join(', ')}. ${T('Measured from')} ${st.n} ${T('rated games. A fun comparison of style, not of strength.')}`));
  }
};
window.Lookalike = Lookalike;
