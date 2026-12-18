import json, chess, chess.engine, sys, os, pickle
DEPTH=int(os.environ.get('DEPTH','16'))
CACHE='evalcache.pkl'
cache=pickle.load(open(CACHE,'rb')) if os.path.exists(CACHE) else {}
eng=chess.engine.SimpleEngine.popen_uci(os.environ.get('STOCKFISH', '/usr/games/stockfish').split('|')); 
try: eng.configure({'Threads':2,'Hash':128})
except Exception: eng.configure({'Hash':128})
def an(board, multipv=1):
    k=(board.fen(), multipv, DEPTH)
    if k in cache: return cache[k]
    r=eng.analyse(board, chess.engine.Limit(depth=DEPTH), multipv=multipv)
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
courses=json.load(open('courses.json'))
pathwhy={}
for c in courses:
    for l in c['lines']:
        for i,w in enumerate(l['why']):
            if w: pathwhy.setdefault(' '.join(l['moves'][:i+1]), w)
problems=[]
for c in courses:
    side = chess.WHITE if c['side']=='w' else chess.BLACK
    for l in c['lines']:
        b=chess.Board(); l['evals']=[]; l['auto']={}
        for i,san in enumerate(l['moves']):
            path=' '.join(l['moves'][:i+1])
            if not l['why'][i] and path in pathwhy: l['why'][i]=pathwhy[path]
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
            if mover!=side:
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
        missing=[i for i,w in enumerate(l['why']) if not w]
        if missing: problems.append(f"NOWHY {l['id']} plies {missing}")
pickle.dump(cache, open(CACHE,'wb'))
json.dump(courses, open('courses.checked.json','w'))
eng.quit()
print('\n'.join(problems)); print(len(problems),'problems')
