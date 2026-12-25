"""Positions for the grandmaster strategy lessons (unit gmstrat): found in master games and confirmed by Stockfish in one go.
Some themes need the engine itself: what the opponent threatens (prophylaxis), what a capture would give (tension), what comes after
a pawn is taken (pawn sacrifice). Adds rows to /home/claude/data/good.jsonl in the format of check.py."""
import gzip, json, os, random, sys, time, chess, chess.engine
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import themes, gsfilter
from themes import *
SEED = int(os.environ.get('SEED', '21')); random.seed(SEED); KEEP = int(os.environ.get('KEEP', '49')); D14 = 14; OUT = '/home/claude/data/good.jsonl'
have = {}; seen = set()
for x in open(OUT):
    r = json.loads(x); have[r['t']] = have.get(r['t'], 0) + gsfilter.shows(r); seen.add(r['fen'])
eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads': 1, 'Hash': 64})
def cp(s): return s.score(mate_score=3000)
def win(x): return 50 + 50 * (2 / (1 + 2.718281828 ** (-0.00368208 * max(-1500, min(1500, x)))) - 1)
def verdict(x):
    a = abs(x); w = 'equal' if a < 45 else 'a little better' if a < 120 else 'clearly better' if a < 300 else 'winning'
    return w if x >= 0 or a < 45 else {'a little better': 'a little worse', 'clearly better': 'clearly worse', 'winning': 'lost'}[w]
def ev(b, d, c, mv=None):
    i = eng.analyse(b, chess.engine.Limit(depth=d), root_moves=mv); return cp(i['score'].pov(c)), i.get('pv', [])
col = lambda s: 'light' if light(s) else 'dark'
def ring(b, c): k = b.king(c); return [s for s in range(64) if chess.square_distance(s, k) == 1]
def ocb(b, m, a, c, nx):
    if not (cnt(b, Q, c) and cnt(b, Q, not c) and cnt(b, R, c)) or b.is_capture(m) or cnt(b, N, c) + cnt(b, N, not c) > 1: return
    x, y = bcol(b, c), bcol(b, not c); p = b.piece_at(m.from_square)
    if x is None or y is None or x == y or p.piece_type == K or p.piece_type == P: return
    hit = [s for s in a.attacks(m.to_square) if s in ring(a, not c) and light(s) == x and s not in b.attacks(m.from_square)]
    if not hit or not safe(a, m.to_square, c): return
    return f"Bishops of opposite colours help the side that attacks. The enemy bishop can never protect the {'light' if x else 'dark'} squares, and your {NAME[p.piece_type]} now looks at {sn(hit[0])}, next to the king."
def isolani(b, m, a, c, nx):
    p = b.piece_at(m.from_square); t = m.to_square
    if p.piece_type != P or b.is_capture(m) or fl(t) != 3 or rr(t, c) != 4 or not isolated(b, m.from_square, c) or npm(b) < 30: return
    hit = [s for s in a.attacks(t) if a.piece_at(s) and a.piece_at(s).color != c]
    if not hit: return
    return f"The isolated pawn goes forward at the right moment. It attacks the {NAME[a.piece_at(hit[0]).piece_type]} on {sn(hit[0])} and opens lines for the pieces behind it."
def manoeuvre(b, m, a, c, nx):
    p = b.piece_at(m.from_square); f, t = m.from_square, m.to_square
    if p.piece_type != N or b.is_capture(m) or a.is_check() or b.attackers(not c, f) or rr(t, c) > max(1, rr(f, c)) or npm(b) < 26: return
    road = [t]; y = a.copy(stack=False)
    for i, s in enumerate(nx[:7]):
        try: k = y.parse_san(s)
        except Exception: return
        if y.turn == c and k.from_square == road[-1]: road.append(k.to_square)
        elif k.to_square == road[-1]: break
        y.push(k)
    if len(road) < 3 or rr(road[-1], c) < 3 or rr(road[-1], c) <= rr(f, c) or f in road: return
    return f"The knight starts a journey. In the game it went from {sn(f)} to {', '.join(sn(s) for s in road[:-1])} and {sn(road[-1])}, where it stands much better."
