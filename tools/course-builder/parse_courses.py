"""Parse the course source format into JSON.
@course id | name | side | group
@summary text
@intro paragraph (repeatable)
@plans w: text || b: text
@line name
moves... SAN {why} [alt reply {why}] <whynot {why}>
@lineplans w: ... || b: ...
@idea Title | what to do after the theory ends, and why | optional demo moves (SAN) from the line's last position
"""
import re, json, sys, glob
def tokens(s):
    i=0; out=[]
    while i < len(s):
        c=s[i]
        if c.isspace(): i+=1; continue
        if c in '{[<':
            close={'{':'}','[':']','<':'>'}[c]; depth=0; j=i
            while True:
                if s[j]==c: depth+=1
                elif s[j]==close: depth-=1
                if depth==0: break
                j+=1
            out.append((c, s[i+1:j].strip())); i=j+1; continue
        j=i
        while j < len(s) and not s[j].isspace() and s[j] not in '{[<': j+=1
        out.append(('m', s[i:j])); i=j
    return out
def parse(text):
    courses=[]; cur=None; line=None; buf=[]
    def flush():
        nonlocal buf
        if line is None: buf=[]; return
        toks=tokens(' '.join(buf)); buf=[]
        for kind,val in toks:
            if kind=='m':
                if re.match(r'^\d+\.+$', val): continue
                val=re.sub(r'^\d+\.+','',val)
                line['moves'].append(val); line['why'].append('')
            elif kind=='{':
                line['why'][-1]=val
            elif kind=='[':
                m=re.match(r'^(\S+)\s*:\s*(\S+)\s*(?:\{(.*)\})?\s*$', val, re.S)
                assert m, ('bad alt', val)
                line['alts'].setdefault(str(len(line['moves'])-1), []).append([m.group(1), m.group(2), (m.group(3) or '').strip()])
            elif kind=='<':
                m=re.match(r'^(\S+)\s*(?:\{(.*)\})?\s*$', val, re.S)
                line['whynot'].setdefault(str(len(line['moves'])-1), []).append([m.group(1), (m.group(2) or '').strip()])
    for raw in text.split('\n'):
        l=raw.strip()
        if l.startswith('#') : continue
        if l.startswith('@'):
            flush()
            key,_,rest=l[1:].partition(' ')
            if key=='course':
                p=[x.strip() for x in rest.split('|')]
                cur={'id':p[0],'name':p[1],'side':p[2],'group':p[3],'summary':'','intro':[],'plans':{},'lines':[]}; courses.append(cur); line=None
            elif key=='summary': cur['summary']=rest.strip()
            elif key=='intro': cur['intro'].append(rest.strip())
            elif key in ('plans','lineplans'):
                d={}
                for part in rest.split('||'):
                    k,_,v=part.strip().partition(':'); d[k.strip()]=v.strip()
                (cur if key=='plans' else line)['plans']=d
            elif key=='line':
                line={'id':cur['id']+'-'+str(len(cur['lines'])+1),'name':rest.strip(),'moves':[],'why':[],'alts':{},'whynot':{},'plans':{}}; cur['lines'].append(line)
            elif key=='trap':
                line['trap']=rest.strip()
            elif key=='idea':
                # @idea Title | explanation | optional demo moves from the line's last position (SAN)
                p=[x.strip() for x in rest.split('|')]
                line.setdefault('ideas',[]).append([p[0], p[1] if len(p)>1 else '', (p[2].split() if len(p)>2 and p[2] else [])])
            continue
        if line is not None: buf.append(l)
    flush()
    return courses
if __name__=='__main__':
    allc=[]
    for f in sorted(glob.glob('courses/*.txt')): allc+=parse(open(f).read())
    json.dump(allc, open('courses.json','w'), indent=1)
    print(len(allc),'courses', sum(len(c['lines']) for c in allc),'lines')
