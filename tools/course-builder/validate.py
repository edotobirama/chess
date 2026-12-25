import json, chess, chess.engine, sys, os, pickle
DEPTH=int(os.environ.get('DEPTH','16'))
CACHE='evalcache.pkl'
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'review')); import res as _res
# results are kept row by row in the shared SQLite file (a stopped run goes on where it was); OLDCACHE=1 also reads the old pickle of the first courses
cache=_res.Cache('validate')
if os.environ.get('OLDCACHE') and os.path.exists(CACHE):
    for k,v in pickle.load(open(CACHE,'rb')).items():
        if k not in cache: cache[k]=v
AUTOPLY=int(os.environ.get('AUTOPLY','16'))     # up to this half-move the engine adds its own opponent moves (for the drill)
TAILFROM=int(os.environ.get('TAILFROM','24'))   # from here on a quick look, and a deep one only where the score jumps
eng=chess.engine.SimpleEngine.popen_uci(os.environ.get('STOCKFISH', '/usr/games/stockfish').split('|')); 
try: eng.configure({'Threads':int(os.environ.get('THREADS','1')),'Hash':128})
except Exception: eng.configure({'Hash':128})
TAILD=int(os.environ.get('TAILDEPTH','12'))
def an(board, multipv=1, depth=None):
    d=depth or DEPTH
    k=(board.fen(), multipv, d)
    if k in cache: return cache[k]
    r=eng.analyse(board, chess.engine.Limit(depth=d), multipv=multipv)
    out=[(i['score'].pov(board.turn).score(mate_score=10000), [m.uci() for m in i.get('pv',[])]) for i in r]
    cache[k]=out; return out
def cp_after(board, mv):  # score for the mover after playing mv
    b=board.copy(); b.push(mv)
    if b.is_checkmate(): return 10000
    if b.is_game_over(): return 0
    return -an(b)[0][0]
def san_line(board, ucis, n=4):
    b=board.copy(); out=[]
    for u in ucis[:n]:
        m=chess.Move.from_uci(u)
        if m not in b.legal_moves: break
        out.append(b.san(m)); b.push(m)
    return out
import re, urllib.request, urllib.parse, time
MCACHE='/tmp/masters_top.pkl'
mcache=pickle.load(open(MCACHE,'rb')) if os.path.exists(MCACHE) else {}
def masters(ucis):
    """Lichess masters database at this position: games, results, the main continuations, and model games."""
    k=','.join(ucis)
    if k not in mcache:   # the shared cache of the growing tools (tools/review/res.py) holds the same answers
        mcache[k]=_res.masters(list(ucis))
    d=mcache[k]
    if not d: return None
    n=d['white']+d['draws']+d['black']
    if n<5: return {'n':n}
    mv=[[m['san'], m['white']+m['draws']+m['black'], m['white'], m['draws'], m['black']] for m in d['moves'][:4] if m['white']+m['draws']+m['black']>=3]
    games=[[g['id'], g['white']['name'].replace('..','.'), g['black']['name'].replace('..','.'), g.get('year'), g.get('winner')] for g in d.get('topGames',[])[:4]]
    return {'n':n,'w':d['white'],'d':d['draws'],'b':d['black'],'moves':mv,'games':games}
courses=json.load(open('courses.json'))
ONLY=[x for x in os.environ.get('ONLY','').split(',') if x]
if ONLY: courses=[c for c in courses if c['id'] in ONLY]
pathwhy={}  # (side, path) -> why; a comment written for the other side is reused only if it does not say "you"
import re as _re
for c in json.load(open('courses.json')):
    for l in c['lines']:
        for i,w in enumerate(l['why']):
            if not w: continue
            p=' '.join(l['moves'][:i+1])
            pathwhy.setdefault((c['side'],p), w)
            if not _re.search(r"\b(you|your|yours)\b", w, _re.I): pathwhy.setdefault(('any',p), w)
