/* VChess: chess and chess variants in one small rules engine (no dependencies).
   Works like chess.js for the parts the app's Board uses (get, moves, move, undo, fen, turn, inCheck, history),
   so the same board can show any variant. Rules checked against published perft counts (tools/vchess-perft.js).
   Variants: standard, chess960, crazyhouse, atomic, antichess, kingofthehill, threecheck, fivecheck, racingkings,
   horde, extinction, fog, torpedo, pawnrace, peasants, nocastle, and the fantasy modes war, drunk, spell, elemental. */
'use strict';
(function (root) {
  const FILES = 'abcdefgh';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const sqName = i => FILES[i & 7] + ((i >> 3) + 1);
  const sqIdx = s => (s.charCodeAt(0) - 97) + (s.charCodeAt(1) - 49) * 8;
  const colorOf = p => p === p.toUpperCase() ? 'w' : 'b';
  const other = c => c === 'w' ? 'b' : 'w';
  const pieceOf = (type, c) => c === 'w' ? type.toUpperCase() : type.toLowerCase();
  const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KG = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  /* the variants: name, start position, rules and a short description for players */
  const VARIANTS = {
    standard: { name: 'Standard chess', start: START, royal: true, castling: true, insufficient: true,
      short: 'The normal rules.', rules: ['Checkmate the king to win.'] },
    chess960: { name: 'Chess960', start: null, royal: true, castling: true, c960: true, insufficient: true, icon: '🎲',
      short: 'Fischer Random: the back rank is shuffled, so opening theory is out.',
      rules: ['The pieces on the back rank start in one of 960 shuffled positions (the same for both sides). Bishops are on opposite colours and the king is between the rooks.', 'Castling still works: the king and rook end on the same squares as in normal chess (king on g1 or c1). To castle, move the king onto the rook (or two squares).', 'Everything else is normal chess.'] },
    crazyhouse: { name: 'Crazyhouse', start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR[] w KQkq - 0 1', royal: true, castling: true, drops: true, icon: '🏠',
      short: 'Pieces you capture join your army: drop them back on the board.',
      rules: ['Every piece you capture goes into your pocket (it changes colour).', 'Instead of moving, you can drop a piece from your pocket onto any empty square. Pawns cannot be dropped on the first or last rank.', 'A promoted piece that is captured goes back to the pocket as a pawn.', 'Checkmate to win.'] },
    atomic: { name: 'Atomic', start: START, royal: true, castling: true, atomic: true, icon: '💥',
      short: 'Every capture is an explosion that wipes out the pieces around it.',
      rules: ['A capture explodes: the captured piece, the capturing piece and every piece (except pawns) on the eight squares around are removed.', 'Win by blowing up the enemy king, or by checkmate.', 'Kings cannot capture. You may not make a capture that blows up your own king.', 'Kings standing next to each other cannot be checked.'] },
    antichess: { name: 'Antichess', start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1', royal: false, castling: false, antichess: true, promoteKing: true, icon: '🙃',
      short: 'Lose all your pieces to win. Captures are compulsory.',
      rules: ['If you can capture, you must (you choose which capture).', 'The king is an ordinary piece: there is no check or checkmate, and pawns can promote to a king.', 'You win when you have no pieces left, or when you have no legal move.', 'There is no castling.'] },
    kingofthehill: { name: 'King of the Hill', start: START, royal: true, castling: true, koth: true, icon: '⛰️',
      short: 'Bring your king to the centre to win.',
      rules: ['Win by checkmate, or by moving your king safely onto one of the four centre squares (d4, e4, d5, e5).', 'Everything else is normal chess.'] },
    threecheck: { name: 'Three-check', start: START, royal: true, castling: true, checks: 3, icon: '3️⃣',
      short: 'Give check three times to win.',
      rules: ['Win by checkmate, or by checking the enemy king three times.', 'Everything else is normal chess.'] },
    fivecheck: { name: 'Five-check', start: START, royal: true, castling: true, checks: 5, icon: '5️⃣',
      short: 'Give check five times to win.',
      rules: ['Win by checkmate, or by checking the enemy king five times.', 'Everything else is normal chess.'] },
    racingkings: { name: 'Racing Kings', start: '8/8/8/8/8/8/krbnNBRK/qrbnNBRQ w - - 0 1', royal: true, castling: false, racing: true, icon: '🏁',
      short: 'Race your king to the top of the board. No checks allowed.',
      rules: ['Both kings start on the first rank. The first king to reach the eighth rank wins.', 'Nobody may give check, and you may not move into check.', 'If White gets there first, Black gets one more move: if Black also reaches the eighth rank, it is a draw.'] },
    horde: { name: 'Horde', start: 'rnbqkbnr/pppppppp/8/1PP2PP1/PPPPPPPP/PPPPPPPP/PPPPPPPP/PPPPPPPP w kq - 0 1', royal: true, castling: true, horde: true, icon: '🐜',
      short: '36 white pawns against a normal army.',
      rules: ['White has 36 pawns and no king. Black has the normal pieces.', 'White wins by checkmating Black. Black wins by capturing every white piece.', 'White pawns on the first rank may move two squares.'] },
    extinction: { name: 'Extinction', start: START, royal: false, castling: true, extinction: true, promoteKing: true, icon: '🦖',
      short: 'Wipe out a whole species of enemy pieces to win.',
      rules: ['Win by capturing all of one kind of enemy piece: the king, the queen, both rooks, both knights, both bishops or all eight pawns.', 'There is no check: the king is an ordinary piece and may be captured. Pawns may promote to a king.', 'Careful: if your last pawn promotes, your pawns are extinct and you lose.'] },
    fog: { name: 'Fog of War', start: START, royal: false, castling: true, fog: true, icon: '🌫️',
      short: 'You only see the squares your pieces can reach.',
      rules: ['You see your own pieces and the squares they can move to. The rest of the board is hidden.', 'There is no check: capture the enemy king to win.', 'You may move into check and castle out of or through attacked squares.'] },
    torpedo: { name: 'Torpedo', start: START, royal: true, castling: true, torpedo: true, insufficient: true, icon: '🚀',
      short: 'Pawns can move two squares from anywhere.',
      rules: ['A pawn may move two squares forward from any rank (if both squares are empty), not only from its starting square.', 'En passant works after any two-square move.', 'Everything else is normal chess.'] },
    pawnrace: { name: 'Pawn Race', start: '4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 w - - 0 1', royal: true, castling: false, pawnrace: true, icon: '🏃',
      short: 'Kings and pawns only: the first to promote wins.',
      rules: ['Each side has a king and eight pawns.', 'The first player to promote a pawn wins, or checkmate.', 'A great way to learn pawn breaks, passed pawns and the opposition.'] },
    peasants: { name: "Peasants' Revolt", start: '1nn1k1n1/4p3/8/8/8/8/PPPPPPPP/4K3 w - - 0 1', royal: true, castling: false, insufficient: true, icon: '🌾',
      short: 'Eight pawns against three knights.',
      rules: ['White has a king and eight pawns. Black has a king, three knights and one pawn.', 'Normal chess rules: checkmate to win.'] },
    nocastle: { name: 'No Castling', start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1', royal: true, castling: false, insufficient: true, icon: '🚫',
      short: "Normal chess without castling (Kramnik's idea).",
      rules: ['Castling is not allowed. Everything else is normal chess.', 'Your king has to find safety by walking: openings play very differently.'] },
    war: { name: 'War', start: START, royal: false, castling: true, war: true, local: true, icon: '⚔️',
      short: 'Your army fights on its own. You are the general: set the battle plan and step in with direct orders.',
      rules: ['Both armies move by themselves, one move each, like a battle you watch from the hill.', 'You choose your army\'s battle plan at any time: Attack, Defend, Hunt the king or Hold the centre. It changes how your pieces fight.', 'Three times per game you can give a direct order: the battle pauses and you make that move yourself.', 'There is no check: the first army to capture the enemy king wins.'] },
    drunk: { name: 'Drunk Chess', start: START, royal: true, castling: true, insufficient: true, drunk: true, icon: '🍺',
      short: 'Pieces had a few too many: sometimes they stumble onto a different square.',
      rules: ['When you move a piece, there is a 1 in 3 chance that it stumbles and lands on another square it could legally reach, usually one next to the square you chose.', 'Kings never drink: a king always goes where you send it.', 'A stumble is always a legal move, so check and checkmate work as usual. Plan for the bad luck: keep your pieces protected.'] },
    spell: { name: 'Spell Chess', start: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - sp=fsx,fsx,-,- 0 1', royal: true, castling: true, insufficient: true, spells: true, local: true, icon: '🪄',
      short: 'Each player has three spells to cast once per game: Freeze, Shield and Swap.',
      rules: ['❄️ Freeze: cast it with your move on any square. Enemy pieces in the 3×3 area around it (except the king) cannot move on their next turn.', '🛡️ Shield: cast it with your move on one of your pieces (not the king). It cannot be captured on your opponent\'s next turn.', '🔄 Swap: instead of a normal move, two of your own pieces trade places (not if it leaves your king in check, and a pawn may not land on the first or last rank).', 'Each spell works once per game. Everything else is normal chess: checkmate to win.'] },
    elemental: { name: 'Elemental Chess', start: null, royal: true, castling: true, elements: true, icon: '🌋',
      short: 'Every piece has an element. Some elements can capture others, but not the other way round.',
      rules: ['Every piece except the kings belongs to an element: 🔥 Fire, 💧 Water, 🌍 Earth, 🌪️ Air or ⚡ Lightning. Both armies get the same elements, mirrored.', 'The circle: ⚡ Lightning ▶ 💧 Water ▶ 🔥 Fire ▶ 🌪️ Air ▶ 🌍 Earth ▶ ⚡ Lightning. Each element can capture the next one, but the next one can never capture it back. (Water douses fire, fire burns up the air, wind wears down earth, earth grounds lightning, lightning electrifies water.)', 'All other pairs, and pieces of the same element, capture each other normally. Kings have no element: anyone can attack them, and they can capture anyone.', 'Checkmate to win. Play it against the computer, with a friend on this device, or online.'] },
  };
  /* Elemental: the circle, each element captures the next one and cannot be captured by it */
  const ELEM = 'lwfae', ELEM_ICON = { l: '⚡', w: '💧', f: '🔥', a: '🌪️', e: '🌍' };
  const beats = (x, y) => x && y && ELEM[(ELEM.indexOf(x) + 1) % 5] === y;
  function elementalFen() {
    // the same elements for both armies, mirrored; every element appears on 3 pieces of 15
    const pool = []; for (const e of ELEM) pool.push(e, e, e);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const el = Array(64).fill('.'); let k = 0;
    for (const sq of [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) { const e = pool[k++]; el[sq] = e; el[sq ^ 56] = e; }
    return START.replace(' 0 1', ' el=' + el.join('') + ' 0 1');
  }

  /* a random Chess960 start (pos 0-959, or random) */
  function chess960Fen(n) {
    if (n == null) n = Math.floor(Math.random() * 960);
    const r = Array(8).fill(null);
    let x = n;
    r[(x % 4) * 2 + 1] = 'b'; x = Math.floor(x / 4);
    r[(x % 4) * 2] = 'b'; x = Math.floor(x / 4);
    const empties = () => r.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    r[empties()[x % 6]] = 'q'; x = Math.floor(x / 6);
    const KN_TABLE = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 4]];
    const [a, b] = KN_TABLE[x]; const e = empties(); r[e[a]] = 'n'; r[e[b]] = 'n';
    const e2 = empties(); r[e2[0]] = 'r'; r[e2[1]] = 'k'; r[e2[2]] = 'r';
    const back = r.join('');
    return { fen: `${back}/pppppppp/8/8/8/8/PPPPPPPP/${back.toUpperCase()} w KQkq - 0 1`, n };
  }

  class VChess {
    constructor(variant = 'standard', fen = null, opts = {}) {
      this.variant = VARIANTS[variant] ? variant : 'standard';
      this.R = VARIANTS[this.variant];
      this.c960 = !!(this.R.c960 || opts.chess960);
      let start = fen || this.R.start;
      if (!start && this.variant === 'chess960') { const p = chess960Fen(opts.position); start = p.fen; this.position960 = p.n; }
      if (!start && this.variant === 'elemental') start = elementalFen();
      this._hist = []; this._keys = [];
      this.load(start || START);
    }
    static get variants() { return VARIANTS; }
    static chess960Fen(n) { return chess960Fen(n); }
    static elementalFen() { return elementalFen(); }
    elemAt(sq) { const i = typeof sq === 'number' ? sq : sqIdx(sq); return this.elem ? (this.elem[i] || null) : null; }
    /* ---------- FEN ---------- */
    load(fen) {
      fen = String(fen).trim();
      let pocket = null;
      const pm = fen.match(/^(\S+?)\[([A-Za-z]*)\]/);
      if (pm) { pocket = pm[2]; fen = pm[1] + fen.slice(pm[0].length); }
      const parts = fen.split(/\s+/);
      let rows = parts[0].split('/');
      if (rows.length === 9 && this.R.drops) { pocket = rows[8]; rows = rows.slice(0, 8); }
      this.board = Array(64).fill(null); this.promoted = Array(64).fill(false);
      for (let r = 0; r < 8; r++) {
        let f = 0; const row = rows[7 - r] || '';
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === '~') { this.promoted[r * 8 + f - 1] = true; continue; }
          if (/\d/.test(ch)) f += +ch; else { this.board[r * 8 + f] = ch; f++; }
        }
      }
      this._turn = parts[1] === 'b' ? 'b' : 'w';
      this.pockets = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
      if (pocket) for (const ch of pocket) { const c = colorOf(ch), t = ch.toLowerCase(); if (t in this.pockets[c]) this.pockets[c][t]++; }
      // castling: KQkq, Shredder (HAha) or X-FEN letters, stored as rook files
      this.castle = { w: [], b: [] };
      const cs = this.R.castling ? (parts[2] || '-') : '-';
      for (const ch of cs) {
        if (ch === '-') continue;
        const c = colorOf(ch), rank = c === 'w' ? 0 : 7, k = this.kingSq(c);
        if (k < 0 || (k >> 3) !== rank) continue;
        const kf = k & 7, rook = pieceOf('r', c);
        let file = -1;
        if (ch.toUpperCase() === 'K') { for (let f = 7; f > kf; f--) if (this.board[rank * 8 + f] === rook) { file = f; break; } }
        else if (ch.toUpperCase() === 'Q') { for (let f = 0; f < kf; f++) if (this.board[rank * 8 + f] === rook) { file = f; break; } }
        else file = ch.toLowerCase().charCodeAt(0) - 97;
        if (file >= 0 && this.board[rank * 8 + file] === rook && !this.castle[c].includes(file)) this.castle[c].push(file);
      }
      this.ep = parts[3] && parts[3] !== '-' ? sqIdx(parts[3]) : -1;
      // check counters: "3+3" (checks left) anywhere, or "+1+0" (checks given, Lichess) at the end
      this.checksGiven = { w: 0, b: 0 };
      let rest = parts.slice(4);
      this.elem = null; this.spellsLeft = null; this.frozen = []; this.shield = -1;
      const et = rest.findIndex(x => x.startsWith('el='));
      if (et >= 0) { const e = rest[et].slice(3); this.elem = Array(64).fill(null); for (let i = 0; i < 64; i++) if (e[i] && e[i] !== '.') this.elem[i] = e[i]; rest.splice(et, 1); }
      else if (this.R.elements) this.elem = Array(64).fill(null);
      const st = rest.findIndex(x => x.startsWith('sp='));
      if (st >= 0) { const [w, b, fz, sh] = rest[st].slice(3).split(','); this.spellsLeft = { w: w === '-' ? '' : w, b: b === '-' ? '' : b }; this.frozen = fz && fz !== '-' ? fz.match(/../g).map(sqIdx) : []; this.shield = sh && sh !== '-' ? sqIdx(sh) : -1; rest.splice(st, 1); }
      else if (this.R.spells) this.spellsLeft = { w: 'fsx', b: 'fsx' };
      const N = this.R.checks || 3;
      const left = rest.findIndex(x => /^\d+\+\d+$/.test(x));
      if (left >= 0) { const [a, b] = rest[left].split('+').map(Number); this.checksGiven = { w: Math.max(0, N - a), b: Math.max(0, N - b) }; rest.splice(left, 1); }
      const given = rest.findIndex(x => /^\+\d+\+\d+$/.test(x));
      if (given >= 0) { const [, a, b] = rest[given].split('+').map(Number); this.checksGiven = { w: a, b: b }; rest.splice(given, 1); }
      this.half = rest[0] != null && /^\d+$/.test(rest[0]) ? +rest[0] : 0;
      this.full = rest[1] != null && /^\d+$/.test(rest[1]) ? +rest[1] : 1;
      this._hist = []; this._keys = [this.key()];
      this._end = undefined;
      return true;
    }
    castleStr() {
      let s = '';
      for (const c of ['w', 'b']) {
        const k = this.kingSq(c); if (k < 0) continue;
        const kf = k & 7, rank = c === 'w' ? 0 : 7, rook = pieceOf('r', c);
        const files = this.castle[c].slice().sort((a, b) => b - a);
        for (const f of files) {
          let outer = true;
          if (f > kf) { for (let g = f + 1; g < 8; g++) if (this.board[rank * 8 + g] === rook) outer = false; }
          else { for (let g = 0; g < f; g++) if (this.board[rank * 8 + g] === rook) outer = false; }
          const ch = !this.c960 || outer ? (f > kf ? 'k' : 'q') : FILES[f];
          s += c === 'w' ? ch.toUpperCase() : ch;
        }
      }
      return s || '-';
    }
    boardFen(withPromoted = true) {
      const rows = [];
      for (let r = 7; r >= 0; r--) {
        let row = '', e = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) { e++; continue; }
          if (e) { row += e; e = 0; }
          row += p + (withPromoted && this.R.drops && this.promoted[r * 8 + f] ? '~' : '');
        }
        if (e) row += e;
        rows.push(row);
      }
      let s = rows.join('/');
      if (this.R.drops) { let pk = ''; for (const c of ['w', 'b']) for (const t of 'qrbnp') pk += pieceOf(t, c).repeat(this.pockets[c][t]); s += '[' + pk + ']'; }
      return s;
    }
    fen() {
      let f = `${this.boardFen()} ${this._turn} ${this.castleStr()} ${this.ep >= 0 ? sqName(this.ep) : '-'}`;
      if (this.R.checks) f += ` ${this.R.checks - this.checksGiven.w}+${this.R.checks - this.checksGiven.b}`;
      f += this.extraFen();
      return f + ` ${this.half} ${this.full}`;
    }
    extraFen() {
      let f = '';
      if (this.elem) f += ' el=' + this.elem.map(x => x || '.').join('');
      if (this.spellsLeft) f += ` sp=${this.spellsLeft.w || '-'},${this.spellsLeft.b || '-'},${this.frozen.length ? this.frozen.map(sqName).join('') : '-'},${this.shield >= 0 ? sqName(this.shield) : '-'}`;
      return f;
    }
    // the FEN Stockfish understands (no pocket or check counters)
    uciFen() { return `${this.boardFen(false).replace(/\[.*\]$/, '')} ${this._turn} ${this.castleStr()} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`; }
    key() {
      return this.boardFen() + this._turn + this.castleStr() + (this.epCapturable() ? sqName(this.ep) : '') + (this.R.checks ? this.checksGiven.w + '' + this.checksGiven.b : '') + this.extraFen();
    }
    epCapturable() {
      if (this.ep < 0) return false;
      const c = this._turn, dir = c === 'w' ? -1 : 1, pawn = pieceOf('p', c), f = this.ep & 7, r = (this.ep >> 3) + dir;
      if (r < 0 || r > 7) return false;
      return (f > 0 && this.board[r * 8 + f - 1] === pawn) || (f < 7 && this.board[r * 8 + f + 1] === pawn);
    }
    /* ---------- simple queries (chess.js style) ---------- */
    turn() { return this._turn; }
    get(sq) { const i = typeof sq === 'number' ? sq : sqIdx(sq); const p = this.board[i]; return p ? { type: p.toLowerCase(), color: colorOf(p), promoted: !!this.promoted[i] } : null; }
    kingSq(c) { const k = pieceOf('k', c); for (let i = 0; i < 64; i++) if (this.board[i] === k) return i; return -1; }
    pocket(c) { return { ...this.pockets[c] }; }
    checksLeft(c) { return this.R.checks ? this.R.checks - this.checksGiven[c] : null; }
    count(c) { let n = 0; for (const p of this.board) if (p && colorOf(p) === c) n++; return n; }
    /* is square i attacked by colour `by` (normal chess attacks; kings included unless noKing) */
    attacked(i, by, noKing = false) {
      const B = this.board, f = i & 7, r = i >> 3;
      const pr = by === 'w' ? r - 1 : r + 1, pawn = pieceOf('p', by);
      if (pr >= 0 && pr < 8) { if (f > 0 && B[pr * 8 + f - 1] === pawn) return true; if (f < 7 && B[pr * 8 + f + 1] === pawn) return true; }
      const n = pieceOf('n', by), k = pieceOf('k', by), q = pieceOf('q', by), b = pieceOf('b', by), rk = pieceOf('r', by);
      for (const [df, dr] of KN) { const ff = f + df, rr = r + dr; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 && B[rr * 8 + ff] === n) return true; }
      if (!noKing) for (const [df, dr] of KG) { const ff = f + df, rr = r + dr; if (ff >= 0 && ff < 8 && rr >= 0 && rr < 8 && B[rr * 8 + ff] === k) return true; }
      for (const [df, dr] of DIAG) { let ff = f + df, rr = r + dr; while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) { const p = B[rr * 8 + ff]; if (p) { if (p === b || p === q) return true; break; } ff += df; rr += dr; } }
      for (const [df, dr] of ORTH) { let ff = f + df, rr = r + dr; while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) { const p = B[rr * 8 + ff]; if (p) { if (p === rk || p === q) return true; break; } ff += df; rr += dr; } }
      return false;
    }
    kingsTouch() { const a = this.kingSq('w'), b = this.kingSq('b'); return a >= 0 && b >= 0 && Math.abs((a & 7) - (b & 7)) <= 1 && Math.abs((a >> 3) - (b >> 3)) <= 1; }
    // is colour c's king in check (by the rules of this variant)
    checked(c) {
      if (!this.R.royal) return false;
      const k = this.kingSq(c); if (k < 0) return false;
      if (this.R.atomic) { if (this.kingsTouch()) return false; return this.attacked(k, other(c), true); }
      return this.attacked(k, other(c));
    }
    inCheck() { return this.checked(this._turn); }
    isCheck() { return this.inCheck(); }
    /* ---------- move generation ---------- */
    pseudo(c) {
      const B = this.board, out = [], R = this.R, opp = other(c);
      const add = (from, to, extra) => out.push({ from, to, ...extra });
      for (let i = 0; i < 64; i++) {
        const p = B[i]; if (!p || colorOf(p) !== c) continue;
        const t = p.toLowerCase(), f = i & 7, r = i >> 3;
        if (t === 'p') {
          const dir = c === 'w' ? 1 : -1, last = c === 'w' ? 7 : 0, startR = c === 'w' ? 1 : 6;
          const promos = R.antichess || R.extinction ? ['q', 'r', 'b', 'n', 'k'] : ['q', 'r', 'b', 'n'];
          const push = (to, extra) => { if ((to >> 3) === last) for (const pr of promos) add(i, to, { ...extra, promotion: pr }); else add(i, to, extra); };
          const one = i + dir * 8;
          if (one >= 0 && one < 64 && !B[one]) {
            push(one, {});
            const two = one + dir * 8;
            const canTwo = R.torpedo ? true : (r === startR || (R.horde && c === 'w' && r === 0));
            if (canTwo && two >= 0 && two < 64 && !B[two]) push(two, { double: true });
          }
          for (const df of [-1, 1]) {
            const ff = f + df, rr = r + dir; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
            const to = rr * 8 + ff, q = B[to];
            if (q && colorOf(q) === opp) push(to, { capture: true });
            else if (!q && to === this.ep) add(i, to, { capture: true, enpassant: true });
          }
        } else if (t === 'n' || t === 'k') {
          for (const [df, dr] of (t === 'n' ? KN : KG)) {
            const ff = f + df, rr = r + dr; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue;
            const to = rr * 8 + ff, q = B[to];
            if (!q) add(i, to, {});
            else if (colorOf(q) === opp && !(t === 'k' && R.atomic)) add(i, to, { capture: true });
          }
        } else {
          const dirs = t === 'b' ? DIAG : t === 'r' ? ORTH : DIAG.concat(ORTH);
          for (const [df, dr] of dirs) {
            let ff = f + df, rr = r + dr;
            while (ff >= 0 && ff < 8 && rr >= 0 && rr < 8) {
              const to = rr * 8 + ff, q = B[to];
              if (!q) add(i, to, {});
              else { if (colorOf(q) === opp) add(i, to, { capture: true }); break; }
              ff += df; rr += dr;
            }
          }
        }
      }
      // castling (generalised for Chess960)
      if (R.castling && this.castle[c].length) {
        const k = this.kingSq(c), rank = c === 'w' ? 0 : 7;
        if (k >= 0 && (k >> 3) === rank) {
          const kf = k & 7;
          for (const rf of this.castle[c]) {
            const rsq = rank * 8 + rf; if (B[rsq] !== pieceOf('r', c)) continue;
            const kingside = rf > kf, kt = rank * 8 + (kingside ? 6 : 2), rt = rank * 8 + (kingside ? 5 : 3);
            // every square the king or rook passes or lands on must be empty (except the king and that rook)
            const lo = Math.min(kf, rf, kt & 7, rt & 7), hi = Math.max(kf, rf, kt & 7, rt & 7);
            let ok = true;
            for (let x = lo; x <= hi; x++) { const s = rank * 8 + x; if (s !== k && s !== rsq && B[s]) { ok = false; break; } }
            if (!ok) continue;
            if (R.royal) {
              // the king may not be in check or pass through an attacked square (the castling rook still blocks there);
              // its landing square is judged with the rook already on its new square
              const hit = s => {
                if (R.atomic) { const was = B[s]; B[s] = pieceOf('k', c); const touch = this.kingsTouch(); B[s] = was; return !touch && this.attacked(s, opp, true); }
                return this.attacked(s, opp);
              };
              const a = Math.min(kf, kt & 7), b = Math.max(kf, kt & 7);
              B[k] = null;
              for (let x = a; x <= b && ok; x++) { const s = rank * 8 + x; if ((s !== kt || x === kf) && hit(s)) ok = false; }
              if (ok) { const sr = B[rsq], st = B[rt]; B[rsq] = null; B[rt] = pieceOf('r', c); if (hit(kt)) ok = false; B[rt] = st; B[rsq] = sr; }
              B[k] = pieceOf('k', c);
              if (!ok) continue;
            }
            add(k, kt, { castle: rsq, rookTo: rt });
          }
        }
      }
      // Elemental: an element cannot capture the element that beats it
      if (R.elements && this.elem) {
        const E = this.elem;
        for (let k = out.length - 1; k >= 0; k--) { const m = out[k]; if (!m.capture) continue; const cs = m.enpassant ? m.to + (c === 'w' ? -8 : 8) : m.to; if (beats(E[cs], E[m.from])) out.splice(k, 1); }
      }
      // Spell chess: frozen pieces cannot move, a shielded piece cannot be captured; Swap is a move of its own
      if (R.spells) {
        const fz = new Set(this.frozen);
        for (let k = out.length - 1; k >= 0; k--) { const m = out[k]; if (fz.has(m.from) || (m.capture && !m.enpassant && m.to === this.shield)) out.splice(k, 1); }
        if (this.spellsLeft && this.spellsLeft[c].includes('x')) {
          const mine = []; for (let i = 0; i < 64; i++) if (B[i] && colorOf(B[i]) === c && !fz.has(i)) mine.push(i);
          for (let x = 0; x < mine.length; x++) for (let y = x + 1; y < mine.length; y++) {
            const a1 = mine[x], b1 = mine[y]; if (B[a1] === B[b1]) continue;
            const pawnBad = (p, to) => p.toLowerCase() === 'p' && ((to >> 3) === 0 || (to >> 3) === 7);
            if (pawnBad(B[a1], b1) || pawnBad(B[b1], a1)) continue;
            out.push({ from: a1, to: b1, swap: true });
          }
        }
      }
      // drops (Crazyhouse)
      if (R.drops) {
        const P = this.pockets[c];
        for (const t of ['p', 'n', 'b', 'r', 'q']) {
          if (!P[t]) continue;
          for (let s = 0; s < 64; s++) {
            if (B[s]) continue;
            if (t === 'p' && ((s >> 3) === 0 || (s >> 3) === 7)) continue;
            out.push({ from: -1, to: s, drop: t });
          }
        }
      }
      return out;
    }
    /* make a move (internal object); returns the undo record */
    _make(m) {
      const c = this._turn, opp = other(c), R = this.R;
      const u = { board: this.board, promoted: this.promoted, castle: this.castle, ep: this.ep, half: this.half, full: this.full,
        turn: c, pockets: this.pockets, checksGiven: this.checksGiven, end: this._end };
      // work on fresh copies, so the undo record keeps the old state untouched
      const B = this.board = this.board.slice();
      this.castle = { w: this.castle.w.slice(), b: this.castle.b.slice() };
      if (R.drops) { this.promoted = this.promoted.slice(); this.pockets = { w: { ...this.pockets.w }, b: { ...this.pockets.b } }; }
      if (R.checks) this.checksGiven = { ...this.checksGiven };
      u.elem = this.elem; u.spellsLeft = this.spellsLeft; u.frozen = this.frozen; u.shield = this.shield;
      if (this.elem) this.elem = this.elem.slice();
      if (this.spellsLeft) { this.spellsLeft = { ...this.spellsLeft }; this.frozen = []; this.shield = -1; }
      this._end = undefined;
      let captured = null;
      this.half++;
      if (m.swap) {
        const pa = B[m.from], pb = B[m.to]; B[m.from] = pb; B[m.to] = pa; this.ep = -1;
        if (this.elem) { const ea = this.elem[m.from]; this.elem[m.from] = this.elem[m.to]; this.elem[m.to] = ea; }
        for (const sq of [m.from, m.to]) { const col = (sq >> 3) === 0 ? 'w' : (sq >> 3) === 7 ? 'b' : null; if (col) this.castle[col] = this.castle[col].filter(f => (col === 'w' ? 0 : 7) * 8 + f !== sq); }
        if (pa.toLowerCase() === 'k' || pb.toLowerCase() === 'k') this.castle[c] = [];
        this.spellsLeft[c] = this.spellsLeft[c].replace('x', '');
      } else if (m.drop) {
        B[m.to] = pieceOf(m.drop, c); this.promoted[m.to] = false; this.pockets[c][m.drop]--;
        this.ep = -1; if (m.drop === 'p') this.half = 0;
      } else if (m.castle != null) {
        const k = m.from, rsq = m.castle;
        B[k] = null; B[rsq] = null; B[m.to] = pieceOf('k', c); B[m.rookTo] = pieceOf('r', c);
        if (this.elem) { const er = this.elem[rsq]; this.elem[rsq] = null; this.elem[m.rookTo] = er; }
        this.castle[c] = []; this.ep = -1;
      } else {
        const p = B[m.from], t = p.toLowerCase();
        let capSq = m.to;
        if (m.enpassant) capSq = m.to + (c === 'w' ? -8 : 8);
        captured = B[capSq];
        const wasPromoted = this.promoted[capSq];
        if (captured || t === 'p') this.half = 0;
        B[capSq] = null; this.promoted[capSq] = false;
        B[m.to] = m.promotion ? pieceOf(m.promotion, c) : p;
        this.promoted[m.to] = m.promotion ? true : this.promoted[m.from];
        B[m.from] = null; this.promoted[m.from] = false;
        if (this.elem) { this.elem[m.to] = this.elem[m.from]; this.elem[m.from] = null; if (capSq !== m.to) this.elem[capSq] = null; }
        // no en passant after a horde pawn's two-square move from the first rank
        this.ep = m.double && !(R.horde && (m.from >> 3) === 0) ? m.from + (c === 'w' ? 8 : -8) : -1;
        if (captured && R.drops) { const ct = wasPromoted ? 'p' : captured.toLowerCase(); if (ct !== 'k') this.pockets[c][ct]++; }
        // castling rights: king moves lose both; a rook leaving or being captured loses its side
        if (t === 'k') this.castle[c] = [];
        const drop = (sq) => { const col = (sq >> 3) === 0 ? 'w' : (sq >> 3) === 7 ? 'b' : null; if (col) this.castle[col] = this.castle[col].filter(f => !(((col === 'w' ? 0 : 7) * 8 + f) === sq)); };
        drop(m.from); drop(capSq);
        if (R.atomic && captured) {
          // the explosion: the capturer and every non-pawn piece around the target square
          B[m.to] = null; this.promoted[m.to] = false;
          const f = m.to & 7, r = m.to >> 3;
          for (const [df, dr] of KG) { const ff = f + df, rr = r + dr; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue; const s = rr * 8 + ff; if (B[s] && B[s].toLowerCase() !== 'p') { B[s] = null; drop(s); } }
          drop(m.to);
          for (const col of ['w', 'b']) if (this.kingSq(col) < 0) this.castle[col] = [];
        }
      }
      if (m.spell && this.spellsLeft) {
        const sp = m.spell;
        if (sp.type === 'freeze' && this.spellsLeft[c].includes('f')) {
          const f0 = sp.sq & 7, r0 = sp.sq >> 3;
          for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) { const ff = f0 + df, rr = r0 + dr; if (ff < 0 || ff > 7 || rr < 0 || rr > 7) continue; const s2 = rr * 8 + ff; if (B[s2] && colorOf(B[s2]) === opp && B[s2].toLowerCase() !== 'k') this.frozen.push(s2); }
          this.spellsLeft[c] = this.spellsLeft[c].replace('f', '');
        }
        if (sp.type === 'shield' && this.spellsLeft[c].includes('s')) {
          const at = sp.sq === m.from ? m.to : sp.sq;
          if (B[at] && colorOf(B[at]) === c && B[at].toLowerCase() !== 'k') { this.shield = at; this.spellsLeft[c] = this.spellsLeft[c].replace('s', ''); }
        }
      }
      if (c === 'b') this.full++;
      this._turn = opp;
      if (R.checks && this.checked(opp)) this.checksGiven[c]++;
      return u;
    }
    _unmake(u) {
      this.board = u.board; this.promoted = u.promoted; this.castle = u.castle; this.ep = u.ep; this.half = u.half; this.full = u.full;
      this._turn = u.turn; this.pockets = u.pockets; this.checksGiven = u.checksGiven; this._end = u.end;
      this.elem = u.elem; this.spellsLeft = u.spellsLeft; this.frozen = u.frozen; this.shield = u.shield;
    }
    // is the move (already made, mover = c) legal under the variant rules
    _legalAfter(c) {
      const R = this.R, opp = other(c);
      if (!R.royal) return true;
      if (R.horde && c === 'w') return true; // the horde has no king
      if (R.atomic) {
        const mine = this.kingSq(c), theirs = this.kingSq(opp);
        if (mine < 0) return false;
        if (theirs < 0) return true;
        if (this.kingsTouch()) return true;
        return !this.attacked(mine, opp, true);
      }
      const k = this.kingSq(c);
      if (k >= 0 && this.attacked(k, opp)) return false;
      if (R.racing) { const ok = this.kingSq(opp); if (ok >= 0 && this.attacked(ok, c)) return false; }
      return true;
    }
    // legal moves by the rules of the variant (no game-end check)
    _gen() {
      const c = this._turn, R = this.R;
      let list = this.pseudo(c);
      if (R.royal) list = list.filter(m => { const u = this._make(m); const ok = this._legalAfter(c); this._unmake(u); return ok; });
      if (R.antichess) { const caps = list.filter(m => m.capture); if (caps.length) list = caps; }
      return list;
    }
    _legal() { return this.variantEnd() ? [] : this._gen(); }
    uci(m) {
      if (m.swap) return 'swap:' + sqName(m.from) + sqName(m.to);
      if (m.drop) return m.drop.toUpperCase() + '@' + sqName(m.to);
      if (m.castle != null && this.c960) return sqName(m.from) + sqName(m.castle);
      return sqName(m.from) + sqName(m.to) + (m.promotion || '');
    }
    san(m, legal) {
      let s;
      if (m.swap) s = this.board[m.from].toUpperCase().replace('P', '') + sqName(m.from) + '⇄' + this.board[m.to].toUpperCase().replace('P', '') + sqName(m.to);
      else if (m.drop) s = m.drop.toUpperCase() + '@' + sqName(m.to);
      else if (m.castle != null) s = (m.castle & 7) > (m.from & 7) ? 'O-O' : 'O-O-O';
      else {
        const p = this.board[m.from], t = p.toLowerCase();
        if (t === 'p') s = (m.capture ? FILES[m.from & 7] + 'x' : '') + sqName(m.to) + (m.promotion ? '=' + m.promotion.toUpperCase() : '');
        else {
          const rivals = legal.filter(x => !x.drop && x.castle == null && x.from !== m.from && x.to === m.to && this.board[x.from] === p);
          let dis = '';
          if (rivals.length) {
            const sameFile = rivals.some(x => (x.from & 7) === (m.from & 7)), sameRank = rivals.some(x => (x.from >> 3) === (m.from >> 3));
            dis = !sameFile ? FILES[m.from & 7] : !sameRank ? String((m.from >> 3) + 1) : sqName(m.from);
          }
          s = t.toUpperCase() + dis + (m.capture ? 'x' : '') + sqName(m.to);
        }
      }
      if (this.R.royal) {
        const u = this._make(m);
        const st = this.status();
        if (st.over && st.reason === 'checkmate') s += '#';
        else if (this.inCheck()) s += '+';
        this._unmake(u);
      }
      return s;
    }
    _verbose(m, legal) {
      const p = m.drop ? pieceOf(m.drop, this._turn) : this.board[m.from];
      const capSq = m.enpassant ? m.to + (this._turn === 'w' ? -8 : 8) : m.to;
      const cap = m.castle != null || m.drop || m.swap ? null : this.board[capSq];
      return { color: this._turn, from: m.drop ? '@' : sqName(m.from), to: sqName(m.to), piece: p.toLowerCase(), captured: cap ? cap.toLowerCase() : undefined,
        promotion: m.promotion, drop: m.drop, swap: !!m.swap, castle: m.castle != null, rookFrom: m.castle != null ? sqName(m.castle) : undefined,
        san: this.san(m, legal), uci: this.uci(m), lan: this.uci(m), _m: m };
    }
    /* chess.js style: moves(), moves({verbose:true}), moves({square:'e2', verbose:true}) */
    moves(opts = {}) {
      const legal = this._legal();
      let list = legal;
      if (opts.square) {
        const s = sqIdx(opts.square);
        list = legal.filter(m => m.from === s);
        if (opts.verbose) {
          const out = [];
          for (const m of list) {
            const v = this._verbose(m, legal); out.push(v);
            // castling can also be entered by moving the king onto its rook
            if (m.castle != null && m.castle !== m.to) out.push({ ...v, to: sqName(m.castle) });
          }
          return out;
        }
      }
      if (opts.drops) list = legal.filter(m => m.drop);
      return opts.verbose ? list.map(m => this._verbose(m, legal)) : list.map(m => this.san(m, legal));
    }
    legalUci() { return this._legal().map(m => this.uci(m)); }
    dropSquares(t) { return this._legal().filter(m => m.drop === t).map(m => sqName(m.to)); }
    /* find a legal move from SAN, UCI or {from,to,promotion} / {drop,to} */
    _find(mv, legal) {
      legal = legal || this._legal();
      if (typeof mv === 'string' && mv.startsWith('swap:')) { const a2 = sqIdx(mv.slice(5, 7)), b2 = sqIdx(mv.slice(7, 9)); return legal.find(m => m.swap && ((m.from === a2 && m.to === b2) || (m.from === b2 && m.to === a2))) || null; }
      if (mv && typeof mv === 'object' && mv.swap) { const a2 = sqIdx(mv.from), b2 = sqIdx(mv.to); return legal.find(m => m.swap && ((m.from === a2 && m.to === b2) || (m.from === b2 && m.to === a2))) || null; }
      if (typeof mv === 'string') {
        const s = mv.trim();
        const um = s.match(/^([a-h][1-8])([a-h][1-8])([qrbnk])?$/);
        if (um) mv = { from: um[1], to: um[2], promotion: um[3] };
        else {
          const dm = s.match(/^([PNBRQ])?@([a-h][1-8])$/i);
          if (dm) mv = { drop: (dm[1] || 'p').toLowerCase(), to: dm[2] };
          else {
            const clean = x => x.replace(/[+#!?]/g, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');
            const want = clean(s);
            return legal.find(m => clean(this.san(m, legal)) === want) || null;
          }
        }
      }
      if (mv.drop) { const to = sqIdx(mv.to); return legal.find(m => m.drop === mv.drop.toLowerCase() && m.to === to) || null; }
      const from = sqIdx(mv.from), to = sqIdx(mv.to);
      return legal.find(m => !m.drop && !m.swap && m.from === from && (m.to === to || (m.castle != null && m.castle === to)) && ((m.promotion || null) === (mv.promotion || null) || (!mv.promotion && m.promotion === 'q'))) || null;
    }
    move(mv) {
      const legal = this._legal();
      const m = this._find(mv, legal);
      if (!m) throw new Error('Illegal move: ' + (typeof mv === 'string' ? mv : JSON.stringify(mv)));
      if (mv && typeof mv === 'object' && mv.spell) {
        const sp = { type: mv.spell.type, sq: typeof mv.spell.sq === 'number' ? mv.spell.sq : sqIdx(mv.spell.sq) };
        const left = (this.spellsLeft || {})[this._turn] || '';
        if (!left.includes(sp.type === 'freeze' ? 'f' : 's')) throw new Error('Spell already used');
        const v0 = this._verbose(m, legal); const mm = { ...m, spell: sp };
        const u0 = this._make(mm); this._hist.push({ u: u0, v: { ...v0, spell: sp.type, spellSq: sqName(sp.sq), san: v0.san + (sp.type === 'freeze' ? ' ❄' : ' 🛡') + sqName(sp.sq) } }); this._keys.push(this.key());
        return this._hist[this._hist.length - 1].v;
      }
      const v = this._verbose(m, legal);
      const u = this._make(m);
      this._hist.push({ u, v }); this._keys.push(this.key());
      return v;
    }
    undo() {
      const h = this._hist.pop(); if (!h) return null;
      this._keys.pop(); this._unmake(h.u); return h.v;
    }
    history(opts = {}) { return this._hist.map(h => opts.verbose ? h.v : h.v.san); }
    /* ---------- game end ---------- */
    insufficient() {
      if (!this.R.insufficient) return false;
      const pcs = []; for (let i = 0; i < 64; i++) { const p = this.board[i]; if (p && p.toLowerCase() !== 'k') pcs.push({ t: p.toLowerCase(), i }); }
      if (!pcs.length) return true;
      if (pcs.length === 1 && (pcs[0].t === 'n' || pcs[0].t === 'b')) return true;
      if (pcs.every(x => x.t === 'b')) { const col = x => ((x.i & 7) + (x.i >> 3)) % 2; return pcs.every(x => col(x) === col(pcs[0])); }
      return false;
    }
    /* the variant's own ways to end the game (checked before generating moves) */
    variantEnd() {
      const R = this.R, c = this._turn, opp = other(c);
      const win = (w, reason) => ({ over: true, winner: w, result: w === 'w' ? '1-0' : '0-1', reason });
      const draw = reason => ({ over: true, winner: null, result: '1/2-1/2', reason });
      const kw = this.kingSq('w'), kb = this.kingSq('b');
      if (R.atomic) { if (kw < 0) return win('b', 'explosion'); if (kb < 0) return win('w', 'explosion'); }
      if (R.fog || R.war) { if (kw < 0) return win('b', 'king captured'); if (kb < 0) return win('w', 'king captured'); }
      if (R.extinction) {
        const gone = col => { const s = new Set(); for (const p of this.board) if (p && colorOf(p) === col) s.add(p.toLowerCase()); return ['k', 'q', 'r', 'b', 'n', 'p'].some(t => !s.has(t)); };
        // the side that just moved wins if our species died; it loses if its own did (its last pawn promoted)
        if (gone(c)) return win(opp, 'extinction');
        if (gone(opp)) return win(c, 'extinction');
      }
      if (R.koth) { const hill = [27, 28, 35, 36]; if (hill.includes(kw)) return win('w', 'king of the hill'); if (hill.includes(kb)) return win('b', 'king of the hill'); }
      if (R.checks) { if (this.checksGiven.w >= R.checks) return win('w', R.checks + ' checks'); if (this.checksGiven.b >= R.checks) return win('b', R.checks + ' checks'); }
      if (R.pawnrace) for (let f = 0; f < 8; f++) {
        const top = this.board[56 + f], bot = this.board[f];
        if (top && top !== 'K' && top !== 'P' && colorOf(top) === 'w') return win('w', 'promotion');
        if (bot && bot !== 'k' && bot !== 'p' && colorOf(bot) === 'b') return win('b', 'promotion');
      }
      if (R.racing) {
        const wGoal = kw >= 56, bGoal = kb >= 56;
        if (wGoal && bGoal) return draw('both kings reached the goal');
        if (bGoal) return win('b', 'race');
        if (wGoal) {
          if (c === 'w') return win('w', 'race');
          // Black gets one last move if its king can step onto a safe square on the eighth rank
          const f = kb & 7, r = kb >> 3; let can = false;
          if (r === 6) for (const df of [-1, 0, 1]) { const ff = f + df; if (ff < 0 || ff > 7) continue; const q = this.board[56 + ff]; if (q && colorOf(q) === 'b') continue; if (!this.attacked(56 + ff, 'w')) can = true; }
          if (!can) return win('w', 'race');
        }
      }
      if (R.horde && this.count('w') === 0) return win('b', 'the horde is destroyed');
      if (R.antichess && this.count(c) === 0) return win(c, 'no pieces left');
      return null;
    }
    /* {over, result:'1-0'|'0-1'|'1/2-1/2', winner:'w'|'b'|null, reason} */
    status() {
      if (this._end !== undefined) return this._end;
      const R = this.R, c = this._turn, opp = other(c);
      const win = (w, reason) => ({ over: true, winner: w, result: w === 'w' ? '1-0' : '0-1', reason });
      const draw = reason => ({ over: true, winner: null, result: '1/2-1/2', reason });
      let st = this.variantEnd();
      if (!st && !this._gen().length) {
        if (R.antichess) st = win(c, 'no moves left');
        else if (R.royal && this.checked(c)) st = win(opp, 'checkmate');
        else st = draw('stalemate');
      }
      if (!st && this.insufficient()) st = draw('insufficient material');
      if (!st && this.half >= 100) st = draw('50-move rule');
      if (!st) { const k = this._keys[this._keys.length - 1]; let n = 0; for (const x of this._keys) if (x === k) n++; if (n >= 3) st = draw('threefold repetition'); }
      this._end = st || { over: false, winner: null, result: '*', reason: null };
      return this._end;
    }
    isGameOver() { return this.status().over; }
    isCheckmate() { const s = this.status(); return s.over && s.reason === 'checkmate'; }
    isDraw() { const s = this.status(); return s.over && !s.winner; }
    isStalemate() { return this.status().reason === 'stalemate'; }
    // squares the side `c` can see in Fog of War
    visible(c) {
      const v = new Set(), B = this.board;
      for (let i = 0; i < 64; i++) if (B[i] && colorOf(B[i]) === c) {
        v.add(i);
        if (B[i].toLowerCase() === 'p') { const one = i + (c === 'w' ? 8 : -8); if (one >= 0 && one < 64) v.add(one); }
      }
      const save = this._turn; this._turn = c; const ep = this.ep; if (save !== c) this.ep = -1;
      for (const m of this.pseudo(c)) if (!m.drop) v.add(m.to);
      this._turn = save; this.ep = ep;
      return v;
    }
    perft(d) {
      if (d === 0) return 1;
      const list = this._legal();
      if (d === 1) return list.length;
      let n = 0;
      for (const m of list) { const u = this._make(m); this._keys.push(this.key()); n += this.perft(d - 1); this._keys.pop(); this._unmake(u); }
      return n;
    }
    pgn(headers = {}) {
      const H = { Event: 'ChessLearner game', Variant: this.R.name, ...headers };
      const start = this._hist.length ? null : this.fen();
      let out = Object.entries(H).map(([k, v]) => `[${k} "${v}"]`).join('\n') + '\n\n';
      const moves = this._hist.map(h => h.v);
      let n = this._hist.length ? (this._hist[0].u.full) : this.full, white = this._hist.length ? this._hist[0].u.turn === 'w' : true, s = '';
      moves.forEach((m, i) => { if (white) s += n + '. '; else if (i === 0) s += n + '... '; s += m.san + ' '; if (!white) n++; white = !white; });
      return out + s + (this.status().result || '*');
    }
  }
  VChess.VARIANTS = VARIANTS; VChess.ELEM_ICON = ELEM_ICON; VChess.ELEM = ELEM; VChess.beats = beats;
  VChess.sqName = sqName; VChess.sqIdx = sqIdx;
  root.VChess = VChess;
  if (typeof module !== 'undefined') module.exports = VChess;
})(typeof self !== 'undefined' ? self : this);
