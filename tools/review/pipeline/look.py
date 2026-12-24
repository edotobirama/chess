import json,sys,chess,chess.engine
f,lid,ply=sys.argv[1],sys.argv[2],int(sys.argv[3])
l=next(l for c in json.load(open(f)) for l in c['lines'] if l['id']==lid); b=chess.Board()
for m in l['moves'][:ply]: b.push_san(m)
print(b.fen(), l['moves'][ply:]); e=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish')
for d in (18,20,24):
    for r in e.analyse(b,chess.engine.Limit(depth=d),multipv=3): print(d,r['score'].white(),b.variation_san(r['pv'][:6]))
mv=b.parse_san(l['moves'][ply]); r=e.analyse(b,chess.engine.Limit(depth=24),root_moves=[mv]); print('played',l['moves'][ply],r['score'].white()); e.quit()
