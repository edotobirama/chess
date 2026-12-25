"""Checks plus_endings.py move by move with the endgame tables (local files for up to five pieces, the Lichess server for more, Stockfish for ten)
and writes endings.json {lesson: {ply: [moves that keep the result]}} for build.py."""
import chess, chess.syzygy, chess.engine, json, os, re, sys, time, urllib.request, urllib.parse, urllib.error
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import plus_endings as PE
T = chess.syzygy.open_tablebase('/home/claude/data/tb345'); MEM = {}; CF = '/home/claude/data/endings_cache.json'
if os.path.exists(CF): MEM = json.load(open(CF))
W = {'win': 1, 'cursed-win': 0, 'draw': 0, 'blessed-loss': 0, 'loss': -1}
def tb(f):
    if f in MEM: return MEM[f]
    for t in range(6):
        try:
            r = json.load(urllib.request.urlopen(urllib.request.Request('https://tablebase.lichess.ovh/standard?fen=' + urllib.parse.quote(f.replace(' ', '_')), headers={'User-Agent': 'ChessLearner course research'}), timeout=20))
            MEM[f] = {'c': r['category'], 'd': r.get('dtm'), 'm': [[m['san'], m['category'], m.get('dtm')] for m in r['moves']]}; time.sleep(.2); return MEM[f]
        except urllib.error.HTTPError as e: time.sleep(65 if e.code == 429 else 2)
        except Exception: time.sleep(2)
def keepers(b):
    r = tb(b.fen()); v = W[r['c']]; return v, [m[0] for m in r['m'] if -W[m[1]] == v], {m[0]: m[2] for m in r['m']}
eng = None; out = {}; bad = 0
for t in PE.ENDINGS:
    if len(sys.argv) > 1 and t['id'] not in sys.argv[1:]: continue
    b = chess.Board(t['fen']); hero = b.turn; assert hero == (t['hero'] == 'w'), t['id']; big = len(b.piece_map()) > 7; res = {}; toks = [x for x in re.findall(r'\{[^}]*\}|\S+', t['line']) if x[0] != '{']; msgs = []
    want = {'win': 1, 'draw': 0}[t['goal']]
    for i, x in enumerate(toks):
        ask = x[0] == '?'; acc = x.lstrip('?').split('/'); 
        try: m = b.parse_san(acc[0])
        except Exception as e: msgs.append(f'ILLEGAL {i} {x} {b.fen()}'); break
        san = b.san(m)
        if san != acc[0]: msgs.append(f'{acc[0]} should be written {san}')
        if big:
            if b.turn == hero and ask:
                if not eng: eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Hash': 128})
                r = eng.analyse(b, chess.engine.Limit(time=8), multipv=6); good = [b.san(z['pv'][0]) for z in r if z['score'].pov(hero).score(mate_score=9999) > 500]
                if san not in good: msgs.append(f'{san} not winning by engine: {good}')
                res[i] = good
        elif len(b.piece_map()) > 2:
            v, k, d = keepers(b)
            if b.turn == hero:
                if v != want: msgs.append(f'{i} position is {v}, want {want}: {b.fen()}')
                if san not in k: msgs.append(f'SPOILS {i} {san}; keep {k}')
                if ask:
                    if len(k) > 3: msgs.append(f'NOT EXACT {i} {san}: {len(k)} moves keep the result {k[:8]}')
                    res[i] = [san] + [y for y in k if y != san]
            elif t['goal'] == 'win' and d.get(san) is not None and tb(b.fen())['d'] is not None:
                best = max(abs(z) for z in d.values() if z is not None)
                if best - abs(d[san]) > 16: msgs.append(f'  weak defence {i} {san} dtm {d[san]} best {best} {[q for q, z in d.items() if z is not None and abs(z) == best][:3]}')
            elif t['goal'] == 'draw' and san not in k: msgs.append(f'  the opponent blunders {i} {san}')
        b.push(m)
    out[t['id']] = res; print(t['id'], 'asked', len(res), 'exact', sum(len(v) == 1 for v in res.values()), 'end', b.fen()); bad += len([m for m in msgs if m[0] != ' '])
    for m in msgs: print('    ', m)
    json.dump(MEM, open(CF, 'w'))
if len(sys.argv) == 1: json.dump(out, open(H + '/endings.json', 'w'))
print(bad, 'problems'); eng and eng.quit()
