"""For every diagram read from a scan: attach a crop of the printed original, and mark whether the book's own moves
confirm it (the next moves the text gives play legally from it)."""
import sys, json, chess, re, os
sys.path.insert(0, '/home/claude/scripts'); import relink
from PIL import Image
R = json.load(open('/home/claude/scans/recognised.json'))
BOOKS = {'cs': 'commonsenseinche00laskrich', 'morphy': 'morphysgamesofch00morpiala', 'mason': 'principlesofches00masoiala', 'steinitz': 'modernchessinstr00steirich'}
def diff(a, b):
    A = chess.Board(a + ' w - - 0 1') if ' ' not in a else chess.Board(a); B = chess.Board(b + ' w - - 0 1') if ' ' not in b else chess.Board(b)
    return sum(1 for s in chess.SQUARES if A.piece_at(s) != B.piece_at(s))
def flip180(fen):
    b = chess.Board(fen + ' w - - 0 1'); return b.transform(chess.flip_vertical).transform(chess.flip_horizontal).board_fen()
def from_fig(bl, a):
    bf = chess.Board(bl['fen']).board_fen()
    if a.get('b', '').split(' ')[0] == bf: return True
    f = chess.Board(a['f']); mv = chess.Move.from_uci(a['u'])
    for t in (True, False):
        bb = chess.Board(bl['fen']); bb.turn = t
        if mv in bb.legal_moves:
            bb.push(mv)
            if bb.board_fen() == f.board_fen(): return True
    return False
def confirmed(d, i):
    """A line of at least two moves, read with a single meaning, plays on from the diagram."""
    bl = d[i]
    for j in range(i + 1, min(len(d), i + 6)):
        if d[j]['t'] in ('fig', 'h'): break
        x = d[j].get('x') if isinstance(d[j].get('x'), str) else ''
        tags = [dict(relink.ATTR.findall(m.group(1))) for m in relink.M_TAG.finditer(x)]
        for k, a in enumerate(tags):
            if a.get('a') or not from_fig(bl, a): continue
            if k + 1 < len(tags) and not tags[k + 1].get('a'):
                nb = tags[k + 1].get('b', '').split(' ')[0]
                if not nb or nb == a['f'].split(' ')[0] or chess.Board(a['f']).board_fen() == nb: return True
                # the next move follows directly in the main line
                aa = chess.Board(a['f']); mv = chess.Move.from_uci(tags[k + 1]['u'])
                if mv in aa.legal_moves:
                    aa.push(mv)
                    if aa.board_fen() == chess.Board(tags[k + 1]['f']).board_fen(): return True
    return False
for b, ia in BOOKS.items():
    path = f'/home/claude/app/data/book_{b}.js'; var, d = relink.load(path)
    recs = R.get(ia, []); used = set(); n = 0; c = 0
    for i, bl in enumerate(d):
        if bl['t'] != 'fig': continue
        bl['chk'] = 1 if confirmed(d, i) else 0; c += bl['chk']
        if bl.get('src') not in ('scan', 'line', 'game'): continue
        bf = chess.Board(bl['fen']).board_fen()
        best = None
        for k, r in enumerate(recs):
            if k in used or not r.get('fen'): continue
            dd = min(diff(r['fen'], bf), diff(flip180(r['fen']), bf))
            if best is None or dd < best[0]: best = (dd, k)
        if best is None or best[0] > 6: continue
        used.add(best[1]); r = recs[best[1]]
        x, y, w, h = r['box']; im = Image.open('/home/claude/scans/' + r['f']).convert('L')
        m = int(0.04 * w); crop = im.crop((max(0, x - m), max(0, y - m), x + w + m, y + h + m)); crop.thumbnail((240, 240))
        out = f'img/scan/{b}_{i}.jpg'; crop.save('/home/claude/app/' + out, quality=60); bl['orig'] = out; n += 1
    # an unconfirmed reading is not shown as a live board: the printed original is shown instead,
    # and links that were made from that reading are removed
    pics = 0; KILLED = [0]
    for i, bl in enumerate(d):
        if bl['t'] != 'fig' or bl.get('src') != 'scan' or bl.get('chk'): continue
        if not bl.get('orig'): continue
        fig = dict(bl)
        d[i] = {'t': 'img', 'src': bl['orig'], 'note': 'scan'}; pics += 1
        for j in range(i + 1, min(len(d), i + 8)):
            if d[j]['t'] in ('fig', 'h'): break
            if not isinstance(d[j].get('x'), str) or d[j]['t'] == 'game': continue
            def kill(m, cnt=[0]):
                a = dict(relink.ATTR.findall(m.group(1)))
                if from_fig(fig, a): KILLED[0] += 1; return m.group(2)
                return m.group(0)
            d[j]['x'] = relink.M_TAG.sub(kill, d[j]['x'])
    print('   shown as the printed picture instead:', pics, '| links made from those readings removed:', KILLED[0])
    open(path, 'w').write(f'window.{var}=' + json.dumps(d, separators=(',', ':'), ensure_ascii=False) + ';')
    print(b, 'originals attached', n, 'diagrams confirmed by the text', c, 'of', sum(1 for x in d if x['t'] == 'fig'))
