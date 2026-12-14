import chess.pgn, glob, json, io, re, pickle
games = []; seen = set()
for f in sorted(glob.glob('/home/claude/pgn/*.pgn')):
    fh = open(f, encoding='latin-1')
    while True:
        try: g = chess.pgn.read_game(fh)
        except Exception: continue
        if g is None: break
        h = g.headers; b = g.board(); ucis = []
        try:
            for mv in g.mainline_moves(): ucis.append(mv.uci()); b.push(mv)
        except Exception: continue
        if len(ucis) < 6: continue
        key = (h.get('White', '')[:12], h.get('Black', '')[:12], h.get('Date', '')[:4], ' '.join(ucis[:30]))
        if key in seen: continue
        seen.add(key)
        games.append({'w': h.get('White', ''), 'b': h.get('Black', ''), 'y': h.get('Date', '')[:4], 'ev': h.get('Event', ''), 'site': h.get('Site', ''), 'res': h.get('Result', ''),
                      'eco': h.get('ECO', ''), 'u': ucis, 'start': g.board().fen() if h.get('FEN') else None})
pickle.dump(games, open('/home/claude/pgn/games.pkl', 'wb'))
print(len(games))
