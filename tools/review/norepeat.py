"""Some long lines go round in circles (Bc1 Qa5 Bd2 Qa3 Bc1 ...). A circle in the middle is cut out; a line that ends in one
stops after the repetition and says that it is a draw. Used by course-builder/emit_courses.py on the published copy."""
import chess
PLY = ('alts', 'whynot', 'auto', 'altlv', 'wnlv', 'altfreq', 'whyx')
END = 'This is the same position again: if both sides keep repeating, the game is a draw.'
def keys(moves):
    b = chess.Board(); K = [b._transposition_key()]
    for s in moves: b.push_san(s); K.append(b._transposition_key())
    return K
def cut(l, i, j):
    """take out moves[i:j]; what is written about them goes too"""
    d = j - i
    for f in ('moves', 'why', 'evals'):
        if l.get(f): l[f] = l[f][:i] + l[f][j:]
    for f in PLY:
        if l.get(f): l[f] = {str(int(k) - d if int(k) >= j else int(k)): v for k, v in l[f].items() if not i <= int(k) < j}
    if l.get('depth'):
        out = []
        for at, lv in l['depth']:
            at = at if at <= i else i if at < j else at - d
            if out and out[-1][0] == at: out[-1][1] = lv
            else: out.append([at, lv])
        l['depth'] = [x for x in out if x[0] < len(l['moves'])]
def fix(l):   # evals are in centipawns; far from level, nobody would repeat: the line simply stops before the circle
    if any(w and ('repetition' in w or 'repeat' in w) for w in l['why']): return 0
    K = keys(l['moves']); n = len(K) - 1; last = {}
    for m, k in enumerate(K): last.setdefault(k, []).append(m)
    rep = next(((v[0], v[1]) for m, k in enumerate(K) for v in [last[k]] if len(v) > 1 and v[0] == m), None)
    if not rep: return 0
    i, j = rep; end = last[K[n]]
    if len(end) > 1 or n - last[K[i]][-1] <= 2:   # it ends inside the circle
        E = l.get('evals') or []
        if len(E) >= j and max(map(abs, E[i:j])) >= 90 and i >= 12: cut(l, i, n); return 1
        m = next((m for m in range(j, n + 1) if K[m] == K[n] and len(last[K[m]]) > 1 and last[K[m]][0] < m), None) or last[K[i]][-1]
        if m < n: cut(l, m, n)
        l['why'][-1] = ((l['why'][-1] or '') + ' ' + END).strip(); return 1
    cut(l, i, last[K[i]][-1]); return 1 + fix(l)
def course(c): return sum(bool(fix(l)) for l in c['lines'])
if __name__ == '__main__':
    import json, os, copy
    C = json.load(open(os.environ.get('CHECKED', os.path.dirname(os.path.abspath(__file__)) + '/../course-builder/courses.checked.json'))); n = 0
    for c in C:
        for l in c['lines']:
            o = copy.deepcopy(l)
            if fix(l):
                n += 1; K = keys(l['moves']); r = len(K) - len(set(K)); assert len(l['why']) == len(l['moves']) == len(l['evals'] or l['moves']), l['id']
                if n % 6 == 0 or r and not l['why'][-1].endswith(END): print(l['id'], (l.get('evals') or [0])[-1], len(o['moves']), '->', len(l['moves']), 'repeats left', r, '|', ' '.join(l['moves'][-10:]), '|', l.get('depth'), o.get('depth'), '|', l['why'][-1][-60:])
    print(n)
