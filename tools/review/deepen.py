"""Make a course's top level deeper: every line that is shorter than the target at level 7 is continued with
Stockfish's line (level 7 only), with notes, plans and an idea for the new end from autonote.py.
usage: python3 deepen.py <course> [target plies, default 40] [line ids...]
The course file is edited in place. Lines that end in a known position ("Same position" idea) or a finished game stay."""
import os, sys, re, glob, subprocess, tempfile, traceback, chess, chess.engine
sys.excepthook = lambda *a: (traceback.print_exception(*a), sys.stderr.flush(), os._exit(1))   # the engine thread would keep a failed run alive
HERE = os.path.dirname(os.path.abspath(__file__))
CDIR = os.path.join(HERE, '..', 'course-builder', 'courses')
cid = sys.argv[1]; T = int(sys.argv[2]) if len(sys.argv) > 2 else 40; ONLY = set(sys.argv[3:])
f = next(p for p in glob.glob(os.path.join(CDIR, '*.txt')) if re.search(r'^@course ' + re.escape(cid) + r'\b', open(p).read(), re.M))
L = open(f).read().split('\n')
cs = [i for i, x in enumerate(L) if x.startswith('@course')]
c0 = next(i for i in cs if L[i].split()[1] == cid); c1 = next((i for i in cs if i > c0), len(L))
side = L[c0].split('|')[2].strip(); ME = chess.WHITE if side == 'w' else chess.BLACK
oname = L[c0].split('|')[1].strip().split(':')[0]
eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Hash': 128, 'Threads': 1})
AUTO = re.compile(r'@idea( \d+-\d+)? (The plan|What comes next|An extra|Won material|A piece for|The pin|Gain time|Trade pieces)\b')

AUTOID = {}
def blocks():
    st = [i for i in range(c0, c1) if L[i].startswith('@line ')]
    n = 0
    for i in st:      # a line without an id gets course-N, as in parse_courses.py
        if not re.match(r'@line \[[\w-]+\]', L[i]): n += 1; AUTOID[i] = f'{cid}-{n}'
    for k, s in enumerate(st):
        e = st[k + 1] if k + 1 < len(st) else c1
        while e > s and not L[e - 1].strip(): e -= 1
        yield s, e

def parse(s, e):
    lid = re.match(r'@line \[([\w-]+)\]', L[s]); lid = lid.group(1) if lid else AUTOID.get(s)
    lvl = 1; pre = []; body = []; meta = []; i = s + 1
    while i < e and L[i].startswith('@') and not L[i].startswith(('@lineplans', '@idea', '@trap')):
        if L[i].startswith('@level'): lvl = int(L[i].split()[1])
        i += 1
    first = True
    while i < e and not L[i].startswith('@'):
        x = L[i]
        if x.strip():
            if first and '{' not in x and not x.startswith('^'): pre = x.split()
            else: body.append(i)
            first = False
        i += 1
    meta = list(range(i, e))
    return lid, lvl, pre, body, meta

def mvs(lines):
    return [L[i].split(' {')[0].split('[')[0].split('<')[0].split()[0] for i in lines if not L[i].startswith('^')]

def pv_from(b, n):
    # Stockfish's line, two plies per search: the end of one long PV is played at a much lower depth and can blunder
    out = []; bb = b.copy()
    while len(out) < n and not bb.is_game_over():
        pv = eng.analyse(bb, chess.engine.Limit(depth=int(os.environ.get('DEEPD', '18')))).get('pv', [])
        if not pv: break
        for m in pv[:2]:
            if len(out) >= n or bb.is_game_over(): break
            out.append(bb.san(m)); bb.push(m)
    return out

jobs = []
for s, e in blocks():
    lid, lvl, pre, body, meta = parse(s, e)
    if ONLY and lid not in ONLY: continue
    if any('Same position' in L[i] for i in meta): continue
    moves = pre + mvs(body)
    if len(moves) >= T: continue
    b = chess.Board()
    try:
        for m in moves: b.push_san(m)
    except Exception: continue
    if b.is_game_over() or not body: continue
    tail = pv_from(b, T - len(moves))
    # end on your own move
    while tail and (((len(moves) + len(tail)) % 2 == 1) != (ME == chess.WHITE)): tail.pop()
    if len(tail) < 2: continue
    has7 = any(L[i].strip() == '^7' for i in body)
    jobs.append((s, e, lid, lvl, pre, body, meta, tail, has7))
print(cid, len(jobs), 'lines to deepen', file=sys.stderr)
if not jobs: eng.quit(); sys.exit()

