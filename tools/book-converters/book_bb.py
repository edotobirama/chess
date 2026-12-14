"""Staunton's Blue Book of Chess (Gutenberg) -> interactive book. Games use the ebook's own PGN as oracle and full score."""
import re, sys, io, json, pickle, html as H
import numpy as np, cv2, chess, chess.pgn
from PIL import Image
from bs4 import BeautifulSoup
sys.path.insert(0, '/home/claude/scripts')
import ocr_book, oldnot, linker, game_attach as GA
D = '/home/claude/books/more/16377/'
soup = BeautifulSoup(open(D + 'pg16377-images.html', encoding='utf-8').read(), 'html.parser')
# ---- embedded PGN games
PGN = {}
for a in soup.find_all('a', id=re.compile(r'^PGN_\d+$')):
    p = a.find_next('p'); txt = p.get_text('\n')
    g = chess.pgn.read_game(io.StringIO(txt))
    if g is None: continue
    b = g.board(); us = []
    for mv in g.mainline_moves(): us.append(mv.uci()); b.push(mv)
    PGN[a['id']] = {'u': us, 'start': g.board().fen() if g.headers.get('FEN') else None, 'w': g.headers.get('White', ''), 'b': g.headers.get('Black', ''), 'res': g.headers.get('Result', '')}
print('pgn games', len(PGN))
# ---- diagram recognition (exact glyph clusters labelled once)
cells, lab = pickle.load(open('/tmp/bb_cells.pkl', 'rb'))
SYM = {0: '.', 1: '.', 2: 'r', 3: 'k', 4: 'K', 5: 'K', 6: 'P', 7: 'p', 8: 'N', 9: 'R', 10: 'P', 11: 'Q', 12: 'k', 13: 'b', 14: 'N', 15: 'n', 16: 'p', 17: 'R', 18: 'B', 19: 'Q', 20: 'B', 21: 'n', 22: 'r', 23: 'b', 24: 'q', 25: 'q'}
FEN = {}
for (f, r, c, _), l in zip(cells, lab):
    FEN.setdefault(f, [['.'] * 8 for _ in range(8)])[r][c] = SYM[int(l)]
def fen_of(f):
    g = FEN.get(f)
    if not g: return None
    rows = []
    for r in g:
        s = ''; n = 0
        for x in r:
            if x == '.': n += 1
            else: s += (str(n) if n else '') + x; n = 0
        rows.append(s + (str(n) if n else ''))
    return '/'.join(rows)
# endgame diagrams are printed together at the back as "No. N": collect them by number
DIAG = {}
for img in soup.find_all('img', src=re.compile(r'images/pg\d+_d\d+\.gif')):
    no = img.find_previous('p', class_='boardno'); f = img['src']; bf = fen_of(f)
    if no and bf and re.search(r'\d+', no.get_text()): DIAG[int(re.search(r'\d+', no.get_text()).group())] = bf
