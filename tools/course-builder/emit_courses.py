import json
import os
c=json.load(open(os.environ.get('CHECKED','courses.checked.json')))   # CHECKED=file: publish a snapshot
order=['italian', 'petrov_w', 'philidor_w', 'elephant_w', 'latvian_w', 'damiano_w', 'ruy', 'scotch', 'vienna', 'alapin', 'sicilian_w', 'french_adv', 'caro_adv_w', 'scandi_w', 'pirc_w', 'modern_w', 'alekhine_w', 'e4_rest_w', 'qg_w', 'catalan', 'indian_w', 'd4_rest', 'london_w', 'tromp', 'english', 'italian_b', 'ruy_b', 'berlin_b', 'scotch_b', 'fourknights_b', 'vienna_b', 'kg_b', 'e5_gambits', 'petrov', 'najdorf', 'najdorf2', 'antisic_b', 'accel', 'french_b', 'caro', 'scandi_b', 'kid', 'kid2', 'grunfeld', 'd4sys_b', 'nimzo', 'nimzo2', 'qgd', 'slav', 'dutch', 'benko', 'english_b', 'flank_b']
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
for co in c:
    for l in co['lines']:
        l['auto']={k:v for k,v in l.get('auto',{}).items() if int(k)>=2}
        for k in list(l.keys()):
            if k not in ('id','name','moves','why','alts','whynot','auto','evals','plans','trap','ideas','master','level','depth','whyx','altlv','wnlv','plansx','idealv','freq','altfreq'): del l[k]
        if not l.get('plans'): l.pop('plans',None)
s='/* Opening courses: every move explained, the opponent\'s alternatives with the right answer, and plans. Checked with Stockfish 16 (depth 16); master statistics and model games from the Lichess masters database. */\nwindow.COURSES='+json.dumps(c,separators=(',',':'),ensure_ascii=False)+';\n'
open(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', '..', 'data', 'courses.js'),'w').write(s); print(len(s))
