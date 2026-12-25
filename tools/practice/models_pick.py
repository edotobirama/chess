"""Model games for the opening courses: recent master games that follow a course as far as possible and that its side wins cleanly.
1) python3 models_pick.py find    -> /home/claude/data/mg_cand.json  (the best candidates of every course)
2) python3 models_pick.py screen  -> /home/claude/data/mg_screen.json (a quick engine look: did the winner play well?), then the three best
3) python3 models_pick.py deep    -> tools/practice/models.json (the chosen games with evaluations; models.py writes the lessons)
Games: Lichess broadcasts, CC BY-SA 4.0. Courses that already have their games are skipped; FORCE=1 starts again."""
import gzip, io, json, os, sys, time, collections, chess, chess.engine, chess.pgn
H = os.path.dirname(os.path.abspath(__file__)); D = '/home/claude/data'; CJ = H + '/../course-builder/courses.checked.json'
sys.path.insert(0, H + '/../review')
def key(b): return hash((b.pawns, b.knights, b.bishops, b.rooks, b.queens, b.kings, b.occupied_co[True], b.turn, b.castling_rights))
def load(p, d): return json.load(open(p)) if os.path.exists(p) else d
def courses():
    C = json.load(open(CJ)); C = [c for c in C if c['id'] not in os.environ.get('SKIP', '').split(',')]; done = {} if os.environ.get('FORCE') else load(H + '/models.json', {})
    return [c for c in C if c['id'] not in done and c['id'] not in ('damiano_w', 'latvian_w', 'elephant_w')]
def find():
    old = {} if os.environ.get('FORCE') else load(D + '/mg_cand.json', {}); C = [c for c in courses() if c['id'] not in old]; S = {}; own = {}
    if not C: return
    for c in C:
        s = {}
        for l in c['lines']:
            b = chess.Board()
            for i, m in enumerate(l['moves'][:40]): b.push_san(m); s.setdefault(key(b), i + 1)
        S[c['id']] = s; b = chess.Board(); rt = [m for m in (c.get('root') or '').split() if m != '-']; [b.push_san(m) for m in rt]; own[c['id']] = key(b) if rt else None
    out = {c['id']: [] for c in C}; side = {c['id']: '1-0' if c['side'] == 'w' else '0-1' for c in C}; n = 0; t = time.time()
    for row in gzip.open(D + '/masters_bc.tsv.gz', 'rt'):
        w, bl, ev, date, res, we, be, mv = row.rstrip('\n').split('\t')
        if res not in ('1-0', '0-1') or max(int(we), int(be)) > 2870 or min(int(we), int(be)) < 2300 or 'TCEC' in ev or 'CCC' in ev: continue
        M = mv.split()
        if not 44 <= len(M) <= 110: continue
        b = chess.Board(); K = []
        try:
            for s in M[:40]: b.push_san(s); K.append(key(b))
        except ValueError: continue
        ks = set(K); n += 1
        for c in C:
            i = c['id']
            if side[i] != res or own[i] and own[i] not in ks: continue
            s = S[i]; dp = max((j + 1 for j, k in enumerate(K) if k in s), default=0)
            if dp < 9: continue
            e = min(int(we), int(be)); sc = min(dp, 26) * 14 + (e - 2300) * .55 + (max(int(we), int(be)) - 2300) * .25 - max(0, len(M) - 80) * 3
            L = out[i]; L.append([round(sc), dp, [w, bl, ev, date, res, we, be], M]); L.sort(key=lambda x: -x[0]); del L[24:]
    json.dump({**old, **out}, open(D + '/mg_cand.json', 'w')); print(n, 'games', round(time.time() - t), 's'); print({i: (len(L), [x[1] for x in L[:4]]) for i, L in out.items()})
def classics():
    """also the games that the masters database names for the positions of a course: often the famous ones"""
    import sqlite3, zlib, pickle, urllib.request
    import res
    cand = json.load(open(D + '/mg_cand.json')); db = sqlite3.connect(res.DB, timeout=120); PG = load(D + '/mg_pgn.json', {}); DN = load(D + '/mg_done.json', [])
    for c in courses():
        i = c['id']
        if i in DN: continue
        cand.setdefault(i, []); W = 'white' if c['side'] == 'w' else 'black'; seen = set(); best = {}; root = len([m for m in (c.get('root') or '').split() if m != '-'])
        for l in c['lines']:
            b = chess.Board(); u = []
            for j, m in enumerate(l['moves'][:34]):
                mv = b.parse_san(m); u.append(mv.uci()); b.push(mv); k = 'masters|' + ','.join(u)
                if j + 1 < max(root, 5) or k in seen: continue
                seen.add(k); r = db.execute('select v from masters where k=?', (k,)).fetchone()
                if not r: continue
                for g in pickle.loads(zlib.decompress(r[0])).get('topGames') or []:
                    if g.get('winner') == W: best[g['id']] = [max(j + 1, best.get(g['id'], [0])[0]), g]
        R = []
        for gid, (dp, g) in best.items():
            a, z = g['white']['rating'], g['black']['rating']; e = min(a, z)
            if e < 2200 or max(a, z) > 2895: continue
            R.append((min(dp, 26) * 14 + (e - 2300) * .55 + (max(a, z) - 2300) * .25, dp, gid, g))
        R.sort(key=lambda x: -x[0]); n = 0
        for sc, dp, gid, g in R[:16]:
            if gid not in PG:
                res._turn()
                try:
                    with urllib.request.urlopen(urllib.request.Request('https://explorer.lichess.ovh/masters/pgn/' + gid, headers={'User-Agent': 'ChessLearner course research'}), timeout=25) as f: PG[gid] = f.read().decode()
                except Exception as e: print(gid, str(e)[:60]); time.sleep(3); continue
            pass
            q = chess.pgn.read_game(io.StringIO(PG[gid])); b = q.board(); M = []
            for mv in q.mainline_moves(): M.append(b.san(mv)); b.push(mv)
            if not 40 <= len(M) <= 120: continue
            h = q.headers; cand[i].append([round(sc), dp, [h.get('White', ''), h.get('Black', ''), h.get('Event', ''), h.get('Date', '')[:10], h.get('Result', ''), str(g['white']['rating']), str(g['black']['rating'])], M]); n += 1
        have = set(); L = []
        for x in sorted(cand[i], key=lambda x: -x[0]):
            t = ' '.join(x[3][:40])
            if t not in have: have.add(t); L.append(x)
        cand[i] = L[:30]; print(i, len(best), 'named', n, 'added', len(cand[i]), flush=True); json.dump(PG, open(D + '/mg_pgn.json', 'w')); json.dump(cand, open(D + '/mg_cand.json', 'w')); DN.append(i); json.dump(DN, open(D + '/mg_done.json', 'w'))
