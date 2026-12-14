"""Descriptive chess notation (P-K4, Kt x B ch, Castles) -> python-chess moves."""
import re, chess

PIECES = {'K': chess.KING, 'Q': chess.QUEEN, 'R': chess.ROOK, 'B': chess.BISHOP, 'Kt': chess.KNIGHT, 'N': chess.KNIGHT, 'P': chess.PAWN}
FILEMAP = {'QR': [0], 'QKt': [1], 'QB': [2], 'Q': [3], 'K': [4], 'KB': [5], 'KKt': [6], 'KR': [7],
           'R': [0, 7], 'Kt': [1, 6], 'B': [2, 5]}
TOK = re.compile(r'\.{3,}|…|\d+\.\.\.|\d+\.|\d+|Kt|e\.\s?p\.|Castles|O|[KQRBPN]|×|[xX](?=\s)|(?<=[KQRBPt])x(?=[KQRBP])|-|—|–|ch\b|mate\b|dis\b|[!?]+|[,;:()=]|[A-Za-z]+|\S')

def tokenize(text):
    text = text.replace('\xa0', ' ').replace('&nbsp;', ' ')
    return [m.group(0) for m in TOK.finditer(text)]

def parse_move_tokens(toks, i):
    """Parse one descriptive move starting at toks[i]. Returns (spec, next_i) or None."""
    n = len(toks)
    if i >= n: return None
    if toks[i] == 'Castles' or (toks[i] == 'O' and i + 2 < n and toks[i + 1] in '-–' and toks[i + 2] == 'O'):
        j = i + 1; side = None
        if toks[i] == 'O':
            j = i + 3
            if j + 1 < n and toks[j] in '-–' and toks[j + 1] == 'O': side = 'Q'; j += 2
            else: side = 'K'
        else:
            # Castles (Q R) / Castles Q R
            if j < n and toks[j] == '(' and j + 3 < n and toks[j + 1] in ('Q', 'K') and toks[j + 2] == 'R' and toks[j + 3] == ')': side = toks[j + 1]; j += 4
            elif j + 1 < n and toks[j] in ('Q', 'K') and toks[j + 1] == 'R': side = toks[j]; j += 2
        j = skip_suffix(toks, j)
        return ({'castle': side}, j)
    j = i; spec = []
    while j < n and toks[j] in ('K', 'Q', 'R', 'B', 'Kt', 'P', 'N') and len(spec) < 4: spec.append(toks[j]); j += 1
    if not spec: return None
    disamb = None
    if j < n and toks[j] == '(':
        k = j + 1; d = []
        while k < n and toks[k] != ')' and k - j < 6: d.append(toks[k]); k += 1
        if k < n and toks[k] == ')' and d and re.fullmatch(r'\d', d[-1] or ''): disamb = d; j = k + 1
    if j >= n or toks[j] not in ('-', '–', '×', 'x', 'X'): return None
    cap = toks[j] in ('×', 'x', 'X'); j += 1
    tgt = []
    while j < n and toks[j] in ('K', 'Q', 'R', 'B', 'Kt', 'P', 'N') and len(tgt) < 4: tgt.append(toks[j]); j += 1
    if cap and len(tgt) > 1:
        def valid(t):
            if len(t) == 1: return True
            if t[-1] == 'P': return ''.join(t[:-1]) in FILEMAP and all(x in ('K', 'Q', 'R', 'B', 'Kt') for x in t[:-1])
            return len(t) == 2 and t[0] in ('K', 'Q') and t[1] in ('R', 'B', 'Kt')
        k = len(tgt)
        while k > 1 and not valid(tgt[:k]): k -= 1
        j -= len(tgt) - k; tgt = tgt[:k]
        # a longer target that leaves a dangling '×'/'-' really belongs to the next move
        while len(tgt) > 1 and j < n and toks[j] in ('×', 'x', 'X', '-', '–'):
            k = len(tgt) - 1
            while k > 1 and not valid(tgt[:k]): k -= 1
            j -= len(tgt) - k; tgt = tgt[:k]
    sq_rank = None
    if j < n and (re.fullmatch(r'[1-8]', toks[j]) or (not cap and re.fullmatch(r'[1-8]\.', toks[j]))): sq_rank = int(toks[j][0]); j += 1
    if not cap and sq_rank is None: return None
    if cap and not tgt: return None
    promo = None
    if j + 2 < n and toks[j] == '(' and toks[j + 1] in ('Q', 'R', 'B', 'Kt', 'N') and toks[j + 2] == ')': promo = toks[j + 1]; j += 3
    elif j + 1 < n and toks[j] == '=' and toks[j + 1] in ('Q', 'R', 'B', 'Kt', 'N'): promo = toks[j + 1]; j += 2
    ep = False
    if j < n and toks[j].startswith('e.'): ep = True; j += 1
    j = skip_suffix(toks, j)
    return ({'spec': spec, 'cap': cap, 'tgt': tgt, 'rank': sq_rank, 'promo': promo, 'disamb': disamb, 'ep': ep}, j)

