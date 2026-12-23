# move-quality gate before publishing: gate.py <candidate> <previous published>: every changed line, every sudden drop looked at again (depth 20)
import json,sys,chess,chess.engine
A={l['id']:l for c in json.load(open(sys.argv[2])) for l in c['lines']}; e=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); e.configure({'Hash':128})
n=s=0; seen={}; bad=[]; base={l['id']:len(l['moves']) for c in json.load(open('/tmp/pub_candidate.json')) for l in c['lines']}
for c in json.load(open(sys.argv[1])):
    sg=1 if c['side']=='w' else -1
    for l in c['lines']:
        if l['id'] in A and A[l['id']]['moves']==l['moves']: continue
        n+=1; ev=[sg*x for x in l['evals']]; b=chess.Board()
        for i,m in enumerate(l['moves']):
            mine=(i%2==0)==(c['side']=='w')
            if i>=base.get(l['id'],0) and i and ((mine and ev[i]-ev[i-1]<-50) or (not mine and ev[i]-ev[i-1]>120)):
                k=(b.fen(),m); 
                if k not in seen:
                    s+=1; q=lambda bb,w:e.analyse(bb,chess.engine.Limit(depth=20))['score'].pov(w).score(mate_score=10000)
                    w=b.turn; t=q(b,w); b2=b.copy(); b2.push_san(m); seen[k]=t-(10000 if b2.is_checkmate() else 0 if b2.is_game_over() else q(b2,w))
                if seen[k]>=(70 if mine else 150): bad.append((seen[k],l['id'],i,m,'yours' if mine else 'theirs'))
            b.push_san(m)
print('lines',n,'looked at',s,'bad',len(bad)); [print(' ',x) for x in bad]; print('GATEDONE'); e.quit()
