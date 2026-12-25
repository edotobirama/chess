"""Gives a plain note ("Develop the bishop.", "The queen comes to d2.", "Gain space.") the reason behind the move:
what it prepares in the moves that really follow in the lesson, what the piece now looks at, what it stops.
Every reason is checked on the board, so nothing is claimed that is not there. Notes written by hand are left alone.
Used by course-builder/emit_courses.py; try one lesson: python3 enrich.py <lesson id>"""
import os, re, sys, json, chess
H = os.path.dirname(os.path.abspath(__file__))
_s = open(H + '/autonote.py').read(); _s = _s[_s.index('def sqn(s)'):_s.index("PREF = set()")]
NAME = {1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king'}
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 100}
G = {'chess': chess, 'NAME': NAME, 'VAL': VAL, 'ME': chess.WHITE, 'OPP': 'Black'}
exec(_s, G)
sqn = chess.square_name; F = chess.square_file; R = chess.square_rank
SQ = r'[a-h][1-8]'
PLAIN = re.compile(rf"^(?:(?:White |Black )?[Dd]evelops?(?: the (?:knight|bishop))?|The (?:knight|bishop|queen|king) comes to {SQ}|(?:White|Black)'s (?:knight|bishop|queen|king) comes to {SQ}|"
    rf"(?:The|White's|Black's) rook comes to the [a-h]-file|(?:Gain|White gains|Black gains) space|(?:Take|White takes|Black takes) space in the centre|"
    rf"(?:Stop|White stops|Black stops) (?:\.\.\.)?[BN]{SQ} and (?:\.\.\.)?[BN]{SQ}|(?:The|White's|Black's) (?:knight|bishop|queen|rook) steps (?:back|away)|(?:Protect|White protects|Black protects) the {SQ}-pawn)\.$")
def flip(b):
    a = b.copy(stack=False); a.turn = not a.turn; a.ep_square = None; return a
def dots(san, col): return ('' if col else '...') + san.rstrip('+#')
def castled(k, col): return k is not None and R(k) == (0 if col else 7) and F(k) in (0, 1, 2, 6, 7)
def light(s): return (F(s) + R(s)) % 2 == 1
def attacked(b, s, col):
    """a piece of col on s that has to move: hit by something cheaper or equal, or hit and not protected"""
    p = b.piece_at(s); A = b.attackers(not col, s)
    return bool(A) and (not b.attackers(col, s) or any(VAL[b.piece_at(x).piece_type] < VAL[p.piece_type] or (VAL[b.piece_at(x).piece_type] == VAL[p.piece_type] and b.piece_at(x).piece_type != p.piece_type) for x in A))
def passed(b, s, col):
    f, r = F(s), R(s)
    for x in b.pieces(chess.PAWN, not col):
        if abs(F(x) - f) <= 1 and (R(x) > r if col else R(x) < r): return False
    return True
def chased(b, s, col):
    """can an enemy pawn ever attack this square?"""
    for x in b.pieces(chess.PAWN, not col):
        if abs(F(x) - F(s)) == 1 and (R(x) > R(s) if col else R(x) < R(s)): return True
    return False
