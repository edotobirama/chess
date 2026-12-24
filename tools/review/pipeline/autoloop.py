import os, re, glob, json, subprocess, time
# process finished grow rounds: autonote, append, lowerlv; queue the next round, or check deeper and queue validation
CB = '/home/claude/chess/tools/course-builder'; RV = '/home/claude/chess/tools/review'
NAMES = {'dutch': 'Dutch', 'benko': 'Benko', 'kid2': "King's Indian", 'nimzo2': 'Nimzo-Indian', 'qgd': 'QGD', 'slav': 'Slav',
         'nimzo': 'Nimzo-Indian', 'kid': "King's Indian", 'grunfeld': 'Grünfeld', 'd4_rest': '1.d4', 'london_w': 'London',
         'english_b': 'English', 'flank_b': 'Flank', 'tromp': 'Trompowsky', 'english': 'English', 'catalan': 'Catalan',
         'indian_w': 'Fianchetto', 'qg_w': "Queen's Gambit", 'french_b': 'French', 'accel': 'Accelerated Dragon',
         'scandi_b': 'Scandinavian', 'alapin': 'Alapin', 'sicilian_w': 'Sicilian', 'modern_w': 'Modern', 'najdorf': 'Najdorf',
         'najdorf2': 'Najdorf', 'antisic_b': 'Anti-Sicilian', 'caro': 'Caro-Kann', 'pirc_w': 'Pirc', 'french_adv': 'French', 'e4_rest_w': 'Rare replies', 'd4sys_b': "King's Indian set-up", 'italian': 'Italian', 'petrov_w': 'Petrov', 'philidor_w': 'Philidor', 'elephant_w': 'Elephant Gambit', 'latvian_w': 'Latvian', 'damiano_w': 'Damiano', 'ruy': 'Ruy Lopez', 'scotch': 'Scotch', 'vienna': 'Vienna', 'italian_b': 'Italian', 'ruy_b': 'Ruy Lopez', 'berlin_b': 'Berlin', 'scotch_b': 'Scotch', 'fourknights_b': 'Four Knights', 'vienna_b': 'Vienna', 'kg_b': "King's Gambit", 'e5_gambits': '1...e5', 'petrov': 'Petrov', 'scandi_w': 'Scandinavian', 'caro_adv_w': 'Caro-Kann', 'alekhine_w': 'Alekhine', 'london_w': 'London', 'english': 'English'}
SEEN = '/tmp/autoloop_seen.txt'
def all_names():
    # the name in front of the auto lessons' titles ("Italian: 7.Re1"), course by course
    import collections
    out = {}
    for p in glob.glob(CB + '/courses/*.txt'):
        cid = None; cnt = collections.Counter()
        for x in open(p).read().split('\n'):
            if x.startswith('@course '):
                if cid and cnt: out[cid] = cnt.most_common(1)[0][0]
                cid = x.split()[1]; cnt = collections.Counter(); nm = x.split('|')[1].strip().split(':')[0]; out.setdefault(cid, nm)
            m = re.match(r'@line \[[\w-]+-\d+-[^\]]*\] ([^:]+): ', x)
            if m and cid: cnt[m.group(1)] += 1
        if cid and cnt: out[cid] = cnt.most_common(1)[0][0]
    return out
seen = set(open(SEEN).read().split()) if os.path.exists(SEEN) else set()
def log(*a):
    with open('/tmp/autoloop.log', 'a') as f: f.write(time.strftime('%H:%M ') + ' '.join(map(str, a)) + '\n')
def sh(cmd, cwd=None, t=3600):
    r = subprocess.run(cmd, shell=True, cwd=cwd, capture_output=True, text=True, timeout=t); return r.stdout + r.stderr
def cfile(cid):
    for p in glob.glob(CB + '/courses/*.txt'):
        if re.search(r'^@course ' + re.escape(cid) + r'\b', open(p).read(), re.M): return p
def push(qfile, lock, line, top=False):
    sh(f"flock {lock} bash -c '" + (f'(echo "{line}"; cat {qfile}) > {qfile}.n && mv {qfile}.n {qfile}' if top else f'echo "{line}" >> {qfile}') + "'")
