import json, sys, os, pickle, time, urllib.request, urllib.parse, chess, chess.engine
def _load(p):
    for _ in range(20):
        try: return pickle.load(open(p,'rb')) if os.path.exists(p) else {}
        except Exception: time.sleep(0.5)   # another process may be writing it
    return {}
import atexit
_dirty = {}; _last = {}
def _flush(obj, p):
    disk = _load(p); disk.update(obj); obj.update(disk)   # keep what other processes added meanwhile
    tmp = p + '.%d.tmp' % os.getpid(); pickle.dump(obj, open(tmp, 'wb')); os.replace(tmp, p)   # atomic: readers never see half a file
    _dirty[p] = 0; _last[p] = time.time()
def _save(obj, p):
    # the caches are large: write them every 25 new entries or 60 s, and once more at exit
    _dirty[p] = _dirty.get(p, 0) + 1
    if _dirty[p] >= 25 or time.time() - _last.get(p, 0) > 60: _flush(obj, p)
def _atexit():
    for obj, p in ((mc, MC), (ec, EC)):
        if _dirty.get(p): _flush(obj, p)
atexit.register(_atexit)
MC='/tmp/res/masters.pkl'; mc=_load(MC)
EC='/tmp/res/evals.pkl'; ec=_load(EC)
eng=None
def engine():
    global eng
    if eng is None:
        eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads':2,'Hash':96})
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
        mc[k]=d; _save(mc,MC); time.sleep(0.15)
    return mc[k]
def ev(board, depth=20, multipv=4):
    k=(board.fen(),depth,multipv)
    if k not in ec:
        r=engine().analyse(board, chess.engine.Limit(depth=depth), multipv=multipv)
        ec[k]=[(i['score'].white().score(mate_score=10000), [m.uci() for m in i.get('pv',[])]) for i in r]
        _save(ec,EC)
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
