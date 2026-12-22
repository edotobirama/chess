"""Move statistics by rating band from Lichess game dumps (made by tools/review/extract.py).

build(prefix, side): a trie of the games that start with `prefix` (a list of SAN moves), counted per band of
the OPPONENT's Lichess rating (for a White course: Black's rating). Saved as a pickle next to the data so the
coverage check can reuse it.

Bands (opponent's Lichess blitz/rapid/classical rating) for the 7 lesson depths:
  1: < 1200   2: 1200-1600   3: 1600-2000   4: 2000-2200   5: 2200-2400   6: 2400+   (7: masters database)
"""
import gzip, glob, os, pickle, sys, zlib
sys.setrecursionlimit(10000)
DATA = os.environ.get('LDATA', '/home/claude/data')
BANDS = [(1, 0, 1200), (2, 1200, 1600), (3, 1600, 2000), (4, 2000, 2200), (5, 2200, 2400), (6, 2400, 9999)]
def band(r):
    for n, lo, hi in BANDS:
        if lo <= r < hi: return n
    return None
def files(): return sorted(glob.glob(os.path.join(DATA, 'lichess_*.tsv.gz')))
def build(prefix, side, maxply=40, exclude=()):
    key = (' '.join(prefix), side, maxply) + ((tuple(sorted(' '.join(e) for e in exclude)),) if exclude else ())
    exs = [' '.join(e) + ' ' for e in exclude if not e[-1].startswith('!') and not e[0].startswith('+')]
    keeps = [' '.join(e)[1:] + ' ' for e in exclude if e[0].startswith('+')]   # '+c4': keep only the games that start this way
    neg = [(' '.join(e[:-1]) + ' ', e[-1][1:] + ' ') for e in exclude if e[-1].startswith('!')]   # 'e4 e5 Nf3 !Nc6': after e4 e5 Nf3, keep only Nc6
    cache = os.path.join(DATA, 'tree_%08x.pkl' % (zlib.crc32(repr(key).encode())))
    if os.path.exists(cache) and os.path.getmtime(cache) > max(os.path.getmtime(f) for f in files()):
        return pickle.load(open(cache, 'rb'))
    pre = (' '.join(prefix) + ' ') if prefix else ''; root = {}  # node: {'n': [counts per band 1..6], 'k': {san: node}}
    def node(): return {'n': [0] * 7, 'k': {}}
    root = node(); games = 0
    def thin(nd, d):  # keep memory bounded on broad roots: drop deep branches seen only once so far
        if d >= 8: nd['k'] = {m: k for m, k in nd['k'].items() if sum(k['n']) >= 2}
        for k in nd['k'].values(): thin(k, d + 1)
    for f in files():
        try:
            with gzip.open(f, 'rt') as fh:
                for line in fh:
                    p = line.rstrip('\n').split('\t')
                    if len(p) < 4 or not (p[3] + ' ').startswith(pre): continue
                    if exs and any((p[3] + ' ').startswith(e) for e in exs): continue
                    if keeps and not any((p[3] + ' ').startswith(k) for k in keeps): continue
                    if neg and any((p[3] + ' ').startswith(q) and not (p[3] + ' ')[len(q):].startswith(r) for q, r in neg): continue
                    opp = int(p[1] if side == 'w' else p[0]); b = band(opp)
                    if not b: continue
                    mv = p[3].split()[len(prefix):maxply]
                    nd = root; nd['n'][b] += 1; games += 1
                    for m in mv:
                        nd = nd['k'].setdefault(m, node()); nd['n'][b] += 1
                    if games % 20000 == 0: thin(root, 0)
        except (EOFError, OSError, zlib.error):
            pass  # a file still being written ends early
    def prune(nd):  # positions seen in fewer than 3 games never pass the coverage thresholds: keep the file small
        nd['k'] = {m: k for m, k in nd['k'].items() if sum(k['n']) >= 3}
        for k in nd['k'].values(): prune(k)
    prune(root)
    out = {'prefix': prefix, 'side': side, 'root': root, 'games': games}
    pickle.dump(out, open(cache, 'wb'))
    return out
def walk(t, sans):
    nd = t['root']
    for m in sans:
        nd = nd['k'].get(m)
        if nd is None: return None
    return nd
if __name__ == '__main__':
    pre = sys.argv[1].split(); side = sys.argv[2] if len(sys.argv) > 2 else 'w'
    t = build(pre, side); print('games', t['games'], 'per band', t['root']['n'][1:])
    for extra in sys.argv[3:]:
        nd = walk(t, extra.split())
        if not nd: print(extra, '- none'); continue
        print('==', extra, nd['n'][1:])
        for m, k in sorted(nd['k'].items(), key=lambda x: -sum(x[1]['n'])):
            if sum(k['n']) * 50 < sum(nd['n']): continue
            print('   %-6s' % m, ' '.join('%5.1f%%' % (100 * k['n'][b] / max(1, nd['n'][b])) for b in range(1, 7)), sum(k['n']))
