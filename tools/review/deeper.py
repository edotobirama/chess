"""For each coverage gap: is the answer already in the course at a deeper level? Then the fix is to show that
lesson (or side line) earlier. usage: python3 deeper.py <course> [levels]"""
import os, sys, io, json, contextlib, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage
cid = sys.argv[1]; a, b = ((sys.argv[2] if len(sys.argv) > 2 else '1-7').split('-') + ['7'])[:2]
cs = json.load(open(coverage.CJ)); c = next(x for x in cs if x['id'] == cid)
with contextlib.redirect_stdout(io.StringIO()): out = coverage.run(cid, list(range(int(a), int(b) + 1)), quiet=True)
# every place a position (after the opponent's move) is reached in the course, with the level it needs
where = {}
for l in c['lines']:
    lv0 = l.get('level') or 1; bd = chess.Board()
    for i, m in enumerate(l['moves']):
        need = max([lv0] + [lv for ply, lv in (l.get('depth') or []) if ply <= i])
        for al in (l.get('alts') or {}).get(str(i), []):
            b2 = bd.copy(); b2.push_san(al[0]); r = ((l.get('altlv') or {}).get(str(i)) or {}).get(al[0])
            where.setdefault(coverage.k4(b2), []).append((max(need, r[0] if r else 1), l['id'], f'alt {al[0]}'))
        bd.push_san(m)
        if i + 1 < len(l['moves']): where.setdefault(coverage.k4(bd), []).append((max([lv0] + [lv for ply, lv in (l.get('depth') or []) if ply <= i + 1]), l['id'], f'ply {i}'))
gaps = {}
for n, gs in out.items():
    for kind, path, m, sh, reach, k in gs:
        bd = chess.Board()
        for x in list(path) + [m]: bd.push_san(x)
        key = (tuple(path), m); gaps.setdefault(key, []).append(n)
for (path, m), ns in sorted(gaps.items(), key=lambda x: min(x[1])):
    bd = chess.Board()
    for x in list(path) + [m]: bd.push_san(x)
    w = sorted(where.get(coverage.k4(bd), []))
    print(f"{min(ns)}+ {coverage.pgn(list(path)[5:]) if False else ' '.join(list(path)[5:])} || {m}  ->", w[:3] if w else 'NEW')
