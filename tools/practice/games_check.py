# Stockfish on every move of the famous games: writes games_eval.json {id: [[ev before (hero), best san, gap to second, played ev, need], ...]}; also material, for reading the notes against the facts
import chess, chess.engine, json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from plus_games import GAMES
E = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish' if os.path.exists('/usr/games/stockfish') else 'stockfish'); E.configure({'Threads': 1, 'Hash': 128})
P = os.path.dirname(os.path.abspath(__file__)) + '/games_eval.json'
R = json.load(open(P)) if os.path.exists(P) else {}
val = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
def cp(s, side): return s.pov(side).score(mate_score=3000)
for g in GAMES:
    if g['id'] in R: continue
    b = chess.Board(); hero = g['hero'] == 'w'; out = []
    for san in g['moves'].split():
        m = b.parse_san(san); row = None
        if b.turn == hero and len(b.move_stack) >= 10 and b.legal_moves.count() > 1:
            I = E.analyse(b, chess.engine.Limit(nodes=1200000), multipv=2)
            first = E.analyse(b, chess.engine.Limit(nodes=12000))['pv'][0]
            pl = cp(I[0]['score'], hero) if I[0]['pv'][0] == m else -cp(E.analyse(chess.Board(b.fen()), chess.engine.Limit(nodes=600000), root_moves=[m])['score'], not hero)
            row = [cp(I[0]['score'], hero), b.san(I[0]['pv'][0]), cp(I[0]['score'], hero) - cp(I[1]['score'], hero), pl, first == m]
        mat = sum((1 if p.color == hero else -1) * val[p.piece_type] for p in b.piece_map().values())
        out.append([san, row, mat]); b.push(m)
    R[g['id']] = out; json.dump(R, open(P, 'w')); print(g['id'], flush=True)
E.quit()
