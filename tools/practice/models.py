"""Writes the model game lessons of an opening course from models.json (made by models_pick.py): every move with its note,
the moves worth finding as questions, the turning point looked at again. Used by course-builder/emit_courses.py.
Try one course: python3 models.py <course id>"""
import json, os, re, sys, chess
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H + '/../review')
import enrich
START = chess.STARTING_FEN; V = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}
DATA = json.load(open(H + '/models.json')) if os.path.exists(H + '/models.json') else {}
def person(n):
    n = re.sub(r'\.{2,}', '.', re.sub(r'\s+', ' ', n)).strip(); a, _, b = n.partition(','); b = b.strip()
    if len(b) <= 2 and not b.endswith('.'): b = ''   # "Adams, Mi": the surname is enough
    return (b + ' ' + a.strip()).strip() if b else a.strip()
def last(n): return re.sub(r'\s+', ' ', n).split(',')[0].strip() if ',' in n else re.sub(r'\s+', ' ', n).strip().split(' ')[-1]
def verdict(x):
    a = abs(x); w = 'equal' if a < 45 else 'a little better' if a < 120 else 'clearly better' if a < 300 else 'winning'
    return w if x >= 0 or a < 45 else {'a little better': 'a little worse', 'clearly better': 'clearly worse', 'winning': 'lost'}[w]
RANK = {'lost': -3, 'clearly worse': -2, 'a little worse': -1, 'equal': 0, 'a little better': 1, 'clearly better': 2, 'winning': 3}
def num(i, s): return f"{i // 2 + 1}{'.' if i % 2 == 0 else '...'}{s}"
def lst(x): return x[0] if len(x) == 1 else ', '.join(x[:-1]) + ' and ' + x[-1]
def material(b, me):
    d = {t: len(b.pieces(t, me)) - len(b.pieces(t, not me)) for t in V}; tot = sum(V[t] * d[t] for t in V); minor = d[2] + d[3]
    if d[5] == 1 and d[4] == 0 and minor == 0: return tot, 'a queen'
    if d[5] == 0 and d[4] == 1 and minor == 0: return tot, 'a rook'
    if d[5] == 0 and d[4] == 1 and minor == -1: return tot, 'rook for ' + ('knight' if d[2] == -1 else 'bishop')
    if d[5] == 0 and d[4] == 0 and minor == 1: return tot, 'a piece'
    if d[5] == 0 and d[4] == 0 and minor == 0 and d[1] > 0: return tot, 'a pawn' if d[1] == 1 else f"{ {2: 'two', 3: 'three', 4: 'four', 5: 'five'}.get(d[1], d[1]) } pawns"
    return tot, 'a lot of material' if tot >= 5 else None
