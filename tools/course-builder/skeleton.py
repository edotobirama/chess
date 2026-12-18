"""Draft a course line: start from a move prefix and follow the masters' main line while >= MIN games,
but for OUR side pick the most popular master move that Stockfish rates within LIM centipawns of its best.
Prints the numbered line, the opponent's main alternatives (for [alt] notes), and the final position's data.
Usage: SIDE=w MIN=150 python skeleton.py "d4 Nf6 c4 g6 g3"  [more prefixes...]"""
import sys, os, chess, chess.engine
sys.path.insert(0, os.path.dirname(__file__))
from research import explore
SIDE = chess.WHITE if os.environ.get('SIDE', 'w') == 'w' else chess.BLACK
MIN = int(os.environ.get('MIN', 150)); LIM = int(os.environ.get('LIM', 35)); MAXPLY = int(os.environ.get('MAXPLY', 26))
eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads': 2, 'Hash': 256})
def ev(b, d=16):
    if b.is_game_over(): return 0
    return eng.analyse(b, chess.engine.Limit(depth=d))['score'].pov(b.turn).score(mate_score=10000)
for prefix in sys.argv[1:]:
    b = chess.Board(); u = []; out = []
    for s in prefix.split(): m = b.parse_san(s); out.append((b.san(m), '')); b.push(m); u.append(m.uci())
    while len(u) < MAXPLY:
        d = explore(u)
        if not d or not d.get('moves'): break
        cands = [(m, m['white'] + m['draws'] + m['black']) for m in d['moves']]
        if cands[0][1] < MIN: break
        if b.turn == SIDE:
            info = eng.analyse(b, chess.engine.Limit(depth=16), multipv=3); best = info[0]['score'].pov(b.turn).score(mate_score=10000)
            pick = None
            for m, n in cands[:4]:
                if n < MIN * 0.5: break
                bb = b.copy(); bb.push(chess.Move.from_uci(m['uci']))
                if best - (-ev(bb)) <= LIM: pick = (m, n); break
            note = ''
            if not pick:
                mv = info[0]['pv'][0]; note = f' [engine choice; masters: {cands[0][0]["san"]}]'
                out.append((b.san(mv), note)); b.push(mv); u.append(mv.uci()); continue
            m, n = pick
        else:
            m, n = cands[0]
            alts = ', '.join(f"{x['san']} {k}" for x, k in cands[1:4] if k >= max(20, n * 0.15))
            note = f' (alts: {alts})' if alts else ''
        mv = chess.Move.from_uci(m['uci'])
        out.append((b.san(mv), f' {n}{note}')); b.push(mv); u.append(m['uci'])
    bb = chess.Board(); line = []
    for san, note in out:
        line.append((f"{bb.fullmove_number}." if bb.turn else (f"{bb.fullmove_number}..." if not line else '')) + san + note); bb.push_san(san)
    print('\n== ' + prefix); print('   ' + '\n   '.join(line))
    info = eng.analyse(b, chess.engine.Limit(depth=20), multipv=2)
    for i in info:
        x = b.copy(); pv = []
        for m in i['pv'][:8]: pv.append(x.san(m)); x.push(m)
        print('   sf', i['score'].white(), ' '.join(pv))
    d = explore(u)
    if d: print('   end', d['white'] + d['draws'] + d['black'], 'games; next', ', '.join(f"{m['san']} {m['white']+m['draws']+m['black']}" for m in d['moves'][:4]))
eng.quit()
