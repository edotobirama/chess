"""Practice positions for the endings that never come up in puzzles (queen mate, rook mate, rook or queen against a pawn):
random positions, every move judged by the Lichess endgame tables. Writes /home/claude/data/tb.json {lesson: {depth: [[fen, san, text, '', accept]]}}"""
import chess, json, random, time, urllib.request, urllib.parse, urllib.error
random.seed(11); OUT = '/home/claude/data/tb.json'; S = chess.square; MEM = {}
def tb(fen):
    for t in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request('https://tablebase.lichess.ovh/standard?fen=' + urllib.parse.quote(fen.replace(' ', '_')), headers={'User-Agent': 'ChessLearner course research'}), timeout=20); time.sleep(0.25); return json.load(r)
        except urllib.error.HTTPError as e: time.sleep(65 if e.code == 429 else 3)
        except Exception: time.sleep(3)
def place(pcs, turn=chess.WHITE):
    b = chess.Board(None)
    for (t, c), sq in pcs: b.set_piece_at(sq, chess.Piece(t, c))
    b.turn = turn; return b if b.is_valid() and not b.is_check() else None
W, B = True, False; K, Q, R, P = chess.KING, chess.QUEEN, chess.ROOK, chess.PAWN
def rnd(n): return random.sample(range(64), n)
def gen(kind):
    if kind in ('kqk', 'krk'):
        a, b, c = rnd(3)
        if random.random() < 0.6: b = random.choice([x for x in range(64) if chess.square_rank(x) in (0, 7) or chess.square_file(x) in (0, 7)])
        return place([((K, W), a), ((K, B), b), ((Q if kind == 'kqk' else R, W), c)]) if len({a, b, c}) == 3 else None
    if kind == 'rvp':
        p = S(random.randrange(8), random.choice([3, 2, 2, 1])); k = random.choice([x for x in range(64) if chess.square_distance(x, p) <= 2 and x != p]); a, r = rnd(2)
        return place([((K, W), a), ((R, W), r), ((K, B), k), ((P, B), p)]) if len({p, k, a, r}) == 4 else None
    if kind == 'q_vs_p':   # the queen comes closer with checks; the black king stands next to its pawn, yours is far away
        f = random.choice([1, 3, 4, 6]); p = S(f, 1); k = random.choice([x for x in range(64) if chess.square_distance(x, p) == 1 and chess.square_rank(x) <= 2]); a, q = rnd(2)
        if len({p, k, a, q}) < 4 or chess.square_distance(a, p) < 3 or chess.square_distance(q, p) < 2: return None
        return place([((K, W), a), ((Q, W), q), ((K, B), k), ((P, B), p)])
    f = random.choice([1, 3, 4, 6] if kind == 'q_vs_p' else [2, 5, 2, 5, 0, 7]); p = S(f, 1); k = random.choice([x for x in range(64) if chess.square_distance(x, p) <= 1 and x != p]); a, q = rnd(2)
    return place([((K, W), a), ((Q, W), q), ((K, B), k), ((P, B), p)]) if len({p, k, a, q}) == 4 else None
res = {}
import sys, os
KINDS = sys.argv[1:] or ['kqk', 'krk', 'rvp', 'q_vs_p', 'qvp_c']
if sys.argv[1:] and os.path.exists(OUT): res = json.load(open(OUT))   # only the named endings again, the others stay
for kind in KINDS:
    pool = []; seen = set(); t0 = time.time(); want = 84; tries = 0
    count = {}
    while len(pool) < want and tries < 900:
        b = gen(kind)
        if not b or b.fen() in seen: continue
        seen.add(b.fen()); tries += 1; d = tb(b.fen())
        if not d or d.get('category') != 'win' or not d['moves']: continue
        mv = d['moves']; win = [m for m in mv if m['category'] == 'loss']   # the opponent is lost after it
        if kind in ('kqk', 'krk'):
            n = (d['dtm'] + 1) // 2; best = [m for m in win if m.get('dtm') is not None and abs(m['dtm']) == d['dtm'] - 1]
            if not best or len(best) > 2: continue
            lv = min(7, n) if kind == 'kqk' else min(7, 1 + (n - 1) // 2)
            if count.get(lv, 0) >= 12: continue
            count[lv] = count.get(lv, 0) + 1; txt = 'Checkmate.' if n == 1 else f"The quickest way: it is mate in {n} from the starting position. Every other move takes longer."
            pool.append((lv, [b.fen(), best[0]['san'], txt, ''] + ([[m['san'] for m in best]] if len(best) > 1 else [])))
        else:
            if len(win) > (3 if kind == 'q_vs_p' else 1) or not win or len(mv) < (12 if kind == 'q_vs_p' else 4): continue
            m = win[0]; hard = d.get('dtm') or 30; quiet = not (m['san'].endswith('+') or 'x' in m['san'])
            txt = ('The only move that wins.' if len(win) == 1 else f"This wins, and so does {win[1]['san']}." if len(win) == 2 else f"This wins, and so do {win[1]['san']} and {win[2]['san']}.") + (' After every other move Black holds the draw.' if any(x['category'] == 'draw' for x in mv) else '')
            pool.append((hard + 12 * quiet, [b.fen(), m['san'], txt, ''] + ([[x['san'] for x in win]] if len(win) > 1 else [])))
    if kind in ('kqk', 'krk'): res[kind] = {str(n): [x for l, x in pool if l == n] for n in range(1, 8)}
    else: pool.sort(key=lambda x: x[0]); res[kind] = {str(n): [x for i, (l, x) in enumerate(pool) if i * 7 // len(pool) + 1 == n] for n in range(1, 8)}
    print(kind, tries, {n: len(L) for n, L in res[kind].items()}, int(time.time() - t0), flush=True); json.dump(res, open(OUT, 'w'))
