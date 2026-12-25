"""Practice for the master endings: positions from the endgame tables (local files, up to five pieces) in which the player has to find
several only moves in a row. Written as puzzles: the opponent's last move first, then the line. Output /home/claude/data/tb2.json {key: {depth: [...]}}"""
import chess, chess.syzygy, json, os, random, sys, time
T = chess.syzygy.open_tablebase('/home/claude/data/tb345'); OUT = '/home/claude/data/tb2.json'; f, rk = chess.square_file, chess.square_rank
sgn = lambda x: 1 if x == 2 else -1 if x == -2 else 0
def only(b):
    r = sgn(T.probe_wdl(b)); k = []
    for m in b.legal_moves:
        b.push(m); v = 1 if b.is_checkmate() else -sgn(T.probe_wdl(b)); b.pop()
        if v == r: k.append(m)
    return r, k
def reply(b, r):
    best = None
    for m in b.legal_moves:
        b.push(m)
        if b.is_game_over(): s = (99 if not b.is_checkmate() else 999, 0, random.random())
        else: _, k = only(b); s = (len(k), -abs(T.probe_dtz(b)) if r > 0 else 0, random.random())
        b.pop()
        if best is None or s < best[0]: best = (s, m)
    return best and best[1]
def chain(b, cap=6):
    b = b.copy(stack=False); r, k = only(b); L = []; q = 0
    seen = {b.board_fen()}
    while len(k) == 1 and len(L) < 2 * cap - 1:
        m = k[0]; quiet = not b.is_capture(m) and not b.gives_check(m) and not m.promotion; q += quiet
        if b.legal_moves.count() < 3 and L == []: return r, [], 0
        L.append(m); b.push(m)
        if b.is_game_over() or b.board_fen() in seen: break
        seen.add(b.board_fen()); a = reply(b, r)
        if a is None: break
        L.append(a); b.push(a)
        if b.is_game_over(): break
        r2, k = only(b)
        if r2 != r: break
    if len(L) % 2 == 0: L = L[:-1]
    return r, L, q
def before(b):
    """a legal last move of the other side: its king or another piece came from somewhere"""
    c = not b.turn; opts = []
    for s in b.occupied_co[c] and chess.scan_forward(b.occupied_co[c]) or ():
        p = b.piece_at(s)
        if p.piece_type == chess.PAWN: fr = [s - 8 if c else s + 8]
        else:
            x = chess.Board(None); x.set_piece_at(s, p); x.occupied_co; y = b.copy(stack=False); fr = [t for t in y.attacks(s) if not y.piece_at(t)]
        for t in fr:
            if not 0 <= t < 64 or b.piece_at(t) or p.piece_type == chess.PAWN and not 1 <= rk(t) <= 6: continue
            z = b.copy(stack=False); z.remove_piece_at(s); z.set_piece_at(t, p); z.turn = c; m = chess.Move(t, s)
            if z.is_valid() and m in z.legal_moves: opts.append((p.piece_type != chess.KING, random.random(), z, m))
    if not opts: return None
    k = [o for o in opts if o[0] == 0] or opts; return random.choice(k)[2:]
def gen(pcs, cons):
    while True:
        sq = random.sample(range(64), len(pcs))
        if any(p in 'Pp' and not 8 <= s < 56 for p, s in zip(pcs, sq)): continue
        if cons and not cons(sq): continue
        b = chess.Board(None)
        for s, p in zip(sq, pcs): b.set_piece_at(s, chess.Piece.from_symbol(p))
        b.turn = True
        if b.is_valid() and not b.is_check(): return b
