"""Fix a validate LOSS or ALTLOSS by following the engine.
usage:
  python3 retail.py <course> <line id> main <ply> [plies]   replace the main line from <ply> (0-based, as validate prints it)
                                                            with Stockfish's line, notes from autonote
  python3 retail.py <course> <line id> alt <ply> <alt move> replace the answer to <alt move> at <ply> with the engine's best
The course file is edited in place. Ideas that showed the old ending ("Next come", material, pins) are replaced by the new one;
run ideacheck.py / fixidealv.py afterwards for demos."""
import os, sys, re, glob, json, subprocess, tempfile, traceback, chess, chess.engine
sys.excepthook = lambda *a: (traceback.print_exception(*a), sys.stderr.flush(), os._exit(1))   # the engine thread would keep a failed run alive
HERE = os.path.dirname(os.path.abspath(__file__))
CDIR = os.path.join(HERE, '..', 'course-builder', 'courses')
cid, lid, mode, ply = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
extra = sys.argv[5] if len(sys.argv) > 5 else None
eng = chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); eng.configure({'Hash': 128, 'Threads': 1})

f = None
for p in glob.glob(os.path.join(CDIR, '*.txt')):
    t = open(p).read()
    if f'@line [{lid}]' in t: f = p; break
assert f, 'line not found'
L = open(f).read().split('\n')
s = next(i for i, x in enumerate(L) if x.startswith(f'@line [{lid}]'))
e = s + 1
while e < len(L) and not L[e].startswith('@line ') and not L[e].startswith('@course'): e += 1
while e > s and not L[e - 1].strip(): e -= 1
blk = L[s:e]
title = blk[0].split('] ', 1)[1]; oname, sub = (title.split(': ', 1) + [''])[:2]
lvl_i = next((i for i, x in enumerate(blk) if x.startswith('@level')), None)
VIRT = lvl_i is None
VPRE = VIRT and '{' not in blk[1] and not blk[1].startswith('^') and len(blk[1].split()) > 1   # it has a prefix line of its own
if VIRT: blk[1:1] = ['@level 1'] if VPRE else ['@level 1', '']; lvl_i = 1   # a hand-written line without a level line
pre_i = lvl_i + 1
pre = blk[pre_i].split()
side = None
for x in open(f).read().split('\n'):
    if x.startswith('@course'): side = x.split('|')[2].strip()
ME = chess.WHITE if side == 'w' else chess.BLACK
PREF = set()
for x in open(f).read().split('\n'):
    if x.startswith('@prefer'): PREF = set(x.split()[1:])
def bestmove(bd):
    r = eng.analyse(bd, chess.engine.Limit(depth=20), multipv=4)
    top = r[0]['score'].pov(bd.turn).score(mate_score=10000)
    for x in r:
        if PREF and x.get('pv') and bd.san(x['pv'][0]).rstrip('+#') in PREF and top - x['score'].pov(bd.turn).score(mate_score=10000) <= 35:
            return x['pv']
    return r[0]['pv']
# body: move lines and ^ marks up to the first @ line after the prefix
body = []; j = pre_i + 1
while j < len(blk) and not blk[j].startswith('@'): body.append(blk[j]); j += 1
tailmeta = blk[j:]
mv_idx = [i for i, x in enumerate(body) if x.strip() and not x.startswith('^')]
bad_k = ply - len(pre)          # index among body moves
assert 0 <= bad_k < len(mv_idx), (ply, len(pre), len(mv_idx))
b = chess.Board()
for m in pre: b.push_san(m)
for i in mv_idx[:bad_k]: b.push_san(body[i].split(' {')[0].split()[0])

def run_autonote(skel):
    tf = tempfile.NamedTemporaryFile('w', suffix='.txt', delete=False); tf.write(skel); tf.close()
    r = subprocess.run(['python3', os.path.join(HERE, 'autonote.py'), cid, tf.name, cid, oname],
                       capture_output=True, text=True, env={**os.environ, 'AUTOIDEA': '1'}, cwd=HERE)
    os.unlink(tf.name)
    if r.returncode: print(r.stderr); sys.exit(1)
    return [x for x in r.stdout.split('\n')]

