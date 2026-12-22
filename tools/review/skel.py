"""Turn grow.py's tree (/tmp/grow.pkl) into line skeletons in the course markup, in the move order of the lesson
where each gap's position is taught. Notes are left as {?} to be written by hand.
usage: python3 skel.py <course> > /tmp/skel.txt"""
import os, sys, json, pickle, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage
cid = sys.argv[1]
cs = json.load(open(coverage.CJ)); c = next(x for x in cs if x['id'] == cid)
G = pickle.load(open(os.environ.get('GROWPKL', '/tmp/grow.pkl'), 'rb')); tree, gaps = G['tree'], G['gaps']
def k4b(path):
    b = chess.Board()
    for m in path: b.push_san(m)
    return coverage.k4(b)
# where each position (their move to play) occurs in the course: line id, prefix in that line's order
occ = {}
for l in c['lines']:
    b = chess.Board(); mv = l['moves']
    for i, m in enumerate(mv):
        occ.setdefault(coverage.k4(b), []).append((l['id'], mv[:i], i == len(mv)))
        for a in (l.get('alts') or {}).get(str(i), []):
            b2 = b.copy(); b2.push_san(a[0]); b2.push_san(a[1])
            occ.setdefault(coverage.k4(b2), []).append((l['id'], mv[:i] + [a[0], a[1]], 'alt'))
        b.push_san(m)
    occ.setdefault(coverage.k4(b), []).append((l['id'], mv, True))
def mnum(ply, m): return f"{ply // 2 + 1}{'.' if ply % 2 == 0 else '...'}{m}"
def mainpath(path):
    """follow the most-reached reply; return [(their, our, lv, alts)], alts = [(m, reply, lv, has_kids)]"""
    out = []
    while path in tree:
        nd = tree[path]; kids = sorted(nd['kids'].items(), key=lambda x: -x[1][1])
        out.append((path, nd))
        if not kids: break
        path = path + (nd['our'], kids[0][0])
    return out
def lcp(a, b):
    n = 0
    while n < min(len(a), len(b)) and a[n] == b[n]: n += 1
    return n
groups = {}
for key, lst in gaps.items():
    o = occ.get(k4b(key[:-1]), [])
    o = sorted(o, key=lambda x: (x[2] is not True, -len(x[1])))
    lid, pre, end = o[0] if o else ('?', list(key[:-1]), None)
    reach = max(r for _, _, r in lst); lv = min(n for n, _, _ in lst)
    groups.setdefault((lid, tuple(pre)), []).append((reach, lv, key, lst[0][1], end))
def body(key, cur, first_alts):
    """the moves from the gap on: their move, our reply, ... with alternatives"""
    mp = mainpath(key); txt = []
    for j, (path, nd) in enumerate(mp):
        if j > 0 and nd['lv'] > cur: txt.append(f"^{nd['lv']}"); cur = nd['lv']
        alts = first_alts if j == 0 else ''
        if j > 0:
            par = mp[j - 1][1]
            for m, (sh, r, n) in sorted(par['kids'].items(), key=lambda x: -x[1][1])[1:]:
                sub = tree[mp[j - 1][0] + (par['our'], m)]
                alts += f" [{str(n) + '+ ' if n > cur else ''}{m}: {sub['our']} {{?}}]" + (' +MORE' if sub['kids'] else '')
        txt.append(f"{path[-1]} {{?}}{alts}")
        txt.append(f"{nd['our']} {{?}}" + (' (transposes)' if nd.get('transp') else ''))
    return txt
nl = 0
for (lid, pre), g in sorted(groups.items(), key=lambda x: (len(x[0][1]), x[0][1])):
    g.sort(key=lambda x: -x[0])
    main = g[0]; lv = min(x[1] for x in g)
    alts = ''; extra = []
    for reach, l2, key, kind, end in g[1:]:
        nd = tree[key]
        if nd['kids']: extra.append((reach, l2, key, kind, end)); continue
        alts += f" [{str(l2) + '+ ' if l2 > lv else ''}{key[-1]}: {nd['our']} {{?}}]"
    best = max((lcp(list(pre), l['moves']), l['id']) for l in c['lines'])
    for grp in [[main]] + [[e] for e in extra]:
        reach, l2, key, kind, end = grp[0]; nl += 1
        lvv = lv if grp[0] is main else l2
        print(f"\n# {kind} {lvv}+ after {lid} ({'end' if end is True else end}), branch at ply {best[0]} of {best[1]}, reach {reach:.2%}")
        print(f"@line [italian-?] ?: {mnum(len(pre), key[-1])}")
        print(f"@level {lvv}")
        print(' '.join(pre[:best[0]]))
        for k in range(best[0], len(pre)): print(f"{pre[k]} {{?}}")
        print('\n'.join(body(key, lvv, alts if grp[0] is main else '')))
print('\n# lines:', nl)
