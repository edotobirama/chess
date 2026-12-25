"""Repair the deepened tails of a course (the moves deepen.py added after the line's old end).
The first deepen took Stockfish's whole principal variation at once, and the end of a long PV is played at a low
depth, so a tail can hold a real mistake. This finds, in each tail, the first move that loses (yours: 50 cp or more;
the opponent's: 120 or more), confirmed at depth 18, cuts the line there and lets deepen.py continue it again (two
plies per search). The notes, plans and ideas of levels 1-6 stay. Lessons that branch off after a replaced move are
dropped (they follow a line no longer played).
usage: python3 tailfix.py <course> [--at id:ply,id:ply...]   (--at: only these places, e.g. from validate.py)
The line lengths before the deepening come from /tmp/pub_candidate.json, the evaluations from the course's last check."""
import os, sys, re, json, subprocess, traceback, chess, chess.engine
sys.excepthook = lambda *a: (traceback.print_exception(*a), sys.stderr.flush(), os._exit(1))
HERE = os.path.dirname(os.path.abspath(__file__)); CB = os.path.join(HERE, '..', 'course-builder'); T = 40
cid = sys.argv[1]; AT = None
if '--at' in sys.argv: AT = [(x.rsplit(':', 1)[0], int(x.rsplit(':', 1)[1])) for x in sys.argv[sys.argv.index('--at') + 1].split(',') if x]
base = {l['id']: len(l['moves']) for c in json.load(open('/tmp/pub_candidate.json')) for l in c['lines']}
if os.environ.get('FORCE') and os.path.exists('/tmp/pubC.json'):   # courses written after the baseline
    for c in json.load(open('/tmp/pubC.json')):
        for l in c['lines']: base.setdefault(l['id'], len(l['moves']))
OLD = set(base)   # the lines of the baseline; lessons that branch off a replaced move are dropped only when they are not among them
subprocess.run(['python3', 'parse_courses.py'], cwd=CB, capture_output=True, check=True)
cur = next(c for c in json.load(open(os.path.join(CB, 'courses.json'))) if c['id'] == cid)
if os.environ.get('FORCE') or not any(l['id'] in base for l in cur['lines']):   # a new course: every line may be repaired from its tenth half-move on
    for l in cur['lines']: base.setdefault(l['id'], 10)
CM = {l['id']: l['moves'] for l in cur['lines']}; side = cur['side']; sg = 1 if side == 'w' else -1
eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Hash': 128, 'Threads': 1})
def loss_at(moves, i):
    b = chess.Board()
    for m in moves[:i]: b.push_san(m)
    ev = lambda who: eng.analyse(b, chess.engine.Limit(depth=18))['score'].pov(who).score(mate_score=10000)
    who = b.turn; best = ev(who); b.push_san(moves[i])
    if b.is_checkmate(): return 0
    return best - (0 if b.is_game_over() else ev(who))
cand = {}
if AT is not None:
    for lid, ply in AT:
        if lid in CM and lid in base and (ply >= base[lid] or os.environ.get('FORCE')): cand.setdefault(lid, []).append(ply)
else:
    src = f'/tmp/partial_v_{cid}.json'
    if not os.path.exists(src): src = os.path.join(CB, 'courses.checked.json')
    for l in next(c for c in json.load(open(src)) if c['id'] == cid)['lines']:
        k = base.get(l['id'])
        if not k or len(l['moves']) <= k or CM.get(l['id']) != l['moves'] or len(l.get('evals', [])) != len(l['moves']): continue
        ev = [sg * e for e in l['evals']]
        for i in range(k, len(l['moves'])):
            mine = (i % 2 == 0) == (side == 'w'); d = ev[i] - ev[i - 1]
            if (mine and d < -50) or (not mine and d > 120): cand.setdefault(l['id'], []).append(i)
            if i - 1 >= k and ((not mine and d < -50) or (mine and d > 120)): cand.setdefault(l['id'], []).append(i - 1)   # seen only after the reply
fixes = []
for lid, plies in cand.items():
    for i in sorted(set(plies)):
        mine = (i % 2 == 0) == (side == 'w'); lo = 999 if os.environ.get('FORCE') else loss_at(CM[lid], i)   # FORCE: places a deeper check already found
        if lo >= (50 if mine else 120): fixes.append((lid, i, lo)); break
eng.quit()
print(cid, 'suspicious', sum(map(len, cand.values())), 'confirmed', len(fixes), flush=True)
BS = {l['id']: next((i for i, w in enumerate(l['why']) if w), 0) for l in cur['lines']}
orph = set()
for lid, ply, lo in fixes:
    orph |= {o for o in CM if o != lid and o not in OLD and CM[o][:ply + 1] == CM[lid][:ply + 1] and BS.get(o, 0) > ply}
import glob
f = next(p for p in glob.glob(os.path.join(CB, 'courses', '*.txt')) if re.search(r'^@course ' + re.escape(cid) + r'\b', open(p).read(), re.M))
done = []
if fixes:
    L = open(f).read().split('\n'); c0 = next(i for i, x in enumerate(L) if x.startswith('@course') and x.split()[1] == cid)
    c1 = next((i for i in range(c0 + 1, len(L)) if L[i].startswith('@course')), len(L)); n = 0; at = {}
    st = [i for i in range(c0, c1) if L[i].startswith('@line ')]
    for q, i in enumerate(st):
        m = re.match(r'@line \[([\w-]+)\]', L[i])
        if not m: n += 1
        at[m.group(1) if m else f'{cid}-{n}'] = (i, st[q + 1] if q + 1 < len(st) else c1)
    for lid, ply, lo in sorted(fixes, key=lambda z: -at[z[0]][0]):
        s, e = at[lid]; cut = ply if T - ply >= 2 else max(base[lid], T - 4)
        i = s + 1
        while L[i].startswith('@level'): i += 1
        while not L[i].strip(): i += 1
        pre = L[i].split() if '{' not in L[i] and not L[i].startswith('^') else []
        body = [j for j in range(i + (1 if pre else 0), e) if L[j].strip()]
        body = body[:next((q for q, j in enumerate(body) if L[j].startswith('@')), len(body))]
        mv = [j for j in body if not L[j].startswith('^')]; k = cut - len(pre)
        if len(mv) + len(pre) != len(CM[lid]) or not 0 < k < len(mv): print(' cannot cut', lid, ply, flush=True); continue
        a = mv[k]
        while L[a - 1].startswith('^'): a -= 1
        L[a:mv[-1] + 1] = []; done.append((lid, cut, lo))
    open(f, 'w').write('\n'.join(L))
    r = subprocess.run(['python3', 'deepen.py', cid, str(T)] + [d[0] for d in done], cwd=HERE, capture_output=True, text=True)
    print(' ', (r.stdout + r.stderr).strip()[-400:], flush=True)
    if r.returncode: os._exit(1)
    for d in done: print('  %s from ply %d (lost %d)' % d, flush=True)
if orph:
    print(' dropped (branch off a replaced move):', ' '.join(sorted(orph)), flush=True)
    subprocess.run(['python3', 'dropline.py'] + sorted(orph), cwd=HERE, check=True, capture_output=True)
subprocess.run(['python3', 'parse_courses.py'], cwd=CB, capture_output=True, check=True)
print(cid, 'FIXED', ','.join(d[0] for d in done), flush=True)
