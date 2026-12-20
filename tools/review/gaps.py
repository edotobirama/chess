"""All coverage gaps of a course at the given depths, merged, with research for your reply:
masters' top moves and Stockfish's top 2 in the position after the opponent's move.
usage: python3 gaps.py <course> 6-7   (env DEPTH engine depth, default 13)"""
import os, sys, io, contextlib, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage, res
cid = sys.argv[1]; a, b = (sys.argv[2].split('-') + [sys.argv[2]])[:2]
depth = int(os.environ.get('DEPTH', '13'))
with contextlib.redirect_stdout(io.StringIO()):
    out = coverage.run(cid, list(range(int(a), int(b) + 1)), quiet=True)
gaps = {}
for n, gs in out.items():
    for kind, path, m, sh, reach, k in gs:
        key = (tuple(path), m)
        if key not in gaps or n < gaps[key][0]: gaps[key] = (n, kind, sh, reach)
print(len(gaps), 'gaps')
for (path, m), (n, kind, sh, reach) in sorted(gaps.items(), key=lambda x: (len(x[0][0]), x[0][0])):
    bd = chess.Board()
    for x in path + (m,): bd.push_san(x)
    d = res.masters([mv.uci() for mv in bd.move_stack])
    ms = ' '.join(f"{x['san']}:{x['white']+x['draws']+x['black']}" for x in (d or {}).get('moves', [])[:3])
    sf = ' | '.join(f"{sc:+d} {res.sanpv(bd, pv, 4)}" for sc, pv in res.ev(bd, depth, 2))
    print(f"[{n}+ {kind[:4]} {sh:.0%} {reach:.2%}] {coverage.pgn(path[5:]) if False else ' '.join(path[5:])} || {m}  -> M {ms} || SF {sf}")
if res.eng: res.eng.quit()
