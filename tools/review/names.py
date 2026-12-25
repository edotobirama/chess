"""Lesson names: every name in a course is different, and a line that has its own name in opening books shows it:
"Sicilian Dragon: 6.f4 (Levenfish Variation)". Names from github.com/lichess-org/chess-openings (public domain, CC0), kept in eco.json.
Rebuild eco.json: python3 names.py <folder with a.tsv ... e.tsv>.  Used by course-builder/emit_courses.py."""
import os, re, sys, json, chess, collections
H = os.path.dirname(os.path.abspath(__file__)); EJ = H + '/eco.json'
def key(b): return ' '.join(b.epd().split()[:4])
if __name__ == '__main__' and len(sys.argv) > 1:
    out = {}
    for f in 'abcde':
        for row in open(f'{sys.argv[1]}/{f}.tsv').read().strip().split('\n')[1:]:
            _, name, pgn = row.split('\t'); b = chess.Board()
            for s in pgn.split():
                if not s[0].isdigit(): b.push_san(s)
            out[key(b)] = name.replace('Defense', 'Defence')
    json.dump(out, open(EJ, 'w'), ensure_ascii=False, separators=(',', ':'), indent=0); print(len(out), 'names')
ECO = json.load(open(EJ)) if os.path.exists(EJ) else {}
DULL = {'Main Line', 'Normal Line', 'Normal Variation', 'Modern Line', 'Early Deviations', 'Accepted', 'Declined', 'Main Line, General', 'Other Variations', 'Normal Defence', 'General', 'With', 'Without', 'Classical', 'Closed', 'Open', 'Regular', 'Line', 'Variation', 'King Knight Variation', 'Queen Knight Variation', 'Traditional Line', 'Modern Variations'}
def comps(n): return n.split(': ', 1)[1].split(', ') if ': ' in n else []
AUTO = re.compile(r'^(.*?): (\d+)\.(\.\.)?([^ ]+)$')
def label(moves, i, j):
    """moves[i:j] with their numbers: 3...Nf6 4.d5"""
    return ' '.join((f'{k // 2 + 1}.' if k % 2 == 0 else f'{k // 2 + 1}...' if k == i else '') + moves[k] for k in range(i, j))
def short(t):
    """a long row of moves: the start and the move that makes the difference"""
    pre, _, mv = t.partition(': '); nick = re.search(r' \([^()]*\)$', mv); mv = mv[:nick.start()] if nick else mv; W = mv.split()
    if len(W) <= 5: return t
    last = W[-1] if W[-1][0].isdigit() else re.match(r'\d+', W[-2]).group(0) + '...' + W[-1]
    return f"{pre}: {' '.join(W[:2])} … {last}" + (nick.group(0) if nick else '')
