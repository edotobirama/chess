"""Side-line coverage check for a course written for levels (see OPENING_STANDARD.md).

For each lesson depth it walks the games of opponents at that level (Lichess games in the level's rating band;
the masters database adds to depth 6 and is depth 7) through the course, and lists:
  MISSING     a reply the opponent plays often enough, which the course does not answer at that depth
  ENDS EARLY  a line that stops after your move while the opponent still has frequent replies there, before
              the depth's main line ends (side lines go as deep as the main line of that depth)
Positions are compared by FEN, so a transposition into a position the course teaches counts as covered.

usage: python3 coverage.py <course id> [levels, e.g. 1-7] [--root "e4 e5 Nf3 Nc6 Bc4"]
"""
import json, os, sys, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bandtree
HERE = os.path.dirname(os.path.abspath(__file__))
CJ = os.environ.get('CJ') or os.path.join(HERE, '..', 'course-builder', 'courses.json')
# a reply must have this share of the games at its position, and reach this share of all the course's games
TH = {1: (0.10, 0.030), 2: (0.06, 0.015), 3: (0.05, 0.008), 4: (0.04, 0.005), 5: (0.03, 0.003), 6: (0.02, 0.002), 7: (0.015, 0.001)}
MIN_GAMES = {1: 60, 2: 60, 3: 50, 4: 40, 5: 30, 6: 25, 7: 25}

def slim(cid):
    """work with this course and the ones it names in @also only: loading every course takes over a gigabyte"""
    global CJ
    import gc
    cs = json.load(open(CJ)); cs = cs if isinstance(cs, list) else list(cs.values())
    c = next(x for x in cs if x['id'] == cid); keep = [x for x in cs if x['id'] == cid or x['id'] in c.get('also', [])]
    CJ = f'/tmp/cj_{cid}_{os.getpid()}.json'; json.dump(keep, open(CJ, 'w')); del cs; gc.collect()
    import atexit; atexit.register(lambda p=CJ: os.path.exists(p) and os.remove(p))
    return keep

def k4(b): return ' '.join(b.fen().split(' ')[:4])
def in_range(lv, n): return lv is None or (lv[0] <= n <= lv[1])
def line_at(l, n):
    """python twin of LessonLib.lineAt: the moves cut for the level, and the opponent's side lines"""
    n2 = max(n, l.get('level') or 1)
    end = len(l['moves'])
    for ply, lv in (l.get('depth') or []):
        if n2 < lv: end = min(end, ply)
    alts = {}
    for i, lst in (l.get('alts') or {}).items():
        i = int(i)
        if i >= end: continue
        al = [a for a in lst if in_range(((l.get('altlv') or {}).get(str(i)) or {}).get(a[0]), n2)]
        if al: alts[i] = al
    return l['moves'][:end], alts

def course_positions(c, n, also=True):
    """FEN -> moves the course teaches there at depth n (both sides), plus the line ends. Positions taught in the
    courses named by @also (the same repertoire) count as taught too, so a transposition into them is no gap."""
    if also and c.get('also'):
        # where this course has its own answer, only that answer counts: another course may play a different system there
        own, ends = course_positions(c, n, False); pos = {}
        cs = json.load(open(CJ)); cs = cs if isinstance(cs, list) else list(cs.values())
        for oid in c['also']:
            o = next((x for x in cs if x['id'] == oid), None)
            if not o: continue
            p2, _ = course_positions(o, n, False)
            for f, ms in p2.items():
                if not (f in own and f.split()[1] == c['side']): pos.setdefault(f, set()).update(ms)
        for f, ms in own.items(): pos.setdefault(f, set()).update(ms)
        return pos, ends
    pos, ends = {}, set()
    for l in c['lines']:
        if (l.get('level') or 1) > n: continue
        mv, alts = line_at(l, n)
        b = chess.Board()
        for i, m in enumerate(mv):
            f = k4(b); pos.setdefault(f, set()).add(m)
            for a in alts.get(i, []):
                pos[f].add(a[0]); b2 = b.copy(); b2.push_san(a[0]); f2 = k4(b2)
                pos.setdefault(f2, set()).add(a[1]); b2.push_san(a[1]); ends.add(k4(b2))
            b.push_san(m)
        ends.add(k4(b))
    return pos, ends

_mc = {}
def masters_node(sans):
    from res import masters  # cached Lichess masters explorer
    b = chess.Board(); u = []
    for s in sans: m = b.parse_san(s); u.append(m.uci()); b.push(m)
    d = masters(u)
    if not d: return None
    return d['white'] + d['draws'] + d['black'], {m['san']: m['white'] + m['draws'] + m['black'] for m in d['moves']}

def pgn(p):
    return ' '.join((f'{i // 2 + 1}.' if i % 2 == 0 else '') + m for i, m in enumerate(p))

