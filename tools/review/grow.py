"""Draft what the coverage check still needs below each gap: the subtree of your answers and the opponent's
frequent replies, down to the depth's main-line length. Your move = the masters' most played move among those
within 35 cp of Stockfish's best (else Stockfish's best). Prints one block per gap, for writing lines.
usage: python3 grow.py <course> [levels 6-7]"""
import os, sys, io, contextlib, json, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage, bandtree, res
cid = sys.argv[1]; a, b = ((sys.argv[2] if len(sys.argv) > 2 else '6-7').split('-') + ['7'])[:2]
LV = list(range(int(a), int(b) + 1))
cs = coverage.slim(cid); c = next(x for x in cs if x['id'] == cid); side = c['side']
PREF = set(c.get('prefer', []))
root = [x for x in (c.get('root') or ' '.join(c['lines'][0]['moves'][:5 if side == 'w' else 6])).split() if x != '-']
t = bandtree.build(root, side, exclude=[tuple(x.split()) for x in c.get('exclude', [])])
LIM = {n: len(coverage.line_at(c['lines'][0], n)[0]) for n in LV}
CP = {n: coverage.course_positions(c, n) for n in LV}
POS = {n: CP[n][0] for n in LV}
END = {n: CP[n][1] for n in LV}
def known(bd, n): f = coverage.k4(bd); return f in POS[n] or f in END[n]
def stats(path, n):
    if n <= 6:
        nd = bandtree.walk(t, list(path[len(root):])); tot = nd['n'][n] if nd else 0
        bs = {m: k['n'][n] for m, k in nd['k'].items()} if nd else {}
        if n == 6:
            ms = coverage.masters_node(list(path))
            if ms:
                tot += ms[0]
                for m, v in ms[1].items(): bs[m] = bs.get(m, 0) + v
        if tot >= coverage.MIN_GAMES[n]: return (tot, bs)
    elif True:
        ms = coverage.masters_node(list(path))
        if ms and ms[0] >= coverage.MIN_GAMES[n]: return ms
    # too few games at this level: widen to the neighbouring levels, as coverage.py does
    nd = bandtree.walk(t, list(path[len(root):])); ms = coverage.masters_node(list(path)); best = None
    for w in range(1, 6):
        bands = [k for k in range(n - w, n + w + 1) if 1 <= k <= 6]
        tot = sum(nd['n'][k] for k in bands) if nd else 0
        bs = {m: sum(kk['n'][k] for k in bands) for m, kk in nd['k'].items()} if nd else {}
        if ms and n + w >= 6:
            tot += ms[0]
            for m, v in ms[1].items(): bs[m] = bs.get(m, 0) + v
        best = (tot, bs) if tot else best
        if tot >= coverage.MIN_GAMES[n]: return best
    return best
def board(path):
    bd = chess.Board()
    for m in path: bd.push_san(m)
    return bd
