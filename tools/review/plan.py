"""Sort grow.py's draft (/tmp/grow.pkl) into work: single replies that can go into an existing lesson as a side line
(ALT), and lines that need their own lesson (LINE). Prints a JSON list to /tmp/plan.json and a readable list.
usage: python3 plan.py <course>"""
import os, sys, json, pickle, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage
cid = sys.argv[1]
cs = json.load(open(coverage.CJ)); c = next(x for x in cs if x['id'] == cid)
G = pickle.load(open('/tmp/grow.pkl', 'rb')); tree, gaps = G['tree'], G['gaps']
def fen(path):
    b = chess.Board()
    for m in path: b.push_san(m)
    return coverage.k4(b)
main_at = {}   # position (opponent to move) -> (line id, index) where a lesson plays its main move there
for l in c['lines']:
    b = chess.Board(); dep = l.get('depth') or []; lv0 = l.get('level') or 1
    for i, m in enumerate(l['moves']):
        need = max([lv0] + [lv for p, lv in dep if p <= i])
        main_at.setdefault(coverage.k4(b), []).append((need, l['id'], i))
        b.push_san(m)
tasks = []; seen = set()
for key, lst in sorted(gaps.items(), key=lambda x: (len(x[0]), x[0])):
    lv = min(n for n, _, _ in lst); nd = tree.get(key)
    if not nd or key in seen: continue
    seen.add(key)
    f = fen(key[:-1]); here = sorted(main_at.get(f, []))
    if not nd['kids'] and here:
        need, lid, i = here[0]
        tasks.append({'kind': 'ALT', 'lv': lv, 'line': lid, 'i': i, 'alt': key[-1], 'reply': nd['our'], 'path': list(key)})
    else:
        tasks.append({'kind': 'LINE', 'lv': lv, 'path': list(key)})
json.dump(tasks, open('/tmp/plan.json', 'w'))
print(sum(t['kind'] == 'ALT' for t in tasks), 'side lines,', sum(t['kind'] == 'LINE' for t in tasks), 'lines')