def reason(b, mv, fut, mine):
    """(base sentence or None, joined clause or None); fut: the own moves that follow in the lesson, as (board before, move)"""
    col = b.turn; a = b.copy(stack=False); a.push(mv); p = b.piece_at(mv.from_square); pt = p.piece_type; s = mv.to_square; fr = mv.from_square
    ek, ok = a.king(not col), a.king(col); ME_ = 'White' if col else 'Black'; EN = 'Black' if col else 'White'
    whose = f"{EN}'s" if mine else 'your'; own = 'your' if mine else 'the'; rel = lambda x: R(x) if col else 7 - R(x)
    def vb(imp, third): return (imp, third)
    af = flip(a) if not a.is_check() else None
    quiet_fut = []
    for j, (bj, mj) in enumerate(fut[:2]): quiet_fut.append((bj, mj))
    # 1. what the next own moves make of it
    prep = way = None
    for j, (bj, mj) in enumerate(quiet_fut):
        if bj.is_check(): break
        q = bj.piece_at(mj.from_square)
        if mj.from_square == s and q and q.piece_type == pt:
            if j == 0 and pt in (chess.KNIGHT, chess.BISHOP, chess.QUEEN, chess.ROOK) and not bj.is_capture(mj) and mj.to_square != fr and not attacked(bj, s, col) and not (pt == chess.QUEEN and bj.gives_check(mj)):
                way = dots(bj.san(mj), col)
            if pt == chess.PAWN and j == 0 and not bj.is_capture(mj): way = dots(bj.san(mj), col)
            break
        if af is None: continue
        cas = bj.is_castling(mj)
        if cas:
            if fr in chess.SquareSet(chess.between(mj.from_square, chess.H1 if F(mj.to_square) == 6 else chess.A1) if col else chess.between(mj.from_square, chess.H8 if F(mj.to_square) == 6 else chess.A8)):
                prep = prep or vb('prepare to castle' + ('' if F(mj.to_square) == 6 else ' queenside'), 'prepares to castle' + ('' if F(mj.to_square) == 6 else ' queenside')); continue
            continue
        try: legal_now = mj in af.legal_moves
        except Exception: legal_now = False
        if not legal_now: continue
        bf = b.copy(stack=False); bf.ep_square = None
        before = mj in bf.pseudo_legal_moves
        san = dots(af.san(mj), col); T = mj.to_square
        if not before and b.piece_at(mj.from_square) == q:
            if q.piece_type == chess.ROOK or q.piece_type == chess.KING or (pt != chess.PAWN): prep = prep or vb(f'make room for {san}', f'makes room for {san}')
            else: prep = prep or vb(f'prepare {san}', f'prepares {san}')
        elif s in a.attackers(col, T) and fr not in b.attackers(col, T) and a.attackers(not col, T) and T != s:
            prep = prep or vb(f'prepare {san}', f'prepares {san}')
    att = a.attacks(s); batt = b.attacks(fr)
    nextk = [x for x in att if ek is not None and castled(ek, not col) and chess.square_distance(x, ek) == 1 and a.piece_at(x) and a.piece_at(x).piece_type == chess.PAWN and a.piece_at(x).color != col and x not in batt]
    if pt in (chess.KNIGHT, chess.BISHOP) and rel(fr) == 0: base = vb(f'Develop the {NAME[pt]}', f'{ME_} develops the {NAME[pt]}')
    elif pt != chess.PAWN: base = vb(f'The {NAME[pt]} comes to {sqn(s)}', f"{ME_}'s {NAME[pt]} comes to {sqn(s)}")
    else: base = None
    third = pt != chess.PAWN and not (pt in (chess.KNIGHT, chess.BISHOP) and rel(fr) == 0)
    was = attacked(b, fr, col) and pt != chess.PAWN
    if was:
        back = rel(s) < rel(fr)
        base = vb(f"The {NAME[pt]} steps {'back' if back else 'away'}", f"{ME_}'s {NAME[pt]} steps {'back' if back else 'away'}"); third = True
    def join(cl):
        t = base[0] if mine else base[1]
        return t + ' and ' + (cl[1] if (third or not mine) else cl[0]) + '.'
    # protecting something that is attacked (the old rule), now with the piece's own trouble named first
    guard = None
    for x, q in a.piece_map().items():
        if q.color != col or x == s or q.piece_type == chess.KING or pt == chess.KING and not was: continue
        if s in a.attackers(col, x) and len(a.attackers(col, x)) > len(b.attackers(col, x)) and a.attackers(not col, x) and x != fr:
            if guard is None or VAL[q.piece_type] > VAL[a.piece_at(guard).piece_type]: guard = x
    if pt != chess.PAWN:
        if was and guard is not None: return join(vb(f'protect the {G["pn"](a, guard)}', f'protects the {G["pn"](a, guard)}'))
        if pt == chess.ROOK:
            f = F(s); fl = chess.FILE_NAMES[f]; mypawns = [x for x in a.pieces(chess.PAWN, col) if F(x) == f]; ep = [x for x in a.pieces(chess.PAWN, not col) if F(x) == f]
            B0 = f'The rook' if mine else f"{ME_}'s rook"
            if was: return join(prep) if prep else None
            if rel(s) == 6 and rel(fr) != 6: return f'{B0} reaches the {"seventh" if col else "seventh"} rank, behind {whose} pawns.' if any(rel(x) >= 6 for x in a.pieces(chess.PAWN, not col)) else f'{B0} reaches the seventh rank.'
            if F(fr) == f: return join(prep) if prep else None
            pair = [x for x in a.pieces(chess.ROOK, col) if x != s and F(x) == f and not (chess.SquareSet(chess.between(x, s)) & a.occupied)]
            if not mypawns and not ep:
                return f"{B0} takes the open {fl}-file" + (' with the other rook' if pair else '') + ('.' if not prep else f' and {prep[1]}.')
            if pair: return f"{B0} doubles on the {fl}-file behind the other rook." if rel(s) < rel(pair[0]) else f"{B0} doubles on the {fl}-file."
            if not mypawns:
                hit = [x for x in ep if x in att]
                if hit: return f"{B0} takes the half-open {fl}-file and presses on the {sqn(hit[0])}-pawn."
                return f"{B0} takes the half-open {fl}-file."
            big = [x for x in a.pieces(chess.QUEEN, not col) if F(x) == f] or ([ek] if ek is not None and F(ek) == f and not castled(ek, not col) else [])
            ah = [x for x in mypawns if rel(x) > rel(s)]
            if prep: return join(prep)
            if big: return f"{B0} comes to the {fl}-file, opposite {whose} {NAME[a.piece_at(big[0]).piece_type]}."
            if ah and rel(s) < 2 and x_ray_free(a, s, min(ah, key=rel)): return f"{B0} stands behind the {sqn(min(ah, key=rel))}-pawn."
            return None
        if pt == chess.KING:
            if was: return None
            few = not a.pieces(chess.QUEEN, True) and not a.pieces(chess.QUEEN, False) and sum(VAL[q.piece_type] for q in a.piece_map().values() if q.piece_type not in (1, 6)) <= 16
            pinned = [x for x in b.pieces(chess.PAWN, col) | b.pieces(chess.KNIGHT, col) | b.pieces(chess.BISHOP, col) | b.pieces(chess.ROOK, col) | b.pieces(chess.QUEEN, col) if b.is_pinned(col, x) and not a.is_pinned(col, x)]
            K = 'The king' if mine else f"{ME_}'s king"
            if pinned: return f"{K} steps out of the pin: the {G['pn'](a, pinned[0])} is free to move." 
            heavy = [x for x in a.pieces(chess.ROOK, not col) | a.pieces(chess.QUEEN, not col) if F(x) == F(fr) and F(s) != F(fr)]
            if prep: return join(prep)
            if heavy and not few: return f"{K} steps off the {chess.FILE_NAMES[F(fr)]}-file, away from {whose} {NAME[a.piece_at(heavy[0]).piece_type]}."
            if few:
                cen = lambda x: min(chess.square_distance(x, c) for c in (chess.D4, chess.E4, chess.D5, chess.E5))
                if cen(s) < cen(fr): return f"{K} walks towards the centre: in the endgame it is a strong piece."
                if rel(s) > rel(fr) and rel(s) >= 3: return f"{K} walks forward: in the endgame it is a strong piece."
                return None
            if castled(fr, col) and F(s) in (0, 7) and F(fr) in (1, 6):
                r_ = [x for x in chess.SquareSet(chess.BB_DIAG_ATTACKS[fr][0] if hasattr(chess, 'BB_DIAG_ATTACKS') else 0)]
                for x in a.pieces(chess.BISHOP, not col) | a.pieces(chess.QUEEN, not col):
                    if x in r_ and abs(F(x) - F(fr)) == abs(R(x) - R(fr)): return f"{K} steps into the corner, off the diagonal of {whose} {NAME[a.piece_at(x).piece_type]}."
                return f"{K} steps into the corner."
            return None
        if was: return join(prep) if prep else None
        if pt == chess.KNIGHT:
            N = base[0] if mine else base[1]
            if rel(s) in (3, 4, 5) and F(s) in (2, 3, 4, 5) and not chased(a, s, col) and a.attackers(col, s): return (f'The knight' if mine else f"{ME_}'s knight") + f" reaches {sqn(s)}, where no {EN.lower()} pawn can chase it away."
            if way: return join(vb(f'plan {way}', f'plans {way}'))
            if prep: return join(prep)
            if s in (chess.D4, chess.E4, chess.D5, chess.E5) and not a.attackers(not col, s): return (f'The knight' if mine else f"{ME_}'s knight") + ' goes to the centre.'
            if ek is not None and castled(ek, not col) and rel(s) >= 3 and chess.square_distance(s, ek) <= 3 and chess.square_distance(s, ek) < chess.square_distance(fr, ek): return N + f", closer to {whose} king."
            gain = [x for x in att if x in (chess.D4, chess.E4, chess.D5, chess.E5) and x not in batt]
            if rel(fr) == 0 and gain: return N + ' and ' + ('control ' if mine and not third else 'controls ') + G['lst']([sqn(x) for x in sorted(gain, key=lambda x: -rel(x))][:2]) + '.'
            return None
        if pt == chess.BISHOP:
            N = base[0] if mine else base[1]
            if prep and 'castle' in prep[0]: return join(prep)
            if nextk: return join(vb(f"point it at {sqn(nextk[0])}, next to {whose} king" if not third else '', f"points it at {sqn(nextk[0])}, next to {whose} king" if not third else f"points at {sqn(nextk[0])}, next to {whose} king"))
            if s in (chess.B2, chess.G2, chess.B7, chess.G7) and rel(s) == 1: return N + (' on the long diagonal.' if not third else ', on the long diagonal.')
            if way: return join(vb(f'plan {way}', f'plans {way}'))
            if prep: return join(prep)
            qd = [x for x in a.pieces(chess.QUEEN, col) if x in att and F(x) != F(s) and R(x) != R(s)]
            if qd and rel(s) > rel(qd[0]) and rel(s) >= 3: return N + ', with the queen behind it.'
            cen = [x for x in att if x in (chess.D4, chess.E4, chess.D5, chess.E5) and x not in batt]
            if rel(fr) == 0 and cen: return N + ' and ' + ('control ' if mine and not third else 'controls ') + sqn(max(cen, key=rel)) + '.'
            return None
        if pt == chess.QUEEN:
            N = base[0] if mine else base[1]
            if prep: return join(prep)
            if way: return join(vb(f'plan {way}', f'plans {way}'))
            back = 0 if col else 7
            def conn(bd):
                r = [x for x in bd.pieces(chess.ROOK, col) if R(x) == back]
                return len(r) == 2 and not (chess.SquareSet(chess.between(r[0], r[1])) & bd.occupied)
            if conn(a) and not conn(b): return join(vb('connect the rooks', 'connects the rooks'))
            for t, nm in ((chess.BISHOP, 'bishop'), (chess.ROOK, 'rook')):
                for x in a.pieces(t, col):
                    if x in att and x not in batt and ((F(x) != F(s) and R(x) != R(s)) if t == chess.BISHOP else F(x) == F(s)) and rel(x) > 0 | (t == chess.ROOK):
                        return N + f" and lines up with the {sqn(x)}-{nm}."
            return None
        return None
    # pawns
    f = F(s); fl = chess.FILE_NAMES[f]; P = lambda i, t: (i if mine else f'{ME_} {t}') + '.'
    if guard is not None: return None
    new = [x for x in att if not any(y != s and x in a.attacks(y) for y in a.pieces(chess.PAWN, col))]
    if passed(a, s, col) and rel(s) >= 3 and passed(b, fr, col): return P('Push the passed pawn', 'pushes the passed pawn')
    step1 = abs(R(s) - R(fr)) == 1
    wing = 'kingside' if f >= 5 else 'queenside'
    if rel(s) >= 3 and f in (5, 6, 7) and ek is not None and F(ek) >= 5 and castled(ek, not col) and not (ok is not None and castled(ok, col) and F(ok) >= 5): return P(f"Push the pawn towards {whose} king", f"pushes the pawn towards {whose} king")
    if rel(s) >= 3 and f in (0, 1, 2) and ek is not None and castled(ek, not col) and F(ek) <= 2 and not (ok is not None and castled(ok, col) and F(ok) <= 2): return P(f"Push the pawn towards {whose} king", f"pushes the pawn towards {whose} king")
    if prep: return P(prep[0][0].upper() + prep[0][1:], prep[1])
    # an enemy pawn, bishop or knight that would like to come to a square this pawn now watches
    stop = [x for x in new if not a.piece_at(x) and any(F(y) == F(x) and (y - x) * (1 if col else -1) in (8, 16) and (abs(y - x) == 8 or rel(y) == 6 and not a.piece_at((x + y) // 2)) for y in a.pieces(chess.PAWN, not col)) and rel(x) >= 3]
    if stop and f in (0, 1, 6, 7) and rel(s) == 3 and not step1 or stop and step1 and rel(s) == 3 and f in (0, 1, 6, 7): 
        x = stop[0]; d = dots(sqn(x), not col); return P(f"Make {d} harder for {EN}" if mine else '', f"makes {d} harder")
    vis = []
    for x in new:
        if a.piece_at(x): continue
        B = [y for y in a.pieces(chess.BISHOP, not col) if x in a.attacks(y)]; K_ = [y for y in a.pieces(chess.KNIGHT, not col) if x in a.attacks(y)]
        if B: vis.append((x, 'B'))
        if K_: vis.append((x, 'N'))
    if vis and rel(s) == 2:
        names = G['lst']([dots(k + sqn(x), not col) for x, k in vis][:2]); return P(f'Stop {names}', f'stops {names}')
    if way and rel(s) >= 2: return P(f"Start the {fl}-pawn: {way} is next", f"starts the {fl}-pawn: {way} is next") if rel(s) == 2 or rel(fr) == 1 else P(f"Push the {fl}-pawn on: {way} is next", f"pushes the {fl}-pawn on: {way} is next")
    if rel(s) == 2:
        if ok is not None and castled(ok, col) and chess.square_distance(fr, ok) == 1:
            hole = fr
            if not a.piece_at(hole) and not a.attackers(not col, hole) and rel(ok) == 0:
                return P(f"Give your king a free square on {sqn(hole)}", f"gives the king a free square on {sqn(hole)}")
        if f in (0, 7):
            x = next(iter(att), None)
            if x is not None:
                k = [n for n, t in (('bishop', chess.BISHOP), ('knight', chess.KNIGHT)) if any(t == chess.KNIGHT or light(y) == light(x) for y in a.pieces(t, not col))]
                if k: return P(f"Keep {whose} {' and '.join(k) if len(k) < 2 else 'pieces'} out of {sqn(x)}", f"keeps {whose} {k[0] if len(k) < 2 else 'pieces'} out of {sqn(x)}")
            return P('Play a quiet, useful move', 'plays a quiet, useful move')
        if new and f in (2, 3, 4, 5):
            c4 = [x for x in new if x in (chess.D4, chess.E4, chess.D5, chess.E5)] or new
            return P(f"Take control of {sqn(c4[0])}", f"takes control of {sqn(c4[0])}")
        if f in (1, 6): return P(f"Put the pawn on {sqn(s)}", f"puts the pawn on {sqn(s)}") if not new else P(f"Take control of {G['lst']([sqn(x) for x in new])}", f"takes control of {G['lst']([sqn(x) for x in new])}")
        return None
    if f in (0, 1, 6, 7) and rel(s) >= 3: return P(f'Gain space on the {wing}', f'gains space on the {wing}')
    if f in (2, 3, 4, 5) and rel(s) >= 4: return P(f'Push on to {sqn(s)} and gain space', f'pushes on to {sqn(s)} and gains space')
    return None
def x_ray_free(a, s, x): return not (chess.SquareSet(chess.between(s, x)) & a.occupied)
def better(b, mv, prev, pcap, fut, me, text):
    """the improved note, or the text itself"""
    if not text: return text
    m = re.match(r'^[^.!?]*(?:\.\.\.[^.!?]*)*[.!?](?=\s|$)', text); first = m.group(0) if m else text; rest = text[len(first):]
    if not PLAIN.match(first): return text
    G['ME'] = me; G['OPP'] = 'Black' if me else 'White'; mine = b.turn == me
    if b.is_capture(mv) or b.is_check() or b.is_castling(mv) or b.gives_check(mv) or mv.promotion: return text
    t = first
    fresh = G['note'](b, mv, prev, pcap)
    protect = 'protect' in first.lower()
    if not PLAIN.match(fresh):   # the plain rules already know more than the old text says
        if protect or re.match(r"^(?:(?:White |Black )?[Dd]evelops?\.)$", first) or re.search('comes to|stops? |space|steps', first, re.I): t = fresh
    if t is first or PLAIN.match(t):
        if protect and not attacked(b, mv.from_square, b.turn): return text
        r = reason(b, mv, fut, mine)
        if r: t = r
        elif not protect and PLAIN.match(fresh): t = fresh if not re.match(r'^(?:Stop|White stops|Black stops) ', fresh) else t
    return t + rest
def line(moves, whys, me, start=0):
    b = chess.Board(); B = []; M = []
    for s in moves: mv = b.parse_san(s); B.append(b.copy(stack=False)); M.append(mv); b.push(mv)
    out = []
    for i, w in enumerate(whys):
        fut = [(B[j], M[j]) for j in range(i + 2, min(len(M), i + 7), 2)]
        prev = M[i - 1] if i else None
        out.append(better(B[i], M[i], prev, bool(i and B[i - 1].is_capture(M[i - 1])), fut, me, w) if w else w)
    return out, B, M
def lesson(l, me):
    """all notes of a lesson, side lines included; returns how many changed"""
    n = 0; new, B, M = line(l['moves'], l['why'], me); n += sum(x != y for x, y in zip(new, l['why'])); l['why'] = new
    for k, L in (l.get('alts') or {}).items():
        i = int(k)
        for a in L or []:
            if len(a) < 3 or not a[2] or i >= len(B): continue
            try:
                b = B[i].copy(stack=False); m1 = b.parse_san(a[0]); c1 = b.is_capture(m1); b.push(m1); m2 = b.parse_san(a[1]); fut = []; bb = b.copy(stack=False); bb.push(m2)
                for j, s in enumerate(a[4] if len(a) > 4 and a[4] else []):
                    mm = bb.parse_san(s)
                    if j % 2: fut.append((bb.copy(stack=False), mm))
                    bb.push(mm)
                t = better(b, m2, m1, c1, fut, me, a[2])
            except ValueError: continue
            if t != a[2]: a[2] = t; n += 1
    return n
if __name__ == '__main__':
    C = json.load(open(os.environ.get('CHECKED', H + '/../course-builder/courses.checked.json')))
    for c in C:
        for l in c['lines']:
            if l['id'] in sys.argv[1:]:
                new, B, M = line(l['moves'], l['why'], c['side'] == 'w'); print('\n#', l['name'], c['side'])
                for i, (m, o, w) in enumerate(zip(l['moves'], l['why'], new)): print(f"{i // 2 + 1}{'.' if i % 2 == 0 else '...'}{m:6} {'*' if o != w else ' '} {w or ''}" + (f'      [was: {o}]' if o != w else ''))
