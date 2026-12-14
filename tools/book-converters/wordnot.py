"""Old 'word' notation used in 19th-century books: "Q. to her Kt's 3d", "K. Kt. to K. B. 3d", "P. takes P. (ch.)",
"K. B. P. one", "Queen to King's Bishop's fourth". parse_at(text, pos) -> (move, end) ; candidates(board, move)."""
import re, chess
from descriptive import candidates as dcands

PIECE_W = {'k': 'K', 'king': 'K', 'q': 'Q', 'queen': 'Q', 'r': 'R', 'rook': 'R', 'castle': 'R', 'b': 'B', 'bishop': 'B',
           'kt': 'Kt', 'knight': 'Kt', 'n': 'Kt', 'p': 'P', 'pawn': 'P'}
ORD = {'sq': 1, 'square': 1, 'first': 1, '1st': 1, 'second': 2, '2d': 2, '2nd': 2, 'third': 3, '3d': 3, '3rd': 3,
       'fourth': 4, '4th': 4, 'fifth': 5, '5th': 5, 'sixth': 6, '6th': 6, 'seventh': 7, '7th': 7, 'eighth': 8, '8th': 8}
STEP = {'one': 1, 'two': 2}
W = re.compile(r"[A-Za-z]+(?:'s|’s)?|\d(?:st|d|nd|rd|th)|\(ch\.?\)|ch\b|[.,;]|\S")

def words(text, pos, n=14):
    out = []
    for m in W.finditer(text, pos):
        if m.group(0) == '.': continue
        out.append((m.group(0), m.start(), m.end()))
        if len(out) >= n: break
    return out

def norm(w): return re.sub(r"(?:'s|’s)$", "", w).lower()

def piece_phrase(ws, i):
    """K. Kt. / Q. B. P. / Queen / King's Knight -> tokens"""
    toks = []
    while i < len(ws) and norm(ws[i][0]) in PIECE_W and len(toks) < 3:
        toks.append(PIECE_W[norm(ws[i][0])]); i += 1
    if not toks: return None, i
    # valid shapes: X ; K/Q + (Kt|B|R) ; [K/Q] + [Kt|B|R] + P
    shape = ''.join(t if t != 'Kt' else 'N' for t in toks)
    if not re.fullmatch(r"[KQRBNP]|[KQ][RBN]|[KQ]?[RBN]?P|[KQ]P", shape): return None, i
    return toks, i

def parse_at(text, pos):
    ws = words(text, pos)
    if not ws or ws[0][1] != pos: return None
    pc, i = piece_phrase(ws, 0)
    if not pc or i >= len(ws): return None
    w = norm(ws[i][0])
    owner = pc[0] if pc[0] in ('K', 'Q') else None
    if pc == ['K']: owner = 'K'
    if pc == ['Q']: owner = 'Q'
    if w in STEP and pc[-1] == 'P':
        return {'piece': pc, 'step': STEP[w]}, ws[i][2]
    if w in ('to', 'takes', 'x'):
        cap = w != 'to'; i += 1
        side = None
        if i < len(ws) and norm(ws[i][0]) in ('his', 'her', 'own'):
            side = owner; i += 1
            if side is None: return None
        tgt, j = piece_phrase(ws, i)
        if cap:
            if not tgt: return None
            if side: tgt = [side] + tgt
            end = ws[j - 1][2]
            rank = None
            if j < len(ws) and norm(ws[j][0]) in ORD and ORD[norm(ws[j][0])] > 1: rank = ORD[norm(ws[j][0])]; end = ws[j][2]
            return {'piece': pc, 'cap': True, 'tgt': tgt, 'rank': rank}, end
        if tgt is None: tgt = []
        if side: tgt = [side] + tgt
        if j < len(ws) and norm(ws[j][0]) in ORD:
            rank = ORD[norm(ws[j][0])]
            if not tgt: return None
            if tgt[-1] == 'P': return None
            return {'piece': pc, 'cap': False, 'tgt': tgt, 'rank': rank}, ws[j][2]
        return None
    return None

def candidates(board, mv):
    if 'step' in mv:
        out = []
        files = None
        q = mv['piece'][:-1]
        from descriptive import FILEMAP
        if q: files = FILEMAP.get(''.join(q))
        for m in board.legal_moves:
            if board.piece_type_at(m.from_square) != chess.PAWN or board.is_capture(m): continue
            if files is not None and chess.square_file(m.from_square) not in files: continue
            if abs(chess.square_rank(m.to_square) - chess.square_rank(m.from_square)) != mv['step']: continue
            if m.promotion and m.promotion != chess.QUEEN: continue
            out.append(m)
        return out
    spec = {'spec': mv['piece'], 'cap': mv['cap'], 'tgt': mv['tgt'], 'rank': mv['rank'], 'promo': None, 'disamb': None, 'ep': False}
    if not mv['cap'] and len(spec['tgt']) == 2 and spec['tgt'][1] not in ('R', 'B', 'Kt'): return []
    return dcands(board, spec)

if __name__ == '__main__':
    for s in ["Q. to her Kt's 3d.", "K. Kt. to K. B. 3d", "P. takes P. (ch.)", "K. B. P. one", "Q. to her Kt's 6th. (ch.)",
              "Queen to King's Bishop's fourth", "K. to his B. sq.", "Kt. takes K. B. P."]:
        print(s, '->', parse_at(s, 0))
