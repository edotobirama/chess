"""Give main-line ideas with demos the level range where the demo is legal from the line's end.
usage: python3 fixidealv.py <course ids...>   (edits the course files; prints what it changed)"""
import os, sys, json, glob, re, chess
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'course-builder')
cs = {c['id']: c for c in json.load(open(os.path.join(D, 'courses.json')))}
for cid in sys.argv[1:]:
    c = cs[cid]; l = c['lines'][0]
    f = next(x for x in glob.glob(os.path.join(D, 'courses', '*.txt')) if re.search(r'(?m)^@course ' + re.escape(cid) + ' ', open(x).read()))
    s = open(f).read()
    i = s.index('\n@line', s.index('@course ' + cid + ' ')); j = s.find('\n\n', i + 1); j = len(s) if j < 0 else j
    blk = s[i:j]
    il = l.get('idealv') or []
    for k, idea in enumerate(l.get('ideas') or []):
        demo = idea[2] if len(idea) > 2 else []
        if not demo: continue
        ok = []
        for n in range(1, 8):
            end = len(l['moves'])
            for ply, lv in (l.get('depth') or []):
                if n < lv: end = min(end, ply)
            b = chess.Board()
            for m in l['moves'][:end]: b.push_san(m)
            try:
                for m in demo: b.push_san(m)
                ok.append(n)
            except Exception: pass
        cur = il[k] if k < len(il) and il[k] else [1, 7]
        okr = [n for n in ok if cur[0] <= n <= cur[1]]
        if len(okr) == cur[1] - cur[0] + 1: continue
        # the longest run of legal levels
        best = []; run = []
        for n in range(1, 8):
            if n in okr: run.append(n)
            else: run = []
            if len(run) > len(best): best = run[:]
        m = re.search(r'(?m)^@idea (\d+-\d+ )?' + re.escape(idea[0]) + r' \|.*$', blk)
        if not m: print(cid, 'NOT FOUND', idea[0]); continue
        line = m.group(0)
        if best:
            new = re.sub(r'^@idea (\d+-\d+ )?', '@idea %d-%d ' % (best[0], best[-1]), line)
        else:
            new = re.sub(r'\s*\|[^|]*$', '', line) if line.count('|') >= 2 else line   # no level fits: keep the text, drop the demo
        blk = blk.replace(line, new, 1); print(cid, repr(idea[0]), cur, '->', (best[0], best[-1]) if best else 'no demo')
    s = s[:i] + blk + s[j:]
    open(f, 'w').write(s)
