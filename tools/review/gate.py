# move-quality gate: gate.py <candidate> <previous published>: every changed line, every sudden drop looked at again (depth 20)
import json,sys,chess,chess.engine
A={l['id']:l for c in json.load(open(sys.argv[2])) for l in c['lines']}; e=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); e.configure({'Hash':128})
n=s=0; seen={}; bad=[]; base={l['id']:len(l['moves']) for c in json.load(open('/tmp/pub_candidate.json')) for l in c['lines']}
for c in json.load(open(sys.argv[1])):
    sg=1 if c['side']=='w' else -1
    for l in c['lines']:
        if l['id'] in A and A[l['id']]['moves']==l['moves']: continue
        n+=1; ev=[sg*x for x in l['evals']]; k0=base.get(l['id'],0); b=chess.Board(); P=set()
        for i in range(max(k0,1),len(ev)):
            mine=(i%2==0)==(c['side']=='w'); d=ev[i]-ev[i-1]
            if mine and d<-50 or not mine and d>120: P.add(i)
            # the turn shows up only after the reply: then the move before it was the mistake
            if i-1>=max(k0,1) and (not mine and d<-50 or mine and d>120): P.add(i-1)
        for i,m in enumerate(l['moves']):
            mine=(i%2==0)==(c['side']=='w')
            if i in P:
                k=(b.fen(),m)
                if k not in seen:
                    s+=1; q=lambda bb,w:e.analyse(bb,chess.engine.Limit(depth=20))['score'].pov(w).score(mate_score=10000)
                    w=b.turn; t=q(b,w); b2=b.copy(); b2.push_san(m); af=10000 if b2.is_checkmate() else 0 if b2.is_game_over() else q(b2,w); seen[k]=(t-af,af)
                lo,af=seen[k]
                # still clearly winning afterwards is no mistake to learn
                if lo>=(70 if mine else 150) and not (mine and af>=300): bad.append((lo,c['id'],l['id'],i,m,'yours' if mine else 'theirs'))
            b.push_san(m)
print('lines',n,'looked at',s,'bad',len(bad)); [print(' ',x) for x in bad]; print('GATEDONE'); e.quit()
