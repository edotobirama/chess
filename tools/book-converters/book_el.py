"""Edward Lasker, Chess and Checkers: The Way to Mastership (1918), chess part -> interactive book."""
import re, sys, json, chess
from bs4 import BeautifulSoup
sys.path.insert(0, '/home/claude/scripts')
import linker, alg_notation as A
linker.NOTATION.update(find_runs=A.find_runs, candidates=A.candidates)
SRC = '/home/claude/books/more/4913/pg4913-images.html'
soup = BeautifulSoup(open(SRC, encoding='utf-8').read(), 'html.parser')
items = []; started = False; game = None; figs = 0; bad = 0; pend_num = None
for el in soup.body.find_all(['h3', 'h4', 'h5', 'p']):
    raw = el.get_text('\n').replace('\xa0', ' ')
    t = re.sub(r'\s+', ' ', raw).strip()
    if el.name in ('h3', 'h4'):
        if t.startswith('PART I:'): started = True; continue
        if not started: continue
        if t.startswith('PART II') or t.startswith('THE GAME OF CHECKERS'): break
        if re.fullmatch(r'[IVX]+', t): continue
        t = re.sub(r'^[IVX]+\s+', '', t); t = t.replace('GAME  NO', 'GAME NO')
        g = re.match(r'GAME NO\. (\d+)', t)
        items.append({'t': 'h', 'text': t.title() if t.isupper() else t, 'game': g.group(1) if g else None}); game = g.group(1) if g else None
        continue
    if not started: continue
    if el.name == 'h5':
        md = re.match(r'DIAGRAM\s+(\d+)', t)
        if md: pend_num = int(md.group(1)); continue
        if t.isupper() and len(t) < 60: items.append({'t': 'c', 'text': t.title(), 'reset': True})
        continue
    if '|' in raw and re.search(r'\n\s*[1-8]\s*\|', '\n' + raw):
        b = A.ascii_diagram(raw)
        if b is None or len(b.pieces(chess.KING, True)) != 1 or len(b.pieces(chess.KING, False)) != 1: bad += 1; continue
        figs += 1; items.append({'t': 'fig', 'fen': b.fen(), 'num': pend_num}); pend_num = None; continue
    if not t: continue
    text = re.sub(r'(?<=[-x])\s*\n\s*', '', raw.strip())           # moves broken across lines: "K-\ne8"
    lines = [l for l in text.split('\n') if l.strip()]
    mainline = bool(lines) and all(re.match(r'\s*(\(\d+\)\s*)?(…|\.\.\.)?\s*(?:Kt|[KQRBP]|[Oo0]-|Castles|[a-h][1-8])', l) and (len(l.strip()) < 70 or re.fullmatch(r'[\s\d()….,;+!?#xKQRBPta-h1-8o-]*', l)) for l in lines) and re.match(r'\s*\(\d+\)', text) is not None
    if mainline: text = '\n'.join(re.sub(r'\s{2,}', '   ', l.strip()) for l in lines)
    else: text = re.sub(r'\s+', ' ', text)
    it = {'t': 'moves' if mainline else 'p', 'text': text, 'mainline': mainline}
    items.append(it)
out, st = linker.link(items)
st['figs'] = figs; st['bad_figs'] = bad
print(st, len(out))
linker.write_book(out, 'BOOK_EL', '/home/claude/app/data/book_el.js')
json.dump(out, open('/home/claude/book_el.json', 'w'))
