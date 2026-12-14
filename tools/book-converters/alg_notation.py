"""Near-algebraic notation (Ed. Lasker 1918: 'Kt-f3', 'Pxd5', 'R a1-d1', '(17) …, K-g8', 'Castles')."""
import re, chess
P = {'K': chess.KING, 'Q': chess.QUEEN, 'R': chess.ROOK, 'B': chess.BISHOP, 'Kt': chess.KNIGHT, 'N': chess.KNIGHT, 'P': chess.PAWN}
MOVE = re.compile(r"(?<![A-Za-z])(?:(?P<castle>[Cc]astles(?:\s?\((?:Q|K)R?\))?|[Oo0]-[Oo0]-[Oo0]|[Oo0]-[Oo0](?![-\w]))"
                  r"|(?P<p>Kt|[KQRBPN])?\s?(?P<frm>[a-h][1-8])?\s?(?P<op>[-x×:])\s?(?P<to>[a-h][1-8])(?![0-9])"
                  r"(?:(?<=[18])\s?=?\s?\(?(?P<promo>Kt|[QRBN])\)?(?![-x×\w]))?)(?P<suf>\+\+|\+|#|!+|\?+)*")
NUMP = re.compile(r"\(?(\d{1,3})\)|(?<![\w.])(\d{1,3})\.(?!\d)")
ELL = re.compile(r"\s*(?:…|\.\.\.|\. \. \.)\s*,?")

def spec_of(m):
    if m.group('castle'):
        c = m.group('castle').replace('0', 'O').replace('o', 'O')
        if c.startswith('O'): return {'castle': 'Q' if c.count('O') == 3 else 'K'}
        return {'castle': 'Q' if 'Q' in c else ('K' if 'K' in c else None)}
    if not m.group('p') and not m.group('frm'): return None
    return {'p': m.group('p'), 'frm': m.group('frm'), 'cap': m.group('op') in 'x×:', 'to': m.group('to'), 'promo': m.group('promo')}

def candidates(b, s):
    out = []
    if 'castle' in s:
        for m in b.legal_moves:
            if b.is_castling(m) and (s['castle'] is None or (s['castle'] == 'K') == b.is_kingside_castling(m)): out.append(m)
        if s['castle'] is None and len(out) == 2: out = [m for m in out if b.is_kingside_castling(m)]
        return out
    to = chess.parse_square(s['to'])
    for strict in (True, False):
        for m in b.legal_moves:
            if m.to_square != to: continue
            pc = b.piece_at(m.from_square)
            if s['p'] and pc.piece_type != P[s['p']]: continue
            if s['frm'] and m.from_square != chess.parse_square(s['frm']): continue
            if strict and s['cap'] != b.is_capture(m): continue
            if m.promotion and m.promotion != (P[s['promo']] if s['promo'] else chess.QUEEN): continue
            if b.is_castling(m): continue
            out.append(m)
        if out: break
    return out

def find_runs(text):
    items = []
    for m in MOVE.finditer(text):
        sp = spec_of(m)
        if sp: items.append(('m', m.start(), m.end(), sp))
    for m in NUMP.finditer(text): items.append(('n', m.start(), m.end(), int(m.group(1) or m.group(2))))
    for m in ELL.finditer(text): items.append(('e', m.start(), m.end(), None))
    items.sort(key=lambda x: (x[1], 0 if x[0] == 'n' else 1))
    runs = []; cur = None; last_end = -1; want = None
    for kind, s, e, v in items:
        gap = text[last_end:s] if last_end >= 0 else ''
        joined = last_end >= 0 and re.fullmatch(r"[\s,;:]*", gap or '') is not None
        if kind == 'n':
            if cur and joined and want and v == want[0] and want[1] == 'w': last_end = e; continue
            cur = {'num': v, 'side': 'w', 'moves': [], 'pend': True}; runs.append(cur); last_end = e; want = (v, 'w'); continue
        if kind == 'e':
            if cur and cur.get('pend') and not cur['moves']: cur['side'] = 'b'; want = (cur['num'], 'b')
            last_end = e; continue
        if cur is not None and joined:
            cur['moves'].append((v, s, e)); cur['pend'] = False
            n, sd = want; want = (n, 'b') if sd == 'w' else (n + 1, 'w'); last_end = e; continue
        cur = {'num': None, 'side': None, 'moves': [(v, s, e)], 'pend': False}; runs.append(cur); last_end = e; want = (0, 'x')
    return [r for r in runs if r['moves']]

def ascii_diagram(text):
    """Ed Lasker's text diagrams: rows like '8 |    | #K |    | ^Kt|...' (# black, ^ white)."""
    rows = {}
    for line in text.split('\n'):
        m = re.match(r"\s*([1-8])\s*\|(.*)", line)
        if not m: continue
        cells = m.group(2).split('|')[:8]
        if len(cells) < 8: return None
        rows[int(m.group(1))] = cells
    if len(rows) != 8: return None
    rows = {r: [c for c in cells] for r, cells in rows.items()}
    b = chess.Board(None)
    for r, cells in rows.items():
        for f, c in enumerate(cells):
            c = c.strip()
            if not c: continue
            mm = re.fullmatch(r"([#^])\s?(Kt|[KQRBP])", c)
            if not mm: return None
            b.set_piece_at(chess.square(f, r - 1), chess.Piece(P[mm.group(2)], mm.group(1) == '^'))
    for color in (True, False):  # typo repair: a second king on a knight's file is a knight
        ks = list(b.pieces(chess.KING, color))
        if len(ks) > 1:
            for sq in ks:
                if chess.square_file(sq) in (1, 6) and len(b.pieces(chess.KING, color)) > 1: b.set_piece_at(sq, chess.Piece(chess.KNIGHT, color))
    return b
