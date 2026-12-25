import os, re, glob, json, subprocess, time
import sys; sys.path.insert(0, '/home/claude/chess/tools/course-builder')
from parse_courses import tokens
# after each single-course validation (tag v_<course>): follow the engine where a line loses (retail.py), check coverage again,
# then validate the changed lines again, or merge the course when nothing is left
CB = '/home/claude/chess/tools/course-builder'; RV = '/home/claude/chess/tools/review'
SEEN = '/tmp/valloop_seen.txt'
seen = set(open(SEEN).read().split()) if os.path.exists(SEEN) else set()
def log(*a):
    with open('/tmp/valloop.log', 'a') as f: f.write(time.strftime('%H:%M ') + ' '.join(map(str, a)) + '\n')
def sh(cmd, cwd=None, t=3600):
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True, timeout=t); return r.stdout + r.stderr
def cfile(cid):
    for p in glob.glob(CB + '/courses/*.txt'):
        if re.search(r'^@course ' + re.escape(cid) + r'\b', open(p).read(), re.M): return p
def push(qfile, lock, line, top=False):
    sh(f"flock {lock} bash -c '" + (f'(echo "{line}"; cat {qfile}) > {qfile}.n && mv {qfile}.n {qfile}' if top else f'echo "{line}" >> {qfile}') + "'")
def next_round(cid):
    rs = [int(m.group(1)) for p in glob.glob(f'/tmp/grow_{cid}*.done') for m in [re.fullmatch(r'/tmp/grow_' + re.escape(cid) + r'(\d\d)\.done', p)] if m and 50 <= int(m.group(1)) <= 99]
    return max(rs) + 1 if rs else 50
start = float(open('/tmp/autoloop_start').read())
def prefs():
    out = {}
    for c in json.load(open(CB + '/courses.json')): out[c['id']] = set(c.get('prefer', []))
    return out
