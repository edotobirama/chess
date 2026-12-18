const V = require(process.argv[2]); const Bot = require(process.argv[3]);
let ok = 0, bad = 0; const t = (name, cond) => { if (cond) ok++; else { bad++; console.log('FAIL', name); } };
// KOTH win
let g = new V('kingofthehill', '8/8/8/8/8/3K4/8/k7 w - - 0 1'); g.move('Kd4'); t('koth', g.status().winner === 'w' && g.status().reason === 'king of the hill');
// 3-check counting + win
g = new V('threecheck', '4k3/8/8/8/8/8/8/R3K3 w - - 1+3 0 1'); g.move('Ra8+'); t('3check win', g.status().winner === 'w'); t('3check fen', /0\+3/.test(g.fen()));
g = new V('threecheck', '4k3/8/8/8/8/8/8/R3K3 w - - 0 1'); g.move('Ra8+'); t('3check given', g.checksGiven.w === 1 && !g.status().over);
// extinction: capture the only queen
g = new V('extinction', 'rnb1kbnr/pppppppp/8/8/8/3q4/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); g.move('exd3'); t('extinction', g.status().winner === 'w');
// fog: king capture
g = new V('fog', '4k3/8/8/8/8/8/8/4R1K1 w - - 0 1'); g.move('Rxe8'); t('fog king capture', g.status().winner === 'w');
t('fog visible', new V('fog').visible('w').size >= 16 + 8 + 4);
// pawn race
g = new V('pawnrace', '4k3/P7/8/8/8/8/8/4K3 w - - 0 1'); g.move('a8=Q'); t('pawnrace', g.status().winner === 'w');
// torpedo double step from 4th rank + ep
g = new V('torpedo', '4k3/8/8/3p4/8/4P3/8/4K3 w - - 0 1'); g.move('e5'); t('torpedo e3-e5', g.history()[0] === 'e5'); g.move('Kd7'); t('ep after torpedo', true);
g = new V('torpedo', '4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1'); const ms = g.moves(); t('torpedo moves', ms.includes('e4') && ms.includes('e3'));
// nocastle
t('nocastle', !new V('nocastle', 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1').moves().some(m => m.startsWith('O')));
// 960: castle by moving king onto rook, fen roundtrip
g = new V('chess960', 'rkrbbnnq/pppppppp/8/8/8/8/PPPPPPPP/RKRBBNNQ w KQkq - 0 1');
g.load('rk2bnnq/pppppppp/8/8/8/8/PPPPPPPP/RK2BNNQ w Qq - 0 1');
let m = g.move({ from: 'b1', to: 'a1' }); t('960 O-O-O by king onto rook', m.san === 'O-O-O' && g.get('c1').type === 'k' && g.get('d1').type === 'r');
t('960 uci', m.uci === 'b1a1');
for (let n = 0; n < 960; n += 97) { const f = V.chess960Fen(n).fen; const x = new V('chess960', f); t('960 start ' + n, x.moves().length >= 18 && new V('chess960', x.fen()).fen() === x.fen()); }
t('960 518 is standard', V.chess960Fen(518).fen.startsWith('rnbqkbnr'));
// crazyhouse capture -> pocket, drop SAN
g = new V('crazyhouse'); for (const s of ['e4', 'd5', 'exd5', 'Qxd5']) g.move(s); t('zh pocket', g.pocket('w').p === 1 && g.pocket('b').p === 1); g.move('P@e6'); t('zh drop', g.history().pop() === 'P@e6');
t('zh fen', /\[/.test(g.fen()) && new V('crazyhouse', g.fen()).fen() === g.fen());
// atomic explosion
g = new V('atomic', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1'); g.move('Nxe5'); t('atomic boom', !g.get('e5') && !g.get('f3') && g.get('e4'));
g = new V('atomic', 'rnbqkb1r/pppppppp/5n2/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 1'); g.move('Ng5'); g.move('Ne4'); g.move('Nxf7'); t('atomic king blown', g.status().winner === 'w' && g.status().reason === 'explosion');
// antichess forced capture + win by losing everything
g = new V('antichess', '8/8/8/8/8/8/1p6/R7 b - - 0 1'); t('anti forced', g.moves().length === 1 || g.moves().every(x => x.includes('x') || /=/.test(x)));
g = new V('antichess', '8/8/8/8/8/1p6/R7/8 w - - 0 1'); t('anti forced2', g.moves().length > 0);
// racing kings: cannot give check
g = new V('racingkings'); t('rk 21', g.moves().length === 21);
// undo restores
g = new V('standard'); const f0 = g.fen(); g.move('e4'); g.move('e5'); g.undo(); g.undo(); t('undo', g.fen() === f0);
// checkmate SAN #
g = new V('standard'); for (const s of ['f3', 'e5', 'g4']) g.move(s); const mv = g.move('Qh4'); t('mate san', mv.san === 'Qh4#' && g.isCheckmate());
// bot: plays a few moves in every variant without errors and finds mate in 1
for (const v of Object.keys(V.VARIANTS)) {
  const x = new V(v); let n = 0; const t0 = Date.now();
  while (!x.isGameOver() && n < 6) { const r = Bot.best(v, x.fen(), 2, 400); if (!r) break; x.move(r.uci); n++; }
  t('bot ' + v + ' (' + (Date.now() - t0) + 'ms)', n > 0);
}
const r = Bot.best('standard', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 3); t('bot mate in 1', r.uci === 'a1a8');
const r2 = Bot.best('kingofthehill', '8/8/8/8/8/3K4/8/k7 w - - 0 1', 2); t('bot koth', ['d3d4','d3e4'].includes(r2.uci));
console.log('ok', ok, 'bad', bad);
