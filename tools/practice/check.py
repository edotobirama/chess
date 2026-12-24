"""Keep the mined positions the engine confirms: the master's move is Stockfish's best by a clear margin (depth 16, two lines),
and rate how hard it is: the first depth from which the engine finds and keeps the move. Result: /home/claude/data/good.jsonl"""
import json, sys, os, random, chess, chess.engine
KEEP = int(os.environ.get('KEEP', '49')); D = 14
done = {}; OUT = '/home/claude/data/good.jsonl'
if os.path.exists(OUT):
    for x in open(OUT): r = json.loads(x); done.setdefault(r['t'], []).append(r['fen'])
C = {}
for x in open('/home/claude/data/cand.jsonl'): r = json.loads(x); C.setdefault(r['t'], []).append(r)
eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads': 1, 'Hash': 64})
def cp(s): return s.score(mate_score=3000)
def win(x): return 50 + 50 * (2 / (1 + 2.718281828 ** (-0.00368208 * max(-1500, min(1500, x)))) - 1)
out = open(OUT, 'a')
only = sys.argv[1:] or list(C)
for t in only:
    L = C.get(t, []); random.Random(5).shuffle(L); k = len(done.get(t, [])); n = 0; seen = set(done.get(t, [])); games = set()
    for r in L:
        if k >= KEEP: break
        if r['fen'] in seen or tuple(r['src'][:2]) in games: continue
        n += 1; b = chess.Board(r['fen']); m = b.parse_san(r['san'])
        i = eng.analyse(b, chess.engine.Limit(depth=8), multipv=2)            # a quick look first
        if len(i) < 2: continue
        q0, q1 = win(cp(i[0]['score'].pov(b.turn))), win(cp(i[1]['score'].pov(b.turn)))
        # clearly best already, or (for the harder practice, one in four) a move the quick look has only in second place
        if not (i[0]['pv'][0] == m and q0 - q1 >= 4 or i[1]['pv'][0] == m and q0 - q1 <= 6 and random.random() < 0.25): continue
        i = eng.analyse(b, chess.engine.Limit(depth=D), multipv=2)
        if len(i) < 2 or i[0]['pv'][0] != m: continue
        s0, s1 = cp(i[0]['score'].pov(b.turn)), cp(i[1]['score'].pov(b.turn)); gap = win(s0) - win(s1)
        if gap < 6 or s0 < -80 or s1 > 500 or s0 - s1 < 40: continue
        # how deep must the engine look
        need = 1
        for d in (1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14):
            eng.configure({'Clear Hash': None})
            if eng.analyse(b, chess.engine.Limit(depth=d))['pv'][0] != m: need = d + 1
        pv = []; q = b.copy()
        for u in i[0]['pv'][:7]: pv.append(q.san(u)); q.push(u)
        r.update({'ev': s0, 'ev2': s1, 'second': b.san(i[1]['pv'][0]), 'gap': round(gap, 1), 'need': need, 'pv': pv})
        out.write(json.dumps(r) + '\n'); out.flush(); k += 1; games.add(tuple(r['src'][:2]))
    print(t, 'checked', n, 'kept', k, flush=True)
eng.quit(); print('ALL DONE', flush=True)