_pk = {}
def pick(path, n):
    k = (tuple(path), n)
    if k in _pk: return _pk[k]
    bd = board(path); sf = res.ev(bd, 14, 4); best = sf[0][0]; sg = 1 if bd.turn == chess.WHITE else -1
    sc = {}
    for s, pv in sf:
        if pv: sc[bd.san(chess.Move.from_uci(pv[0]))] = s
    ms = coverage.masters_node(list(path)); ok = []
    for m, cnt in sorted((ms[1] if ms else {}).items(), key=lambda x: -x[1]):
        if m in sc and sg * (best - sc[m]) <= 35: ok.append(m)
    for m in sc:
        if m not in ok and sg * (best - sc[m]) <= 35: ok.append(m)
    mv = ok[0] if ok else bd.san(chess.Move.from_uci(sf[0][1][0]))
    if len(path) < 14:   # early on the course's own system counts for more: its moves are looked at even when they are not among the engine's first four
        for m_ in bd.legal_moves:
            s_ = bd.san(m_)
            if s_.rstrip('+#') in PREF and s_ not in sc:
                b2 = bd.copy(); b2.push(m_); r_ = None if b2.is_game_over() else res.ev(b2, 13, 1)
                if r_ and r_[0][0] is not None: sc[s_] = r_[0][0]
        cnt_ = ms[1] if ms else {}; ok += [m for m in sorted(sc, key=lambda m: (-cnt_.get(m, 0), -sg * sc[m])) if m not in ok and m.rstrip('+#') in PREF and sg * (best - sc[m]) <= 50]
    pref = [m for m in ok if m.rstrip('+#') in PREF]
    if pref: mv = pref[0]
    # a move that brings the game back into the course, now or after the opponent's usual replies, saves a lesson
    bestt = 0
    for m in ok:
        b2 = bd.copy(); b2.push_san(m)
        if known(b2, n): t = 1.0
        else:
            st = stats(tuple(path) + (m,), n); t = 0
            if st and st[0]:
                for r, cnt in st[1].items():
                    try:
                        b3 = b2.copy(); b3.push_san(r)
                    except Exception: continue
                    if known(b3, n): t += cnt / st[0]
        if t > bestt + 0.15: bestt, mv = t, m
    _pk[k] = (mv, sc.get(mv, best)); return _pk[k]
tree = {}   # path tuple (their move just played) -> {'our': san, 'lv': min level, 'kids': {m: (sh, reach, n)}}
def grow(path, reach, n):
    path = tuple(path); nd = tree.setdefault(path, {'lv': n, 'kids': {}}); nd['lv'] = min(nd['lv'], n)
    if 'our' not in nd: nd['our'], nd['ev'] = pick(path, n)
    our = nd['our']
    p2 = path + (our,); bd = board(p2)
    if len(p2) >= LIM[n]: return
    if known(bd, n): nd['transp'] = True; return
    st = stats(p2, n)
    if not st or st[0] < coverage.MIN_GAMES[n]: return
    tot, bs = st; sh_t, r_t = coverage.TH[n]
    for m, k in sorted(bs.items(), key=lambda x: -x[1]):
        sh = k / tot
        if sh < sh_t or reach * sh < r_t: continue
        try: bd2 = bd.copy(); bd2.push_san(m)
        except Exception: continue
        if known(bd2, n): continue
        old = nd['kids'].get(m)
        nd['kids'][m] = (sh, max(reach * sh, old[1] if old else 0), min(n, old[2] if old else n))
        grow(p2 + (m,), reach * sh, n)
with contextlib.redirect_stdout(io.StringIO()):
    out = coverage.run(cid, LV, quiet=True)
gaps = {}
for n, gs in out.items():
    for kind, path, m, sh, reach, k in gs:
        key = tuple(path) + (m,)
        gaps.setdefault(key, []).append((n, kind, reach))
for key, lst in sorted(gaps.items(), key=lambda x: (len(x[0]), x[0])):
    for n, kind, reach in lst: grow(key, reach, n)
def show(path, ind):
    nd = tree[path]; our = nd['our']
    s = f"{' ' * ind}{path[-1]} -> {our}  [{nd['lv']}+ ev {nd['ev']:+d}]" + (' (transposes)' if nd.get('transp') else '')
    print(s)
    for m, (sh, r, n) in sorted(nd['kids'].items(), key=lambda x: -x[1][1]):
        print(f"{' ' * (ind + 2)}.. {m} {sh:.0%} r{r:.2%} {n}+"); show(path + (our, m), ind + 4)
import pickle; pickle.dump({'tree': tree, 'gaps': gaps, 'root': root, 'LIM': LIM}, open(os.environ.get('GROWPKL', '/tmp/grow.pkl'), 'wb'))
print('limits', LIM, 'gaps', len(gaps))
for key, lst in sorted(gaps.items(), key=lambda x: (len(x[0]), x[0])):
    print('\n##', ' '.join(key[len(root):-1]), '||', key[-1], lst[0][1][:4], 'ply', len(key))
    show(key, 2)
if res.eng: res.eng.quit()
