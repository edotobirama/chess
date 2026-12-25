import json
import os
c=json.load(open(os.environ.get('CHECKED','courses.checked.json')))   # CHECKED=file: publish a snapshot
order=['italian', 'ruy', 'ruyexch_w', 'scotch', 'scotchgam_w', 'vienna', 'bishops_w', 'fourknights_w', 'ponziani_w', 'kg_w', 'danish_w', 'petrov_w', 'philidor_w', 'elephant_w', 'latvian_w', 'damiano_w', 'italian_b', 'twoknights_b', 'ruy_b', 'marshall_b', 'openruy_b', 'arkh_b', 'schliemann_b', 'berlin_b', 'scotch_b', 'fourknights_b', 'vienna_b', 'kg_b', 'e5_gambits', 'petrov', 'alapin', 'sicilian_w', 'najdorf_w', 'dragon_w', 'svesh_w', 'opensic_w', 'closedsic_w', 'morra_w', 'najdorf', 'najdorf2', 'dragon_b', 'svesh_b', 'kalash_b', 'classicsic_b', 'scheven_b', 'taimanov_b', 'kan_b', 'accel', 'antisic_b', 'french_adv', 'french_nc3_w', 'frenchtar_w', 'french_b', 'winawer_b', 'caro_adv_w', 'caro_nc3_w', 'panov_w', 'caro', 'scandi_w', 'scandi_b', 'pirc_w', 'modern_w', 'alekhine_w', 'e4_rest_w', 'pirc_b', 'modern_b', 'alekhine_b', 'philidor_b', 'qg_w', 'qgd', 'ragozin_b', 'cambridge_b', 'qga_b', 'slav', 'semislav_b', 'tarrasch_b', 'albin_b', 'chigorin_b', 'catalan', 'indian_w', 'nimzo_w', 'qid_w', 'kid_w', 'grunfeld_w', 'tromp', 'torre_w', 'nimzo', 'nimzo2', 'bogo_b', 'kid', 'kid2', 'oldindian_b', 'grunfeld', 'benoni_b', 'benko', 'budapest_b', 'd4sys_b', 'london_w', 'jobava_w', 'colle_w', 'bdg_w', 'd4_rest', 'dutch', 'stonewall_b', 'dutchcl_b', 'english', 'reti_w', 'kia_w', 'bird_w', 'larsen_w', 'sokolsky_w', 'english_b', 'flank_b']
c.sort(key=lambda x: order.index(x['id']) if x['id'] in order else len(order))
# how often each lesson and side line comes up, per depth (tools/review/rarity.py)
import os
RP=os.path.join(os.path.dirname(os.path.abspath(__file__)),'rarity.json')
rar=json.load(open(RP)) if os.path.exists(RP) else {}
for co in c:
    for l in co['lines']:
        r=rar.get(co['id'],{}).get(l['id'])
        if r and r.get('f'): l['freq']=r['f']
        if r and r.get('a'): l['altfreq']=r['a']
# circles cut out, every lesson its own name, plain notes with their reason (tools/review: norepeat.py, names.py, enrich.py)
import sys; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','review')); import norepeat, names, enrich
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','practice')); import models
print('circles', sum(norepeat.course(co) for co in c), 'names', sum(names.rename(co)[0] for co in c), 'notes improved', sum(enrich.lesson(l, co['side']=='w') for co in c for l in co['lines']))
for co in c:
    for l in co['lines']:
        l['auto']={k:v for k,v in l.get('auto',{}).items() if int(k)>=2}
        for k in list(l.keys()):
            if k not in ('id','name','moves','why','alts','whynot','auto','evals','plans','trap','ideas','master','level','depth','whyx','altlv','wnlv','plansx','idealv','freq','altfreq'): del l[k]
        if not l.get('plans'): l.pop('plans',None)
# data/courses.js: the light list (names, moves, how often) that the app loads at the start;
# data/courses/<id>.js: the explanations, side lines, ideas and plans of one course, loaded when it is opened
import hashlib, re
D=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'data')
LIGHT=('id','name','level','depth','freq')
def mark(moves):   # the same small checksum as Openings.mark in js/openings.js
    h=7
    for ch in ' '.join(moves): h=(h*31+ord(ch))%4294967291
    return h
os.makedirs(D+'/courses',exist_ok=True); index=[]; total=0; keep=set()
mg=0
for co in c:
    G=models.games(co); mg+=len(G)
    det={l['id']:{'m':mark(l['moves']),**{k:v for k,v in l.items() if k not in LIGHT+('moves',) and v not in ({},[])}} for l in co['lines']}
    body=json.dumps(det,separators=(',',':'),ensure_ascii=False); gm=',G:'+json.dumps(G,separators=(',',':'),ensure_ascii=False) if G else ''; v=hashlib.sha1((body+gm).encode()).hexdigest()[:8]
    t=f'/* {co["name"]}: explanations, side lines, ideas and plans. Checked with Stockfish 16; statistics and model games from the Lichess masters database. */\n(window.COURSE_FILES=window.COURSE_FILES||{{}})[{json.dumps(co["id"])}]={{v:"{v}",L:{body}{gm}}};\n'
    open(f"{D}/courses/{co['id']}.js",'w').write(t); total+=len(t); keep.add(co['id']+'.js')
    index.append({**{k:v2 for k,v2 in co.items() if k not in ('lines','exclude','prefer','root','also')},'v':v,'lines':[{**{k:l[k] for k in LIGHT if k in l},'moves':' '.join(l['moves'])} for l in co['lines']]})
for f in os.listdir(D+'/courses'):
    if f not in keep: os.remove(D+'/courses/'+f)
s='/* Opening courses: the list. Every course has its explanations in data/courses/<id>.js */\nwindow.COURSES='+json.dumps(index,separators=(',',':'),ensure_ascii=False)+';\n'
open(D+'/courses.js','w').write(s); print('model games',mg,'list',len(s),'details',total,'courses',len(c),'lines',sum(len(x['lines']) for x in c))
