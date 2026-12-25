"""Practice for the unit gmcalc: hard puzzles, sorted into seven harder bands. usage: python3 pickhard.py <puzzle.csv.zst> <out.json>"""
import io, csv, sys, json, random, zstandard
from pickpuz import has, only, piece, cap, gives_up, bd, sol, pc
random.seed(8); PER, POOL = 18, 70
BANDS = [(1, 1500, 1750), (2, 1750, 1950), (3, 1950, 2150), (4, 2150, 2350), (5, 2350, 2550), (6, 2550, 2750), (7, 2750, 3400)]
quiet = lambda p: not cap(p) and not bd(p).gives_check(sol(p))
F = {'c-gc_candidates': lambda p: has(p, 'middlegame') and has(p, 'veryLong') and not has(p, 'mate') and quiet(p), 'c-gc_quiet': lambda p: has(p, 'quietMove') and has(p, 'long', 'veryLong') and not has(p, 'defensiveMove'),
 'c-gc_defence': lambda p: has(p, 'defensiveMove') and has(p, 'long', 'veryLong') and not has(p, 'mate'), 'c-gc_between': lambda p: has(p, 'intermezzo') and has(p, 'long', 'veryLong'), 'c-gc_hunt': lambda p: has(p, 'exposedKing') and has(p, 'veryLong'),
 'c-gc_sacrifice': lambda p: has(p, 'sacrifice') and has(p, 'veryLong') and gives_up(p), 'c-gc_endgame': lambda p: has(p, 'endgame') and has(p, 'veryLong') and not has(p, 'pawnEndgame', 'mate'), 'c-gc_pawnend': lambda p: has(p, 'pawnEndgame') and has(p, 'long', 'veryLong'),
 'c-gc_zugzwang': lambda p: has(p, 'zugzwang'), 'c-gc_all': lambda p: has(p, 'veryLong') and len(p['th'] & {'sacrifice', 'fork', 'pin', 'deflection', 'attraction', 'quietMove', 'defensiveMove', 'discoveredAttack', 'intermezzo', 'interference', 'clearance', 'xRayAttack', 'skewer', 'advancedPawn', 'exposedKing', 'trappedPiece'}) >= 3}
old = set()
for f in ('pick', 'pick2', 'pick3', 'pick4'):
    try: old |= {x[3] for a in json.load(open(f'/home/claude/data/{f}.json')).values() for b in a.values() for x in b}
    except FileNotFoundError: pass
R = {k: {n: [] for n in range(1, 8)} for k in F}; C = {}
rd = csv.reader(io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(open(sys.argv[1], 'rb')), encoding='utf-8')); next(rd)
for row in rd:
    r = int(row[3])
    if r < 1500 or row[0] in old: continue
    n = next((n for n, a, b in BANDS if a <= r < b), 0)
    if not n or int(row[4]) > (95 if r < 2550 else 120) or int(row[5]) < (88 if r < 2550 else 80) or int(row[6]) < (400 if r < 2350 else 150 if r < 2750 else 60): continue
    p = {'id': row[0], 'fen': row[1], 'mv': row[2].split(), 'r': r, 'th': set(row[7].split()), 'op': set()}
    for k, fn in F.items():
        try: ok = fn(p)
        except Exception: ok = False
        if not ok: continue
        c = C[(k, n)] = C.get((k, n), 0) + 1; L = R[k][n]; it = [p['fen'], ' '.join(p['mv']), r, p['id']]
        if len(L) < POOL: L.append(it)
        elif random.random() < POOL / c: L[random.randrange(POOL)] = it
used = set(); out = {}
for k in F:
    out[k] = {}
    for n in range(1, 8):
        L = R[k][n]; random.shuffle(L); L.sort(key=lambda x: x[3] in used); pick = L[:PER]; used |= {x[3] for x in pick}
        if pick: out[k][n] = sorted(pick, key=lambda x: x[2])
    print(k, [len(out[k].get(n, [])) for n in range(1, 8)], [C.get((k, n), 0) for n in range(1, 8)], flush=True)
json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':')); print('PICKHARD DONE')