def run(cid, levels, root=None, quiet=False):
    cs = json.load(open(CJ)); cs = cs if isinstance(cs, list) else list(cs.values())
    c = next(x for x in cs if x['id'] == cid); side = c['side']
    root = [x for x in (root or c.get('root') or ' '.join(c['lines'][0]['moves'][:5 if side == 'w' else 6])).split() if x != '-']   # '-': the starting position
    EX = [tuple(x.split()) for x in c.get('exclude', [])]   # lines other courses teach (the sidelines course skips them)
    KEEP = [tuple(' '.join(e)[1:].split()) for e in EX if e[0].startswith('+')]   # '+c4': only these first moves belong to the course
    EX = [e for e in EX if not e[0].startswith('+')]
    t = bandtree.build(root, side, exclude=EX + [('+' + k[0],) + k[1:] for k in KEEP]); R = tuple(root)
    out = {}
    for n in levels:
        pos, ends = course_positions(c, n)
        main_mv, _ = line_at(c['lines'][0], n); limit = len(main_mv)
        share_t, reach_t = TH[n]
        def stats(path):
            if n <= 6:
                nd = bandtree.walk(t, list(path[len(R):]))
                tot = nd['n'][n] if nd else 0
                b = {m: k['n'][n] for m, k in nd['k'].items()} if nd else {}
                if n == 6:
                    ms = masters_node(list(path))
                    if ms:
                        tot += ms[0]
                        for m, v in ms[1].items(): b[m] = b.get(m, 0) + v
                return (tot, b) if tot else None
            return masters_node(list(path))
        def pooled(path):
            # too few games at this level: widen to the neighbouring levels, one step at a time, until there are enough
            # (depth 6 and 7 include the masters), so the judgement stays as close to the player's level as the data allows
            nd = bandtree.walk(t, list(path[len(R):])); ms = masters_node(list(path)); best = None
            for w in range(1, 6):
                bands = [k for k in range(n - w, n + w + 1) if 1 <= k <= 6]
                tot = sum(nd['n'][k] for k in bands) if nd else 0
                b = {m: sum(kk['n'][k] for k in bands) for m, kk in nd['k'].items()} if nd else {}
                if ms and n + w >= 6:
                    tot += ms[0]
                    for m, v in ms[1].items(): b[m] = b.get(m, 0) + v
                best = (tot, b) if tot else best
                if tot >= MIN_GAMES[n]: return best
            return best
        st0 = stats(R)
        if not st0: print('no data'); continue
        N0 = st0[0]; gaps = []; seen = set()
        # reach: the share of your games in this course that get here. The opponent's choices divide it; where the
        # course teaches you more than one move, they share it.
        on_path = set()  # a repetition (Qb3 Na5 Qa4+ Nc6 Qb3) brings a position back: do not walk round the circle
        def visit(path, b, reach=1.0):
            f0 = k4(b)
            if f0 in on_path: return
            on_path.add(f0)
            try: _visit(path, b, reach)
            finally: on_path.discard(f0)
        def _visit(path, b, reach=1.0):
            f = k4(b)
            if (f, len(path)) in seen or len(path) > limit + 4: return
            seen.add((f, len(path)))
            ply = len(path); theirs = (b.turn == chess.WHITE) != (side == 'w')
            taught = pos.get(f, set())
            if not theirs:
                # where the course offers you two moves (4.d3 or 4.Ng5), you play one of them: they share the reach
                for m in sorted(taught):
                    b2 = b.copy(); b2.push_san(m); visit(path + (m,), b2, reach)   # each of your systems is covered as if you always played it
                return
            st = stats(path)
            if not st or st[0] < MIN_GAMES[n]: st = pooled(path)
            if not st or st[0] < MIN_GAMES[n]:
                for m in sorted(taught):
                    b2 = b.copy(); b2.push_san(m); visit(path + (m,), b2, reach * 0.5)
                return
            tot, bs = st
            for m, k in sorted(bs.items(), key=lambda x: -x[1]):
                sh = k / tot
                if sh < share_t or reach * sh < reach_t: continue
                b2 = b.copy()
                try: b2.push_san(m)
                except Exception: continue
                if any((path + (m,))[:len(e)] == e for e in EX if len(path) + 1 >= len(e) and not e[-1].startswith('!')): continue
                if KEEP and not any((path + (m,))[:len(k)] == k[:len(path) + 1] for k in KEEP): continue
                if m in taught or k4(b2) in pos:   # taught here, or a transposition into a taught position
                    continue
                if k4(b2) in ends:   # a transposition into a lesson's end: check the replies there, with this reach
                    visit(path + (m,), b2, reach * sh); continue
                if not taught and ply >= limit: continue   # the line ends here at this depth, on purpose
                gaps.append(('MISSING' if taught else 'ENDS EARLY', path, m, sh, reach * sh, k))
            for m in sorted(taught):
                b2 = b.copy(); b2.push_san(m); visit(path + (m,), b2, reach * bs.get(m, 0) / tot)
        b = chess.Board()
        for m in R: b.push_san(m)
        visit(R, b)
        out[n] = gaps
        if quiet: continue
        print(f'\n=== depth {n}: {N0} games, a reply needs {share_t:.0%} of its position and {reach_t:.1%} of all games; lines go to ply {limit}: {len(gaps)} gaps')
        for g in sorted(gaps, key=lambda g: -g[4]):
            p = g[1]
            print(f'  {g[0]:10s} {pgn(p)} → {len(p) // 2 + 1}{"..." if len(p) % 2 else "."}{g[2]}  {g[3]:.0%} of the position, {g[4]:.2%} of all games ({g[5]})')
    return out

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    root = None
    if '--root' in sys.argv: root = sys.argv[sys.argv.index('--root') + 1]; args = [a for a in args if a != root]
    cid = args[0]; lv = args[1] if len(args) > 1 else '1-7'
    a, b = (lv.split('-') + [lv])[:2]
    run(cid, list(range(int(a), int(b) + 1)), root)
