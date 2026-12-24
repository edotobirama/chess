"""Find candidate positions for the strategic themes in master games (both players 2400+, no engines).
Writes /home/claude/data/cand.jsonl: theme, fen, move, sentence, game. check.py then keeps those the engine confirms."""
import gzip, json, random, sys, time, chess
sys.path.insert(0, '.')
import themes
random.seed(7); CAP = int(sys.argv[1]) if len(sys.argv) > 1 else 2500
out = {k: [] for k in themes.DET}; seen_n = {k: 0 for k in themes.DET}; st = {}; st_n = {}
G = [x.rstrip('\n').split('\t') for x in gzip.open('/home/claude/data/masters_bc.tsv.gz', 'rt')]
G = [g for g in G if max(int(g[5]), int(g[6])) <= 2870 and 'TCEC' not in g[2] and 'CCC' not in g[2]]; random.shuffle(G)
print(len(G), 'games', flush=True); t0 = time.time(); used = set()
for gi, g in enumerate(G):
    b = chess.Board(); src = [g[0], g[1], g[2], g[3][:4], g[4]]
    for i, s in enumerate(g[7].split()):
        try: m = b.parse_san(s)
        except Exception: break
        c = b.turn
        if i >= 14:
            a = b.copy(stack=False); a.push(m); key = None
            for k, f in themes.DET.items():
                x = f(b, m, a, c)
                if not x: continue
                seen_n[k] += 1; r = {'t': k, 'fen': b.fen(), 'san': s, 'say': x, 'src': src}
                if len(out[k]) < CAP: out[k].append(r)
                else:
                    j = random.randrange(seen_n[k])
                    if j < CAP: out[k][j] = r
            if i >= 20 and not b.is_check() and not b.is_capture(m):
                z = themes.structure(b)
                if z:
                    st_n[z] = st_n.get(z, 0) + 1; r = {'t': 'pawn_' + z, 'fen': b.fen(), 'san': s, 'say': '', 'src': src}; L = st.setdefault(z, [])
                    if len(L) < CAP: L.append(r)
                    else:
                        j = random.randrange(st_n[z])
                        if j < CAP: L[j] = r
        b.push(m)
    if gi % 3000 == 0: print(gi, int(time.time() - t0), {k: v for k, v in seen_n.items()}, st_n, flush=True)
with open('/home/claude/data/cand.jsonl', 'w') as f:
    for L in list(out.values()) + list(st.values()):
        for r in L: f.write(json.dumps(r) + '\n')
print('done', int(time.time() - t0), seen_n, st_n)
