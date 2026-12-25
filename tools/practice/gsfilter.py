"""A last look at the master positions of the grandmaster strategy unit: the move must be right AND show the idea of its lesson.
A position whose main line does something else (a mating attack, a queen trade in an attacking lesson, the 'fixed' pawn walks away) is taken out."""
import chess
def play(r, n=5):
    b = chess.Board(r['fen']); out = []
    for s in r['pv'][:n]:
        m = b.parse_san(s); out.append((b.copy(stack=False), m, s)); b.push(m)
    return b, out
def shows(r):
    t = r['t']
    b0 = chess.Board(r['fen']); me = b0.turn; m0 = b0.parse_san(r['san'])
    if t == 'st_openking':
        # only a pawn that really opens the centre: from the c-, d-, e- or f-file, and not one that takes a piece back
        x = b0.piece_at(m0.to_square); return 2 <= chess.square_file(m0.from_square) <= 5 and not (x and x.piece_type != 1) and r['ev'] >= -20
    if not t.startswith('gs_'): return True
    end, L = play(r); mine = L[0::2]; his = L[1::2]
    checks = sum(s.endswith(('+', '#')) for _, _, s in mine); q = lambda b, c: len(b.pieces(chess.QUEEN, c))
    if r['ev'] > 900 or r['ev'] < -250: return False                      # already decided: nothing to learn about plans
    if t == 'gs_ocb': return q(end, me) and q(end, not me) and not b0.is_capture(m0)   # the attack goes on, the queens stay
    if t == 'gs_wings': return q(end, me) and q(end, not me) and not s_check(L)
    if t == 'gs_tension': return checks == 0
    if t == 'gs_prophy': return checks == 0 and not b0.is_capture(m0) and not b0.gives_check(m0)
    if t == 'gs_transform':
        # a real outpost: the knight stands in the enemy half and no enemy pawn can ever attack it
        f, k = chess.square_file(m0.from_square), chess.square_rank(m0.from_square); deep = k >= 3 if me else k <= 4
        pawns = [s for s in b0.pieces(1, not me) if abs(chess.square_file(s) - f) == 1 and (chess.square_rank(s) > k if me else chess.square_rank(s) < k)]
        return deep and not pawns and checks <= 1
    if t == 'gs_fix':
        sq = m0.to_square + (8 if me else -8); p = b0.piece_at(sq)
        if not (p and p.piece_type == 1 and p.color != me): return False
        q2 = end.piece_at(sq); return bool(q2 and q2.piece_type == 1 and q2.color != me) and checks == 0
    if t == 'gs_queenless': return checks <= 1
    if t == 'gs_manoeuvre': return checks == 0 and not b0.is_capture(m0)
    if t == 'gs_isolani': return True
    if t == 'gs_pawnsac': return checks <= 1
    return True
def fits(key, r):
    """lessons that share their positions with others: the position must fit this lesson too"""
    if key == 'c-st_convert': return r['ev'] >= 130       # winning a won game: you must be better
    if key == 'c-st_twoweak': return r['ev'] >= 0 and r['t'] != 'st_king'
    return True
def s_check(L): return any(s.endswith(('+', '#')) for _, _, s in L[:3])
if __name__ == '__main__':
    import json, collections
    R = [json.loads(x) for x in open('/home/claude/data/good.jsonl')]; C = collections.Counter(); D = collections.Counter()
    for r in R:
        if r['t'].startswith('gs_') or r['t'] == 'st_openking': C[r['t']] += 1; D[r['t']] += shows(r)
    for k in C: print(k, C[k], '->', D[k])
