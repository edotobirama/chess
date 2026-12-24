"""Start a new course from a short spec: header lines and one or more famous main lines, with notes only where a
person has something to say. The rest is filled in: missing notes (autonote), the level marks (^N) and, for the
main lines, the moves up to TARGET plies (the masters' choice within 35 cp of Stockfish's best, then Stockfish).
usage: python3 newcourse.py <spec file> <course file>        (the course file must not exist yet)
The pipeline (grow -> coverage -> deepen -> validate) does everything else."""
import os, sys, re, json, subprocess, chess
HERE = os.path.dirname(os.path.abspath(__file__)); CB = os.path.join(HERE, '..', 'course-builder')
sys.path.insert(0, HERE); sys.path.insert(0, CB)
from parse_courses import tokens
spec, dst = sys.argv[1:3]; TARGET = int(os.environ.get('TARGET', '40'))
assert not os.path.exists(dst), dst + ' exists'
head, lines = [], []
for x in open(spec).read().split('\n'):
    if x.startswith('@line'): lines.append({'h': [x], 'b': []}); continue
    if lines:
        (lines[-1]['h'] if x.startswith('@') else lines[-1]['b']).append(x)
    else: head.append(x)
cid = head[0].split()[1]; side = head[0].split('|')[2].strip()
root = next(x for x in head if x.startswith('@root')).split()[1:]
def parse_body(b):
    out = []
    for k, v in tokens(' '.join(b)):
        if k == 'm': out.append([v, ''])
        elif k == '{': out[-1][1] = v
    return out
for l in lines: l['m'] = parse_body(l['b'])
# check legality first
for l in lines:
    b = chess.Board()
    for s, _ in l['m']:
        try: b.push_san(s)
        except Exception as e: sys.exit(f"{l['h'][0]}: {s}: {e}")
def write(full):
    out = ['\n'.join(head).rstrip(), '']
    for l in lines:
        out += l['h'] + (l.get('out') or [' '.join(m for m, _ in l['m'])]) + ['']
    open(dst, 'w').write('\n'.join(out))
write(False)
subprocess.run(['python3', 'parse_courses.py'], cwd=CB, check=True, stdout=subprocess.DEVNULL)
src = open(os.path.join(HERE, 'autonote.py')).read().split('\nblocks = re.split')[0]
argv = sys.argv; sys.argv = ['autonote.py', cid, '/dev/null', cid, 'x']
g = {'__name__': 'autonote', '__file__': os.path.join(HERE, 'autonote.py')}; exec(compile(src, 'autonote.py', 'exec'), g); sys.argv = argv
note, plans, autoidea, res, coverage = g['note'], g['plans'], g['autoidea'], g['res'], g['coverage']
ME = chess.WHITE if side == 'w' else chess.BLACK
def best(b, path):
    sf = res.ev(b, 18, 3); sg = 1 if b.turn == chess.WHITE else -1
    if not sf or not sf[0][1]: return None
    sc = {b.san(chess.Move.from_uci(pv[0])): s for s, pv in sf if pv}
    ms = coverage.masters_node(path)
    if ms and ms[0] >= 5:
        for m, k in sorted(ms[1].items(), key=lambda x: -x[1]):
            if m in sc and sg * (sf[0][0] - sc[m]) <= (35 if b.turn == ME else 60): return m
    return b.san(chess.Move.from_uci(sf[0][1][0]))
R = len(root); base = max(10, (R + 5) // 2 * 2)
CUT = {1: base, 2: base + 2, 3: base + 4, 4: base + 6, 5: base + 8, 6: base + 12}
for li, l in enumerate(lines):
    lv0 = next((int(x.split()[1]) for x in l['h'] if x.startswith('@level')), 1)
    b = chess.Board(); path = []
    for s, _ in l['m']: b.push_san(s); path.append(s)
    while len(path) < TARGET and not b.is_game_over():
        m = best(b, path)
        if not m: break
        l['m'].append([m, '']); b.push_san(m); path.append(m)
    b = chess.Board(); prev = None; pcap = False; body = []; secs = []; ours = []; cur = lv0
    for i, (s, t) in enumerate(l['m']):
        for n in range(2, 8):
            if n > lv0 and i == (CUT[n - 1]): secs.append((cur, b.copy())); cur = n; body.append(f'^{n}')
        mv = b.parse_san(s); auto = note(b, mv, prev, pcap); txt = t or auto
        if b.turn == ME and i >= R: ours.append((('...' if ME == chess.BLACK else '') + s, auto))
        pcap = b.is_capture(mv); b.push(mv); prev = mv; body.append(f'{s} {{{txt}}}')
    secs.append((cur, b.copy())); last = None
    for j, (lv, bb) in enumerate(secs):
        top = (secs[j + 1][0] - 1) if j + 1 < len(secs) else 7
        pl = plans(bb); last = pl or last
        if pl: body.append(f'@lineplans {lv}-{top} {pl}')
    if not any(x.startswith('@idea') for x in l['h']): body.append(autoidea(ours, b, last))
    else: body += [x for x in l['h'] if x.startswith('@idea')]; l['h'] = [x for x in l['h'] if not x.startswith('@idea')]
    l['out'] = body; print(l['h'][0], len(l['m']), 'plies:', ' '.join(m for m, _ in l['m'])[:400], flush=True)
write(True)
subprocess.run(['python3', 'parse_courses.py'], cwd=CB, check=True, stdout=subprocess.DEVNULL)
if res.eng: res.eng.quit()
