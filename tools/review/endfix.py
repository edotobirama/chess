"""A line that ends badly for the reader's side: find the reader's first move that gives something away (depth 18) and
prints '<line>:<ply>' for tailfix.py, or 'none' when every move is close to the best (then the opening itself costs it).
usage: python3 endfix.py <course> <line id>"""
import json, sys, os, chess, chess.engine
CB = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'course-builder')
c = next(x for x in json.load(open(CB + '/courses.json')) if x['id'] == sys.argv[1]); l = next(x for x in c['lines'] if x['id'] == sys.argv[2]); me = c['side'] == 'w'
e = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); e.configure({'Hash': 64}); b = chess.Board(); out = []
cp = lambda b: e.analyse(b, chess.engine.Limit(depth=18))['score'].pov(me).score(mate_score=10000)
v = None
for i, s in enumerate(l['moves']):
    m = b.parse_san(s)
    if b.turn == me and i >= 10:
        a = cp(b); b.push(m); z = cp(b) if not b.is_game_over() else a; out.append((a - z, i, s, a, z))
        if a - z >= 55: break
    else: b.push(m)
e.quit()
print(' '.join(f'{s}:{d}' for d, i, s, a, z in out), file=sys.stderr)
bad = [x for x in out if x[0] >= 55] or [x for x in sorted(out, reverse=True)[:1] if x[0] >= 35]
print(f'{l["id"]}:{bad[0][1]}' if bad else 'none')