def lesson(c, g, k, over=None):
    """over: a champions' game (plus_champions.py): its own introduction, notes and last words; everything else is made here"""
    me = c['side'] == 'w'; ME, OP = ('White', 'Black') if me else ('Black', 'White'); M = g['moves']; ev = g['ev']; src = g['src']; sg = 1 if me else -1
    hero, foe = (src[0], src[1]) if me else (src[1], src[0]); hr, fr = (src[5], src[6]) if me else (src[6], src[5])
    B = []; mv = []; b = chess.Board()
    for s in M: m = b.parse_san(s); B.append(b.copy(stack=False)); mv.append(m); b.push(m)
    end = b
    # the notes of the course where the game follows it
    P = {}
    for l in c['lines']:
        x = chess.Board()
        for i, s in enumerate(l['moves'][:g['at']]):
            if i >= len(M) or M[i] != s: break
            if l['why'][i] and i not in P: P[i] = l['why'][i]
    at = 0; name = ''
    for l in c['lines']:
        n = 0
        while n < min(len(M), len(l['moves'])) and M[n] == l['moves'][n]: n += 1
        if n > at: at, name = n, l['name']
    at = max(at, g['at'])
    if over: at = 12; P = {(int(q[:-1]) - 1) * 2 + (q[-1] == 'b'): t for q, t in over['notes'].items()}; ev = [None if e is None else over.get('ev', {}).get(j, e) for j, e in enumerate(ev)]
    enrich.G['ME'] = me; enrich.G['OPP'] = OP
    def note(i):
        prev = mv[i - 1] if i else None; pc = bool(i and B[i - 1].is_capture(mv[i - 1])); t = enrich.G['note'](B[i], mv[i], prev, pc)
        fut = [(B[j], mv[j]) for j in range(i + 2, min(len(M), i + 7), 2)]
        return enrich.better(B[i], mv[i], prev, pc, fut, me, t)
    E = lambda i: (ev[i][0][0] if i < len(ev) and ev[i] else None) if i < len(ev) else g['last']   # the score before move i, from White
    keep = {}; loss = {}
    for i in range(len(M)):
        if not ev[i]: continue
        s = 1 if i % 2 == 0 else -1; best = s * ev[i][0][0]; aft = E(i + 1); aft = best if aft is None else s * aft
        loss[i] = 0 if ev[i][0][1] == M[i] else max(0, best - aft)
        if (i % 2 == 0) != me or i < min(at, 14): continue
        gap = best - s * ev[i][1][0] if len(ev[i]) > 1 else 0
        if (ev[i][0][1] == M[i] or loss[i] <= 12) and gap >= (28 if over and i in P else 55) and best > -120 and len(ev[i]) > 1:
            retake = i and B[i - 1].is_capture(mv[i - 1]) and mv[i].to_square == mv[i - 1].to_square and B[i].is_capture(mv[i])
            if retake or B[i].is_check() and B[i].legal_moves.count() < 3: continue
            top = ev[i][0][1] == M[i]; force = B[i].gives_check(mv[i]) or B[i].is_capture(mv[i])
            keep[i] = (1 if top and force and gap >= 150 else 2 if top and gap >= 130 else 3 if top and gap >= 80 else 4 if top else 5, gap)
    chosen = {}
    for i in ([(int(q[:-1]) - 1) * 2 + (q[-1] == 'b') for q in over.get('star', [])] if over else []):   # the famous moves are always asked, when the engine agrees
        if ev[i] and loss[i] <= 25 and len(ev[i]) > 1: chosen[i] = (3 if ev[i][0][1] == M[i] else 4, abs(ev[i][0][0] - ev[i][1][0]))
    for i in sorted(keep, key=lambda i: (keep[i][0], -min(keep[i][1], 600))):
        if len(chosen) < 11 and i not in chosen and i - 2 not in chosen and i + 2 not in chosen: chosen[i] = keep[i]
    # the easiest ones are asked at every depth, the harder ones only of stronger players
    order = sorted(chosen, key=lambda i: (chosen[i][0], -min(chosen[i][1], 900)))
    for r, i in enumerate(order): chosen[i] = (min(chosen[i][0], 1 if r < 3 else 2 if r < 5 else 3 if r < 7 else 5), chosen[i][1])
    year = src[3][:4] if src[3][:2] in ('19', '20') else ''; ev_ = src[2] if src[2] and ' - ' not in src[2] and not re.match(r'(?i)round|board|\?', src[2]) and len(src[2]) < 45 else ''
    st = [{'fen': START, 'say': f"A model game: {person(src[0])} ({src[5]}) against {person(src[1])} ({src[6]}){', ' + ev_ if ev_ else ''}{', ' + year if year and year not in ev_ else ''}. You play {ME}, the side of {last(hero)}. "
        + (f"The first {at // 2 if at % 2 == 0 else at // 2 + 1} moves follow this course" + (f", the lesson \"{name}\"" if name else '') + '.' if at >= 8 else 'The opening follows this course.')}]
    if over: st = [{'fen': START, 'say': f"{over['say']} You play {ME}, the side of {last(hero)}."}]
    seen = 0; told = -9; best_turn = None
    for i, s in enumerate(M):
        mine = (i % 2 == 0) == me; w = P.get(i) or note(i); extra = []
        now = E(i + 1); v = verdict(sg * now) if now is not None else None
        if i == at and at >= 8 and not over: extra.append(('Here the game leaves the lessons of this course.' if i < len(M) else ''))
        if i in loss and i >= at:
            if not mine and loss[i] >= 90 and sg * E(i + 1) > 30:
                extra.append(f"This is a mistake: {num(i, ev[i][0][1])} was better.")
                if RANK[verdict(sg * E(i))] < RANK[verdict(sg * E(i + 1))] and (best_turn is None or min(loss[i], 500) > best_turn[1] + 60 and abs(E(i)) < 350): best_turn = (i, min(loss[i], 500))
            elif mine and loss[i] >= (110 if over else 60) and sg * E(i + 1) < 700: extra.append(f"Good enough, but {num(i, ev[i][0][1])} was even stronger.")
        if v and i >= at and RANK[v] > seen and i + 2 < len(M) and all(RANK[verdict(sg * E(j))] >= RANK[v] for j in range(i + 1, min(len(M), i + 6))):
            seen = RANK[v]; extra.append(f"{ME} is now {v}.")
        # the plan, in the moves that really come, when none of them is a question
        if mine and i >= at - 1 and i - told >= 12 and i not in chosen:
            f = [j for j in range(i + 2, min(len(M), i + 9), 2)]
            q = [j for j in f if not B[j].is_capture(mv[j]) and not B[j].is_check() and not B[j].gives_check(mv[j])]
            if len(q) >= 2 and len({mv[j].to_square for j in q[:3]} | {mv[i].to_square}) == len(q[:3]) + 1 and not any(j in chosen or over and j in P for j in q[:3]): extra.append(f"{last(hero)}'s plan is {lst([('' if me else '...') + B[j].san(mv[j]) for j in q[:3]])}."); told = i
        if i in chosen:
            lv, gap = chosen[i]; b2 = ev[i][1]; bs = sg * ev[i][0][0]; s2 = sg * b2[0]; v1, v2 = verdict(bs), verdict(s2)
            x = 'It leads to mate by force.' if bs >= 1400 else (f"With {b2[1]} instead, " + ('the game would only be equal.' if v2 == 'equal' else f'{ME} would be only {v2}.' if s2 > 0 else f'{ME} would be {v2}.')) if v1 != v2 else f"Nothing else is as strong: {b2[1]} is worth about {gap / 100:.1f} pawns less."
            if ev[i][0][1] != s: x = f"{num(i, ev[i][0][1])} is just as good." if over else x
            elif over and gap < 28: x = f"{num(i, b2[1])} is almost as good."
            z = {'san': s, 'ask': True, 'accept': [s] + ([ev[i][0][1]] if ev[i][0][1] != s else [b2[1]] if over and gap < 28 else []), 'then': ' '.join([w, x] + extra)}
            if lv > 1: z['asklv'] = lv
            st.append(z)
        elif i < min(at, 8): st.append({'san': s, 'say': w} if P.get(i) and i >= 2 else {'san': s, 'words': True})
        else: st.append({'san': s, 'say': ' '.join([w] + extra)})
    L = g['last']; mat, words = material(end, me)
    if end.is_checkmate(): fin = f"Checkmate. {last(hero)} wins."
    elif L is not None and sg * L >= 1400: fin = f"{OP} resigned: mate cannot be stopped."
    elif words and mat >= 1: fin = f"{OP} resigned. {ME} " + (f"has {'a ' + words.replace(' for ', ' for a ')}" if words.startswith('rook for') else f"is {words} up") + (' and the position is winning.' if mat < 5 else '.')
    else: fin = f"{OP} resigned: the position is lost."
    big = sorted(sorted(chosen, key=lambda i: -min(chosen[i][1], 800))[:3])
    if len(big) >= 2: fin += f" The moves that decided the game: {lst([num(i, M[i]) for i in big])}."
    st.append({'say': fin})
    if over: st.append({'say': over['end']})
    if best_turn:
        i = best_turn[0]; pv = ev[i][0][2]; x = B[i].copy(stack=False); sans = []
        for u in pv[:6]:
            m = chess.Move.from_uci(u)
            if m not in x.legal_moves: break
            sans.append(x.san(m)); x.push(m)
        st.append({'fen': B[i].fen(), 'lv': [5, 7], 'say': f"The turning point, once more. Here {OP} played {num(i, M[i])}. Stockfish prefers {num(i, sans[0])}: after it, {ME} would be {verdict(sg * E(i))}." if verdict(sg * E(i)) != 'equal' else f"The turning point, once more. Here {OP} played {num(i, M[i])}. Stockfish prefers {num(i, sans[0])}, and the game would be equal."})
        for t in sans: st.append({'san': t, 'words': True, 'lv': [5, 7]})
    return {'id': f"{c['id']}-{k + 1}", 'title': f"{last(src[0])} – {last(src[1])}" + (f", {year}" if year else ''), 'orientation': c['side'], 'at': at, 'steps': [{a: v for a, v in s.items() if v != ''} for s in st]}
def games(c): return [lesson(c, g, k) for k, g in enumerate(DATA.get(c['id'], []))]
if __name__ == '__main__':
    C = json.load(open(H + '/../course-builder/courses.checked.json')); import names, norepeat
    for c in C:
        if c['id'] in sys.argv[1:]:
            names.rename(c)
            for g in games(c):
                print('\n##', g['title'], g['at'], len(g['steps']))
                for s in g['steps']: print('  ', '?' + str(s.get('asklv', 1)) if s.get('ask') else ' ', s.get('san', ''), '|', s.get('say') or s.get('then') or '', s.get('lv', ''))