def cp(s): return max(-1500, min(1500, s.white().score(mate_score=1500)))
def good(x, ev):
    """how good a lesson the game is, or None: the winner must win on the board and not give the win back on the way"""
    sg = 1 if x[2][4] == '1-0' else -1
    me = [max(0, sg * (ev[j] - ev[j + 1])) for j in range(len(x[3])) if (j % 2 == 0) == (sg > 0) and sg * ev[j + 1] < 700]; op = [max(0, sg * (ev[j + 1] - ev[j])) for j in range(len(x[3])) if (j % 2 == 1) == (sg > 0) and sg * ev[j] < 600]
    if sg * ev[-1] < 250 or max(me, default=0) > 170: return None
    return x[0] - 6.6 * sum(me) / max(1, len(me)) - max(0, max(op, default=0) - 260) * .4
def screen():
    cand = json.load(open(D + '/mg_cand.json')); sc = load(D + '/mg_screen.json', {}); e = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); e.configure({'Hash': 64})
    for i, L in cand.items():
        ok = 0
        for x in L[:20]:
            g = ' '.join(x[3])
            if g in sc: ok += good(x, sc[g]) is not None; continue
            if ok >= 5: break
            b = chess.Board(); ev = [20]
            for m in x[3]:
                b.push_san(m); ev.append((-1500 if b.turn else 1500) if b.is_checkmate() else cp(e.analyse(b, chess.engine.Limit(depth=11))['score']))
            sc[g] = ev; ok += good(x, ev) is not None
        json.dump(sc, open(D + '/mg_screen.json', 'w'))
    e.quit()
def choose():
    cand = json.load(open(D + '/mg_cand.json')); sc = json.load(open(D + '/mg_screen.json')); used = {' '.join(g['moves']) for L in load(H + '/models.json', {}).values() for g in L}; out = {}
    for i, L in cand.items():
        R = []
        for x in L[:20]:
            g = ' '.join(x[3]); ev = sc.get(g)
            if not ev or g in used: continue
            q = good(x, ev)
            if q is None: continue
            R.append((q, x))
        R.sort(key=lambda z: -z[0]); pick = []
        for q, x in R:   # different lines, different winners where possible
            head = tuple(x[3][:min(x[1], 12)]); win = x[2][0 if x[2][4] == '1-0' else 1]
            if any(p[0] == head for p in pick) or sum(p[1] == win for p in pick) >= 1: continue
            pick.append((head, win, x))
            if len(pick) == 3: break
        for q, x in R:
            if len(pick) >= 3: break
            if not any(p[2] is x for p in pick): pick.append((None, None, x))
        out[i] = [p[2] for p in pick]; used |= {' '.join(p[2][3]) for p in pick}
    return out
def deep():
    P = {k: v for k, v in choose().items() if not os.environ.get('ONLY') or k in os.environ['ONLY'].split(',')}; M = {} if os.environ.get('FORCE') else load(H + '/models.json', {}); e = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); e.configure({'Hash': 128})
    for i, L in P.items():
        if i in M: continue
        if not L: print(i, 'no game'); continue
        G = []
        for x in L:
            b = chess.Board(); ev = []
            for j, m in enumerate(x[3]):
                if j >= min(x[1], 16) - 2:
                    r = e.analyse(b, chess.engine.Limit(depth=15), multipv=2); ev.append([[cp(z['score']), b.san(z['pv'][0]), [y.uci() for y in z['pv'][:6]]] for z in r])
                else: ev.append(None)
                b.push_san(m)
            last = None if b.is_game_over() else [cp(z['score']) for z in [e.analyse(b, chess.engine.Limit(depth=15))]][0]
            G.append({'at': x[1], 'src': x[2], 'moves': x[3], 'ev': ev, 'last': last})
        M[i] = G; json.dump(M, open(H + '/models.json', 'w'), separators=(',', ':')); print(time.strftime('%H:%M'), i, [(g['src'][0], g['src'][1], g['at'], len(g['moves'])) for g in G], flush=True)
    e.quit(); print('DEEPDONE')
if __name__ == '__main__':
    if sys.argv[1] == 'choose':
        for i, L in choose().items(): print(i, [(x[2][0], x[2][1], x[2][5], x[2][6], x[2][3][:4], x[1], len(x[3])) for x in L])
    else: {'find': find, 'classics': classics, 'screen': screen, 'deep': deep}[sys.argv[1]]()