kingmoves = lambda b, L: sum(b.piece_type_at(L[0].from_square) == 6 for _ in (0,)) > 0
def has_promo(pt): return lambda b, L: any(m.promotion == pt for m in L)
locked = lambda s: any(True for _ in (0,)) and f(s[1]) == f(s[3]) and rk(s[3]) == rk(s[1]) + 1
edge = lambda x: f(x) in (0, 7)
SPEC = {  # lesson: pieces, goal, condition on the squares, condition on the line, smallest number of quiet moves
 'me_distant': ('KPPkp', 'win', lambda s: f(s[1]) == f(s[4]) and rk(s[4]) == rk(s[1]) + 1, kingmoves, 1), 'me_shoulder': ('KPkp', 'win', None, None, 2), 'me_tempo': ('KPPkp', 'win', lambda s: rk(s[1]) == 1, None, 1), 'me_decoy': ('KPPkp', 'win', lambda s: f(s[1]) == f(s[4]) and rk(s[4]) == rk(s[1]) + 1 and abs(f(s[2]) - f(s[1])) >= 3, None, 1),
 'me_reichhelm': ('KPkp', 'draw', lambda s: f(s[1]) == f(s[3]) and rk(s[3]) == rk(s[1]) + 1, kingmoves, 1), 'me_nblock': ('KNPkb', 'win', lambda s: rk(s[2]) >= 4, None, 1), 'me_nblock2': ('KNPkb', 'win', None, None, 2), 'me_bblock': ('KBPkb', 'win', None, None, 1), 'me_oppo': ('KBkbp', 'draw', None, None, 1),
 'me_bstop': ('KBkpp', 'draw', None, None, 1), 'me_walk': ('KNkpp', 'draw', None, None, 2), 'me_nn': ('KNNkp', 'win', lambda s: rk(s[4]) >= 2, None, 1), 'me_rookback': ('KRkp', 'win', None, None, 1), 'me_rookmate': ('KRkpp', 'win', None, None, 1), 'me_prokes': ('KRkpp', 'draw', None, None, 1),
 'me_ladder': ('KRPkr', 'win', lambda s: rk(s[2]) >= 5, None, 1), 'me_corner': ('KRPkr', 'win', lambda s: edge(s[2]) and rk(s[2]) >= 3, None, 1), 'me_fh': ('KRkrp', 'draw', None, None, 1), 'me_shortside': ('KRkrp', 'draw', lambda s: 2 <= f(s[4]) <= 5 and rk(s[4]) <= 4, None, 1), 'me_kingrow': ('KRPkr', 'win', None, kingmoves, 1),
 'me_giveback': ('KRPkb', 'win', None, None, 1), 'me_givetwice': ('KRPkb', 'win', lambda s: edge(s[2]), None, 1), 'me_tworooks': ('KRkrp', 'draw', lambda s: rk(s[4]) <= 3, None, 1), 'me_npromo': ('KPkr', 'draw', lambda s: rk(s[1]) >= 4, None, 0), 'me_nmate': ('KRkn', 'win', None, None, 1),
 'me_qcorner': ('KQkp', 'win', lambda s: rk(s[3]) == 1, None, 1), 'me_qcross': ('KQPkq', 'win', None, None, 1), 'me_qskewer': ('KQPkq', 'win', lambda s: rk(s[2]) >= 4, None, 1), 'me_qbn': ('KBNkq', 'draw', None, None, 1), 'me_qbb': ('KBBkq', 'draw', None, None, 1)}
if __name__ == '__main__':
    random.seed(17); R = json.load(open(OUT)) if os.path.exists(OUT) else {}; WANT, SEC = 96, int(os.environ.get('SEC', '100')); used = set()
    for k, (pcs, goal, cons, good, minq) in SPEC.items():
        if sys.argv[1:] and k not in sys.argv[1:] or not sys.argv[1:] and 'c-' + k in R: continue
        t0 = time.time(); got = {}; tries = 0
        while time.time() - t0 < SEC and len(got) < WANT * 2:
            b = gen(pcs, cons); tries += 1; r = sgn(T.probe_wdl(b))
            if r != (1 if goal == 'win' else 0) or b.board_fen() in used: continue
            r, ks = only(b)
            if len(ks) != 1: continue
            r, L, q = chain(b)
            if not L or q < minq or good and not good(b, L): continue
            y = b.copy(stack=False); y.push(L[0])
            if b.is_capture(L[0]) and len(L) == 1: continue
            p = before(b)
            if not p: continue
            n = (len(L) + 1) // 2; hard = 3 * q + n + min(b.legal_moves.count(), 24) / 8 - 2 * (b.gives_check(L[0]) or b.is_capture(L[0]))
            got[b.board_fen()] = (hard, [p[0].fen(), ' '.join(m.uci() for m in [p[1]] + L), 0, ''])
        L = sorted(got.values(), key=lambda x: x[0]); used |= set(got)
        if len(L) > WANT: L = [L[i * len(L) // WANT] for i in range(WANT)]
        D = {str(d): [] for d in range(1, 8)}
        for i, (h, it) in enumerate(L): D[str(i * 7 // len(L) + 1)].append(it)
        R['c-' + k] = D; json.dump(R, open(OUT, 'w')); print(time.strftime('%H:%M'), k, 'tried', tries, 'found', len(got), {d: len(v) for d, v in D.items()}, flush=True)
    print('GENTB2 DONE')