problems=[]
# ONLYLINES=id,id PREV=file.json: check only those lines; every other line keeps its earlier check (same moves), with today's ideas and plans
ONLYLINES=set(x for x in os.environ.get('ONLYLINES','').split(',') if x)
PREV={l['id']:l for cc in (json.load(open(os.environ['PREV'])) if os.environ.get('PREV') else []) for l in cc['lines']}
for c in courses:
    side = chess.WHITE if c['side']=='w' else chess.BLACK
    for li,l in enumerate(c['lines']):
        def _same_side(P, l):   # the same alternatives and why-nots (by their moves) as the earlier check
            ka=lambda d: sorted((k, a[0], a[1]) for k, v in d.items() for a in v)
            kw=lambda d: sorted((k, w[0]) for k, w0 in d.items() for w in w0)
            return ka(P.get('alts', {}))==ka(l['alts']) and kw(P.get('whynot', {}))==kw(l['whynot'])
        if ONLYLINES and l['id'] not in ONLYLINES and l['id'] in PREV and PREV[l['id']]['moves']==l['moves'] and _same_side(PREV[l['id']], l):
            o=dict(PREV[l['id']])
            for k in ('ideas','idealv','plans','plansx','name','depth','fixedid','master','why','whyx','altlv','wnlv','trap'):
                if k in l: o[k]=l[k]
                elif k in ('whyx','altlv','wnlv','trap','idealv','plansx','master'): o.pop(k, None)
            # today's texts (a blank note takes the shared one for that position, as below), the earlier engine data
            o['why']=[w if (w or str(i) in l.get('whyx',{})) else (pathwhy.get((c['side'],' '.join(l['moves'][:i+1]))) or pathwhy.get(('any',' '.join(l['moves'][:i+1])),'')) for i,w in enumerate(l['why'])]
            o['alts']={k: [[a[0], a[1], next(b[2] for b in l['alts'][k] if b[0]==a[0] and b[1]==a[1])] + list(a[3:]) for a in v] for k, v in PREV[l['id']]['alts'].items()}
            o['whynot']={k: [[w[0], next(b[1] for b in l['whynot'][k] if b[0]==w[0])] + list(w[2:]) for w in v] for k, v in PREV[l['id']]['whynot'].items()}
            c['lines'][li]=o; continue
        # a line that only grew at its end (same moves first): keep the earlier check for those, and for the new
        # moves (Stockfish's own continuation) record the evaluation only
        P=PREV.get(l['id']) if ONLYLINES and l['id'] not in ONLYLINES else None
        K=len(P['moves']) if P and len(P['moves'])<len(l['moves']) and l['moves'][:len(P['moves'])]==P['moves'] and len(P.get('evals',[]))==len(P['moves']) else 0
        if not K: P=None
        b=chess.Board(); l['evals']=[]; l['auto']={}
        for i,san in enumerate(l['moves']):
            if P and i<K:
                path=' '.join(l['moves'][:i+1])
                if not l['why'][i] and str(i) not in l.get('whyx',{}): l['why'][i]=pathwhy.get((c['side'],path)) or pathwhy.get(('any',path),'')
                pa={a[0]:a for a in P['alts'].get(str(i),[])}; la=l['alts'].get(str(i),[])
                if all(a[0] in pa and pa[a[0]][1]==a[1] and len(pa[a[0]])>len(a) for a in la):
                    l['alts'][str(i)]=[a[:3]+list(pa[a[0]][3:]) for a in la]
                    pw={w[0]:w for w in P['whynot'].get(str(i),[])}
                    if all(w[0] in pw for w in l['whynot'].get(str(i),[])): l['whynot'][str(i)]=[w[:2]+list(pw[w[0]][2:]) for w in l['whynot'].get(str(i),[])]
                    if str(i) in (P.get('auto') or {}): l['auto'][str(i)]=P['auto'][str(i)]
                    b.push_san(san); l['evals'].append(P['evals'][i]); continue
            if (P and i>=K) or (i>=TAILFROM and not l['alts'].get(str(i)) and not l['whynot'].get(str(i))):
                path=' '.join(l['moves'][:i+1])
                if not l['why'][i] and str(i) not in l.get('whyx',{}): l['why'][i]=pathwhy.get((c['side'],path)) or pathwhy.get(('any',path),'')
                try: b.push_san(san)
                except Exception as e:
                    problems.append(f"ILLEGAL {l['id']} ply{i} {san} in {' '.join(l['moves'][:i])}"); break
                ev=an(b,1,TAILD)[0][0] if not b.is_game_over() else 0
                l['evals'].append(int(ev if b.turn==chess.WHITE else -ev))
                # a sudden drop: look deeper at that move (yours from 50 cp, the opponent's from 120)
                mv=b.pop(); mine=b.turn==side; sg=1 if b.turn==chess.WHITE else -1
                if len(l['evals'])>1 and sg*(l['evals'][-1]-l['evals'][-2]) < (-50 if mine else -120):
                    top=an(b,1,18)[0]; b.push(mv); after=10000 if b.is_checkmate() else 0 if b.is_game_over() else -an(b,1,18)[0][0]
                    if top[0]-after >= (50 if mine else 120): problems.append(f"TAILLOSS {top[0]-after} {l['id']} ply{i} {san}")
                else:
                    if i-1>=K and sg*(l['evals'][-1]-l['evals'][-2]) > (120 if mine else 50):   # the turn shows up only after the reply: look at the move before
                        rp=b.pop(); w=b.turn; top=an(b,1,18)[0]; b.push(rp); lo=top[0]+an(b,1,18)[0][0]
                        if lo >= (120 if mine else 50): problems.append(f"TAILLOSS {lo} {l['id']} ply{i-1} {l['moves'][i-1]}")
                    b.push(mv)
                continue
            path=' '.join(l['moves'][:i+1])
            if not l['why'][i] and str(i) not in l.get('whyx',{}): l['why'][i]=pathwhy.get((c['side'],path)) or pathwhy.get(('any',path),'')
            try: mv=b.parse_san(san)
            except Exception as e:
                problems.append(f"ILLEGAL {l['id']} ply{i} {san} in {' '.join(l['moves'][:i])}"); break
            mover=b.turn
            if mover==side:
                best=an(b)[0]; played=cp_after(b,mv); loss=best[0]-played
                if loss>45: problems.append(f"LOSS {loss} {l['id']} ply{i} {san} best={b.san(chess.Move.from_uci(best[1][0]))} after {' '.join(l['moves'][:i])}")
            # whynot (our ply i)
            for wn in l['whynot'].get(str(i),[]):
                try: wm=b.parse_san(wn[0])
                except Exception: problems.append(f"ILLEGAL WHYNOT {l['id']} ply{i} {wn[0]}"); continue
                bb=b.copy(); bb.push(wm)
                r=an(bb)[0] if not bb.is_game_over() else (0,[])
                best=an(b)[0]
                wn_loss=best[0]-(-r[0])
                refute=san_line(bb, r[1], 4)
                wn+= [refute, int(-r[0] if mover==chess.WHITE else r[0]), int(wn_loss)]  # eval white pov after whynot, loss
            # alts (opponent ply i)
            for al in l['alts'].get(str(i),[]):
                try: am=b.parse_san(al[0])
                except Exception: problems.append(f"ILLEGAL ALT {l['id']} ply{i} {al[0]}"); continue
                bb=b.copy(); bb.push(am)
                if al[1]=='?':
                    r=an(bb)[0]; al[1]=bb.san(chess.Move.from_uci(r[1][0])); problems.append(f"FILL {l['id']} ply{i} alt {al[0]} -> engine {al[1]} pv {' '.join(san_line(bb,r[1],5))}")
                try: rm=bb.parse_san(al[1])
                except Exception: problems.append(f"ILLEGAL REPLY {l['id']} ply{i} {al[0]} {al[1]}"); continue
                best=an(bb)[0]; played=cp_after(bb,rm); loss=best[0]-played
                bbb=bb.copy(); bbb.push(rm)
                ev = an(bbb)[0][0] if not bbb.is_game_over() else 0
                evw = ev if bbb.turn==chess.WHITE else -ev
                if loss>45: problems.append(f"ALTLOSS {loss} {l['id']} ply{i} {al[0]} {al[1]} best={bb.san(chess.Move.from_uci(best[1][0]))} pv {' '.join(san_line(bb,best[1],5))}")
                cont=san_line(bbb, an(bbb)[0][1], 3) if not bbb.is_game_over() else []
                al+= [int(evw), cont]
            if mover!=side and i<AUTOPLY:
                l.setdefault('auto',{})
                if not isinstance(l['auto'],dict): l['auto']={}
                have={a[0] for a in l['alts'].get(str(i),[])}|{san}
                cands=an(b,4); mainv=cp_after(b,mv); got=[]
                for sc,pv in cands:
                    if not pv: continue
                    am=chess.Move.from_uci(pv[0]); asan=b.san(am)
                    if asan in have or sc < mainv-60: continue
                    bb=b.copy(); bb.push(am)
                    if bb.is_game_over(): continue
                    r=an(bb)[0]; rs=bb.san(chess.Move.from_uci(r[1][0]))
                    bbb=bb.copy(); bbb.push_san(rs); e2=an(bbb)[0][0] if not bbb.is_game_over() else 0
                    got.append([asan, rs, int(e2 if bbb.turn==chess.WHITE else -e2), san_line(bbb, an(bbb)[0][1],3) if not bbb.is_game_over() else []])
                    if len(got)>=2: break
                if got: l['auto'][str(i)]=got
            b.push(mv)
            ev=an(b)[0][0] if not b.is_game_over() else 0
            l['evals'].append(int(ev if b.turn==chess.WHITE else -ev))
        if len(l['evals'])==len(l['moves']):
            fe=l['evals'][-1]
            if (fe< -60 and side==chess.WHITE) or (fe>60 and side==chess.BLACK): problems.append(f"ENDEVAL {fe} {l['id']}")
        # ideas after the theory: demo moves must be legal and sound (the mover's moves near the engine's best)
        if len(l['evals'])==len(l['moves']):
            for k_i,idea in enumerate(l.get('ideas',[])):
                demo=[re.sub(r'^\d+\.+','',x) for x in idea[2] if not re.match(r'^\d+\.+$',x)]; idea[2]=demo
                lv=(l.get('idealv') or [None]*99)[k_i]
                endp=len(l['moves'])
                if lv:
                    for ply_,lev_ in l.get('depth',[]):
                        if lv[0] < lev_: endp=min(endp, ply_)
                bb=chess.Board()
                for mm in l['moves'][:endp]: bb.push_san(mm)
                ok=True
                for j,ds in enumerate(demo):
                    try: dm=bb.parse_san(ds)
                    except Exception: problems.append(f"ILLEGAL IDEA {l['id']} '{idea[0]}' {ds} at {bb.fen()}"); ok=False; break
                    best=an(bb)[0]; played=cp_after(bb,dm); loss=best[0]-played
                    lim = 70 if bb.turn==side else 150
                    if loss>lim: problems.append(f"IDEALOSS {loss} {l['id']} '{idea[0]}' {ds} best={bb.san(chess.Move.from_uci(best[1][0]))} pv {' '.join(san_line(bb,best[1],5))}")
                    bb.push(dm)
                if ok and demo and not bb.is_game_over():
                    e=an(bb)[0][0]; idea.append(int(e if bb.turn==chess.WHITE else -e))
            ucis=[m.uci() for m in b.move_stack]
            ms=masters(ucis)
            if ms: l['master']=ms
            if not l.get('ideas'): problems.append(f"NOIDEAS {l['id']}")
        missing=[i for i,w in enumerate(l['why']) if not w and str(i) not in l.get('whyx',{})]
        if missing: problems.append(f"NOWHY {l['id']} plies {missing}")
json.dump(courses, open('courses.checked.json' if not ONLY else os.environ.get('PARTIAL','/tmp/courses.partial.json'),'w'))
eng.quit()
print('\n'.join(problems)); print(len(problems),'problems')
