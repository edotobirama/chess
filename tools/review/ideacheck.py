"""Check that every idea demo is legal from the line's end position at each level where the idea shows.
usage: python3 ideacheck.py <course ids...>"""
import os, sys, json, chess
cs = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'course-builder', 'courses.json')))
for c in cs:
    if c['id'] not in sys.argv[1:]: continue
    for l in c['lines']:
        lv0 = l.get('level') or 1
        for k, idea in enumerate(l.get('ideas') or []):
            demo = idea[2] if len(idea) > 2 else []
            if not demo: continue
            il = l.get('idealv') or []; rng = il[k] if k < len(il) else None
            lo, hi = (rng[0], rng[1]) if rng else (1, 7)
            for n in range(max(lo, lv0), hi + 1):
                end = len(l['moves'])
                for ply, lv in (l.get('depth') or []):
                    if n < lv: end = min(end, ply)
                b = chess.Board()
                for m in l['moves'][:end]: b.push_san(m)
                try:
                    for m in demo: b.push_san(m)
                except Exception as e:
                    print(c['id'], l['id'], 'level', n, 'idea', repr(idea[0]), 'demo', ' '.join(demo), '->', type(e).__name__)
