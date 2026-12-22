"""How often each lesson and each side line comes up, per depth (1-7), for the rarity tags in the app.
A lesson's frequency is how often a game with this course reaches the move where the lesson leaves the one above it
(you play the course's moves; the opponent's choices come from the Lichess games of the depth's rating band, or the
masters database at depths 6-7, widened to neighbouring bands where a position is rare, as in coverage.py).
A side line's frequency is how often the opponent plays it there. Writes tools/course-builder/rarity.json,
which emit_courses.py adds to the app data.  usage: python3 rarity.py <course> [<course> ...]"""
import os, sys, json, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage, bandtree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'course-builder', 'rarity.json')
data = json.load(open(OUT)) if os.path.exists(OUT) else {}
cs = json.load(open(coverage.CJ))
for cid in sys.argv[1:]:
    c = next(x for x in cs if x['id'] == cid); side = c['side']
    root = [x for x in (c.get('root') or ' '.join(c['lines'][0]['moves'][:5 if side == 'w' else 6])).split() if x != '-']
    t = bandtree.build(root, side, exclude=[tuple(x.split()) for x in c.get('exclude', [])])
    _st = {}
    def stats(path, n):
        k = (tuple(path), n)
        if k in _st: return _st[k]
        nd = bandtree.walk(t, list(path[len(root):])) if tuple(path[:len(root)]) == tuple(root) else None
        ms = coverage.masters_node(list(path)) if n >= 5 else None
        best = None
        for w in range(0, 6):
            bands = [b for b in range(n - w, n + w + 1) if 1 <= b <= 6] if n <= 6 else ([] if w == 0 else [b for b in range(7 - w, 7) if b >= 1])
            tot = sum(nd['n'][b] for b in bands) if nd else 0
            bs = {m: sum(kk['n'][b] for b in bands) for m, kk in nd['k'].items()} if nd else {}
            if ms and (n == 7 or n + w >= 6):
                tot += ms[0]
                for m, v in ms[1].items(): bs[m] = bs.get(m, 0) + v
            if tot: best = (tot, bs)
            if tot >= coverage.MIN_GAMES[n]: break
        _st[k] = best if best and best[0] >= 5 else None
        return _st[k]
    def theirs(i): return (i % 2 == 0) != (side == 'w')
    def reach(moves, n):
        r = 1.0
        for i, m in enumerate(moves):
            if i < len(root) or not theirs(i): continue
            st = stats(moves[:i], n)
            if st: r *= st[1].get(m, 0) / st[0]
        return r
    pre_t = bandtree.build(c['lines'][0]['moves'][:1], side, maxply=6) if side == 'w' else None
    def pre_share(path, m, n):
        if not pre_t or len(path) < 1: return None
        nd = bandtree.walk(pre_t, list(path[1:])); ms = coverage.masters_node(list(path)) if n >= 5 else None
        for w in range(0, 6):
            bands = [b for b in range(n - w, n + w + 1) if 1 <= b <= 6] if n <= 6 else [b for b in range(7 - w, 7) if w]
            tot = sum(nd['n'][b] for b in bands) if nd else 0
            cnt = sum(nd['k'][m]['n'][b] for b in bands) if nd and m in nd['k'] else 0
            if ms and (n == 7 or n + w >= 6):
                tot += ms[0]; cnt += ms[1].get(m, 0)
            if tot >= coverage.MIN_GAMES[n]: return cnt / tot
        return cnt / tot if tot else None
    lines = c['lines']; out = {}
    def lcp(a, b):
        k = 0
        while k < min(len(a), len(b)) and a[k] == b[k]: k += 1
        return k
    # the lesson tree, as the app draws it: each lesson hangs under the earlier lesson it shares the most moves with
    par = {}
    for j, l in enumerate(lines):
        best = (-1, None)
        for i in range(j):
            k = lcp(lines[i]['moves'], l['moves'])
            if k > best[0]: best = (k, i)
        par[j] = best[1]
    def desc(j):
        out, todo = set(), [j]
        while todo:
            x = todo.pop()
            for y, p in par.items():
                if p == x and y not in out: out.add(y); todo.append(y)
        return out
    for j, l in enumerate(lines):
        mv = l['moves']; d = desc(j)
        # where the lesson parts from every other lesson (its own sub-lessons aside): the opponent's move there makes it
        k = max([lcp(lines[i]['moves'], mv) for i in range(len(lines)) if i != j and i not in d] or [len(root)])
        k = max(k, len(root))
        while k < len(mv) and not theirs(k) and k > len(root) and False: k += 1
        rec = {}
        if k < len(mv):
            upto = mv[:k + 1] if theirs(k) else mv[:k]
            rec['f'] = [round(100 * reach(upto, n), 2) for n in range(1, 8)]
        alts = {}
        for i, lst in (l.get('alts') or {}).items():
            i = int(i)
            for a in lst:
                if i < len(root):
                    # before the course's starting position: how often the opponent plays it there (from a shallow tree)
                    v = [pre_share(l['moves'][:i], a[0], n) for n in range(1, 8)]
                    if any(x is not None for x in v): alts.setdefault(str(i), {})[a[0]] = [round(100 * (x or 0), 2) for x in v]
                    continue
                alts.setdefault(str(i), {})[a[0]] = [round(100 * reach(l['moves'][:i] + [a[0]], n), 2) for n in range(1, 8)]
        if alts: rec['a'] = alts
        out[l['id']] = rec
    data[cid] = out
    print(cid, len(out), 'lessons')
json.dump(data, open(OUT, 'w'), indent=0, sort_keys=True)
