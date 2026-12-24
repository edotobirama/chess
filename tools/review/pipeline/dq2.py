import json,sys,chess,chess.engine
cid,lid=sys.argv[1:3]; d=int(sys.argv[3])
c=next(c for c in json.load(open(f'/tmp/partial_v_{cid}.json')) if c['id']==cid); l=next(l for l in c['lines'] if l['id']==lid)
b=chess.Board()
for m in l['moves']: b.push_san(m)
e=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); r=e.analyse(b,chess.engine.Limit(depth=d)); print('EVAL', r['score'].pov(c['side']=='w').score(mate_score=10000), b.variation_san(r['pv'][:12])); e.quit()