def rename(course):
    """new names for the lessons of one course; the texts that quote a lesson by its name are changed with it"""
    L = course['lines']; new = {}; P = {}; title = course['name'].lower()
    for l in L:
        b = chess.Board(); ks = []
        for s in l['moves']: b.push_san(s); ks.append(key(b))
        P[l['id']] = ks
    old = {l['id']: l['name'] for l in L}; info = {}
    for l in L:
        m = AUTO.match(l['name']); new[l['id']] = l['name']
        if not m: continue
        i = (int(m.group(2)) - 1) * 2 + (1 if m.group(3) else 0)
        if i >= len(l['moves']) or l['moves'][i].rstrip('+#') != m.group(4).rstrip('+#'): continue
        seen = {c for k in P[l['id']][:i] for c in comps(ECO.get(k, ''))}; nick = None
        for k in P[l['id']][i:i + 3]:
            for c in reversed(comps(ECO.get(k, ''))):
                if c not in seen and c not in DULL and len(c) > 4 and not re.search(r'\d', c) and c.lower().replace(' variation', '') not in title: nick = c; break
            if nick: break
        w = lambda t: {x for x in re.findall(r"[^\W\d]+", t.lower()) if x not in ('variation', 'defence', 'attack', 'system', 'gambit', 'opening', 'line', 'countergambit', 'the', 'declined', 'deferred', 'game')}
        if nick and w(nick) <= w(m.group(1)) | w(course['name']): nick = None
        info[l['id']] = [m.group(1), i, nick]
    # the same nickname inside one branch says nothing new: keep it on the lesson with the fewest moves before it
    best = {}
    for l in sorted(L, key=lambda l: info.get(l['id'], [0, 0, 0])[1]):
        x = info.get(l['id'])
        if x and x[2]:
            k = x[2]
            if k in best and any(P[l['id']][x[1] - 1:x[1]] == P[o][x[1] - 1:x[1]] or best[k][1] < x[1] for o in [best[k][0]]): x[2] = None
            else: best.setdefault(k, (l['id'], x[1]))
    back = {k: 0 for k in info}; end = {k: info[k][1] + 1 for k in info}; MV = {l['id']: l['moves'] for l in L}
    def make(): 
        for lid, (pre, i, nick) in info.items():
            new[lid] = f"{pre}: {label(MV[lid], max(0, i - back[lid]), end[lid])}" + (f' ({nick})' if nick else '')
    make()
    for _ in range(12):
        n = collections.Counter(re.sub(r' \([^()]*\)$', '', new[x]) for x in new); dup = [x for x in info if n[re.sub(r' \([^()]*\)$', '', new[x])] > 1 and (info[x][1] - back[x] > 0 or end[x] < len(MV[x]))]
        if not dup: break
        bare = {x: re.sub(r' \([^()]*\)$', '', new[x]) for x in new}
        for x in dup:
            i = info[x][1]; twin = [y for y in new if y != x and bare[y] == bare[x] and MV[y][:i + 1] == MV[x][:i + 1]]
            if twin:   # the same moves up to here: name the first move that is different
                j = max(next((k for k, (a, b) in enumerate(zip(MV[x], MV[y])) if a != b), min(len(MV[x]), len(MV[y]))) for y in twin)
                if end[x] < min(j + 1, len(MV[x])): end[x] = min(j + 1, len(MV[x])); back[x] = min(back[x], 1); continue
            back[x] += 1
        make()
    cutn = {k: short(v) if k in info else v for k, v in new.items()}; n = collections.Counter(cutn.values())
    for k in new:
        if n[cutn[k]] == 1: new[k] = cutn[k]
    # texts that quote a lesson by name
    byname = collections.defaultdict(list)
    for l in L: byname[old[l['id']]].append(l['id'])
    miss = 0
    def fix(t, l, ks):
        nonlocal miss
        def sub(m):
            nonlocal miss
            c = byname.get(m.group(1))
            if not c: return m.group(0)
            if len(c) > 1: c = [x for x in c if x != l['id'] and any(k in P[x] for k in ks)] or [x for x in c if x != l['id']]
            if not c: miss += 1; return m.group(0)
            return f'lesson "{new[c[0]]}"'
        for q in re.findall(r'lesson "([^"]+)"', t):   # a lesson that is not in this course (any more) is not named
            if q not in byname:
                t = t.replace(f': this is the same position as in the lesson "{q}".', '.').replace(f'a position taught in the lesson "{q}"', 'a position from another line').replace(f'the lesson "{q}"', 'another line')
        return re.sub(r'lesson "([^"]+)"', sub, t)
    for l in L:
        ks = P[l['id']]
        l['why'] = [fix(w, l, ks[i:i + 1]) if w and 'lesson "' in w else w for i, w in enumerate(l['why'])]
        for x in l.get('ideas') or []:
            for j in range(len(x)):
                if isinstance(x[j], str) and 'lesson "' in x[j]: x[j] = fix(x[j], l, ks[-1:])
        for i, A in (l.get('alts') or {}).items():
            for a in A or []:
                if len(a) > 2 and a[2] and 'lesson "' in a[2]:
                    b = chess.Board(); [b.push_san(s) for s in l['moves'][:int(i)]]; k_ = []
                    try:
                        b.push_san(a[0]); b.push_san(a[1]); k_ = [key(b)]
                    except ValueError: pass
                    a[2] = fix(a[2], l, k_)
        l['name'] = new[l['id']]
    left = sum(v for v in collections.Counter(new.values()).values() if v > 1)
    return sum(old[x] != new[x] for x in new), left, miss
if __name__ == '__main__':
    C = json.load(open(os.environ.get('CHECKED', H + '/../course-builder/courses.checked.json')))
    for c in C:
        o = [l['name'] for l in c['lines']]; r = rename(c); print(c['id'], r)
        if c['id'] in ('dragon_b', 'qga_b', 'kg_w', 'najdorf', 'italian', 'nimzo2', 'ruy'): print('   ', ' ; '.join(l['name'] for l, a in zip(c['lines'], o) if l['name'] != a)[:3000])