if mode == 'alt':
    amove = extra
    line_i = mv_idx[bad_k]
    b2 = b.copy(); b2.push_san(amove)
    if len(sys.argv) > 6: bsan = sys.argv[6]   # the answer to use, e.g. the one validate prefers
    else: best = bestmove(b2)[0]; bsan = b2.san(best)
    # skel: the position before the alt, main move with the alt
    msan = body[line_i].split(' {')[0].split()[0]
    pmoves = pre + [body[i].split(' {')[0].split()[0] for i in mv_idx[:bad_k]]
    skel = f"# fix\n@line [x-?] ?: {sub}\n@level 1\n{' '.join(pmoves)}\n{msan} {{?}} [{amove}: {bsan} {{?}}]\n"
    out = run_autonote(skel)
    newl = next(x for x in out if x.startswith(msan + ' {'))
    alt_new = re.search(r'\[' + re.escape(amove) + r': [^\]]*\]', newl).group(0)
    old = body[line_i]
    pat = re.compile(r'\[(\d\+ )?' + re.escape(amove) + r': [^\]]*\]')
    m = pat.search(old); assert m, old
    tag = m.group(1) or ''
    body[line_i] = old[:m.start()] + '[' + tag + alt_new[1:] + old[m.end():]
    print('OLD', m.group(0)); print('NEW', '[' + tag + alt_new[1:])
else:
    n_old = len(mv_idx) - bad_k
    n = int(extra) if extra else max(n_old, 6)
    first = bestmove(b)
    b1 = b.copy(); b1.push(first[0])
    pv = [first[0]]; bx = b1.copy()     # then two plies per search (a long PV's end is played at low depth)
    while len(pv) < n and not bx.is_game_over():
        r = eng.analyse(bx, chess.engine.Limit(depth=18)).get('pv', [])
        if not r: break
        for m in r[:2]:
            if len(pv) >= n or bx.is_game_over(): break
            pv.append(m); bx.push(m)
    # end on our own move
    bb = b.copy(); sans = []
    for m in pv: sans.append(bb.san(m)); bb.push(m)
    while sans and len(sans) > 1 and ((b.turn == ME) != (len(sans) % 2 == 1)): sans.pop()
    # old marks after the bad move keep their offset
    marks = {}; k = -1
    for i, x in enumerate(body):
        if x.startswith('^'): marks[k + 1] = x
        elif x.strip(): k += 1
    keep = body[:mv_idx[bad_k]] if bad_k else []
    # skeleton for autonote: whole line, so the plans and the idea cover every level
    sk = []; k = 0
    for i, x in enumerate(body[:mv_idx[bad_k]] if bad_k else []):
        sk.append(x if x.startswith('^') else x.split(' {')[0].split()[0] + ' {?}')
    for t_i, sn in enumerate(sans):
        if (bad_k + t_i) in marks and t_i > 0: sk.append(marks[bad_k + t_i])
        sk.append(sn + ' {?}')
    lv = blk[lvl_i].split()[1]
    skel = f"# fix\n@line [x-?] ?: {sub}\n@level {lv}\n{' '.join(pre)}\n" + '\n'.join(sk) + '\n'
    out = run_autonote(skel)
    o = [x for x in out if x.strip()]
    ostart = next(i for i, x in enumerate(o) if x.startswith('@level')) + (2 if pre else 1)
    obody = []; q = ostart
    while q < len(o) and not o[q].startswith('@'): obody.append(o[q]); q += 1
    ometa = o[q:]
    # new tail: autonote's lines from the bad move on (marks included)
    nmv = [i for i, x in enumerate(obody) if not x.startswith('^')]
    tail = obody[nmv[bad_k]:] if bad_k < len(nmv) else []
    # a mark right before the bad move stays where it was
    body = keep + tail
    oldmeta = tailmeta
    keepmeta = [x for x in oldmeta if not x.startswith('@lineplans') and not re.match(r'@idea( [0-9-]+)? (The plan|An extra|Won material|A piece for|The pin|Gain time|Trade pieces|What comes next)', x)]
    tailmeta = [x for x in ometa if x.startswith('@lineplans')] + keepmeta + [x for x in ometa if x.startswith('@idea')]
    print('OLD:', ' '.join(x.split(' {')[0] for x in blk[pre_i + 1:] if x.strip() and not x.startswith('@'))[-200:])
    print('NEW:', ' '.join(x.split(' {')[0] for x in tail))
new = blk[:pre_i + 1] + body + tailmeta
if VIRT: new = new[:1] + (new[2:] if VPRE else new[3:])
L[s:e] = new
open(f, 'w').write('\n'.join(L))
eng.quit()
print('\n'.join(new))
