/* The short films before some lessons. The words are explained in js/film.js; tools/levels/check_films.js tests that every piece moves by the rules. */
/* In castle, openfile, blockade and king the board is seen from the other side: there White walks towards us (blockade: Black away from us), so that nobody hides behind another figure. */
window.FILMS = (() => {
  const all8 = (c, r) => [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([a, b]) => [c + a, r + b]), nj = (c, r) => [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].map(([a, b]) => [c + a, r + b]).filter(([a, b]) => a >= 0 && a < 8 && b >= 0 && b < 5);
  const sqs = (t, L, x = 'soft', step = .06) => L.map(([c, r], i) => [t + i * step, 'sq', c, r, x]), P = (id, c, r) => [id, 'Pb', c, r];
  return {
    fork: [
      { t: 'One knight. Two targets.', d: 3, a: [['n', 'Nw', 4, 0], ['k', 'Kb', 1, 3], ['q', 'Qb', 5, 3]], k: [[.7, 'nod', 'n'], [1.6, 'hop', 'n']] },
      { t: 'It jumps, and attacks both at once.', d: 4, a: [['n', 'Nw', 4, 0], ['k', 'Kb', 1, 3], ['q', 'Qb', 5, 3]], k: [[.5, 'go', 'n', 3, 2, .8, 46], [1.4, 'beam', 3, 2, 1, 3], [1.4, 'beam', 3, 2, 5, 3], [1.8, 'shake', 'k'], [1.9, 'shake', 'q']] },
      { t: 'The king must go. The queen is yours.', d: 4.4, a: [['n', 'Nw', 3, 2], ['k', 'Kb', 1, 3], ['q', 'Qb', 5, 3]], k: [[.5, 'go', 'k', 1, 4, .7], [1.6, 'go', 'n', 5, 3, .8, 46], [2.2, 'fall', 'q'], [3, 'hop', 'n']] }],
    pin: [
      { t: 'This knight wants to jump.', d: 3, a: [['n', 'Nb', 3, 2], ['k', 'Kb', 6, 2]], k: [[.6, 'hop', 'n'], [1.4, 'hop', 'n']] },
      { t: 'But a rook looks through it, at the king.', d: 3.8, a: [['n', 'Nb', 3, 2], ['k', 'Kb', 6, 2], ['r', 'Rw', 1, 2]], k: [[.3, 'in', 'r'], [1, 'beam', 1, 2, 6, 2], [1.6, 'shake', 'k']] },
      { t: 'It may not move: it is pinned. Attack it again!', d: 4.4, a: [['n', 'Nb', 3, 2], ['k', 'Kb', 6, 2], ['r', 'Rw', 1, 2], ['p', 'Pw', 4, 0]], k: [[0, 'beam', 1, 2, 6, 2], [.6, 'shake', 'n'], [1.5, 'go', 'p', 4, 1, .7], [2.3, 'sq', 3, 2, 'bad'], [2.6, 'shake', 'n']] }],
    skewer: [
      { t: 'The king in front. The queen behind.', d: 3, a: [['k', 'Kb', 3, 2], ['q', 'Qb', 6, 2], ['r', 'Rw', 1, 0]], k: [[1, 'nod', 'k'], [1.5, 'nod', 'q']] },
      { t: 'Check! The king has to step away.', d: 3.8, a: [['k', 'Kb', 3, 2], ['q', 'Qb', 6, 2], ['r', 'Rw', 1, 0]], k: [[.4, 'go', 'r', 1, 2, .7], [1.2, 'beam', 1, 2, 6, 2], [1.5, 'shake', 'k'], [2.4, 'go', 'k', 3, 3, .6]] },
      { t: 'And the queen falls.', d: 3.4, a: [['k', 'Kb', 3, 3], ['q', 'Qb', 6, 2], ['r', 'Rw', 1, 2]], k: [[.6, 'go', 'r', 6, 2, .9], [1.3, 'fall', 'q'], [2.3, 'hop', 'r']] }],
    discovered: [
      { t: 'A bishop stands in the way of its own rook.', d: 3.4, a: [['r', 'Rw', 1, 2], ['b', 'Bw', 4, 2], ['k', 'Kb', 6, 2], ['q', 'Qb', 0, 4]], k: [[.8, 'beam', 1, 2, 4, 2, 'bad'], [1.6, 'nod', 'b']] },
      { t: 'It steps aside. Now two pieces attack at once!', d: 4.2, a: [['r', 'Rw', 1, 2], ['b', 'Bw', 4, 2], ['k', 'Kb', 6, 2], ['q', 'Qb', 0, 4]], k: [[.5, 'go', 'b', 3, 1, .7], [1.4, 'beam', 1, 2, 6, 2], [1.8, 'beam', 3, 1, 0, 4], [1.8, 'shake', 'k'], [2.1, 'shake', 'q']] },
      { t: 'He can save only one.', d: 3.6, a: [['r', 'Rw', 1, 2], ['b', 'Bw', 3, 1], ['k', 'Kb', 6, 2], ['q', 'Qb', 0, 4]], k: [[.5, 'go', 'k', 6, 3, .6], [1.5, 'go', 'b', 0, 4, .9], [2.2, 'fall', 'q']] }],
    backrank: [
      { t: 'The king feels safe behind his pawns.', d: 3, a: [['k', 'Kb', 5, 4], P('a', 4, 3), P('b', 5, 3), P('c', 6, 3), ['r', 'Rw', 1, 0]], k: [[1, 'nod', 'k']] },
      { t: 'But this wall has no door.', d: 3, a: [['k', 'Kb', 5, 4], P('a', 4, 3), P('b', 5, 3), P('c', 6, 3), ['r', 'Rw', 1, 0]], k: [[.5, 'sq', 4, 3, 'bad'], [.7, 'sq', 5, 3, 'bad'], [.9, 'sq', 6, 3, 'bad'], [1.4, 'shake', 'k']] },
      { t: 'One rook on the last row: checkmate.', d: 4, a: [['k', 'Kb', 5, 4], P('a', 4, 3), P('b', 5, 3), P('c', 6, 3), ['r', 'Rw', 1, 0]], k: [[.5, 'go', 'r', 1, 4, .9], [1.5, 'beam', 1, 4, 5, 4, 'bad'], [2, 'shake', 'k']] }],
    smothered: [
      { t: 'His own men stand all around him.', d: 3.2, a: [['k', 'Kb', 0, 4], ['r', 'Rb', 1, 4], P('a', 0, 3), P('b', 1, 3), ['n', 'Nw', 4, 2, { s: .88, dx: 12 }]], k: [[1, 'shake', 'k']] },
      { t: 'No wall stops a knight.', d: 4.2, a: [['k', 'Kb', 0, 4], ['r', 'Rb', 1, 4], P('a', 0, 3), P('b', 1, 3), ['n', 'Nw', 4, 2, { s: .88, dx: 12 }]], k: [[.8, 'go', 'n', 2, 3, .9, 54], [1.8, 'beam', 2, 3, 0, 4, 'bad'], [2.2, 'shake', 'k']] },
      { t: 'Mate. And nobody can help him.', d: 3.2, a: [['k', 'Kb', 0, 4], ['r', 'Rb', 1, 4], P('a', 0, 3), P('b', 1, 3), ['n', 'Nw', 2, 3, { s: .88, dx: 12 }]], k: [[0, 'beam', 2, 3, 0, 4, 'bad'], [.6, 'hop', 'n'], [.9, 'nod', 'r']] }],
    ladder: [
      { t: 'Two rooks climb like a ladder.', d: 3, a: [['a', 'Rw', 1, 1], ['b', 'Rw', 3, 0], ['k', 'Kb', 5, 2]], k: [[.8, 'beam', 1, 1, 6, 1]] },
      { t: 'One holds the row. The other gives check.', d: 4.4, a: [['a', 'Rw', 1, 1], ['b', 'Rw', 3, 0], ['k', 'Kb', 5, 2]], k: [[0, 'beam', 1, 1, 6, 1], [.7, 'go', 'b', 3, 2, .7], [1.4, 'beam', 3, 2, 5, 2, 'bad'], [2.4, 'go', 'k', 5, 3, .6]] },
      { t: 'Step by step, until the board ends. Mate.', d: 5, a: [['a', 'Rw', 1, 1], ['b', 'Rw', 3, 2], ['k', 'Kb', 5, 3]], k: [[.4, 'go', 'a', 1, 3, .7], [1.4, 'go', 'k', 5, 4, .6], [2.3, 'go', 'b', 3, 4, .7], [3.1, 'beam', 3, 4, 5, 4, 'bad'], [3.1, 'beam', 1, 3, 6, 3], [3.5, 'shake', 'k']] }],
    sacrifice: [
      { t: 'The king hides behind his pawns.', d: 3, a: [['k', 'Kb', 5, 4], P('a', 4, 3), P('b', 5, 3), P('c', 6, 3), ['r', 'Rw', 6, 1], ['q', 'Qw', 3, 0]], k: [[1, 'nod', 'k']] },
      { t: 'You give a rook. On purpose.', d: 4.2, a: [['k', 'Kb', 5, 4], P('a', 4, 3), P('b', 5, 3), P('c', 6, 3), ['r', 'Rw', 6, 1], ['q', 'Qw', 3, 0]], k: [[.5, 'go', 'r', 6, 3, .7], [.9, 'fall', 'c'], [2, 'go', 'k', 6, 3, .6], [2.4, 'fall', 'r', -1]] },
      { t: 'Now he stands outside, and the queen comes.', d: 3.8, a: [['k', 'Kb', 6, 3], P('a', 4, 3), P('b', 5, 3), ['q', 'Qw', 3, 0]], k: [[.5, 'go', 'q', 6, 0, .8], [1.4, 'beam', 6, 0, 6, 3, 'bad'], [1.8, 'shake', 'k']] }],
    hanging: [
      { t: 'This knight stands alone.', d: 3, a: [['n', 'Nw', 3, 1], ['b', 'Bb', 6, 4], ['p', 'Pw', 2, 0]], k: [[1, 'nod', 'n']] },
      { t: 'An enemy looks at it. Nobody helps.', d: 3.6, a: [['n', 'Nw', 3, 1], ['b', 'Bb', 6, 4]], k: [[.7, 'beam', 6, 4, 3, 1, 'bad'], [1.2, 'shake', 'n']] },
      { t: 'Protect it, or go away. Look before every move!', d: 4.2, a: [['n', 'Nw', 3, 1], ['b', 'Bb', 6, 4], ['p', 'Pw', 2, 0], ['s', 'p:shield', 3, 1, { up: 146, s: .8 }]], k: [[0, 'beam', 6, 4, 3, 1, 'bad'], [.7, 'in', 'p'], [1.3, 'beam', 2, 0, 3, 1], [1.8, 'in', 's'], [2.2, 'hop', 'n']] }],
    guard: [
      { t: 'This rook guards the last row.', d: 3.2, a: [['r', 'Rb', 1, 4], ['k', 'Kb', 3, 4], P('a', 2, 3), P('b', 3, 3), P('c', 4, 3), ['q', 'Qw', 1, 0], ['w', 'Rw', 6, 0]], k: [[.7, 'beam', 1, 4, 6, 4, 'bad'], [1.4, 'nod', 'r']] },
      { t: 'Pull it away with a gift.', d: 4, a: [['r', 'Rb', 1, 4], ['k', 'Kb', 3, 4], P('a', 2, 3), P('b', 3, 3), P('c', 4, 3), ['q', 'Qw', 1, 0], ['w', 'Rw', 6, 0]], k: [[.5, 'go', 'q', 1, 2, .7], [1.7, 'go', 'r', 1, 2, .7], [2.2, 'fall', 'q', -1]] },
      { t: 'Now nobody guards the door.', d: 3.8, a: [['r', 'Rb', 1, 2], ['k', 'Kb', 3, 4], P('a', 2, 3), P('b', 3, 3), P('c', 4, 3), ['w', 'Rw', 6, 0]], k: [[.5, 'go', 'w', 6, 4, .8], [1.4, 'beam', 6, 4, 3, 4, 'bad'], [1.8, 'shake', 'k']] }],
    zugzwang: [
      { t: 'Both kings stand well. But Black has to move.', d: 3.6, a: [['w', 'Kw', 4, 2], ['k', 'Kb', 2, 1], ['p', 'Pw', 3, 1], ['x', 'Pb', 3, 2]], k: [[1, 'nod', 'k'], [1.8, 'shake', 'k']] },
      { t: 'He may not wait. He must leave his pawn.', d: 3.4, a: [['w', 'Kw', 4, 2], ['k', 'Kb', 2, 1], ['p', 'Pw', 3, 1], ['x', 'Pb', 3, 2]], k: [[.8, 'go', 'k', 1, 1, .7], [1.8, 'shake', 'x']] },
      { t: 'And it falls. This is called zugzwang.', d: 3.4, a: [['w', 'Kw', 4, 2], ['k', 'Kb', 1, 1], ['p', 'Pw', 3, 1], ['x', 'Pb', 3, 2]], k: [[.6, 'go', 'w', 3, 2, .6], [1, 'fall', 'x'], [2, 'hop', 'w']] }],
    centre: [
      { t: 'Who owns the middle, owns the game.', d: 3.2, a: [['k', 'Kw', 6, 0]], k: [...sqs(.6, [[3, 1], [4, 1], [3, 2], [4, 2]], 'good', .15)] },
      { t: 'From here a knight sees eight squares.', d: 3.6, a: [['n', 'Nw', 3, 2]], k: [[.3, 'hop', 'n'], ...sqs(.8, nj(3, 2), 'good', .12)] },
      { t: 'From the corner: only two.', d: 3, a: [['n', 'Nw', 0, 4]], k: [[.3, 'shake', 'n'], ...sqs(.8, nj(0, 4), 'good', .12)] },
      { t: 'So send your pawns to the middle first.', d: 3.6, a: [['a', 'Pw', 3, 0], ['b', 'Pw', 4, 0]], k: [[.5, 'go', 'a', 3, 2, .8], [1.4, 'go', 'b', 4, 2, .8], ...sqs(2.3, [[2, 3], [4, 3], [3, 3], [5, 3]], 'good', .1)] }],
    develop: [
      { t: 'At the start everybody sleeps.', d: 3, a: [['a', 'Nw', 1, 0, { s: .84, dx: 9 }], ['b', 'Bw', 2, 0], ['q', 'Qw', 3, 0], ['k', 'Kw', 4, 0], ['c', 'Bw', 5, 0], ['d', 'Nw', 6, 0, { s: .84 }]], k: [[.8, 'nod', 'a'], [1.2, 'nod', 'c'], [1.6, 'nod', 'd']] },
      { t: 'Wake the knights. Then the bishops.', d: 4.6, a: [['a', 'Nw', 1, 0, { s: .84, dx: 9 }], ['b', 'Bw', 2, 0], ['q', 'Qw', 3, 0], ['k', 'Kw', 4, 0], ['c', 'Bw', 5, 0], ['d', 'Nw', 6, 0, { s: .84 }]], k: [[.4, 'go', 'd', 5, 2, .7, 40], [1.2, 'go', 'a', 2, 2, .7, 40], [2.1, 'go', 'c', 6, 1, .6], [2.9, 'go', 'b', 1, 1, .6]] },
      { t: 'Each piece once. Only then attack.', d: 3.2, a: [['a', 'Nw', 2, 2, { s: .84, dx: 9 }], ['b', 'Bw', 1, 1], ['q', 'Qw', 3, 0], ['k', 'Kw', 4, 0], ['c', 'Bw', 6, 1], ['d', 'Nw', 5, 2, { s: .84 }]], k: [[.5, 'hop', 'a'], [.8, 'hop', 'c'], [1.1, 'hop', 'b'], [1.4, 'hop', 'd']] }],
    castle: [
      { t: 'In the middle the king stands in the wind.', d: 3.4, a: [['k', 'Kw', 3, 3], ['r', 'Rw', 0, 3], ['x', 'Bb', 6, 0]], k: [[.8, 'beam', 6, 0, 3, 3, 'bad'], [1.3, 'shake', 'k']] },
      { t: 'The king goes two steps. The rook comes to his other side.', d: 4.6, a: [['k', 'Kw', 3, 3], ['r', 'Rw', 0, 3]], k: [[.7, 'go', 'k', 1, 3, .9], [1.9, 'go', 'r', 2, 3, 1.3, 0, 1.4]] },
      { t: 'Now a wall stands in front of him.', d: 3.6, a: [['k', 'Kw', 1, 3], ['r', 'Rw', 2, 3], ['a', 'Pw', 0, 2], ['b', 'Pw', 1, 2], ['c', 'Pw', 2, 2], ['s', 'p:shield', 1, 3, { up: 116, s: .7 }]], k: [[.5, 'in', 'a'], [.8, 'in', 'b'], [1.1, 'in', 'c'], [1.8, 'in', 's']] }],
    values: [
      { t: 'Every piece has a price.', d: 4.4, a: [['p', 'Pw', 1, 1], ['n', 'Nw', 2, 1], ['b', 'Bw', 3, 1], ['r', 'Rw', 4, 1], ['q', 'Qw', 5, 1], ...[[1, 1, 66], [2, 3, 128], [3, 3, 100], [4, 5, 84], [5, 9, 110]].map(([c, v, up], i) => ['v' + i, 'p:q:{"t":"' + v + '","z":40,"line":1}', c, 1, { up: up + 12 }])], k: [[.5, 'in', 'v0'], [1, 'in', 'v1'], [1.4, 'in', 'v2'], [1.9, 'in', 'v3'], [2.4, 'in', 'v4']] },
      { t: 'A rook for a knight? You lose two.', d: 3.6, a: [['r', 'Rw', 2, 1], ['n', 'Nb', 5, 1], ['s', 'p:scales', 3.5, 1, { up: 40, s: 1.5 }]], k: [[.4, 'in', 's'], [1.2, 'shake', 'r'], [1.6, 'hop', 'n']] },
      { t: 'Count first. Then take.', d: 3, a: [['q', 'Qw', 3, 1], ['c', 'p:think', 4.2, 1, { up: 88 }]], k: [[.4, 'in', 'c'], [1.2, 'nod', 'q']] }],
    passed: [
      { t: 'No enemy pawn can stop this one.', d: 3, a: [['p', 'Pw', 3, 1], P('x', 1, 3)], k: [[.7, 'beam', 3, 1, 3, 4], [1.4, 'hop', 'p']] },
      { t: 'So it runs, step by step.', d: 4, a: [['p', 'Pw', 3, 1], P('x', 1, 3)], k: [[.5, 'go', 'p', 3, 2, .6], [1.5, 'go', 'p', 3, 3, .6], [2.5, 'shake', 'x']] },
      { t: 'On the last row it becomes a queen.', d: 4, a: [['p', 'Pw', 3, 3], P('x', 1, 3), ['q', 'Qw', 3, 4], ['s', 'p:star:{"R":11}', 3, 4, { up: 118 }]], k: [[.5, 'go', 'p', 3, 4, .6], [1.2, 'out', 'p'], [1.3, 'in', 'q'], [1.8, 'in', 's'], [2.1, 'hop', 'q']] }],
    outpost: [
      { t: 'Some squares belong only to you.', d: 3.2, a: [['p', 'Pw', 3, 2], ['n', 'Nw', 5, 1]], k: [[.7, 'sq', 4, 3], [1.4, 'nod', 'n']] },
      { t: 'Your pawn holds it, and no enemy pawn can reach it.', d: 4, a: [['p', 'Pw', 3, 2], ['n', 'Nw', 5, 1]], k: [[0, 'sq', 4, 3], [.6, 'beam', 3, 2, 4, 3], [1.6, 'go', 'n', 4, 3, .8, 46]] },
      { t: 'There a knight is a giant.', d: 3.6, a: [['p', 'Pw', 3, 2], ['n', 'Nw', 4, 3]], k: [[.4, 'hop', 'n'], ...sqs(.8, [[2, 4], [6, 4], [2, 2], [6, 2], [3, 1], [5, 1]], 'good', .14)] }],
    openfile: [
      { t: 'Behind its own pawn a rook sees nothing.', d: 3.2, a: [['r', 'Rw', 3, 4], ['p', 'Pw', 3, 3], P('x', 2, 2)], k: [[.7, 'beam', 3, 4, 3, 3, 'bad'], [1.3, 'shake', 'r']] },
      { t: 'So open the road.', d: 3.4, a: [['r', 'Rw', 3, 4], ['p', 'Pw', 3, 3], P('x', 2, 2)], k: [[.6, 'go', 'p', 2, 2, .6], [1, 'fall', 'x'], [1.8, 'beam', 3, 4, 3, 0]] },
      { t: 'Now go in, deep into his camp.', d: 3.8, a: [['r', 'Rw', 3, 4], ['p', 'Pw', 2, 2], P('a', 1, 1), P('b', 5, 1), P('c', 6, 1)], k: [[.6, 'go', 'r', 3, 1, .9], [1.7, 'beam', 3, 1, 1, 1], [1.7, 'beam', 3, 1, 5, 1], [2.1, 'shake', 'a'], [2.2, 'shake', 'b']] }],
    prophylaxis: [
      { t: 'You have a plan. But what does he want?', d: 3.4, a: [['n', 'Nb', 4, 4], ['k', 'Kw', 7, 0], ['q', 'p:q:{"line":1}', 4, 4, { up: 146, s: 1.3 }]], k: [[.6, 'in', 'q'], [1.4, 'nod', 'n']] },
      { t: 'He dreams of this square.', d: 3.2, a: [['n', 'Nb', 4, 4], ['k', 'Kw', 7, 0], ['p', 'Pw', 2, 0]], k: [[.6, 'beam', 4, 4, 3, 2, 'bad'], [1, 'sq', 3, 2, 'bad'], [1.6, 'hop', 'n']] },
      { t: 'Close the door first. Then go on with your plan.', d: 4, a: [['n', 'Nb', 4, 4], ['k', 'Kw', 7, 0], ['p', 'Pw', 2, 0]], k: [[.6, 'go', 'p', 2, 1, .7], [1.4, 'beam', 2, 1, 3, 2], [1.5, 'sq', 3, 2], [2, 'shake', 'n']] }],
    bishop: [
      { t: 'This bishop looks at its own pawns.', d: 3.2, a: [['b', 'Bw', 6, 0], ['x', 'Pw', 5, 1], ['y', 'Pw', 7, 1]], k: [[.6, 'beam', 6, 0, 5, 1, 'bad'], [.6, 'beam', 6, 0, 7, 1, 'bad'], [1.3, 'shake', 'b']] },
      { t: 'Move the pawns to the other colour.', d: 3.2, a: [['b', 'Bw', 6, 0], ['x', 'Pw', 5, 1], ['y', 'Pw', 7, 1]], k: [[.6, 'go', 'x', 5, 2, .7], [1.5, 'go', 'y', 7, 2, .7]] },
      { t: 'Now it sees the whole board.', d: 3.6, a: [['b', 'Bw', 6, 0], ['x', 'Pw', 5, 2], ['y', 'Pw', 7, 2]], k: [[.5, 'beam', 6, 0, 2, 4], [.8, 'beam', 6, 0, 7, 1], [1.5, 'hop', 'b']] }],
    opposition: [
      { t: 'Two kings. One square between them.', d: 3.2, a: [['w', 'Kw', 2, 2], ['k', 'Kb', 4, 2]], k: [[.8, 'sq', 3, 2, 'soft'], [1.5, 'nod', 'w'], [1.9, 'nod', 'k']] },
      { t: 'Neither may step here.', d: 3.2, a: [['w', 'Kw', 2, 2], ['k', 'Kb', 4, 2]], k: [[.5, 'sq', 3, 1, 'bad'], [.7, 'sq', 3, 2, 'bad'], [.9, 'sq', 3, 3, 'bad'], [1.5, 'shake', 'w'], [1.7, 'shake', 'k']] },
      { t: 'Who has to move, gives way. The other walks in.', d: 4.4, a: [['w', 'Kw', 2, 2], ['k', 'Kb', 4, 2]], k: [[.7, 'go', 'k', 5, 1, .7], [1.8, 'go', 'w', 3, 3, .7], [2.9, 'hop', 'w']] }],
    square: [
      { t: 'Can the king catch this pawn?', d: 3, a: [['p', 'Pw', 1, 1], ['k', 'Kb', 5, 2]], k: [[.7, 'beam', 1, 1, 1, 4], [1.5, 'nod', 'k']] },
      { t: 'Draw a square from the pawn to the last row.', d: 3.6, a: [['p', 'Pw', 1, 1], ['k', 'Kb', 5, 2]], k: sqs(.4, [1, 2, 3, 4].flatMap(r => [1, 2, 3, 4].map(c => [c, r])), 'soft', .07) },
      { t: 'He steps inside: he is in time.', d: 5.2, a: [['p', 'Pw', 1, 1], ['k', 'Kb', 5, 2]], k: [...sqs(0, [1, 2, 3, 4].flatMap(r => [1, 2, 3, 4].map(c => [c, r])), 'soft', 0), [.6, 'go', 'k', 4, 3, .6], [1.4, 'go', 'p', 1, 2, .6], [2.2, 'go', 'k', 3, 4, .6], [3, 'go', 'p', 1, 3, .6], [3.8, 'go', 'k', 2, 4, .6]] }],
    bridge: [
      { t: 'One step to the crown. But your king is in the way.', d: 3.6, a: [['w', 'Kw', 2, 4], ['p', 'Pw', 2, 3], ['r', 'Rw', 5, 2], ['k', 'Kb', 6, 3], ['x', 'Rb', 3, 0]], k: [[1, 'shake', 'p'], [1.8, 'nod', 'w']] },
      { t: 'He comes out, and the checks begin.', d: 4.2, a: [['w', 'Kw', 2, 4], ['p', 'Pw', 2, 3], ['r', 'Rw', 5, 2], ['k', 'Kb', 6, 3], ['x', 'Rb', 3, 0]], k: [[.5, 'go', 'w', 1, 3, .6], [1.5, 'go', 'x', 1, 0, .6], [2.2, 'beam', 1, 0, 1, 3, 'bad'], [2.6, 'shake', 'w']] },
      { t: 'Your rook steps between. The bridge is built.', d: 4, a: [['w', 'Kw', 1, 3], ['p', 'Pw', 2, 3], ['r', 'Rw', 5, 2], ['k', 'Kb', 6, 3], ['x', 'Rb', 1, 0]], k: [[0, 'beam', 1, 0, 1, 3, 'bad'], [.7, 'go', 'r', 1, 2, .9], [1.2, 'clear'], [2, 'hop', 'w'], [2.4, 'hop', 'p']] }],
    chain: [
      { t: 'A chain: each pawn protects the next one.', d: 3.6, a: [['a', 'Pw', 2, 0], ['b', 'Pw', 3, 1], ['c', 'Pw', 4, 2]], k: [[.6, 'beam', 2, 0, 3, 1], [1.2, 'beam', 3, 1, 4, 2]] },
      { t: 'The front is strong. Do not hit it there.', d: 3.2, a: [['a', 'Pw', 2, 0], ['b', 'Pw', 3, 1], ['c', 'Pw', 4, 2], P('x', 1, 2)], k: [[0, 'beam', 2, 0, 3, 1], [0, 'beam', 3, 1, 4, 2], [.8, 'hop', 'c']] },
      { t: 'Hit the last one, and the whole chain falls.', d: 4.4, a: [['a', 'Pw', 2, 0], ['b', 'Pw', 3, 1], ['c', 'Pw', 4, 2], P('x', 1, 2)], k: [[.4, 'go', 'x', 1, 1, .6], [1.1, 'beam', 1, 1, 2, 0, 'bad'], [2, 'fall', 'a'], [2.4, 'fall', 'b'], [2.8, 'fall', 'c']] }],
    blockade: [
      { t: 'His pawn wants to run.', d: 3, a: [P('p', 4, 1), ['n', 'Nw', 2, 1]], k: [[.6, 'beam', 4, 1, 4, 4, 'bad'], [1.4, 'hop', 'p']] },
      { t: 'Put a knight right in front of it.', d: 3.6, a: [P('p', 4, 1), ['n', 'Nw', 2, 1]], k: [[.7, 'go', 'n', 4, 2, .8, 46], [1.9, 'shake', 'p']] },
      { t: 'It stands still. And your knight stands well.', d: 3.4, a: [P('p', 4, 1), ['n', 'Nw', 4, 2]], k: [[.4, 'shake', 'p'], ...sqs(1, [[2, 1], [6, 1], [2, 3], [6, 3], [3, 4], [5, 4]], 'good', .1)] }],
    fortress: [
      { t: 'He has more pieces. But can he come in?', d: 3.2, a: [['k', 'Kb', 3, 3], ['q', 'Bb', 1, 4], ['w', 'Kw', 6, 0], ['r', 'Rw', 5, 1]], k: [[1, 'nod', 'k']] },
      { t: 'Your rook holds one row. Nobody crosses it.', d: 4, a: [['k', 'Kb', 3, 3], ['q', 'Bb', 1, 4], ['w', 'Kw', 6, 0], ['r', 'Rw', 5, 1]], k: [[.5, 'beam', 5, 1, 0, 1], [.5, 'beam', 5, 1, 7, 1], [1.4, 'go', 'k', 3, 2, .6], [2.3, 'shake', 'k']] },
      { t: 'No way in: a draw. You are saved.', d: 3.2, a: [['k', 'Kb', 3, 2], ['q', 'Bb', 1, 4], ['w', 'Kw', 6, 0], ['r', 'Rw', 5, 1], ['s', 'p:shield', 6, 0, { up: 124, s: .7 }]], k: [[0, 'beam', 5, 1, 0, 1], [0, 'beam', 5, 1, 7, 1], [.6, 'in', 's'], [1.2, 'hop', 'w']] }],
    check: [
      { t: 'Somebody attacks the king: check!', d: 3.2, a: [['k', 'Kw', 1, 2], ['x', 'Rb', 6, 2]], k: [[.7, 'beam', 6, 2, 1, 2, 'bad'], [1.2, 'shake', 'k']] },
      { t: 'Way one: go away.', d: 2.8, a: [['k', 'Kw', 1, 2], ['x', 'Rb', 6, 2]], k: [[0, 'beam', 6, 2, 1, 2, 'bad'], [.7, 'go', 'k', 1, 1, .6], [1.3, 'clear']] },
      { t: 'Way two: put a piece between.', d: 2.8, a: [['k', 'Kw', 1, 2], ['x', 'Rb', 6, 2], ['b', 'Bw', 5, 0]], k: [[0, 'beam', 6, 2, 1, 2, 'bad'], [.7, 'go', 'b', 3, 2, .6], [1, 'clear'], [1.4, 'beam', 6, 2, 3, 2]] },
      { t: 'Way three: take the attacker.', d: 3, a: [['k', 'Kw', 1, 2], ['x', 'Rb', 6, 2], ['n', 'Nw', 5, 0]], k: [[0, 'beam', 6, 2, 1, 2, 'bad'], [.7, 'go', 'n', 6, 2, .7, 46], [1.1, 'fall', 'x'], [1.3, 'clear']] },
      { t: 'No way at all? Checkmate. The game is over.', d: 3.8, a: [['k', 'Kb', 7, 3], ['q', 'Qw', 6, 0], ['v', 'Kw', 5, 2]], k: [[.6, 'go', 'q', 6, 3, .8], [1.6, 'sq', 7, 3, 'bad'], [1.8, 'shake', 'k']] }],
    board: [
      { t: 'Two kingdoms on 64 squares.', d: 3.6, a: [['b', 'Qw', 3, 0], ['c', 'Kw', 4, 0], ['d', 'Nw', 6, 0], ['f', 'Qb', 3, 4], ['g', 'Kb', 4, 4], ['h', 'Nb', 6, 4]], k: [[.8, 'nod', 'd'], [1.3, 'nod', 'h']] },
      { t: 'White starts. Then one move each.', d: 4, a: [['a', 'Pw', 3, 0], ['x', 'Pb', 3, 4], ['n', 'Nw', 6, 0], ['m', 'Nb', 1, 4]], k: [[.6, 'go', 'a', 3, 1, .6], [1.4, 'go', 'x', 3, 3, .6], [2.2, 'go', 'n', 5, 2, .7, 40], [3, 'go', 'm', 2, 2, .7, 34]] },
      { t: 'Catch the enemy king, and you win.', d: 4, a: [['k', 'Kb', 5, 4], ['a', 'Rw', 1, 3], ['b', 'Rw', 2, 0]], k: [[.4, 'beam', 1, 3, 7, 3], [1, 'go', 'b', 2, 4, .8], [1.9, 'beam', 2, 4, 5, 4, 'bad'], [2.3, 'shake', 'k']] }],
    rook: [
      { t: 'The rook goes straight, as far as it likes.', d: 3.8, a: [['r', 'Rw', 3, 2]], k: [[.5, 'beam', 3, 2, 3, 4], [.7, 'beam', 3, 2, 7, 2], [.9, 'beam', 3, 2, 3, 0], [1.1, 'beam', 3, 2, 0, 2], [1.8, 'go', 'r', 6, 2, .8]] },
      { t: 'It takes what stands in its way.', d: 3.2, a: [['r', 'Rw', 6, 2], ['x', 'Nb', 6, 4]], k: [[.6, 'go', 'r', 6, 4, .7], [1.1, 'fall', 'x'], [2, 'hop', 'r']] }],
    bishop1: [
      { t: 'The bishop goes slanted.', d: 3.8, a: [['b', 'Bw', 3, 2]], k: [[.5, 'beam', 3, 2, 5, 4], [.7, 'beam', 3, 2, 1, 4], [.9, 'beam', 3, 2, 5, 0], [1.1, 'beam', 3, 2, 1, 0], [1.9, 'go', 'b', 5, 4, .8]] },
      { t: 'It never leaves its own colour.', d: 3.6, a: [['b', 'Bw', 5, 4]], k: [[.4, 'go', 'b', 2, 1, .9], [1.6, 'go', 'b', 1, 2, .6], [2.4, 'hop', 'b']] }],
    queen: [
      { t: 'The queen goes straight and slanted.', d: 4, a: [['q', 'Qw', 3, 2]], k: [[.4, 'beam', 3, 2, 3, 4], [.5, 'beam', 3, 2, 5, 4], [.6, 'beam', 3, 2, 7, 2], [.7, 'beam', 3, 2, 5, 0], [.8, 'beam', 3, 2, 3, 0], [.9, 'beam', 3, 2, 1, 0], [1, 'beam', 3, 2, 0, 2], [1.1, 'beam', 3, 2, 1, 4], [2, 'hop', 'q']] },
      { t: 'She is the strongest. Keep her safe!', d: 3.4, a: [['q', 'Qw', 3, 2], ['s', 'p:shield', 6, 2, { up: 122, s: .7 }]], k: [[.5, 'go', 'q', 6, 2, .8], [1.6, 'in', 's'], [2, 'nod', 'q']] }],
    knight: [
      { t: 'The knight jumps: two straight, one to the side.', d: 4, a: [['n', 'Nw', 3, 0]], k: [[.5, 'sq', 3, 1, 'soft'], [.8, 'sq', 3, 2, 'soft'], [1.1, 'sq', 4, 2], [1.8, 'go', 'n', 4, 2, .9, 50]] },
      { t: 'It is the only one that jumps over others.', d: 3.8, a: [['n', 'Nw', 2, 1], ['a', 'Pw', 3, 1], ['b', 'Pb', 3, 2]], k: [[.8, 'go', 'n', 4, 2, 1.1, 92], [2.4, 'hop', 'n']] }],
    king: [
      { t: 'The king takes small steps: one square, any way.', d: 3.6, a: [['k', 'Kw', 3, 2]], k: [...sqs(.4, all8(3, 2), 'good', .1), [1.9, 'go', 'k', 4, 3, .6]] },
      { t: 'Lose him, and you lose the game.', d: 3.4, a: [['k', 'Kw', 3, 3], ['a', 'Pw', 2, 2], ['b', 'Pw', 3, 2], ['c', 'Pw', 4, 2]], k: [[.5, 'in', 'a'], [.8, 'in', 'b'], [1.1, 'in', 'c'], [1.8, 'nod', 'k']] }],
    pawn: [
      { t: 'The pawn walks forward. Never back.', d: 3.4, a: [['p', 'Pw', 3, 0]], k: [[.5, 'go', 'p', 3, 1, .6], [1.4, 'go', 'p', 3, 2, .6], [2.3, 'hop', 'p']] },
      { t: 'It takes sideways.', d: 3, a: [['p', 'Pw', 3, 2], ['x', 'Nb', 4, 3]], k: [[.4, 'sq', 2, 3, 'soft'], [.4, 'sq', 4, 3, 'soft'], [1, 'go', 'p', 4, 3, .6], [1.4, 'fall', 'x']] },
      { t: 'At the end it becomes a queen!', d: 3.6, a: [['p', 'Pw', 4, 3], ['q', 'Qw', 4, 4], ['s', 'p:star:{"R":11}', 4, 4, { up: 118 }]], k: [[.5, 'go', 'p', 4, 4, .6], [1.2, 'out', 'p'], [1.3, 'in', 'q'], [1.8, 'in', 's']] }]
  };
})();
