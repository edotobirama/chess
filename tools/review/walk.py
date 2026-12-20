import sys, os
sys.path.insert(0,'/tmp/res')
from res import *
def walk(sans, db='masters', top=6):
    b=chess.Board(); ucis=[]
    toks=sans.split()
    for i in range(len(toks)+1):
        d=masters(ucis, db)
        if d:
            n=d['white']+d['draws']+d['black']
            mv=' '.join('%s:%d(%.0f%%)'%(m['san'], m['white']+m['draws']+m['black'], 100*(m['white']+0.5*m['draws'])/max(1,m['white']+m['draws']+m['black'])) for m in d['moves'][:top])
            nxt=toks[i] if i<len(toks) else '-'
            print('%2d %s n=%d next=%s | %s'%(i, 'W' if b.turn else 'B', n, nxt, mv))
        if i<len(toks):
            m=b.parse_san(toks[i]); ucis.append(m.uci()); b.push(m)
walk(sys.argv[1], os.environ.get('DB','masters'))
