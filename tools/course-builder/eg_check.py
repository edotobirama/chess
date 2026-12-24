import json, re, sys, time, os, urllib.request, urllib.parse, chess, pickle
CACHE='tbcache.pkl'; cache=pickle.load(open(CACHE,'rb')) if os.path.exists(CACHE) else {}
def tb(fen):
    if fen in cache: return cache[fen]
    for t in range(5):
        try:
            u='https://tablebase.lichess.ovh/standard?fen='+urllib.parse.quote(fen)
            r=json.load(urllib.request.urlopen(u, timeout=20)); cache[fen]=r; return r
        except Exception as e:
            time.sleep(1.5*(t+1))
    raise SystemExit('tb fail '+fen)
def tokens(s):
    out=[]; i=0
    while i<len(s):
        if s[i].isspace(): i+=1; continue
        if s[i]=='{':
            j=s.index('}',i); out.append(('c',s[i+1:j].strip())); i=j+1; continue
        if s[i] in '()': out.append((s[i],'')); i+=1; continue
        j=i
        while j<len(s) and not s[j].isspace() and s[j] not in '{()': j+=1
        out.append(('m',s[i:j])); i=j
    return out
def parse(text):
    chs=[]; ch=None; ls=None; buf=[]
    def flush():
        nonlocal buf
        if ls is None: buf=[]; return
        # (...) after a move is a "what if": another move instead of that one, stored as its 3rd element
        stack=[ls['line']]
        for k,v in tokens(' '.join(buf)):
            cur=stack[-1]
            if k=='(':
                prev=stack[-1][-1]
                if len(prev)<3: prev.append([])
                prev[2].append([]); stack.append(prev[2][-1])
            elif k==')': stack.pop()
            elif k=='m':
                v=re.sub(r'^\d+\.+','',v)
                if v: cur.append([v,''])
            else:
                if cur: cur[-1][1]=v
                else: ls['intro']=v
        buf=[]
    for raw in text.split('\n'):
        l=raw.strip()
        if l.startswith('#'): continue
        if l.startswith('@'):
            flush(); key,_,rest=l[1:].partition(' ')
            if key=='chapter':
                p=[x.strip() for x in rest.split('|')]; ch={'title':p[0],'intro':p[1] if len(p)>1 else '','lessons':[]}; chs.append(ch); ls=None
            elif key=='into':   # more lessons for a chapter that another file starts (or a new chapter)
                p=[x.strip() for x in rest.split('|')]; ch={'title':p[0],'intro':p[1] if len(p)>1 else '','lessons':[],'into':1}; chs.append(ch); ls=None
            elif key=='lesson':
                p=[x.strip() for x in rest.split('|')]
                ls={'id':p[0],'title':p[1],'fen':p[2],'goal':p[3],'level':int(p[4]) if len(p)>4 and p[4] else 2,'concept':'','rules':[],'hint':'','line':[]}; ch['lessons'].append(ls)
            elif key=='concept': ls['concept']=rest.strip()
            elif key=='rule': ls['rules'].append(rest.strip())
            elif key=='hint': ls['hint']=rest.strip()
            elif key=='practice': ls['practice']=rest.strip()
            continue
        if ls is not None: buf.append(l)
    flush(); return chs
def check(chs):
    probs=[]
    for ch in chs:
        for ls in ch['lessons']:
            b=chess.Board(ls['fen'])
            if not b.is_valid(): probs.append(f"BADFEN {ls['id']}"); continue
            hero=b.turn  # side to move achieves the goal
            r=tb(b.fen()); cat=r['category']
            if cat=='unknown': continue
            want='win' if ls['goal']=='win' else 'draw'
            if (want=='win' and cat!='win') or (want=='draw' and cat not in ('draw','blessed-loss','cursed-win')):
                probs.append(f"START {ls['id']} category {cat} want {want}")
            def var_check(b0, var, tag):
                bv=b0.copy()
                for san,*_ in var:
                    try: mv=bv.parse_san(san)
                    except Exception: probs.append(f"ILLEGAL-VAR {tag} {san} fen {bv.fen()}"); return
                    r=tb(bv.fen()); m=[x for x in r['moves'] if x['uci']==mv.uci()]
                    if bv.turn==hero and m:
                        c=m[0]['category']; ok=(c=='loss') if want=='win' else (c in ('draw','loss','blessed-loss','cursed-win'))
                        if not ok: probs.append(f"SPOIL-VAR {tag} {san} -> {c}")
                    bv.push(mv)
            for i,entry in enumerate(ls['line']):
                san,cm=entry[0],entry[1]
                for vi,var in enumerate(entry[2] if len(entry)>2 else []): var_check(b, var, f"{ls['id']} #{i} var{vi}")
                try: mv=b.parse_san(san)
                except Exception: probs.append(f"ILLEGAL {ls['id']} #{i} {san} fen {b.fen()}"); break
                mover=b.turn
                r=tb(b.fen())
                m=[x for x in r['moves'] if x['uci']==mv.uci()]
                if not m: probs.append(f"NOTB {ls['id']} {san}"); break
                c=m[0]['category']  # from opponent's perspective after move
                if mover==hero:
                    ok = (c=='loss') if want=='win' else (c in ('draw','loss','blessed-loss','cursed-win'))
                    if not ok:
                        best=r['moves'][0]['san']; probs.append(f"SPOIL {ls['id']} #{i} {san} -> {c}; tb best {best} | {[x['san'] for x in r['moves'][:4]]}")
                else:
                    # defender: note if a much more stubborn move exists (only for win lessons)
                    if want=='win' and c=='win':
                        best=r['moves'][0]
                        if best.get('dtz') is not None and m[0].get('dtz') is not None and abs(best['dtz'])-abs(m[0]['dtz'])>20:
                            probs.append(f"WEAKDEF {ls['id']} #{i} {san} dtz {m[0]['dtz']} best {best['san']} {best['dtz']}")
                b.push(mv)
            ls['endfen']=b.fen()
    pickle.dump(cache,open(CACHE,'wb'))
    return probs
if __name__=='__main__':
    import glob
    chs=[]
    for f in sorted(glob.glob('eg/*.txt')): chs+=parse(open(f).read())
    out=[]
    for c in chs:
        o=next((x for x in out if x['title']==c['title']),None) if c.pop('into',0) else None
        if o: o['lessons']+=c['lessons']
        else: out.append(c)
    chs=out
    p=check(chs)
    json.dump(chs,open('egcourse.json','w'),indent=1)
    print('\n'.join(p)); print(len(p),'problems', sum(len(c['lessons']) for c in chs),'lessons')
