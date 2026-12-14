"""Attach full game scores from the master database to every book section whose positions match a known game."""
import pickle, json, re, chess, sys, html, hashlib
from collections import defaultdict, Counter
G = pickle.load(open('/home/claude/pgn/games.pkl', 'rb'))
IDX = None
def key(b): return b.board_fen() + (' w' if b.turn else ' b')
def H(s): return int.from_bytes(hashlib.blake2b(s.encode(), digest_size=8).digest(), 'little')
def build_index():
    global IDX
    try: IDX = pickle.load(open('/home/claude/pgn/posidx.pkl', 'rb')); return
    except Exception: pass
    IDX = defaultdict(list)
    for gi, g in enumerate(G):
        b = chess.Board(g['start']) if g['start'] else chess.Board()
        for ply, u in enumerate(g['u']):
            b.push_uci(u)
            if ply >= 13: IDX[H(key(b))].append((gi, ply))
    IDX = dict(IDX); pickle.dump(IDX, open('/home/claude/pgn/posidx.pkl', 'wb'))
def sections(blocks):
    secs = []; cur = None
    for i, bl in enumerate(blocks):
        txt = re.sub(r'<[^>]+>', '', bl.get('x', '') or '')
        head = bl['t'] == 'h' or (bl['t'] == 'c' and (bl.get('s') or re.match(r'^\d+\.\s+[A-Z][A-Z\'’ ,\-]+$', txt.strip()) or re.match(r'^GAME \d+\.', txt.strip())))
        if head or cur is None: cur = {'start': i, 'blocks': []}; secs.append(cur)
        cur['blocks'].append(i)
    return secs
def game_html(g, gi):
    b = chess.Board(g['start']) if g['start'] else chess.Board(); parts = []
    for ply, u in enumerate(g['u']):
        mv = chess.Move.from_uci(u); san = b.san(mv)
        num = (f"{b.fullmove_number}. " if b.turn else (f"{b.fullmove_number}... " if ply == 0 else ''))
        b.push(mv); parts.append(f'{num}<m f="{b.fen()}" u="{u}" s="{san}">{html.escape(san)}</m>')
    return ' '.join(parts)
def attach(blocks, year=2100):
    build_index(); out = list(blocks); inserts = []; found = []
    for sec in sections(blocks):
        hits = Counter(); seen = set()
        for i in sec['blocks']:
            for m in re.finditer(r'<m f="([^"]+)" u="[^"]+" s="[^"]+"(?![^>]*k="i")', blocks[i].get('x', '') or ''):
                b = chess.Board(m.group(1)); k = H(key(b))
                if k in seen: continue
                seen.add(k)
                lst = IDX.get(k, [])
                if len(lst) > 15: continue          # common opening position: says nothing about which game
                for gi, ply in lst: hits[gi] += 1 if ply < 24 else 2
        used = []; top = None
        htxt = re.sub(r'<[^>]+>', '', ' '.join(blocks[i].get('x', '') for i in sec['blocks'][:3] if blocks[i]['t'] in ('h', 'c')))
        hy = [int(y) for y in re.findall(r'\b(1[89]\d\d)\b', htxt)]
        for gi, n in hits.most_common(12):
            g = G[gi]
            if not g['y'][:4].isdigit() or int(g['y'][:4]) > year: continue
            if hy and min(abs(int(g['y'][:4]) - y) for y in hy) > 1: continue
            if n < 8 or len(used) >= 2: break
            if top is None: top = n
            elif n < 0.8 * top: break
            if any(G[u]['u'][:20] == g['u'][:20] for u in used): continue
            used.append(gi)
        for gi in used:
            g = G[gi]; n = (len(g['u']) + 1) // 2
            title = f"{g['w']} – {g['b']}, {g['ev'] + ' ' if g['ev'] and g['ev'] != '?' else ''}{g['y']} ({g['res']}, {n} moves)"
            inserts.append((sec['blocks'][0] + 1, {'t': 'game', 'title': title, 'x': game_html(g, gi)})); found.append(title)
    for pos, bl in sorted(inserts, key=lambda x: -x[0]): out.insert(pos, bl)
    return out, found
if __name__ == '__main__':
    for path, var, yr in [tuple(a.split(':')) for a in sys.argv[1:]]:
        s = open(path).read(); blocks = json.loads(s[s.index('=') + 1:].rstrip().rstrip(';'))
        blocks = [b for b in blocks if b.get('t') != 'game']
        out, found = attach(blocks, int(yr))
        open(path, 'w').write(f'window.{var}=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';')
        print(path, len(found), 'games attached'); [print('   ', f) for f in found[:8]]
