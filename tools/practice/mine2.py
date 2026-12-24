"""More candidate positions, only for the structures of themes.more(): added to cand.jsonl"""
import gzip, json, random, sys, time, chess
sys.path.insert(0, '.')
import themes
random.seed(9); CAP = 2000; NEW = {'grunfeld', 'openfile', 'scheven', 'ruy', 'triangle'}
G = [x.rstrip('\n').split('\t') for x in gzip.open('/home/claude/data/masters_bc.tsv.gz', 'rt')]
G = [g for g in G if max(int(g[5]), int(g[6])) <= 2870 and 'TCEC' not in g[2] and 'CCC' not in g[2]]; random.shuffle(G); st = {}; n = {}
for gi, g in enumerate(G[:14000]):
    b = chess.Board(); src = [g[0], g[1], g[2], g[3][:4], g[4]]
    for i, s in enumerate(g[7].split()[:80]):
        try: m = b.parse_san(s)
        except Exception: break
        if i >= 18 and i % 2 == gi % 2 and not b.is_check() and not b.is_capture(m):
            z = themes.structure(b)
            if z in NEW:
                n[z] = n.get(z, 0) + 1; r = {'t': 'pawn_' + z, 'fen': b.fen(), 'san': s, 'say': '', 'src': src}; L = st.setdefault(z, [])
                if len(L) < CAP: L.append(r)
                else:
                    j = random.randrange(n[z])
                    if j < CAP: L[j] = r
        b.push(m)
with open('/home/claude/data/cand.jsonl', 'a') as f:
    for L in st.values():
        for r in L: f.write(json.dumps(r) + '\n')
print('done', n)
