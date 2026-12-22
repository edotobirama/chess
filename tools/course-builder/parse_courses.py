"""Parse the course source format into JSON.
@course id | name | side | group
@summary text
@intro paragraph (repeatable)
@plans w: text || b: text
@line name
moves... SAN {why} [alt reply {why}] <whynot {why}>
@lineplans w: ... || b: ...
@idea Title | what to do after the theory ends, and why | optional demo moves (SAN) from the line's last position
Depth levels (1-7, the rating stages: -1000, 1000-1400, 1400-1800, 1800-2000, 2000-2200, 2200-2400, 2400+):
@levels                        the course is written for levels (otherwise the app applies a generic depth rule)
@line [id] name                an explicit, stable line id (otherwise course-N, counting only lines without one)
@level N                       after @line: the whole line is for level N and up
^N                             among the moves: the moves from here on are for level N and up
{N+: text} {-N: text} {N-M: text}   a note for those levels only (a plain {text} is for every level)
[N+ alt: reply {why}]  <N+ move {why}>   an alternative for those levels only
@lineplans N+ w: ... || b: ...  plans for those levels (the plain @lineplans is for every level)
@idea N+ Title | text | demo    an idea for those levels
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
LV=r'(?:(\d)\+|-(\d)|(\d)-(\d))'
def lvrange(m):
    if m.group(1): return [int(m.group(1)),7]
    if m.group(2): return [1,int(m.group(2))]
    return [int(m.group(3)),int(m.group(4))]
def split_lv(val):
    """'3+ rest' or '2-4: rest' -> ([lo,hi], rest); else (None, val)"""
    m=re.match(r'^'+LV+r':?\s+(.*)$', val, re.S)
    return (lvrange(m), m.group(5)) if m else (None, val)
def parse(text):
    courses=[]; cur=None; line=None; buf=[]
    def flush():
        nonlocal buf
        if line is None: buf=[]; return
        toks=tokens(' '.join(buf)); buf=[]
        for kind,val in toks:
            if kind=='m':
                if re.match(r'^\^\d$', val): line.setdefault('depth',[]).append([len(line['moves']), int(val[1])]); continue
                if re.match(r'^\d+\.+$', val): continue
                val=re.sub(r'^\d+\.+','',val)
                line['moves'].append(val); line['why'].append('')
            elif kind=='{':
                lv,txt=split_lv(val)
                if lv: line.setdefault('whyx',{}).setdefault(str(len(line['moves'])-1),[]).append(lv+[txt])
                elif line['why'][-1]: line['why'][-1]+=' '+val
                else: line['why'][-1]=val
            elif kind=='[':
                lv,val=split_lv(val)
                m=re.match(r'^(\S+)\s*:\s*(\S+)\s*(?:\{(.*)\})?\s*$', val, re.S)
                assert m, ('bad alt', val)
                line['alts'].setdefault(str(len(line['moves'])-1), []).append([m.group(1), m.group(2), (m.group(3) or '').strip()])
                if lv: line.setdefault('altlv',{}).setdefault(str(len(line['moves'])-1),{})[m.group(1)]=lv
            elif kind=='<':
                lv,val=split_lv(val)
                m=re.match(r'^(\S+)\s*(?:\{(.*)\})?\s*$', val, re.S)
                line['whynot'].setdefault(str(len(line['moves'])-1), []).append([m.group(1), (m.group(2) or '').strip()])
                if lv: line.setdefault('wnlv',{}).setdefault(str(len(line['moves'])-1),{})[m.group(1)]=lv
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
            elif key=='root': cur['root']=rest.strip()   # the position the coverage check starts from
            elif key=='exclude': cur.setdefault('exclude',[]).append(rest.strip())   # a line another course covers: the coverage check skips it
            elif key=='prefer': cur['prefer']=rest.split()   # your system's moves: when one of them is as good as the best (35 cp), new lines take it
            elif key=='also': cur.setdefault('also',[]).extend(rest.split())   # courses of the same repertoire: a transposition into them counts as taught
            elif key=='intro':
                lv,txt=split_lv(rest.strip())
                if lv: cur.setdefault('introx',[]).append(lv+[txt])
                else: cur['intro'].append(txt)
            elif key in ('plans','lineplans'):
                lv,rest=split_lv(rest.strip())
                d={}
                for part in rest.split('||'):
                    k,_,v=part.strip().partition(':'); d[k.strip()]=v.strip()
                tgt=(cur if key=='plans' else line)
                if lv: tgt.setdefault('plansx',[]).append(lv+[d])
                else: tgt['plans']=d
            elif key=='levels': cur['levels']=True
            elif key=='level': line['level']=int(rest.strip())
            elif key=='line':
                m=re.match(r'^\[([\w-]+)\]\s*(.*)$', rest.strip())
                lid=m.group(1) if m else cur['id']+'-'+str(sum(1 for x in cur['lines'] if not x.get('fixedid'))+1)
                line={'id':lid,'name':(m.group(2) if m else rest).strip(),'moves':[],'why':[],'alts':{},'whynot':{},'plans':{}}
                if m: line['fixedid']=True
                cur['lines'].append(line)
            elif key=='trap':
                line['trap']=rest.strip()
            elif key=='idea':
                # @idea Title | explanation | optional demo moves from the line's last position (SAN)
                lv,rest=split_lv(rest.strip())
                p=[x.strip() for x in rest.split('|')]
                line.setdefault('ideas',[]).append([p[0], p[1] if len(p)>1 else '', (p[2].split() if len(p)>2 and p[2] else [])])
                line.setdefault('idealv',[]).append(lv)
            continue
        if line is not None: buf.append(l)
    flush()
    for c in courses:
        for l in c['lines']:
            if not any(l.get('idealv') or []): l.pop('idealv',None)
    return courses
if __name__=='__main__':
    allc=[]
    for f in sorted(glob.glob('courses/*.txt')): allc+=parse(open(f).read())
    import os
    tmp='courses.json.%d.tmp' % os.getpid(); json.dump(allc, open(tmp,'w'), indent=1); os.replace(tmp, 'courses.json')   # atomic: other jobs read it at any time
    print(len(allc),'courses', sum(len(c['lines']) for c in allc),'lines')
