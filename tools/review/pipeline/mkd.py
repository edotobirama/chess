import json
log=open('/tmp/valloop.log').read().split('\n'); i=next(k for k,x in enumerate(log) if x.startswith('01:09 MERGED italian'))
m={x.split()[2] for x in log[i:] if ' MERGED ' in x}
P=json.load(open('/tmp/pubC.json')); C={c['id']:c for c in json.load(open('/home/claude/chess/tools/course-builder/courses.checked.json'))}
N=[C[c['id']] if c['id'] in m else c for c in P]; json.dump(N,open('/tmp/pubD.json','w'))
A={l['id']:l for c in P for l in c['lines']}; new=[];chg=[]; cs=[]; ids=set()
for c in N:
    d=[l['id'] for l in c['lines']]; assert len(d)==len(set(d)),c['id']; t=0; ids|=set(d)
    for l in c['lines']:
        o=A.get(l['id'])
        if not o: new.append('rep-'+l['id']); t=1
        elif json.dumps(o,sort_keys=True)!=json.dumps(l,sort_keys=True): chg.append('rep-'+l['id']); t=1
    if t: cs.append(c['id'])
gone=[k for k in A if k not in ids]
open('/tmp/keysD_new.txt','w').write('\n'.join(new)); open('/tmp/keysD_chg.txt','w').write('\n'.join(chg)); open('/tmp/cidsD.txt','w').write(' '.join(cs))
print(len(cs),'courses; new',len(new),'changed',len(chg),'gone',len(gone),gone[:20])
