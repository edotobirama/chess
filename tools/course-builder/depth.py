"""How far does master theory go past the end of each course line?
Walks the most-played master move from each line's last position while at least MIN games reach it,
and prints the theory continuation, the game counts and Stockfish's eval at the end.
Usage: python depth.py [courses/x.txt ...]   (default: all)"""
import sys, glob, os, chess, chess.engine
sys.path.insert(0, os.path.dirname(__file__))
from parse_courses import parse
from research import explore
MIN = int(os.environ.get('MIN', 150))
eng = chess.engine.SimpleEngine.popen_uci(os.environ.get('STOCKFISH', '/usr/games/stockfish').split('|'))
files = sys.argv[1:] or sorted(glob.glob(os.path.join(os.path.dirname(__file__), 'courses', '*.txt')))
for f in files:
    for c in parse(open(f).read()):
        for l in c['lines']:
            b = chess.Board(); ucis = []
            for san in l['moves']: mv = b.parse_san(san); b.push(mv); ucis.append(mv.uci())
            d = explore(ucis); n0 = (d['white'] + d['draws'] + d['black']) if d else 0
            ext = []; bb = b.copy(); u2 = list(ucis)
            while True:
                d2 = explore(u2)
                if not d2 or not d2.get('moves'): break
                m = d2['moves'][0]; n = m['white'] + m['draws'] + m['black']
                if n < MIN: break
                mv = chess.Move.from_uci(m['uci'])
                if mv not in bb.legal_moves: break
                ext.append(f"{bb.san(mv)}({n})"); bb.push(mv); u2.append(m['uci'])
                if len(ext) >= 16: break
            ev = eng.analyse(b, chess.engine.Limit(depth=18))['score'].white()
            print(f"{c['id']:11} {len(l['moves']):2}p {n0:6}g  ev {ev}  | {l['name'][:40]:40} | +{len(ext)}: {' '.join(ext)}")
eng.quit()
