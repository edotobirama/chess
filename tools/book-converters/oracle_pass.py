"""Second linking pass: each section gets the database game its positions match, used as an oracle."""
import re, json, chess, sys
sys.path.insert(0, '/home/claude/scripts')
import game_attach as GA, linker
from collections import Counter
def section_games(blocks, year):
    GA.build_index(); res = {}
    hi = -1
    secs = []; cur = None
    for i, bl in enumerate(blocks):
        if bl['t'] == 'h' or (bl['t'] == 'c' and bl.get('s')):
            hi += 1; cur = {'h': hi, 'blocks': [i]}; secs.append(cur)
        elif cur: cur['blocks'].append(i)
    for sec in secs:
        hits = Counter(); seen = set()
        for i in sec['blocks']:
            for m in re.finditer(r'<m f="([^"]+)" u="[^"]+" s="[^"]+"(?![^>]*k="i")', blocks[i].get('x', '') or ''):
                k = GA.H(GA.key(chess.Board(m.group(1))))
                if k in seen: continue
                seen.add(k); lst = GA.IDX.get(k, [])
                if len(lst) > 15: continue
                for gi, ply in lst: hits[gi] += 1 if ply < 24 else 2
        for gi, n in hits.most_common(5):
            g = GA.G[gi]
            if not g['y'][:4].isdigit() or int(g['y'][:4]) > year: continue
            if n >= 5: res[sec['h']] = gi
            break
    return res
def prefix_games(blocks, year, player=None, sect_names=None):
    """Game sections: match the opening moves that linked (from the start position) and the players."""
    GA.build_index(); res = {}; hi = -1; cur = None; secs = []; heading = ''
    for i, bl in enumerate(blocks):
        if bl['t'] == 'h' or (bl['t'] == 'c' and bl.get('s')):
            hi += 1; cur = {'h': hi, 'blocks': [], 'title': re.sub('<[^>]+>', '', bl.get('x', '')), 'sect': heading}; secs.append(cur)
            if bl['t'] == 'h': heading = re.sub('<[^>]+>', '', bl.get('x', ''))
        elif cur: cur['blocks'].append(i)
    byfirst = {}
    for gi, g in enumerate(GA.G):
        if g['start'] or len(g['u']) < 4: continue
        if g['y'][:4].isdigit() and int(g['y'][:4]) > year: continue
        if player and player.lower() not in (g['w'] + g['b']).lower(): continue
        byfirst.setdefault(tuple(g['u'][:2]), []).append(gi)
    for sec in secs:
        if not re.match(r'GAME', sec['title']): continue
        b = chess.Board(); seq = []
        for i in sec['blocks']:
            for m in re.finditer(r'<m f="([^"]+)" u="([^"]+)"', blocks[i].get('x', '') or ''):
                try: mv = chess.Move.from_uci(m.group(2))
                except Exception: continue
                if mv in b.legal_moves:
                    bb = b.copy(); bb.push(mv)
                    if bb.board_fen() == m.group(1).split(' ')[0]: b = bb; seq.append(m.group(2))
        if len(seq) < 4: continue
        opp = None
        for k in ('Anderssen', 'Harrwitz', 'Lowenthal', 'Löwenthal', 'Mongredien', 'Paulsen', 'Bird', 'Boden', 'Barnes', 'Staunton', 'Morphy'):
            if k.lower() in sec['sect'].lower() and k != 'Morphy': opp = k[:6].replace('ö', 'o')
        best = None
        for gi in byfirst.get(tuple(seq[:2]), []):
            g = GA.G[gi]; n = 0
            for a, c in zip(seq, g['u']):
                if a != c: break
                n += 1
            score = n + (6 if opp and opp.lower() in (g['w'] + g['b']).lower().replace('ö', 'o') else 0)
            if n >= min(8, len(seq)) and (best is None or score > best[0]): best = (score, gi)
        if best: res[sec['h']] = best[1]
    return res

def relink(items, blocks, year, player=None):
    sg = section_games(blocks, year)
    for k, v in prefix_games(blocks, year, player).items(): sg.setdefault(k, v)
    hi = -1
    for it in items:
        if it['t'] == 'h' or (it['t'] == 'c' and it.get('reset')):
            hi += 1; it.pop('oracle', None)
            if hi in sg: g = GA.G[sg[hi]]; it['oracle'] = {'u': g['u'], 'start': g['start']}
    out, st = linker.link(items)
    # put the matched game's full score right under each section heading
    hi = -1; final = []
    for bl in out:
        final.append(bl)
        if bl['t'] == 'h' or (bl['t'] == 'c' and bl.get('s')):
            hi += 1
            if hi in sg:
                g = GA.G[sg[hi]]; n = (len(g['u']) + 1) // 2
                final.append({'t': 'game', 'title': f"{g['w']} – {g['b']}, {g['ev'] + ' ' if g['ev'] and g['ev'] != '?' else ''}{g['y']} ({g['res']}, {n} moves)", 'x': GA.game_html(g, sg[hi])})
    return final, st, len(sg)
