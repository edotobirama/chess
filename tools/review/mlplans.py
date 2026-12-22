"""@lineplans for each level of a course's main line, from Stockfish's PV at the level's end.
usage: python3 mlplans.py <course id>   (reads courses.json; prints lines to paste)"""
import os, sys, json, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import res
def lst(x): return x[0] if len(x) == 1 else ', '.join(x[:-1]) + ' and ' + x[-1]
cid = sys.argv[1]
c = next(x for x in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'course-builder', 'courses.json'))) if x['id'] == cid)
l = c['lines'][0]; prev = None; out = []
for n in range(1, 8):
    end = len(l['moves'])
    for ply, lv in (l.get('depth') or []):
        if n < lv: end = min(end, ply)
    if end == prev: out[-1][1] = n; continue
    prev = end; b = chess.Board()
    for m in l['moves'][:end]: b.push_san(m)
    sf = res.ev(b, 18, 1); bb = b.copy(); w, bl = [], []
    for u in sf[0][1][:6]:
        m = chess.Move.from_uci(u); s = bb.san(m); (w if bb.turn else bl).append(s if bb.turn else '...' + s); bb.push(m)
    bb = b.copy(); demo = []
    for u in sf[0][1][:4]:
        m = chess.Move.from_uci(u); demo.append(bb.san(m)); bb.push(m)
    mine = w if c['side'] == 'w' else bl
    out.append([n, n, f"w: {lst(w[:3])}. || b: {lst(bl[:3])}.", end, demo, mine])
for a, z, t, e, demo, mine in out: print(f"@lineplans {a}-{z} {t}   # ends at ply {e}")
if os.environ.get('DEMOS'):
    for a, z, t, e, demo, mine in out:
        print(f"@idea {a}-{z} What comes next | Next come {lst(mine[:3])}. | {' '.join(demo)}")
if res.eng: res.eng.quit()