def fix(b, m, a, c, nx):
    p = b.piece_at(m.from_square); t = m.to_square; u = 8 if c else -8
    if p.piece_type != P or b.is_capture(m) or npm(b) < 14 or rr(t, c) < 3: return
    x = bcol(b, c); y = t + u
    if x is None or not 0 <= y < 64: return
    q = a.piece_at(y)
    if not q or q.piece_type != P or q.color == c or light(y) != x or passed(a, y, not c): return
    return f"The pawn goes to {sn(t)}, and the enemy pawn on {sn(y)} can no longer move forward. It stays on a {col(y)} square, where your bishop can attack it."
def queenless(b, m, a, c, nx):
    if cnt(b, Q, c) or cnt(b, Q, not c) or not 24 <= npm(b) <= 48 or b.is_capture(m) or a.is_check(): return
    for k, f in DET.items():
        if k in ('st_trades', 'st_king'): continue
        x = f(b, m, a, c)
        if x: return 'The queens are gone, but it is still a middlegame. ' + x
    x = facts(b, m, a, c); return 'The queens are gone, but it is still a middlegame. ' + x if x else None
def wings(b, m, a, c, nx):
    p = b.piece_at(m.from_square); f, t = m.from_square, m.to_square
    if p.piece_type not in (Q, R) or b.is_capture(m) or a.is_check() or abs(fl(f) - fl(t)) < 4 or rr(f, c) == 0 and p.piece_type == R or not safe(a, t, c) or npm(b) < 26: return
    side = lambda s: fl(s) >= 4; en = [s for s in chess.SQUARES if b.piece_at(s) and b.piece_at(s).color != c and b.piece_at(s).piece_type not in (P, K)]
    here = sum(side(s) == side(t) for s in en); there = len(en) - here
    if here >= there: return
    return f"The {NAME[p.piece_type]} changes sides in one move, from {sn(f)} to {sn(t)}. Only {here} enemy piece{'s stand' if here != 1 else ' stands'} on that side, and {there} stand on the other one." if here else f"The {NAME[p.piece_type]} changes sides in one move, from {sn(f)} to {sn(t)}. All enemy pieces stand on the other side."
def transform(b, m, a, c, nx):
    p = b.piece_at(m.from_square); f, t = m.from_square, m.to_square; x = b.piece_at(t)
    if p.piece_type != N or not x or x.piece_type not in (N, BI) or rr(f, c) < 4 or chased(b, f, c) or b.is_check() or b.attackers(not c, f) or not a.attackers(not c, t) or rr(t, not c) > 2: return
    return (f, t, x.piece_type)
def tension(b, m, a, c, nx):
    p = b.piece_at(m.from_square)
    if p.piece_type == P or b.is_capture(m) or a.is_check() or b.is_check() or npm(b) < 40: return
    caps = [u for u in b.legal_moves if b.piece_type_at(u.from_square) == P and b.is_capture(u) and b.piece_at(u.to_square) and b.piece_type_at(u.to_square) == P and 2 <= fl(u.to_square) <= 5]
    y = b.copy(stack=False); y.turn = not c
    back = any(b.piece_type_at(u.from_square) == P and b.piece_at(u.to_square) and b.piece_type_at(u.to_square) == P and 2 <= fl(u.to_square) <= 5 for u in y.legal_moves if y.is_capture(u)) if y.is_valid() else False
    return caps[0] if len(caps) == 1 and back else None
def pawnsac(b, m, a, c, nx):
    if b.is_capture(m) or a.is_check() or b.is_check() or npm(b) < 34: return
    b0 = b.copy(stack=False)
    for u in a.legal_moves:
        x = a.piece_at(u.to_square)
        if x and x.piece_type == P and VAL[a.piece_type_at(u.from_square)] <= 9:
            d = [VAL[a.piece_type_at(s)] or 99 for s in a.attackers(c, u.to_square)]; v = VAL[a.piece_type_at(u.from_square)]
            if a.piece_type_at(u.from_square) == P and d: continue
            if d and v > 1: continue
            # the pawn was protected or not attacked before the move, or it is the pawn that moved
            z = b0.copy(stack=False); z.turn = not c
            if u.to_square == m.to_square or not z.attackers(not c, u.to_square) or z.attackers(c, u.to_square): return u
