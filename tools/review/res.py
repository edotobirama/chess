import json, sys, os, pickle, time, urllib.request, urllib.parse, chess, chess.engine
MC='/tmp/res/masters.pkl'; mc=pickle.load(open(MC,'rb')) if os.path.exists(MC) else {}
EC='/tmp/res/evals.pkl'; ec=pickle.load(open(EC,'rb')) if os.path.exists(EC) else {}
eng=None
def engine():
    global eng
    if eng is None:
        eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads':2,'Hash':256})
    return eng
def masters(ucis, db='masters'):
    k=(db,','.join(ucis))
    if k not in mc:
        if db=='masters': url='https://explorer.lichess.ovh/masters?'+urllib.parse.urlencode({'play':','.join(ucis),'moves':12,'topGames':6})
        else: url='https://explorer.lichess.ovh/lichess?'+urllib.parse.urlencode({'play':','.join(ucis),'moves':12,'topGames':0,'recentGames':0,'speeds':'blitz,rapid,classical','ratings':db})
        d=None
        for _ in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'ChessLearner course research'}), timeout=25) as r: d=json.load(r); break
            except Exception as e: time.sleep(3)
        mc[k]=d; pickle.dump(mc,open(MC,'wb')); time.sleep(0.5)
    return mc[k]
def ev(board, depth=20, multipv=4):
    k=(board.fen(),depth,multipv)
    if k not in ec:
        r=engine().analyse(board, chess.engine.Limit(depth=depth), multipv=multipv)
        ec[k]=[(i['score'].white().score(mate_score=10000), [m.uci() for m in i.get('pv',[])]) for i in r]
        pickle.dump(ec,open(EC,'wb'))
    return ec[k]
def sanpv(board, ucis, n=8):
    b=board.copy(); out=[]
    for u in ucis[:n]:
        m=chess.Move.from_uci(u)
        if m not in b.legal_moves: break
        out.append(b.san(m)); b.push(m)
    return ' '.join(out)
def show(sans, db='masters', depth=20, mpv=4, engine_on=True):
    b=chess.Board(); ucis=[]
    for s in sans.split():
        m=b.parse_san(s); ucis.append(m.uci()); b.push(m)
    d=masters(ucis, db)
    print('==', sans, '| to move', 'W' if b.turn else 'B', '| db', db)
    if d:
        n=d['white']+d['draws']+d['black']; print('  games', n, 'W/D/B %d/%d/%d'%(d['white'],d['draws'],d['black']))
        for m in d['moves'][:8]:
            t=m['white']+m['draws']+m['black']
            sc=(m['white']+0.5*m['draws'])/max(1,t)
            print('   %-7s %6d  %4.0f%%  avg %s'%(m['san'], t, 100*sc, m.get('averageRating','')))
        for g in (d.get('topGames') or [])[:6]:
            print('   game', g['id'], g['white']['name'], '-', g['black']['name'], g.get('year'), g.get('winner'))
    if engine_on:
        for sc,pv in ev(b, depth, mpv): print('   SF %+5d  %s'%(sc, sanpv(b,pv)))
if __name__=='__main__':
    db=os.environ.get('DB','masters'); eo=os.environ.get('NOENG') is None
    for line in sys.argv[1:]: show(line, db=db, engine_on=eo)
    if eng: eng.quit()
