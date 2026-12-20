"""Research one position for a course: what players at each depth play there (share per band 1-6, masters),
and Stockfish's top moves. usage: python3 explore.py "<root SAN>" "<path after root>" [more paths...]
env: DEPTH (engine depth, default 16), SIDE (w/b, default w), NOENG to skip the engine."""
import os, sys, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bandtree, res
side = os.environ.get('SIDE', 'w'); depth = int(os.environ.get('DEPTH', '16'))
root = sys.argv[1].split(); t = bandtree.build(root, side)
for p in sys.argv[2:]:
    path = p.split(); b = chess.Board()
    for m in root + path: b.push_san(m)
    nd = bandtree.walk(t, path)
    u = [mv.uci() for mv in b.move_stack]
    md = res.masters(u)
    mtot = (md['white'] + md['draws'] + md['black']) if md else 0
    mm = {m['san']: (m['white'] + m['draws'] + m['black'], (m['white'] + .5 * m['draws']) / max(1, m['white'] + m['draws'] + m['black'])) for m in (md or {}).get('moves', [])}
    who = 'W' if b.turn else 'B'
    print(f'== {p or "(root)"}  [{who} to move]  bands 1-6: {nd["n"][1:] if nd else "-"}  masters: {mtot}')
    rows = []
    if nd:
        for m, k in nd['k'].items():
            tot = sum(k['n'][1:])
            if tot * 40 < sum(nd['n'][1:]) and m not in mm: continue
            rows.append((m, [k['n'][i] / max(1, nd['n'][i]) for i in range(1, 7)], tot))
    for m in mm:
        if not any(r[0] == m for r in rows) and mm[m][0] * 30 >= mtot: rows.append((m, [0] * 6, 0))
    rows.sort(key=lambda r: -(r[2] + mm.get(r[0], (0, 0))[0] * 20))
    for m, sh, tot in rows[:10]:
        ms = mm.get(m)
        print('   %-7s' % m, ' '.join('%4.0f%%' % (100 * x) for x in sh), '  n=%-6d' % tot, ' masters %4d (%3.0f%%)' % (ms[0], 100 * ms[1]) if ms else '')
    if not os.environ.get('NOENG'):
        for sc, pv in res.ev(b, depth, 4): print('   SF %+5d  %s' % (sc, res.sanpv(b, pv)))
if res.eng: res.eng.quit()
