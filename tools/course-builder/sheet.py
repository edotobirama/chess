"""Worksheet for deepening a course: per line, the master main line past the current end (while >= MIN games),
then at the new end the masters' moves and Stockfish's view. Usage: MIN=250 python sheet.py courses/x.txt"""
import sys, os, chess, chess.engine
sys.path.insert(0, os.path.dirname(__file__))
from parse_courses import parse
from research import explore
MIN = int(os.environ.get('MIN', 250)); MAXP = int(os.environ.get('MAXP', 10))
eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads': 2, 'Hash': 256})
def pv_san(b, pv, n=8):
    bb = b.copy(); out = []
    for m in pv[:n]: out.append(bb.san(m)); bb.push(m)
    return ' '.join(out)
def numbered(b0, sans):
    b = b0.copy(); out = []
    for s in sans:
        if b.turn == chess.WHITE: out.append(f"{b.fullmove_number}.{s}")
        elif not out: out.append(f"{b.fullmove_number}...{s}")
        else: out.append(s)
        b.push_san(s)
    return ' '.join(out)
only = os.environ.get('ONLY')
for f in sys.argv[1:]:
    for c in parse(open(f).read()):
        for li, l in enumerate(c['lines']):
            if only and str(li + 1) not in only.split(','): continue
            b = chess.Board(); u = []
            for s in l['moves']: m = b.parse_san(s); b.push(m); u.append(m.uci())
            ext = []; bb = b.copy(); u2 = list(u)
            while len(ext) < MAXP:
                d = explore(u2)
                if not d or not d.get('moves'): break
                m = d['moves'][0]; n = m['white'] + m['draws'] + m['black']
                if n < MIN: break
                mv = chess.Move.from_uci(m['uci'])
                ext.append((bb.san(mv), n, [(x['san'], x['white'] + x['draws'] + x['black']) for x in d['moves'][1:3]])); bb.push(mv); u2.append(m['uci'])
            print(f"\n## {c['id']}-{li+1} {l['name']}  [{len(l['moves'])} plies]")
            print('  line :', numbered(chess.Board(), l['moves']))
            if ext:
                print('  ext  :', numbered(b, [e[0] for e in ext]))
                print('         ' + '; '.join(f"{e[0]} {e[1]} (alt {', '.join(f'{a} {k}' for a, k in e[2])})" for e in ext))
            d = explore(u2); tot = (d['white'] + d['draws'] + d['black']) if d else 0
            if d and tot:
                print(f"  end  : {tot} games W{100*d['white']//tot} D{100*d['draws']//tot} B{100*d['black']//tot}; next: " + ', '.join(f"{x['san']} {x['white']+x['draws']+x['black']}" for x in d['moves'][:5]))
            info = eng.analyse(bb, chess.engine.Limit(depth=20), multipv=3)
            print('  sf   :', ' | '.join(f"{i['score'].white()} {pv_san(bb, i['pv'])}" for i in info))
            print('  fen  :', bb.fen())
eng.quit()