used = set()
# ---- walk the book
items = []; stop = soup.find('a', id='PGN_01'); skip = False
started = False
for el in soup.body.find_all(['h2', 'h3', 'p', 'table', 'img']):
    if stop is not None and el.find_previous('a', id='PGN_01') is not None and el.find_previous('a', id='PGN_01') == stop: break
    if el.find_parent('table') is not None and el.name != 'table': continue
    if el.name in ('h2', 'h3'):
        t = re.sub(r'\s+', ' ', el.get_text(' ')).strip()
        if 'PREFACE' in t: started = True
        if not started or not t or t in ('GAMES', 'GAME'): continue
        if re.match(r'CHAPTER', t): continue
        tt = re.sub(r"(^|[\s(-])([a-z])", lambda m: m.group(1) + m.group(2).upper(), t.lower()) if t.isupper() else t
        tt = re.sub(r"\b(Of|The|And|In|On|To|A|An|Or|With|By)\b", lambda m: m.group(1).lower(), tt); tt = tt[0].upper() + tt[1:]
        if re.match(r'Illustrat', tt): tt = 'Games ' + tt[0].lower() + tt[1:]
        if tt.startswith('Contents'): skip = True; continue
        skip = False
        items.append({'t': 'h', 'text': tt.rstrip('.')}); continue
    if not started or skip: continue
    if el.name == 'img':
        src = el.get('src', '')
        if re.search(r'_d\d+\.gif', src) and DIAG and src in [i.get('src') for i in []]: pass
        if re.search(r'_d\d+\.gif', src):
            no = el.find_previous('p', class_='boardno')
            if no and re.search(r'\d+', no.get_text()) and int(re.search(r'\d+', no.get_text()).group()) in used: continue
        if '/pg' in src and ('_d' in src or '_p' in src) and fen_of(src):
            bf = fen_of(src); b = chess.Board(bf + ' w - - 0 1')
            if len(b.pieces(chess.KING, True)) == 1 and len(b.pieces(chess.KING, False)) == 1:
                no = el.find_previous('p', class_='boardno')
                items.append({'t': 'fig', 'fen': b.fen(), 'src': 'diagram', 'num': int(re.search(r'\d+', no.get_text()).group()) if no and re.search(r'\d+', no.get_text()) else None})
        continue
    if el.name == 'table':
        rows = []
        for tr in el.find_all('tr'):
            tds = [re.sub(r'\[[A-Z]\]', '', td.get_text(' ')).strip() for td in tr.find_all('td')]
            tds = [x for x in tds if x]
            if not tds: continue
            if re.match(r'^(WHITE|BLACK)', tds[0]): continue
            rows.append('   '.join(oldnot.convert(x) for x in tds))
        txt = '\n'.join(rows).strip()
        if not txt: continue
        txt = re.sub(r"(?m)^(\d{1,3})\.\s*(.+?)\s+\1\.\s+", r"\1. \2 ", txt)
        foot = el.find_parent('div', class_='footnote') is not None
        items.append({'t': 'moves', 'text': ocr_book.norm_moves(txt), 'mainline': not foot}); continue
    cls = el.get('class') or []
    t = re.sub(r'\s+', ' ', el.get_text(' ')).strip()
    if not t or 'boardcolor' in cls or 'boardno' in cls: continue
    if 'gametitle' in cls:
        a = el.find_next('a', href=re.compile(r'#PGN_\d+'))
        it = {'t': 'c', 'text': t.replace('Game', 'GAME', 1), 'reset': True}
        if a is not None and a['href'][1:] in PGN: it['oracle'] = PGN[a['href'][1:]]; it['pgn'] = a['href'][1:]
        items.append(it); continue
    if 'sectionhead' in cls:
        items.append({'t': 'c', 'text': t, 'reset': True})
        md = re.search(r'Diagram\s+(\d+)', t)
        if md and int(md.group(1)) in DIAG:
            n = int(md.group(1)); used.add(n); items.append({'t': 'fig', 'fen': DIAG[n] + ' w - - 0 1', 'src': 'diagram', 'num': n})
        continue
    items.append({'t': 'p', 'text': ocr_book.norm_moves(oldnot.convert(t)), 'mainline': False})
out, st = linker.link(items)
# full game panels from the book's own PGN
final = []; gi = iter([it for it in items if it['t'] == 'c'])
for bl in out:
    final.append(bl)
    if bl['t'] == 'c' and bl.get('s'):
        it = next(gi, None)
        if it and it.get('oracle'):
            g = it['oracle']; g2 = {'u': g['u'], 'start': g['start']}
            final.append({'t': 'game', 'title': f"{g['w']} – {g['b']} ({g['res']}, {(len(g['u']) + 1) // 2} moves)", 'x': GA.game_html(g2, 0)})
linker.write_book(final, 'BOOK_BB', '/home/claude/app/data/book_bb.js'); json.dump(final, open('/home/claude/book_bb.json', 'w'))
print(st, len(final), 'figs', sum(1 for b in final if b['t'] == 'fig'), 'games', sum(1 for b in final if b['t'] == 'game'))