def prophy(b, m, a, c, nx):
    if b.is_capture(m) or a.is_check() or b.is_check() or npm(b) < 30 or b.is_castling(m): return
    return True
def hangs(b, m, c):
    """the piece that moves was attacked anyway: then the move is only a retreat, not an example of the theme"""
    f = m.from_square; v = VAL[b.piece_type_at(f)]; at = [VAL[b.piece_type_at(x)] or 99 for x in b.attackers(not c, f)]
    return bool(at) and (min(at) < v or not b.attackers(c, f))
NOHANG = {'gs_tension', 'gs_pawnsac', 'gs_wings', 'gs_prophy', 'gs_queenless', 'gs_ocb'}
# these themes are about calm decisions: the other moves are only worse, they do not lose at once
CALM = {'gs_tension': (320, -170), 'gs_pawnsac': (320, -170), 'gs_prophy': (320, -170), 'gs_fix': (320, -170), 'gs_manoeuvre': (350, -200), 'gs_transform': (500, -250), 'gs_isolani': (500, -250)}
K2 = {'gs_ocb': ocb, 'gs_isolani': isolani, 'gs_manoeuvre': manoeuvre, 'gs_fix': fix, 'gs_queenless': queenless, 'gs_wings': wings, 'gs_transform': transform, 'gs_tension': tension, 'gs_pawnsac': pawnsac, 'gs_prophy': prophy}
if os.environ.get('ONLY'): K2 = {k: (lambda b, m, a, c, nx, f=themes.DET[k]: f(b, m, a, c)) for k in os.environ['ONLY'].split(',')}   # the older strategy themes, looked for in the same way
RATE = {'gs_queenless': 0.05, 'gs_tension': 0.05, 'gs_prophy': 0.02, 'gs_fix': 0.3, 'gs_pawnsac': 0.12}   # common ones: look only at a share, so that the positions come from many games
def more_checks(t, x, b, m, a, c, s0, pv):
    """the engine part of the special themes: returns the sentence or None"""
    if isinstance(x, str): return x
    if t == 'gs_transform':
        f, sq, pt = x
        if len(pv) < 3: return
        y = b.copy(stack=False); sans = []
        for u in pv[:3]: sans.append(y.san(u)); y.push(u)
        if pv[1].to_square != sq: return
        return f"You give your strong knight on {sn(f)} for the {NAME[pt]} on {sn(sq)}. One advantage is changed into another: after the trade {sans[2]} follows."
    if t == 'gs_tension':
        v, _ = ev(b, 13, c, [x])
        if win(s0) - win(v) < 5: return
        w, w0 = verdict(v), verdict(s0); me = 'White' if c else 'Black'
        return f"Keep the tension and do not take on {sn(x.to_square)} yet. The pawns can wait, and a useful move comes first." + (f" After {b.san(x)} {me} would be {'only ' if v > 45 else ''}{w}." if w != w0 and w != 'equal' else ' After ' + b.san(x) + ' the game would be equal.' if w != w0 else '')
    if t == 'gs_pawnsac':
        v, p2 = ev(a, 13, c, [x])
        if win(s0) - win(v) > 6 or len(p2) < 5 or v < -40: return
        y = a.copy(stack=False); m0 = mat(b, c); sans = []
        for u in p2[:5]: sans.append(y.san(u)); y.push(u)
        if mat(y, c) > m0 - 1: return   # it was not a real sacrifice: the pawn comes back at once
        return f"You offer the pawn on {sn(x.to_square)}. If it is taken with {sans[0]}, your pieces come alive: {sans[1]} follows, and {'White' if c else 'Black'} is {verdict(v)}." if v > 45 else f"You offer the pawn on {sn(x.to_square)}. If it is taken with {sans[0]}, {sans[1]} follows, and the active pieces are worth the pawn."
    if t == 'gs_prophy':
        y = b.copy(stack=False); y.push(chess.Move.null())
        if not y.is_valid(): return
        v, th = ev(y, 13, c)
        if not th or win(s0) - win(v) < 9 or y.is_capture(th[0]) and b.piece_type_at(th[0].to_square) not in (P,): return
        if y.gives_check(th[0]) or m.from_square == th[0].to_square or th[0] not in a.legal_moves: return
        z, _ = ev(a, 13, c, [th[0]])
        if win(z) < win(s0) - 1: return   # the plan must no longer be good after the move
        them = 'Black' if c else 'White'; san = y.san(th[0])
        return f"Ask first what {them} wants. His plan is {san if c is False else '...' + san}. This move takes the strength out of it."
