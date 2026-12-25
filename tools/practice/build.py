"""Puts the seven-depth lessons together (everything that is not an opening course):
 - data/curriculum.js, traps.js, structures.js, beginner.js, egcourse.js: the old lessons get their deeper notes, the new ones are added
 - data/practice.js: the practice positions of every lesson, for each depth
Run after curriculum.py / eg_check.py / pickpuz.py / check.py. It can be run again: what it added before is taken out first (px, dx marks)."""
import json, os, re, sys, random, collections, chess, chess.engine
H = os.path.dirname(os.path.abspath(__file__)); D = H + '/../../data/'; sys.path.insert(0, H)
import plus_strategy as PS, plus_tactics as PT, plus_games as PG, plus_traps as PR, plus_struct as PU, plus_principles as PP, plus_deep as PD, plus_champions as PC, plus_endings as PN, plus_gmstrat as PQ, plus_gmcalc as PK, plus_work as PW, fixes, gsfilter, models, themes
def load(f):
    s = open(D + f + '.js').read(); i = s.index('=', s.index('window.')); a = min(x for x in (s.find('[', i), s.find('{', i)) if x > 0); b = max(s.rindex(']'), s.rindex('}'))
    return s[:a], json.loads(s[a:b + 1])
def save(f, head, x): open(D + f + '.js', 'w').write(head + json.dumps(x, ensure_ascii=False, separators=(',', ':')) + ';\n')
START = chess.STARTING_FEN; probs = []
def clean(L): return [dict(l, steps=[s for s in l['steps'] if not s.get('dx')]) if 'steps' in l else {k: v for k, v in l.items() if k != 'deep'} for l in L if not l.get('px')]
def deepsteps(D): return [{'say': t, 'lv': [a, b], 'dx': 1} for a, b, t in D]
def adddeep(L, table):
    for l in L:
        if l['id'] in table: l['steps'] += deepsteps(table[l['id']])
        elif not l['id'].startswith('fs_') and l['id'] not in ('mc_immortal',): probs.append('no deeper note: ' + l['id'])
def dsl(t, unit):
    """moves with notes: "e4 e5 ?Nf3 {note}"; ?a/b = asked, b is accepted too"""
    b = chess.Board(t.get('fen', START)); st = [{'say': t['say'], 'fen': b.fen()}]; toks = re.findall(r'\{[^}]*\}|\S+', t['line'])
    for i, x in enumerate(toks):
        if x[0] == '{': continue
        note = toks[i + 1][1:-1] if i + 1 < len(toks) and toks[i + 1][0] == '{' else ''
        ask = x[0] == '?'; acc = x.lstrip('?').split('/'); m = b.parse_san(acc[0]); san = b.san(m)
        if san != acc[0]: probs.append(f"{t['id']}: {acc[0]} is written {san}")
        if ask: st.append({'san': san, 'ask': True, 'accept': t.get('ok', {}).get(str(len(b.move_stack))) or [b.san(b.parse_san(a)) for a in acc], 'then': note})
        else: st.append({'san': san, 'say': note} if note else {'san': san, 'words': True})
        b.push(m)
    st.append({'say': t['end']}); st += deepsteps(t.get('deep', []))
    return {'id': t['id'], 'unit': unit, 'title': t['title'], 'orientation': t['hero'], 'steps': st, 'px': 1}
# ---------- practice ----------
PZ = json.load(open('/home/claude/data/pick.json')) if os.path.exists('/home/claude/data/pick.json') else {}
for q in ('pick2', 'pick3', 'pick4', 'pick5'):
    if os.path.exists(f'/home/claude/data/{q}.json'): PZ.update(json.load(open(f'/home/claude/data/{q}.json')))
RENAME = {'c-t_wurzburger': 'c-t_wurz', 'c-t_marshallfr': 'c-t_milner', 'c-t_qgatrap': 'c-t_qga'}
P = {}
for k, v in PZ.items():
    k = RENAME.get(k, k); P[k] = {n: L for n, L in v.items() if len(L) >= 3}
