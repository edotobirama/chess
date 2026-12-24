import json, sys, os, pickle, time, urllib.request, urllib.parse, urllib.error, chess, chess.engine
import sqlite3, zlib
# results of the masters database and of Stockfish, shared by every tool: one row per question (a big pickle was read and
# written in full by every process, which cost a gigabyte of memory each)
DB = os.environ.get('RESDB', '/tmp/res/cache.db')
class Cache:
    def __init__(self, table):
        os.makedirs(os.path.dirname(DB), exist_ok=True)
        self.t = table; self.c = sqlite3.connect(DB, timeout=120, isolation_level=None)
        self.c.execute('pragma journal_mode=wal'); self.c.execute('pragma synchronous=off')
        self.c.execute(f'create table if not exists {table} (k text primary key, v blob)'); self.last = {}
    def key(self, k): return '|'.join(str(x) for x in k)
    def __contains__(self, k):
        k = self.key(k)
        if k in self.last: return True
        r = self.c.execute(f'select v from {self.t} where k=?', (k,)).fetchone()
        if r is None: return False
        if len(self.last) > 20000: self.last.clear()
        self.last[k] = pickle.loads(zlib.decompress(r[0])); return True
    def __getitem__(self, k):
        if k not in self: raise KeyError(k)
        return self.last[self.key(k)]
    def __setitem__(self, k, v):
        self.last[self.key(k)] = v
        for _ in range(5):
            try: self.c.execute(f'insert or replace into {self.t} values (?,?)', (self.key(k), zlib.compress(pickle.dumps(v), 1))); return
            except sqlite3.OperationalError: time.sleep(1)
def _save(obj, p): pass
MC = EC = None; mc = Cache('masters'); ec = Cache('evals')
eng=None
def engine():
    global eng
    if eng is None:
        eng=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Threads':1,'Hash':96})
    return eng
def _turn(gap=0.2):
    # all processes together ask at most five questions a second
    import fcntl
    with open('/tmp/res/turn','a+') as f:
        fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); x=f.read().strip(); w=(float(x) if x else 0)+gap-time.time()
        if 0<w<5: time.sleep(w)
        f.seek(0); f.truncate(); f.write(str(time.time()))
def masters(ucis, db='masters'):
    k=(db,','.join(ucis))
    if k not in mc:
        if db=='masters': url='https://explorer.lichess.ovh/masters?'+urllib.parse.urlencode({'play':','.join(ucis),'moves':12,'topGames':6})
        else: url='https://explorer.lichess.ovh/lichess?'+urllib.parse.urlencode({'play':','.join(ucis),'moves':12,'topGames':0,'recentGames':0,'speeds':'blitz,rapid,classical','ratings':db})
        d=None
        for t in range(8):
            _turn()
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent':'ChessLearner course research'}), timeout=25) as r: d=json.load(r); break
            except urllib.error.HTTPError as e: time.sleep(65 if e.code==429 else 3)
            except Exception as e: time.sleep(3)
        if d is None: return None   # not kept: asked again next time
        mc[k]=d
    return mc[k]
def ev(board, depth=20, multipv=4):
    depth=min(depth, int(os.environ.get('RESD', '99')))   # a quicker look while a course is growing; validate.py looks again at the end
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