import threading
SLOTS = threading.Semaphore(4); LOCK = threading.Lock(); busy = set()
def done(tag):
    with LOCK: seen.add(tag); open(SEEN, 'a').write(tag + '\n')
def after(cid, r, f):
    """the new lines are in the course file: give them their levels, then the next round, or deepening and validation"""
    sh('python3 parse_courses.py', CB)
    out = sh(f'/tmp/heavy.sh timeout 1800 python3 lowerlv.py {cid} {f}', RV).strip().split('\n')[-1]
    sh('python3 parse_courses.py', CB)
    g = re.match(r'(\d+) gaps', out)
    n = int(g.group(1)) if g else -1
    log(cid, 'after round', r, ':', out)
    if n > 0: push('/tmp/gqueue.txt', '/tmp/gqueue.lock', f'{cid} {r + 1}', top=True)
    elif n == 0:
        dp = sh(f'/tmp/heavy.sh timeout 3000 python3 deeper.py {cid} 1-7', RV)
        k = dp.count('NEW'); log(cid, 'deeper NEW', k)
        deep = open('/tmp/deepened.txt').read().split() if os.path.exists('/tmp/deepened.txt') else []
        new = open('/tmp/newcourses.txt').read().split() if os.path.exists('/tmp/newcourses.txt') else []
        if cid in new and cid not in deep:   # a new course: first every line to 20 moves, then one validation for all of it
            push('/tmp/deepq.txt', '/tmp/deepq.lock', cid); open('/tmp/deepened.txt', 'a').write(cid + '\n'); log(cid, 'queued for deepening')
        elif k == 0:
            if os.path.exists(f'/tmp/force_{cid}.txt') and os.path.exists(f'/tmp/partial_v_{cid}.json'):
                push('/tmp/vqueue.txt', '/tmp/vqueue.lock', f"v_{cid} {cid} {open(f'/tmp/force_{cid}.txt').read().strip()} /tmp/partial_v_{cid}.json")
            else: push('/tmp/vqueue.txt', '/tmp/vqueue.lock', f'v_{cid} {cid}')
        else: open(f'/tmp/deep_{cid}.txt', 'w').write(dp)
def work(tag, cid, r, d):
    try:
        with SLOTS:
            if not open(d).read().startswith('done 0'): log('grow failed', tag); return
            f = cfile(cid); at = f'{cid}_r{r}'
            sh(f'/tmp/proc.sh {cid} {r} "{NAMES[cid]}" {at}')
            auto = open(f'/tmp/auto_{at}.txt').read()
            ideas = [x for x in auto.split('\n') if x.startswith('@idea') and 'The plan |' not in x and 'Same position' not in x]
            log(cid, r, 'lessons', auto.count('@line'), '| ideas:', '; '.join(sorted(set(i[6:70] for i in ideas)))[:600])
            with open(f, 'a') as o: o.write('\n' + auto)
            done(tag); after(cid, r, f)
    except Exception as e: log('ERROR', tag, repr(e)[:200])
    finally:
        if tag not in seen: done(tag)
        busy.discard(tag)
if len(os.sys.argv) == 3: after(os.sys.argv[1], int(os.sys.argv[2]), cfile(os.sys.argv[1])); raise SystemExit   # one step by hand: autoloop.py <course> <round>
while True:
    NAMES.update({k: v for k, v in all_names().items() if k not in NAMES})
    for d in sorted(glob.glob('/tmp/grow_*.done'), key=os.path.getmtime):
        tag = os.path.basename(d)[5:-5]
        if tag in seen or tag in busy: continue
        cid, r = None, None
        for k in sorted(NAMES, key=len, reverse=True):
            if tag.startswith(k) and re.fullmatch(r'\d{1,2}', tag[len(k):]): cid, r = k, int(tag[len(k):]); break
        if not cid or os.path.getmtime(d) < float(open('/tmp/autoloop_start').read()): continue
        busy.add(tag); threading.Thread(target=work, args=(tag, cid, r, d), daemon=True).start()
    time.sleep(20)