G = [x.rstrip('\n').split('\t') for x in gzip.open('/home/claude/data/masters_bc.tsv.gz', 'rt')]
G = [g for g in G if max(int(g[5]), int(g[6])) <= 2870 and 'TCEC' not in g[2] and 'CCC' not in g[2]]; random.shuffle(G); t0 = time.time(); out = open(OUT, 'a'); tried = {k: 0 for k in K2}
for gi, g in enumerate(G):
    need = [k for k in K2 if have.get(k, 0) < KEEP]
    if not need: break
    mv = g[7].split(); b = chess.Board(); src = [g[0], g[1], g[2], g[3][:4], g[4]]; used = set()
    for i, s in enumerate(mv):
        try: m = b.parse_san(s)
        except Exception: break
        c = b.turn
        if i >= 16 and b.fen() not in seen:
            a = b.copy(stack=False); a.push(m)
            for t in need:
                if t in used or random.random() > RATE.get(t, 1): continue
                x = K2[t](b, m, a, c, mv[i + 1:i + 9]) if t not in NOHANG or not hangs(b, m, c) else None
                if not x: continue
                tried[t] += 1; q = eng.analyse(b, chess.engine.Limit(depth=8), multipv=2)
                if len(q) < 2: continue
                q0, q1 = win(cp(q[0]['score'].pov(c))), win(cp(q[1]['score'].pov(c)))
                if not (q[0]['pv'][0] == m and q0 - q1 >= 4 or q[1]['pv'][0] == m and q0 - q1 <= 6 and random.random() < 0.3): continue
                q = eng.analyse(b, chess.engine.Limit(depth=D14), multipv=2)
                if len(q) < 2 or q[0]['pv'][0] != m: continue
                s0, s1 = cp(q[0]['score'].pov(c)), cp(q[1]['score'].pov(c)); gap = win(s0) - win(s1)
                if gap < 6 or s0 < -80 or s1 > 500 or s0 - s1 < 40: continue
                if t in CALM and (b.gives_check(m) and t in ('gs_tension', 'gs_pawnsac', 'gs_prophy', 'gs_fix') or not (s0 <= CALM[t][0] and s1 >= CALM[t][1])): continue
                say = more_checks(t, x, b, m, a, c, s0, q[0]['pv'])
                if not say or 'would be lost' in say: continue
                nd = 1
                for d in (1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14):
                    eng.configure({'Clear Hash': None})
                    if eng.analyse(b, chess.engine.Limit(depth=d))['pv'][0] != m: nd = d + 1
                pv = []; y = b.copy(stack=False)
                for u in q[0]['pv'][:7]: pv.append(y.san(u)); y.push(u)
                row = {'t': t, 'fen': b.fen(), 'san': b.san(m), 'say': say, 'src': src, 'ev': s0, 'ev2': s1, 'second': b.san(q[1]['pv'][0]), 'gap': round(gap, 1), 'need': nd, 'pv': pv}; seen.add(b.fen())
                if not gsfilter.shows(row): continue
                out.write(json.dumps(row) + '\n'); out.flush()
                have[t] = have.get(t, 0) + 1; used.add(t); seen.add(b.fen()); break
        b.push(m)
    if gi % 60 == 0: print(gi, int(time.time() - t0), {k: (tried[k], have.get(k, 0)) for k in K2}, flush=True)
eng.quit(); print('MINE3 DONE', have)
