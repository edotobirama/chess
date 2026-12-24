"""Detectors for strategic themes: given the position before a master's move, does the move show the theme, and what are
the facts to say about it? Each returns a plain, checked sentence (built from the position), or None."""
import chess
W, B = chess.WHITE, chess.BLACK
P, N, BI, R, Q, K = range(1, 7)
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
NAME = {1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king'}
sn = chess.square_name; fl = chess.square_file; rk = chess.square_rank
def rr(s, c): return rk(s) if c else 7 - rk(s)          # rank seen from side c, 0-7
def pawns(b, c): return list(b.pieces(P, c))
def files(b, c): return {fl(s) for s in b.pieces(P, c)}
def open_file(b, f): return not any(fl(s) == f for s in pawns(b, W) + pawns(b, B))
def half_open(b, f, c): return not any(fl(s) == f for s in pawns(b, c)) and any(fl(s) == f for s in pawns(b, not c))
def chased(b, s, c):
    """can an enemy pawn ever attack square s (side c stands there)?"""
    return any(abs(fl(p) - fl(s)) == 1 and (rk(p) > rk(s) if c else rk(p) < rk(s)) for p in pawns(b, not c))
def passed(b, s, c):
    return not any(abs(fl(p) - fl(s)) <= 1 and (rk(p) > rk(s) if c else rk(p) < rk(s)) for p in pawns(b, not c)) and \
        not any(fl(p) == fl(s) and (rk(p) > rk(s) if c else rk(p) < rk(s)) for p in pawns(b, c))
def isolated(b, s, c): return not any(abs(fl(p) - fl(s)) == 1 for p in pawns(b, c))
def backward(b, s, c):
    if not half_open(b, fl(s), not c): return False
    if any(abs(fl(p) - fl(s)) == 1 and (rk(p) <= rk(s) if c else rk(p) >= rk(s)) for p in pawns(b, c)): return False
    st = s + (8 if c else -8)
    return any(b.piece_at(x) and b.piece_at(x).piece_type == P for x in b.attackers(not c, st))
def support(b, s, c): return [x for x in b.attackers(c, s) if b.piece_at(x).piece_type == P]
def mat(b, c): return sum(VAL[p.piece_type] * (1 if p.color == c else -1) for p in b.piece_map().values())
def npm(b): return sum(VAL[p.piece_type] for p in b.piece_map().values() if p.piece_type not in (P, K))
def cnt(b, t, c): return len(b.pieces(t, c))
def light(s): return (fl(s) + rk(s)) % 2 == 1
def bcol(b, c):
    x = list(b.pieces(BI, c)); return light(x[0]) if len(x) == 1 else None
def badness(b, s, c):
    """own pawns fixed on the bishop's colour, centre files count double"""
    return sum((2 if fl(p) in (2, 3, 4, 5) else 1) for p in pawns(b, c) if light(p) == light(s))
def wing(s): return 'q' if fl(s) <= 2 else 'k' if fl(s) >= 5 else 'c'
def safe(a, s, c):
    """the piece just moved to s cannot simply be taken for less"""
    v = VAL[a.piece_at(s).piece_type]; at = [VAL[a.piece_at(x).piece_type] or 99 for x in a.attackers(not c, s)]
    return not at or (min(at) >= v and bool(a.attackers(c, s))) or (min(at) == 99 and bool(a.attackers(c, s)))
FN = 'abcdefgh'
def D(name):
    def deco(f): DET[name] = f; return f
    return deco
DET = {}
@D('st_outpost')
def outpost(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != N or b.is_capture(m) or not 3 <= rr(t, c) <= 5 or not 1 <= fl(t) <= 6 or chased(a, t, c): return
    s = support(a, t, c)
    if not s or a.is_check(): return
    return f"The knight lands on {sn(t)}. No enemy pawn can ever chase it from there, and your {sn(s[0])}-pawn protects it."
@D('st_seventh')
def seventh(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != R or a.is_check() or not safe(a, t, c): return
    if rr(t, c) == 6 and rr(m.from_square, c) != 6 and not b.is_capture(m):
        tg = [x for x in a.attacks(t) if a.piece_at(x) and a.piece_at(x).color != c and a.piece_at(x).piece_type == P and rr(x, c) == 6]
        if tg: return f"The rook reaches the seventh rank and attacks the {sn(tg[0])}-pawn from the side."
    if open_file(b, fl(t)) and not b.is_capture(m) and fl(t) != fl(m.from_square) and rr(t, c) == 0:
        if any(open_file(b, fl(x)) for x in b.pieces(R, c)): return
        return f"The {FN[fl(t)]}-file has no pawns on it, so it belongs to the first rook that takes it."
@D('st_minority')
def minority(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != P or b.is_capture(m) or fl(t) != 1 or rr(t, c) not in (3, 4): return
    mf, ef = files(b, c), files(b, not c)
    if {0, 1} <= mf and 2 not in mf and 3 in mf and {0, 1, 2} <= ef and 3 in ef and npm(b) > 20:
        return f"The minority attack: your two queenside pawns go at three. The goal is to leave a weak pawn on the c-file or the b-file."
@D('st_passed')
def push(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != P or b.is_capture(m) or not 4 <= rr(t, c) <= 6 or not passed(b, m.from_square, c) or npm(b) < 6: return
    left = 7 - rr(t, c)
    return f"The {FN[fl(t)]}-pawn is passed: no enemy pawn can stop it. Now it is only {left} step{'s' if left > 1 else ''} from queening, and the enemy pieces have to watch it."
@D('st_majority')
def major(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != P or npm(b) > 26: return
    if passed(a, t, c) and not passed(b, m.from_square, c) and 3 <= rr(t, c) <= 5:
        return f"Your pawn majority does its job: the {FN[fl(t)]}-pawn is now a passed pawn."
@D('st_bishop')
def badb(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != BI or a.is_check(): return
    if badness(b, m.from_square, c) < 5: return
    if b.is_capture(m):
        x = b.piece_at(t)
        if x and x.piece_type == BI and a.attackers(not c, t): return f"You trade your bad bishop. Many of your own pawns stand on {'light' if light(t) else 'dark'} squares and block it, so the enemy bishop is the better one."
    else:
        o = [x for x in a.attacks(t) if a.piece_at(x) and a.piece_at(x).color != c and a.piece_at(x).piece_type == BI]
        if o and a.attackers(c, t): return f"You offer to trade your bad bishop. Many of your own pawns stand on {'light' if light(t) else 'dark'} squares and block it, so this trade helps you."
@D('st_opposite')
def storm(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; mk, ek = b.king(c), b.king(not c)
    if p.piece_type != P or b.is_capture(m) or npm(b) < 40 or not cnt(b, Q, c) or not cnt(b, Q, not c): return
    if {wing(mk), wing(ek)} != {'q', 'k'} or rr(ek, not c) > 1 or rr(mk, c) > 1: return
    if abs(fl(t) - fl(ek)) <= 2 and wing(t) == wing(ek) and 3 <= rr(t, c) <= 5:
        return f"The kings stand on opposite sides, so your pawns are free to attack. The {FN[fl(t)]}-pawn runs at the enemy king to open lines."
@D('st_prophylaxis')
def prophy(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if b.is_capture(m) or a.is_check() or npm(b) < 26 or b.is_castling(m): return
    if p.piece_type == K and rr(t, c) <= 1 and rr(m.from_square, c) <= 1 and wing(t) != 'c':
        return f"A quiet king move. The king steps off the dangerous line before anything happens there, and nothing can be won with a check or a pin later."
    if p.piece_type == P and fl(t) in (0, 7) and rr(t, c) == 2 and cnt(b, Q, c):
        s = [x for x in a.attacks(t)]
        if s: return f"A small move that stops an enemy plan: {sn(s[0])} is no longer free for an enemy piece."
@D('st_trades')
def trades(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; md = mat(b, c)
    if md < 2 or p.piece_type != Q or a.is_check() or cnt(b, Q, not c) != 1: return
    if b.is_capture(m):
        x = b.piece_at(t)
        if x and x.piece_type == Q and a.attackers(not c, t) and not b.is_check(): return f"You are ahead in material, so trade queens: the fewer pieces are left, the more your extra material counts."
        return
    eq = list(b.pieces(Q, not c))[0]
    if eq in a.attacks(t) and a.attackers(c, t): return f"You are ahead in material, so offer a queen trade: the fewer pieces are left, the more your extra material counts."
@D('st_bishoppair')
def pair(b, m, a, c):
    p = b.piece_at(m.from_square); x = b.piece_at(m.to_square)
    if p.piece_type == N and x and x.piece_type == BI and cnt(b, BI, c) == 2 and cnt(b, BI, not c) == 2 and a.attackers(not c, m.to_square) and npm(b) > 26 and not b.is_check():
        return "Knight takes bishop: you keep both bishops and the enemy has only one left. The bishop pair grows stronger when the position opens."
@D('st_knightbishop')
def nvb(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; x = b.piece_at(t)
    if p.piece_type != BI or not x or x.piece_type != N or not a.attackers(not c, t): return
    if cnt(a, N, c) != 1 or cnt(a, BI, c) != 1 or cnt(a, N, not c) != 0 or cnt(a, BI, not c) != 1: return
    s = list(a.pieces(BI, not c))[0]
    if badness(a, s, not c) >= 5: return f"You give the bishop for the knight, and what is left is your knight against a bad bishop: the enemy pawns stand on the same colour as the {sn(s)}-bishop."
@D('st_breaks')
def brk(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != P or b.is_capture(m) or fl(t) not in (2, 3, 4, 5) or rr(t, c) not in (3, 4) or npm(b) < 26: return
    tg = [x for x in a.attacks(t) if a.piece_at(x) and a.piece_at(x).color != c and a.piece_at(x).piece_type == P]
    if tg and passed(b, m.from_square, c) is False: return f"The pawn break: the {FN[fl(t)]}-pawn hits the {sn(tg[0])}-pawn and forces the position to open."
@D('st_space')
def space(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != P or b.is_capture(m) or rr(t, c) != 4 or fl(t) not in (2, 3, 4, 5) or npm(b) < 40: return
    tg = [x for x in a.attacks(t) if a.piece_at(x) and a.piece_at(x).color != c and a.piece_at(x).piece_type in (N, BI)]
    if tg and support(a, t, c) and not any(a.piece_at(x) and a.piece_at(x).color != c and a.piece_at(x).piece_type == P for x in a.attacks(t)):
        return f"The pawn gains space and hits the {sn(tg[0])}-{NAME[a.piece_at(tg[0]).piece_type]}. The enemy pieces get less room."
@D('st_worst')
def worst(b, m, a, c):
    p = b.piece_at(m.from_square); f, t = m.from_square, m.to_square
    if p.piece_type not in (N, BI) or b.is_capture(m) or a.is_check() or npm(b) < 26 or rr(t, c) > rr(f, c) or b.attackers(not c, f): return
    if len(b.attacks(f)) >= 5 or rr(f, c) == 0: return
    return f"The {NAME[p.piece_type]} on {sn(f)} had little to do. It goes back to {sn(t)} to start again from a better place."
@D('st_doubled')
def dbl(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; x = b.piece_at(t)
    if p.piece_type not in (N, BI) or not x or x.piece_type not in (N, BI) or npm(b) < 40: return
    at = list(a.attackers(not c, t))
    if not at or any(a.piece_at(s).piece_type != P for s in at): return
    for s in at:
        g = a.copy(); g.push(chess.Move(s, t))
        n = sum(1 for y in pawns(g, not c) if fl(y) == fl(t))
        if n < 2: return
    return f"Take, because only a pawn can take back. The enemy gets doubled pawns on the {FN[fl(t)]}-file, and doubled pawns cannot protect each other."
@D('st_exchange')
def exch(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; x = b.piece_at(t)
    if p.piece_type != R or not x or x.piece_type not in (N, BI) or a.is_check() or npm(b) < 26: return
    if not a.attackers(not c, t): return
    return f"The exchange sacrifice: you give a rook for the {NAME[x.piece_type]} on {sn(t)}, because that {NAME[x.piece_type]} was worth more than an ordinary piece here."
@D('st_rooklift')
def lift(b, m, a, c):
    p = b.piece_at(m.from_square); f, t = m.from_square, m.to_square; ek = b.king(not c)
    if p.piece_type != R or b.is_capture(m) or fl(f) != fl(t) or rr(f, c) > 1 or rr(t, c) not in (2, 3) or wing(ek) != 'k' or rr(ek, not c) > 1 or npm(b) < 32: return
    side = [s for s in a.attacks(t) if rk(s) == rk(t) and fl(s) >= 5]
    if side: return f"The rook lift: up to the {'third' if rr(t, c) == 2 else 'fourth'} rank and then sideways to the enemy king. A rook does not need an open file to attack."
@D('st_central')
def central(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type not in (Q, N) or b.is_capture(m) or a.is_check() or t not in (chess.D4, chess.E4, chess.D5, chess.E5) or not safe(a, t, c) or npm(b) < 14: return
    if p.piece_type == N and support(a, t, c) and not chased(a, t, c): return
    n0, n1 = len(b.attacks(m.from_square)), len(a.attacks(t))
    if n1 < n0 + 2: return
    return f"The {NAME[p.piece_type]} goes to the centre. From {sn(t)} it reaches {n1} squares; from {sn(m.from_square)} it reached only {n0}."
@D('st_weakcolour')
def weakc(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; ek = b.king(not c); g7 = chess.G7 if c else chess.G2
    x = b.piece_at(g7)
    if p.piece_type != BI or b.is_capture(m) or not x or x.color == c or x.piece_type != BI or wing(ek) != 'k': return
    if g7 in a.attacks(t) and a.attackers(c, t): return f"Trade the {sn(g7)}-bishop: it guards the {'dark' if not light(g7) else 'light'} squares around the enemy king. Without it, those squares are weak."
@D('st_blockade')
def block(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; fr = t + (8 if c else -8)
    if p.piece_type not in (N, BI, K) or a.is_check() or not 0 <= fr < 64: return
    x = a.piece_at(fr)
    if not x or x.piece_type != P or x.color == c or not safe(a, t, c) or b.is_capture(m): return
    if passed(a, fr, not c): return f"Blockade! The {NAME[p.piece_type]} stands in front of the passed {sn(fr)}-pawn and stops it."
    if isolated(a, fr, not c) and fl(fr) == 3: return f"Blockade! The {NAME[p.piece_type]} stands in front of the isolated {sn(fr)}-pawn. The pawn cannot move, and no enemy pawn can chase your {NAME[p.piece_type]} away."
@D('st_weakpawn')
def weakp(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type not in (R, Q, N, BI) or b.is_capture(m) or a.is_check() or not safe(a, t, c): return
    for x in a.attacks(t):
        q = a.piece_at(x)
        if not q or q.color == c or q.piece_type != P or x in b.attacks(m.from_square): continue
        if isolated(a, x, not c) or backward(a, x, not c):
            w = 'isolated' if isolated(a, x, not c) else 'backward'; n1, n2 = len(a.attackers(c, x)), len(a.attackers(not c, x))
            if n1 >= n2 and n1 >= 2: return f"The {sn(x)}-pawn is {w}: no pawn can protect it. You attack it {'a second time' if n1 == 2 else str(n1) + ' times'}, so enemy pieces are tied to it."
@D('st_king')
def kact(b, m, a, c):
    p = b.piece_at(m.from_square); f, t = m.from_square, m.to_square
    if p.piece_type != K or cnt(b, Q, W) + cnt(b, Q, B) or npm(b) > 16 or b.is_check() or b.is_capture(m): return
    d = lambda s: max(abs(fl(s) - 3.5), abs(rk(s) - 3.5))
    if d(t) < d(f) or rr(t, c) > rr(f, c): return "The queens are gone, so the king is a strong piece now. It walks towards the centre and the enemy pawns."
@D('st_simplify')
def simp(b, m, a, c):
    x = b.piece_at(m.to_square); p = b.piece_at(m.from_square)
    if not x or x.piece_type == P or p.piece_type in (P, K) or b.is_check(): return
    g = [s for s in a.attackers(not c, m.to_square)]
    if not g or npm(a) - VAL[p.piece_type] != 0: return
    return "You trade the last pieces and go into a pawn ending. Do this only when you have counted it to the end, as here."
@D('st_double')
def dblr(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; f = fl(t)
    if p.piece_type not in (R, Q) or b.is_capture(m) or a.is_check() or fl(m.from_square) == f: return
    if any(fl(s) == f for s in pawns(b, c)): return
    o = [s for s in a.pieces(R, c) if s != t and fl(s) == f and s in a.attacks(t)]
    if o and safe(a, t, c): return f"Double on the {FN[f]}-file: two heavy pieces on one open line push through where one cannot."
@D('st_openking')
def openk(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square; ek = b.king(not c)
    if p.piece_type != P or fl(t) not in (2, 3, 4, 5) or ek not in ((chess.E8, chess.D8) if c else (chess.E1, chess.D1)) or npm(b) < 40 or wing(b.king(c)) == 'c': return
    if b.is_capture(m) or any(a.piece_at(x) and a.piece_at(x).color != c and a.piece_at(x).piece_type == P for x in a.attacks(t)):
        return "Open the centre: your king is safe and the enemy king is still in the middle. Every line that opens now helps you."
@D('st_fight_centre')
def fightc(b, m, a, c):
    p = b.piece_at(m.from_square); t = m.to_square
    big = {chess.D4, chess.E4} if not c else {chess.D5, chess.E5}
    if p.piece_type != P or b.is_capture(m) or npm(b) < 48 or not all(b.piece_at(s) and b.piece_at(s).piece_type == P and b.piece_at(s).color != c for s in big): return
    tg = [x for x in a.attacks(t) if x in big]
    if tg: return f"The enemy has a big pawn centre. Hit it at once: your {FN[fl(t)]}-pawn attacks the {sn(tg[0])}-pawn before the centre is well protected."
def structure(b):
    """name of the pawn structure, or None (only with most pieces on the board)"""
    if npm(b) < 34: return None
    w, k = {sn(s) for s in pawns(b, W)}, {sn(s) for s in pawns(b, B)}; wf, kf = files(b, W), files(b, B)
    def iqp(me, mf, ef, sq): return sq in me and not (mf & {2, 4}) and 3 not in ef
    if iqp(w, wf, kf, 'd4'): return 'iqp'
    if iqp(k, kf, wf, 'd5'): return 'iqp'
    if 'd4' in w and 'd5' in k and 2 not in wf and 4 not in kf and 'e3' in w and 2 in kf and {0, 1} <= wf: return 'carlsbad'
    if {'c4', 'd4'} <= w and 1 not in wf and 4 not in wf and not (kf & {2, 3}): return 'hanging'
    if {'c5', 'd5'} <= k and 1 not in kf and 4 not in kf and not (wf & {2, 3}): return 'hanging'
    if {'d4', 'e5'} <= w and {'d5', 'e6'} <= k: return 'chain'
    if {'d5', 'e4'} <= w and {'d6', 'e5'} <= k: return 'kid'
    if {'c4', 'e4'} <= w and 3 not in wf and 2 not in kf and 'd6' in k: return 'maroczy' if 'g6' in k else 'hedgehog' if {'e6', 'd6'} <= k and 'a6' in k and 'b6' in k else 'maroczy'
    if {'d4', 'f4', 'e3'} <= w and 'd5' in k: return 'stonewall'
    if {'d5', 'f5', 'e6'} <= k and 'd4' in w: return 'stonewall'
    if 'e4' in w and 3 not in wf and {'d6', 'e5'} <= k and 2 not in kf: return 'd5hole'
    if {'c4', 'd5'} <= w and 'e4' in w and {'c5', 'd6'} <= k and 4 not in kf: return 'benoni'
    if {'d5', 'e4'} <= w and 2 not in wf and {'c5', 'd6'} <= k and 4 not in kf: return 'benoni'
    if 'd4' in w and 4 not in wf and 'c6' in k and 'e6' in k and 3 not in kf: return 'caro'
    return more(b, w, k, wf, kf)
def more(b, w, k, wf, kf):
    """structures added later (mine2.py)"""
    if {'d4', 'e4'} <= w and 3 not in kf and 'g6' in k and 'c4' not in w: return 'grunfeld'
    if 4 not in wf and 4 not in kf and 'd4' in w and 'd5' in k and 2 in wf and 2 in kf and not ({'c4', 'c5'} & (w | k)): return 'openfile'
    if 'e4' in w and 3 not in wf and 2 not in kf and {'d6', 'e6'} <= k and 'g6' not in k and 'c4' not in w: return 'scheven'
    if 'e4' in w and 'e5' in k and 'd6' in k and 3 in wf and 'd5' not in w and 'c4' not in w: return 'ruy'
    if {'c4', 'd4'} <= w and {'c6', 'd5', 'e6'} <= k: return 'triangle'
    return None

def facts(b, m, a, c):
    """a plain, exact sentence about a quiet move in a typical structure: a pawn that hits a pawn, a piece that gains a target, a rook on a file"""
    p = b.piece_at(m.from_square).piece_type; t = m.to_square; en = not c
    if p == P:
        hit = [s for s in a.attacks(t) if a.piece_at(s) and a.piece_at(s).color == en]
        pw = [s for s in hit if a.piece_at(s).piece_type == P]; pc = [s for s in hit if a.piece_at(s).piece_type in (N, BI, R, Q)]
        if pc: return f"The pawn attacks the {NAME[a.piece_at(pc[0]).piece_type]} on {sn(pc[0])} and gains time."
        if pw: return f"A pawn break: the pawn on {sn(t)} attacks the {sn(pw[0])}-pawn and wants to open lines."
        return None
    hit = [s for s in a.attacks(t) if a.piece_at(s) and a.piece_at(s).color == en and s not in b.attacks(m.from_square)]
    big = [s for s in hit if VAL[a.piece_at(s).piece_type] > VAL[p] and a.piece_at(s).piece_type != K]
    if big and safe(a, t, c): return f"The {NAME[p]} goes to {sn(t)}, attacks the {NAME[a.piece_at(big[0]).piece_type]} on {sn(big[0])} and gains time."
    loose = [s for s in hit if a.piece_at(s).piece_type != K and not a.attackers(en, s)]
    if loose and safe(a, t, c): return f"The {NAME[p]} goes to {sn(t)} and attacks the {NAME[a.piece_at(loose[0]).piece_type]} on {sn(loose[0])}, which nothing protects."
    if p == R and fl(t) != fl(m.from_square) and safe(a, t, c):
        f = fl(t)
        if open_file(a, f): return f"The rook takes the open {FN[f]}-file."
        if half_open(a, f, c): return f"The rook goes to the half-open {FN[f]}-file, where it looks at the enemy pawns."
    return None
