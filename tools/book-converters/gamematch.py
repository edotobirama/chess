"""Identify the real game behind a book section's numbered score, by comparing the text's moves with database games.

A game is accepted only when it agrees with most readable moves of the score and clearly beats every other candidate.
"""
import re, html, pickle, sys, unicodedata, chess
from collections import defaultdict
sys.path.insert(0, '/home/claude/scripts')
import relink

G = pickle.load(open('/home/claude/pgn/games.pkl', 'rb'))

def fold(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return s.replace('oe', 'o').replace('ue', 'u').replace('ae', 'a')

SUR = defaultdict(set)
def surname(n):
    n = n.split(',')[0].strip()
    n = n.split()[-1] if n.split() else n
    return fold(n)
for gi, g in enumerate(G):
    for side in ('w', 'b'):
        s = surname(g[side])
        if len(s) >= 3: SUR[s].add(gi)

def plain(x): return html.unescape(re.sub(r'<[^>]+>', '', (x or '').replace('<br>', '\n')))

def score_specs(blocks):
    """(ply, spec) for the numbered main score of a section (moves blocks)."""
    out = []
    for bl in blocks:
        if bl['t'] != 'moves' or not isinstance(bl.get('x'), str): continue
        t = plain(bl['x'])
        for r in relink.find_runs(t):
            ply = None
            for m in r['moves']:
                if m['num'] is not None: ply = (m['num'] - 1) * 2 + (0 if m['side'] == 'w' else 1)
                if ply is None: continue
                out.append((ply, m['spec'])); ply += 1
    # keep the first reading of each ply (later repeats are usually notes)
    seen = set(); res = []
    for p, s in out:
        if p in seen or p > 300: continue
        seen.add(p); res.append((p, s))
    return sorted(res, key=lambda x: x[0])

def agreement(gi, specs):
    g = G[gi]; b = chess.Board(g['start']) if g['start'] else chess.Board()
    sp = dict(specs); hit = 0; tot = 0
    p0 = 0 if not g['start'] else (b.fullmove_number - 1) * 2 + (0 if b.turn else 1)
    for k, u in enumerate(g['u']):
        p = p0 + k
        if p in sp:
            tot += 1
            try:
                if chess.Move.from_uci(u) in relink.cands(b, sp[p]): hit += 1
            except Exception: pass
        b.push_uci(u)
    beyond = sum(1 for p in sp if p >= p0 + len(g['u']))
    return hit, tot + beyond

def candidates_by_names(text, year):
    words = set(fold(w) for w in re.findall(r"[A-Za-zÀ-ÿ'’]{3,}", text))
    found = [w for w in words if w in SUR]
    if len(found) < 2: return set()
    c = defaultdict(int)
    for w in found:
        for gi in SUR[w]: c[gi] += 1
    out = set()
    for gi, n in c.items():
        if n < 2: continue
        y = G[gi]['y']
        if year and y[:4].isdigit() and int(y[:4]) > year: continue
        if surname(G[gi]['w']) in found and surname(G[gi]['b']) in found: out.add(gi)
    return out

def candidates_loose(text, year, hero=None, cap=6000):
    words = set(fold(w) for w in re.findall(r"[A-Za-zÀ-ÿ'’]{4,}", text))
    found = [w for w in words if w in SUR and len(SUR[w]) < 2500]
    if hero: found.append(fold(hero))
    out = set()
    for w in found:
        for gi in SUR.get(w, ()):
            y = G[gi]['y']
            if year and y[:4].isdigit() and int(y[:4]) > year: continue
            out.add(gi)
    return out if len(out) <= cap else set()

def match_section(blocks, year=None, extra_text='', hero=None):
    specs = score_specs(blocks)
    if len(specs) < 8: return None, specs, None
    head = extra_text + ' ' + ' '.join(plain(bl.get('x') or bl.get('title') or '') for bl in blocks[:4] if isinstance(bl.get('x', ''), str))
    cands = candidates_by_names(head, year)
    best = []
    for gi in cands:
        hit, tot = agreement(gi, specs)
        best.append((hit / max(tot, 1), hit, gi))
    best.sort(reverse=True)
    if best:
        r, hit, gi = best[0]
        second = best[1][0] if len(best) > 1 else 0
        if hit >= 8 and r >= 0.6 and (r - second >= 0.15 or second < 0.4):
            return gi, specs, (r, hit, len(specs), second, 'names')
    # nobody named in the heading: every game of anyone named in the section (and the book's hero)
    alltext = extra_text + ' ' + ' '.join(plain(bl.get('x')) for bl in blocks if isinstance(bl.get('x'), str) and bl['t'] != 'game')
    loose = candidates_loose(alltext, year, hero) - cands
    best2 = []
    for gi in loose:
        hit, tot = agreement(gi, specs)
        if hit >= 6: best2.append((hit / max(tot, 1), hit, gi))
    best2.sort(reverse=True)
    if best2:
        r, hit, gi = best2[0]
        second = best2[1][0] if len(best2) > 1 else 0
        if hit >= 14 and r >= 0.75 and (r - second >= 0.3 or (second < 0.4 and r - second >= 0.2)) and (hit >= 20 or second < 0.4):
            return gi, specs, (r, hit, len(specs), second, 'loose')
    return None, specs, (best[0][:2] if best else None)

def sections(blocks):
    starts = [0] + [i for i, bl in enumerate(blocks) if bl['t'] == 'h' or (bl['t'] == 'c' and bl.get('s'))] + [len(blocks)]
    starts = sorted(set(starts))
    return list(zip(starts, starts[1:]))

if __name__ == '__main__':
    b = sys.argv[1]; year = int(sys.argv[2]) if len(sys.argv) > 2 else None
    var, d = relink.load(f'/home/claude/app/data/book_{b}.js')
    nsec = 0; nm = 0
    for a, z in sections(d):
        gi, specs, info = match_section(d[a:z], year)
        if len(specs) >= 8: nsec += 1
        if gi is not None:
            nm += 1; print(a, plain(d[a].get('x', ''))[:40], '->', G[gi]['w'], '-', G[gi]['b'], G[gi]['y'], info)
    print(b, 'sections with a score', nsec, 'matched', nm)