# one skeleton for autonote: each line whole (body moves without notes), the tail after a ^7 mark
sk = []
for k, (s, e, lid, lvl, pre, body, meta, tail, has7) in enumerate(jobs):
    bl = [f"# deepen {k}", f"@line [x-?] ?: D{k}", f"@level {lvl}", ' '.join(pre)]
    for i in body: bl.append(L[i] if L[i].startswith('^') else L[i].split(' {')[0].split('[')[0].split('<')[0].split()[0] + ' {?}')
    if lvl < 7 and not has7: bl.append('^7')
    bl += [m + ' {?}' for m in tail]
    sk.append('\n'.join(bl))
tf = tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False); tf.write('\n\n'.join(sk) + '\n\n# lines: %d\n' % len(jobs)); tf.close()
r = subprocess.run(['python3', os.path.join(HERE, 'autonote.py'), cid, tf.name, cid, oname], capture_output=True, text=True,
                   env={**os.environ, 'AUTOIDEA': '1', 'NOPREF': '1'}, cwd=HERE)
os.unlink(tf.name)
if r.returncode: print(r.stderr[-2000:], file=sys.stderr); sys.exit(1)
outb = re.split(r'\n(?=@line )', r.stdout.strip())
outb = [x for x in outb if x.startswith('@line')]
assert len(outb) == len(jobs), (len(outb), len(jobs))

LVT = r'(?:(\d)-(\d)|(\d)\+|-(\d))'
def rng(x):
    m = re.match(r'@(?:lineplans|idea) ' + LVT + r':? ', x)
    if not m: return None
    if m.group(1): return (int(m.group(1)), int(m.group(2)))
    if m.group(3): return (int(m.group(3)), 7)
    return (1, int(m.group(4)))
def setrng(x, a, b):
    k = '@lineplans' if x.startswith('@lineplans') else '@idea'
    rest = re.sub(r'^@(?:lineplans|idea) (' + LVT + r':? )?', '', x)
    return f'{k} {a}-{b} {rest}'

# edit from the bottom up so line numbers stay valid
for (s, e, lid, lvl, pre, body, meta, tail, has7), ob in sorted(zip(jobs, outb), key=lambda z: -z[0][0]):
    o = [x for x in ob.split('\n') if x.strip()]
    q = next(i for i, x in enumerate(o) if x.startswith('@level')) + 1 + (1 if pre else 0)
    ob_body = []
    while q < len(o) and not o[q].startswith('@'): ob_body.append(o[q]); q += 1
    ometa = o[q:]
    nb = [x for x in ob_body if not x.startswith('^')]
    nk = len(mvs(body))
    # the tail lines as autonote wrote them, with the ^7 mark when the line had none
    cnt = 0; tl = []
    for x in ob_body:
        if x.startswith('^'):
            if cnt >= nk: tl.append(x)
            continue
        if cnt >= nk: tl.append(x)
        cnt += 1
    if lvl < 7 and not has7 and '^7' not in tl: tl.insert(0, '^7')
    newplan = [x for x in ometa if x.startswith('@lineplans')][-1:]
    newidea = [x for x in ometa if x.startswith('@idea')][-1:]
    if newplan:
        p = newplan[0]; p = re.sub(r'^@lineplans (\d+-\d+ )?', '@lineplans 7-7 ' if lvl < 7 else '@lineplans ', p); newplan = [p]
    if newidea:
        p = newidea[0]; p = re.sub(r'^@idea (\d+-\d+ )?', '@idea 7-7 ' if lvl < 7 else '@idea ', p); newidea = [p]
    m2 = []
    for i in meta:
        x = L[i]
        if x.startswith('@lineplans'):
            rg = rng(x)
            if rg is None: rg = (lvl, 7); x = setrng(x, lvl, 7)
            if rg[1] >= 7:
                if rg[0] >= 7 or lvl >= 7: continue
                x = setrng(x, rg[0], 6)
            m2.append(x); continue
        if x.startswith('@idea'):
            rg = rng(x); auto = bool(AUTO.match(x)); demo = len(x.split('|')) > 2 and x.split('|')[2].strip()
            if rg is None and (auto or demo): rg = (lvl, 7); x = setrng(x, lvl, 7)
            if rg and rg[1] >= 7 and (auto or demo):
                if rg[0] >= 7 or lvl >= 7: continue
                x = setrng(x, rg[0], 6)
            m2.append(x); continue
        m2.append(x)
    lastbody = max(body) if body else s + 1
    newblock = L[s:lastbody + 1] + tl + [x for x in m2 if x.startswith('@lineplans')] + newplan + [x for x in m2 if not x.startswith('@lineplans')] + newidea
    L[s:e] = newblock
open(f, 'w').write('\n'.join(L))
eng.quit()
print(cid, 'deepened', len(jobs), 'lines')