while True:
    for d in sorted(glob.glob('/tmp/val_v_*.done'), key=os.path.getmtime):
        key = d + ':' + str(int(os.path.getmtime(d)))
        if key in seen or os.path.getmtime(d) < start: continue
        cid = os.path.basename(d)[6:-5]
        if 'PART' in os.environ and sum(map(ord, cid)) % 2 != int(os.environ['PART']): continue   # two loops share the courses
        if key in set(open(SEEN).read().split()): continue
        PREF = prefs()
        out = open(f'/tmp/val_v_{cid}.txt').read()
        probs = [x for x in out.split('\n') if re.match(r'^[A-Z]{4,}', x)]
        log(cid, 'validated:', len(probs), 'problems')
        manual, forced, mainfix = [], [], {}
        BM = {l['id']: l['moves'] for c in json.load(open('/tmp/pub_candidate.json')) for l in c['lines']}
        BASE = {l['id']: len(l['moves']) for c in json.load(open('/tmp/pub_candidate.json')) for l in c['lines']}   # line lengths before the deepening
        cc = next(x for x in json.load(open(CB + '/courses.json')) if x['id'] == cid)
        # a new course: the moves written in its spec are the author's, everything after them was filled in and may be replaced
        SPEC = f'/home/claude/specs/{cid}.txt'; ROOT = 0
        if os.path.exists(SPEC):
            t = open(SPEC).read(); ROOT = len(t.split('@root ')[1].split('\n')[0].split())
            for blk in t.split('\n@line ')[1:]:
                h, body = blk.split('\n', 1); BASE.setdefault(h[1:h.index(']')], len([v for k, v in tokens(' '.join(x for x in body.split('\n') if not x.startswith('@'))) if k == 'm']))
        GAMBIT = 95 if cid in ('kg_w', 'morra_w', 'danish_w', 'bdg_w', 'budapest_b', 'albin_b', 'larsen_w', 'bird_w', 'ponziani_w', 'schliemann_b', 'chigorin_b', 'scotchgam_w') else 60
        LM = {l['id']: l['moves'] for l in cc['lines']}
        BS = {l['id']: next((i for i, w in enumerate(l['why']) if w), 0) for l in cc['lines']}   # where the lesson's own moves start
        orphans = set(); tails = []
        for p in probs:
            m = re.match(r'(?:TAIL)?LOSS (\d+) (\S+) ply(\d+) ', p)
            if m and (m.group(2) in BASE and int(m.group(3)) >= BASE[m.group(2)] or p.startswith('TAILLOSS') and os.path.exists(SPEC) and int(m.group(3)) >= 24): tails.append(f'{m.group(2)}:{m.group(3)}')
        probs = [p for p in probs if not ((m := re.match(r'(?:TAIL)?LOSS (\d+) (\S+) ply(\d+) ', p)) and f'{m.group(2)}:{m.group(3)}' in tails)]
        probs = [p for p in probs if not p.startswith('TAILLOSS')]
        tailfixed = []
        if tails:
            o = sh(f"timeout 7200 python3 tailfix.py {cid} --at {','.join(tails)}", RV, 7300)
            m = re.search(r'FIXED (\S+)', o); tailfixed = m.group(1).split(',') if m else []
            log(' tails', len(tails), 'fixed', len(tailfixed)); 
            if 'FIXED' not in o: log(' tailfix failed:', o[-300:])
        AC = set(open('/home/claude/specs/accept.txt').read().split('\n')) if os.path.exists('/home/claude/specs/accept.txt') else set()   # moves looked at more deeply by hand and found good
        for p in probs:
            m = re.match(r'LOSS (\d+) (\S+) ply(\d+) (\S+) best=(\S+)', p)
            if m:
                if f'{m.group(2)} {m.group(3)} {m.group(4)}' in AC: continue
                if m.group(4) == m.group(5): continue
                if int(m.group(1)) < GAMBIT and m.group(4).rstrip('+#') in PREF.get(cid, ()): continue   # your system's move, close enough
                lid, ply = m.group(2), int(m.group(3))
                if ply < ROOT: continue      # the opening itself: the reader chose it
                if lid in BASE and os.path.exists(SPEC) and ply < BASE[lid] and int(m.group(1)) < GAMBIT: continue   # a move written in the spec, checked when it was written
                if lid in BS and ply < BS[lid]: continue      # the move comes from the lesson this one branches from
                if int(m.group(1)) < 60 and lid in BM and BM[lid][:ply + 1] == LM[lid][:ply + 1]: continue   # a chosen move, accepted when the course was written
                if re.match(re.escape(cid) + r'-\d+-', lid): mainfix[lid] = min(ply, mainfix.get(lid, 999))   # auto lines, and the deepened tail of any line
                else: manual.append(p)
                continue
        for lid, ply in mainfix.items():
            # lessons that branch off after the move being replaced teach a line that is no longer played
            path = LM[lid][:ply + 1]
            orphans |= {o for o in LM if o != lid and LM[o][:ply + 1] == path and BS.get(o, 0) > ply}
        for p in probs:
            m = re.match(r'ALTLOSS (\d+) (\S+) ply(\d+) (\S+) (\S+) best=(\S+)', p)
            if m:
                if m.group(5) == m.group(6): continue
                if int(m.group(1)) < GAMBIT and m.group(5).rstrip('+#') in PREF.get(cid, ()): continue
                lid, ply = m.group(2), int(m.group(3))
                if lid in mainfix and ply >= mainfix[lid]: continue
                if lid in orphans: continue
                r = sh(f'timeout 900 python3 retail.py {cid} {lid} alt {ply} {m.group(4)}', RV)
                ol = [x[4:] for x in r.split('\n') if x.startswith('OLD ')]; nw = [x[4:] for x in r.split('\n') if x.startswith('NEW ')]
                log(' alt', lid, ply, ' '.join(x for x in r.split('\n') if x.startswith(('OLD', 'NEW')))[:200])
                if ol and nw and ol[0] == nw[0]: continue    # the engine keeps the same answer: nothing to recheck
                forced.append(lid); continue
            if p.startswith('LOSS'): continue
            if p.startswith('ENDEVAL'):
                lid = p.split()[2]
                if lid in mainfix or lid in tailfixed or abs(int(p.split()[1])) < 100: continue
                o = sh(f'python3 /tmp/dq2.py {cid} {lid} 22'); log(' end check', p, '->', o.strip()[-80:])   # a deeper look at the end
                m = re.search(r'EVAL (-?\d+)', o)
                if m and int(m.group(1)) > (-150 if cid in ('dutch', 'benko', 'benoni_b', 'stonewall_b', 'dutchcl_b', 'oldindian_b', 'kalash_b', 'winawer_b', 'scheven_b') else -190 if cid in ('kg_w', 'morra_w', 'danish_w', 'bdg_w', 'budapest_b', 'albin_b', 'larsen_w', 'bird_w', 'schliemann_b', 'chigorin_b', 'scotchgam_w', 'sokolsky_w') else -130 if cc.get('side') == 'b' else -100): continue   # a sharp Black line may end a pawn's worth behind
                # worse than that: find the reader's move that gave it away, and play the line again from there
                q = next((x for x in sh(f'python3 endfix.py {cid} {lid}', RV).split('\n') if x == 'none' or x.startswith(lid + ':')), 'none')
                if q == 'none':
                    if m and int(m.group(1)) > -230: log(' accepted, no weak move in it:', p); continue
                else:
                    o = sh(f"timeout 3600 env FORCE=1 python3 tailfix.py {cid} --at {q}", RV); log(' replayed', q, o.strip()[-140:].replace('\n', ' '))
                    if re.search(r'FIXED \S+', o): tailfixed.append(lid); continue
            manual.append(p)
        for lid, ply in mainfix.items():
            if lid in orphans: continue
            r = sh(f'timeout 900 python3 retail.py {cid} {lid} main {ply}', RV)
            log(' main', lid, ply, ' '.join(x for x in r.split('\n') if x.startswith(('OLD', 'NEW')))[:300])
        if orphans:
            log(' dropped (branch off a replaced move):', ' '.join(sorted(orphans))); sh('python3 dropline.py ' + ' '.join(sorted(orphans)), RV)
            mainfix = {k: v for k, v in mainfix.items() if k not in orphans}
        seen.add(key); open(SEEN, 'a').write(key + '\n')
        if manual:
            log('MANUAL', cid, '|', ' || '.join(manual)[:1500]); continue
        if not forced and not mainfix and not tailfixed:
            sh(f'flock /tmp/merge.lock python3 ../review/merge_partial.py /tmp/partial_v_{cid}.json', CB)
            log('MERGED', cid); continue
        f = cfile(cid)
        sh('python3 parse_courses.py', CB)
        if mainfix:
            # two fixed lines that now play the same moves: keep the longer one
            cc = next(x for x in json.load(open(CB + '/courses.json')) if x['id'] == cid); Lm = {l['id']: l['moves'] for l in cc['lines']}
            drop = [a for a in mainfix if a in Lm and any(b != a and Lm[b][:len(Lm[a])] == Lm[a] for b in Lm)]
            if drop:
                log(' dropped (same moves as a longer line):', ' '.join(drop)); sh('python3 dropline.py ' + ' '.join(drop), RV); sh('python3 parse_courses.py', CB)
        o = sh(f'/tmp/heavy.sh timeout 1800 python3 lowerlv.py {cid} {f}', RV).strip().split('\n')[-1]
        sh('python3 parse_courses.py', CB)
        g = re.match(r'(\d+) gaps', o); n = int(g.group(1)) if g else -1
        log(cid, 'after fixes:', o)
        open(f'/tmp/force_{cid}.txt', 'w').write(','.join(['x'] + forced))
        if n < 0: time.sleep(120); log(' again:', sh(f"/tmp/afterfix.sh {cid} /tmp/partial_v_{cid}.json {','.join(['x'] + forced)}")[-120:].replace(chr(10), ' '))   # the check was stopped (memory): once more
        if n > 0: push('/tmp/gqueue.txt', '/tmp/gqueue.lock', f'{cid} {next_round(cid)}', top=True)
        elif n == 0:
            push('/tmp/vqueue.txt', '/tmp/vqueue.lock', f"v_{cid} {cid} {','.join(['x'] + forced)} /tmp/partial_v_{cid}.json")
    time.sleep(60)
