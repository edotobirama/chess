"""Quick research for many positions where it is your move: masters' top moves and Stockfish's top 3.
usage: python3 pick.py "<root SAN>" "<path>" ...   (env DEPTH, default 14)"""
import os, sys, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import res
depth = int(os.environ.get('DEPTH', '14')); root = sys.argv[1].split()
for p in sys.argv[2:]:
    b = chess.Board()
    try:
        for m in root + p.split(): b.push_san(m)
    except Exception as e:
        print('== BAD', p, e); continue
    d = res.masters([mv.uci() for mv in b.move_stack])
    ms = ' '.join(f"{m['san']}:{m['white']+m['draws']+m['black']}" for m in (d or {}).get('moves', [])[:5])
    sf = ' | '.join(f"{sc:+d} {res.sanpv(b, pv, 5)}" for sc, pv in res.ev(b, depth, 3))
    print(f"== {p}\n   masters {ms}\n   SF {sf}")
if res.eng: res.eng.quit()