for q in ('tb', 'tb2'):
    if not os.path.exists(f'/home/claude/data/{q}.json'): continue
    for k, v in json.load(open(f'/home/claude/data/{q}.json')).items(): P[k if k.startswith('c-') else 'eg-' + k] = {n: L for n, L in v.items() if len(L) >= 3}
def src(s):
    def nm(x): return re.sub(r'\s+', ' ', x.split(',')[0]).strip()
    return f"{nm(s[0])} – {nm(s[1])}, {s[3]}" if s[3][:2] in ('19', '20') else f"{nm(s[0])} – {nm(s[1])}"
GOOD = collections.defaultdict(list)
for x in open('/home/claude/data/good.jsonl'):
    r = json.loads(x)
    if gsfilter.shows(r): GOOD[r['t']].append(r)
def grade(rows):
    """seven groups of equal size, from what is found at a glance to what needs a deep look"""
    rows = sorted(rows, key=lambda r: (r['need'], -r['gap'])); n = len(rows); g = {i: [] for i in range(1, 8)}
    for i, r in enumerate(rows): g[min(7, i * 7 // n + 1)].append(r)
    return g
def verdict(x):
    """a score in plain words, seen from the side to move"""
    a = abs(x); w = 'equal' if a < 45 else 'a little better' if a < 120 else 'clearly better' if a < 300 else 'winning'
    return w if x >= 0 or a < 45 else {'a little better': 'a little worse', 'clearly better': 'clearly worse', 'winning': 'lost'}[w]
def tail(r):
    """the main line in moves (the app plays it on the idea board), and what the second best move would give"""
    b = chess.Board(r['fen']); me = 'White' if b.turn else 'Black'; out = []; pv = r['pv']; n = 5 if len(pv) >= 5 else 3 if len(pv) >= 3 else 0
    for i, m in enumerate(pv[:n]): out.append((f"{b.fullmove_number}." if b.turn else f"{b.fullmove_number}..." if i == 0 else '') + m); b.push_san(m)
    v, v2 = verdict(r['ev']), verdict(r['ev2']); t = ''
    if n: t = f" The main line goes {' '.join(out)}" + (', and it is mate.' if b.is_checkmate() else ', and ' + ('the game is equal.' if v == 'equal' else f"{me} is {v}." if r['ev'] < 2500 else f'{me} mates by force.'))
    if v2 != v: t += f" With {r['second']} instead, " + ('the game is only equal.' if v2 == 'equal' and r['ev'] > 0 else 'the game is equal.' if v2 == 'equal' else f'{me} is only {v2}.' if r['ev2'] > 0 else f'{me} is {v2}.')
    return t
def tidy(x):
    x = re.sub(r"^The exchange sacrifice: you give a rook for the (\w+) on (\w\d), because .*", r"The exchange sacrifice: you give a rook for the \1 on \2.", x)
    m = re.search(r"goes to the centre\. From (\w\d) it reaches (\d+) squares; from \w\d it reached only (\d+)\.", x)
    if m and int(m[2]) - int(m[3]) < 5: x = x[:m.start()] + f"goes to the centre. On {m[1]} it looks at both wings."
    return x
def item(r, say=None): return [r['fen'], r['san'], tidy(say or r['say']) + tail(r), src(r['src'])]
def explain(r):
    """for structure positions: a checked sentence about the master's move, from the theme detectors or from plain facts; None if there is nothing exact to say"""
    b = chess.Board(r['fen']); m = b.parse_san(r['san']); a = b.copy(stack=False); a.push(m); c = b.turn
    for k, f in themes.DET.items():
        x = f(b, m, a, c)
        if x: return x
    x = themes.facts(b, m, a, c)
    if x: return x
    p = b.piece_at(m.from_square); nm = themes.NAME[p.piece_type]; sq = chess.square_name(m.to_square)
    if b.is_castling(m): return 'Castle now: the king is safer, and the rook joins the game.'
    if p.piece_type == 1: return f'The right pawn move here is the one to {sq}.'
    return f'The best square for the {nm} now is {sq}.'
examples = {}
def master(key, mine, demo=False):
    rows = [r for t in mine for r in sorted([r for r in GOOD.get(t, []) if gsfilter.fits(key, r)], key=lambda r: r['need'])[:: max(1, len(mine) // 2)]][:77]
    if len(rows) < 14: probs.append(f'{key}: only {len(rows)} master positions'); 
    if not rows: return None
    first = None
    if demo: first = max((r for r in rows if r['need'] <= 6), key=lambda r: r['gap'] - 3 * r['need'], default=rows[0]); rows = [r for r in rows if r is not first]
    P[key] = {str(n): [item(r) for r in L] for n, L in grade(rows).items() if L}
    return first
# ---------- the lessons ----------
def puzzledemo(key):
    """the easiest puzzle of a lesson, taken out of the practice, to show the idea on the board"""
    for n in '1234567':
        L = P.get(key, {}).get(n)
        if L and len(L) >= 4:
            L = sorted(L, key=lambda x: (len(x[1].split()) > 6, x[2])); it = L[0]; P[key][n] = [x for x in P[key][n] if x is not it]; return it
    probs.append('no puzzles: ' + key); return None
def withpuzzles(t, unit, key):
    it = puzzledemo(key)
    if not it: return None
    b = chess.Board(it[0]); mv = [chess.Move.from_uci(u) for u in it[1].split()]; b.push(mv[0]); me = b.turn
    st = [{'say': t['say'][0], 'fen': b.fen()}] + [{'say': s} for s in t['say'][1:]] + [{'say': f"Watch it on the board first. {'White' if me else 'Black'} to move."}]
    for m in mv[1:]: st.append({'san': b.san(m), 'words': True}); b.push(m)
    if b.is_checkmate(): st.append({'say': 'Checkmate. Take a moment and look at the picture: which piece takes which square away?'})
    st.append({'ex': 1}); st += deepsteps(t.get('deep', []))
    return {'id': t['id'], 'unit': unit, 'title': t['title'], 'orientation': 'w' if me else 'b', 'steps': st, 'px': 1}
def withmaster(t, unit='strategy'):
    r = master('c-' + t['id'], t['mine'], True)
    if not r: return None
    b = chess.Board(r['fen']); me = b.turn; s = r['san']
    st = [{'say': t['say'][0], 'fen': r['fen']}] + [{'say': x} for x in t['say'][1:]] + [{'say': f"This position comes from the game {src(r['src'])}. {'White' if me else 'Black'} to move."}, {'san': s, 'say': tidy(r['say']) + tail(r)}]
    b.push_san(s)
    for m in r['pv'][1:5]:
        if m not in [b.san(x) for x in b.legal_moves]: break
        st.append({'san': m, 'words': True}); b.push_san(m)
    st.append({'ex': 1}); st += deepsteps(t.get('deep', []))
    return {'id': t['id'], 'unit': unit, 'title': t['title'], 'orientation': 'w' if me else 'b', 'steps': st, 'px': 1}
GE = json.load(open(H + '/games_eval.json')) if os.path.exists(H + '/games_eval.json') else {}
def game(g):
    ev = GE.get(g['id'], []); mv = g['moves'].split(); b = chess.Board(); hero = g['hero'] == 'w'; st = [{'say': g['say'] + (' You play White.' if hero else ' You play Black.'), 'fen': START}]
    cand = {}
    for i, s in enumerate(mv):
        r = ev[i][1] if i < len(ev) else None
        if r and (r[1] == s or r[3] >= r[0] - 12) and r[2] >= 60 and r[0] > -150:
            last = b.peek() if b.move_stack else None; m = b.parse_san(s)
            retake = last and m.to_square == last.to_square and len(b.move_stack) > 1 and b.is_capture(m)
            forcing = b.gives_check(m) or b.is_capture(m)
            if not (retake and r[2] < 400): cand[i] = 1 if r[4] and forcing and r[2] >= 150 else 2 if r[4] and r[2] >= 120 else 3 if r[4] else 5 if r[2] >= 120 else 6
        b.push_san(s)
    # the most telling ones, at most 12, never two next to each other
    keep = {}
    for i in sorted(cand, key=lambda i: (f"{i // 2 + 1}{'wb'[i % 2]}" not in g['notes'], cand[i] >= 5, -ev[i][1][2])):
        if len(keep) < 12: keep[i] = cand[i]
    b = chess.Board()
    for i, s in enumerate(mv):
        n = g['notes'].get(f"{i // 2 + 1}{'wb'[i % 2]}", '')
        if i in keep: x = {'san': s, 'ask': True, 'accept': [s] + ([ev[i][1][1]] if ev[i][1][1] != s else []), 'then': n}; x.update({'asklv': keep[i]} if keep[i] > 1 else {}); x.update({} if n else {'auto': True}); st.append(x)
        else: st.append({'san': s, 'say': n} if n else {'san': s, 'words': True} if i >= 20 else {'san': s, 'quick': True})
        b.push_san(s)
    st.append({'say': g['end']}); st += deepsteps(g.get('deep', []))
    return {'id': g['id'], 'unit': 'master', 'title': g['title'], 'orientation': g['hero'], 'steps': st, 'px': 1}
NOK = json.load(open(H + '/endings.json')) if os.path.exists(H + '/endings.json') else {}
CE = json.load(open(H + '/champions.json')) if os.path.exists(H + '/champions.json') else {}
def ending(t):
    if t['id'] not in NOK: probs.append('not checked: ' + t['id'])
    return dsl(dict(t, ok=NOK.get(t['id'], {})), 'gmend')
def work(t):
    b = chess.Board(); hero = True; st = []
    if 'game' in t:
        g, k = t['game']; hero = k[-1] == 'w'
        for m in CE[g]['moves'][:(int(k[:-1]) - 1) * 2 + (not hero)]: b.push_san(m)
    else:
        for m in t['moves'].split(): b.push_san(m)
    st = [{'say': t['say'][0], 'fen': b.fen()}] + [{'say': x} for x in t['say'][1:]]
    if 'q' in t:
        for m in t['ok']: b.parse_san(m)
        st += [{'say': t['q']}, {'san': t['ok'][0], 'ask': True, 'accept': t['ok'], 'then': t['a']}]
    return {'id': t['id'], 'unit': 'work', 'title': t['title'], 'orientation': 'w' if hero else 'b', 'steps': st + [{'say': t['end']}, {'say': t['deep'], 'lv': [4, 7], 'dx': 1}], 'px': 1}
def champion(g):
    if g['id'] not in CE: probs.append('no analysis: ' + g['id']); return None
    l = models.lesson({'id': 'ch', 'side': g['hero'], 'lines': []}, CE[g['id']], 0, g)
    return {'id': 'ch_' + g['id'], 'unit': 'champions', 'title': g['title'], 'orientation': g['hero'], 'steps': l['steps'] + deepsteps(g['deep']), 'px': 1}
def main():
    hc, C = load('curriculum'); C['concept'] = clean(C['concept']); C['motifs'] = [{k: v for k, v in m.items() if k != 'deep'} for m in C['motifs'] if not m.get('px')]
    ht, TR = load('traps'); TR = clean(TR); hs, ST = load('structures'); ST = clean(ST); hb, BG = load('beginner'); BG = clean(BG); he, EG = load('egcourse'); EG = json.load(open(H + '/../course-builder/egcourse.json'))
    for L in (C['concept'], TR, BG): fixes.apply(L)
    deep = {**PT.DEEP, **PD.MASTER, **PD.TRAP, **{k: v['deep'] for k, v in PS.DEEP.items()}}
    adddeep(C['concept'], deep); adddeep(TR, PD.TRAP); adddeep(BG, PD.BASICS)
    for m in C['motifs']: m['deep'] = PD.MOTIF[m['theme']]
    for s in ST: s['deep'] = PD.STRUCT[s['id']]
    for c in EG:
        for l in c['lessons']: l['deep'] = PD.EG[l['id']]
    # strategy: practice from master games
    for k, v in PS.DEEP.items(): master('c-' + k, v['mine'])
    new = [withmaster(t) for t in PS.STRATEGY]
    for t in PT.MATES:
        P['c-' + t['id']] = P.pop('m-' + t['theme'], {}); new.append(withpuzzles(t, 'mates', 'c-' + t['id']))
    for unit, L in (('calc', PT.CALC), ('attack', PT.ATTACK), ('defence', PT.DEFENCE), ('endgames', PP.ENDINGS)): new += [withpuzzles(t, unit, 'c-' + t['id']) for t in L]
    new += [dsl(t, 'principles') for t in PP.PRINCIPLES] + [game(g) for g in PG.GAMES]
    new += [champion(g) for g in PC.GAMES] + [withmaster(t, 'gmstrat') for t in PQ.GMSTRAT] + [ending(t) for t in PN.ENDINGS] + [withpuzzles(t, 'gmcalc', 'c-' + t['id']) for t in PK.GMCALC] + [work(t) for t in PW.WORK]
    C['concept'] += [x for x in new if x]
    for t in PT.MOTIFS:
        k = 'm-' + t['theme']; ex = [puzzledemo(k) for _ in range(2)]
        if None in ex: continue
        C['motifs'].append({'id': 'mt_' + t['theme'], 'unit': 'tactics', 'title': t['title'], 'theme': t['theme'], 'desc': t['desc'], 'deep': t['deep'], 'puzzles': [[x[3], x[0], x[1], x[2], ''] for x in ex], 'px': 1})
    TR += [dsl(t, 'traps') for t in PR.TRAPS]
    for s in PU.STRUCT: ST.append({**{k: s[k] for k in ('id', 'title', 'orientation', 'paras', 'arrows', 'deep')}, 'moves': s['moves'].split(), 'px': 1})
    for s in ST:
        rows = []
        for r in GOOD.get('pawn_' + s['id'], []):
            x = explain(r)
            if x: rows.append(dict(r, say=x))
        rows = rows[:49]
        if len(rows) >= 8: P['st-' + s['id']] = {str(n): [item(r) for r in L] for n, L in grade(rows).items() if L}
        else: probs.append(f"structure {s['id']}: {len(rows)} positions with a sentence (of {len(GOOD.get('pawn_' + s['id'], []))})")
    keys = {'c-' + l['id'] for l in C['concept'] + TR + BG if l.get('unit') != 'work'} | {'m-' + m['theme'] for m in C['motifs']} | {'st-' + s['id'] for s in ST} | {'eg-' + l['id'] for c in EG for l in c['lessons']}
    for k in sorted(keys - set(P)): probs.append('no practice: ' + k)
    out = {k: {str(n): v[str(n)] for n in range(1, 8) if v.get(str(n))} for k, v in P.items() if k in keys or k.startswith('o-')}
    for k in sorted(set(P) - set(out)): probs.append('not used: ' + k)
    save('curriculum', hc, C); save('traps', ht, TR); save('structures', hs, ST); save('beginner', hb, BG); save('egcourse', he, EG)
    open(D + 'practice.js', 'w').write('/* Practice positions for every lesson and depth. Puzzles: Lichess puzzle database (CC0). Positions with a name: from games broadcast on Lichess (CC BY-SA 4.0), checked with Stockfish. */\nwindow.PRACTICE=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('concept', collections.Counter(l['unit'] for l in C['concept']), 'motifs', len(C['motifs']), 'traps', len(TR), 'structures', len(ST), 'endgames', sum(len(c['lessons']) for c in EG))
    print('practice keys', len(out), 'positions', sum(len(L) for v in out.values() for L in v.values()), 'bytes', os.path.getsize(D + 'practice.js'))
    print(len(probs), 'notes'); print('\n'.join(probs))
if __name__ == '__main__': main()