def skip_suffix(toks, j):
    n = len(toks)
    while j < n:
        t = toks[j]
        if t in ('ch', 'mate', 'dis') or re.fullmatch(r'[!?]+', t): j += 1; continue
        if t.startswith('e.'): j += 1; continue
        break
    return j

def files_for(tokens):
    key = ''.join(tokens)
    return FILEMAP.get(key)

def piece_filter(spec):
    """spec tokens -> (ptype, allowed files or None, side-qualifier files or None)"""
    *qual, p = spec
    ptype = PIECES[p]
    if not qual: return ptype, None
    if ptype == chess.PAWN:
        return ptype, files_for(qual) or None
    # K Kt / Q R / K B etc: side qualifier
    q = qual[0]
    return ptype, ([4, 5, 6, 7] if q == 'K' else [0, 1, 2, 3])

def rel_rank(rank, color):
    return rank - 1 if color == chess.WHITE else 8 - rank

def candidates(board, mv):
    color = board.turn
    out = []
    if 'castle' in mv:
        for m in board.legal_moves:
            if board.is_castling(m):
                ks = board.is_kingside_castling(m)
                if mv['castle'] is None or (mv['castle'] == 'K') == ks: out.append(m)
        if mv['castle'] is None and len(out) == 2: out = [m for m in out if board.is_kingside_castling(m)]
        return out
    ptype, pfiles = piece_filter(mv['spec'])
    for m in board.legal_moves:
        pc = board.piece_at(m.from_square)
        if pc.piece_type != ptype: continue
        if board.is_castling(m): continue
        if pfiles is not None and chess.square_file(m.from_square) not in pfiles: continue
        iscap = board.is_capture(m)
        if mv['cap'] != iscap: continue
        if mv['cap']:
            if board.is_en_passant(m):
                capsq = chess.square(chess.square_file(m.to_square), chess.square_rank(m.from_square)); cpt = chess.PAWN
            else:
                capsq = m.to_square; cpt = board.piece_at(m.to_square).piece_type
            tptype, tfiles = piece_filter(mv['tgt']) if mv['tgt'][-1] in PIECES else (None, None)
            if tptype is not None:
                if cpt != tptype: continue
                if tfiles is not None and chess.square_file(capsq) not in tfiles: continue
            if mv['rank'] is not None:
                if chess.square_rank(m.to_square) != rel_rank(mv['rank'], color): continue
        else:
            f = files_for(mv['tgt']) if mv['tgt'] else list(range(8))
            if f is None: continue
            if chess.square_file(m.to_square) not in f: continue
            if chess.square_rank(m.to_square) != rel_rank(mv['rank'], color): continue
        if m.promotion:
            want = PIECES[mv['promo']] if mv['promo'] else chess.QUEEN
            if m.promotion != want: continue
        out.append(m)
    if len(out) > 1 and mv.get('disamb'):
        d = mv['disamb']; f = files_for(d[:-1]) if len(d) > 1 else None
        r = int(d[-1])
        out2 = [m for m in out if chess.square_rank(m.from_square) == rel_rank(r, color) and (f is None or chess.square_file(m.from_square) in f)]
        if out2: out = out2
    if len(out) > 1 and mv.get('spec') and len(mv['spec']) == 1 and ptype != chess.PAWN:
        pass
    return out

_cand_strict = candidates
def candidates(board, mv):
    c = _cand_strict(board, mv)
    if not c and 'spec' in mv and len(mv['spec']) > 1 and mv['spec'][-1] != 'P':
        c = _cand_strict(board, dict(mv, spec=mv['spec'][-1:]))
    if not c and mv.get('cap') and mv.get('tgt') and len(mv['tgt']) > 1 and mv['tgt'][-1] != 'P':
        c = _cand_strict(board, dict(mv, tgt=mv['tgt'][-1:]))
    return c

def to_move(board, mv):
    c = candidates(board, mv)
    return c
