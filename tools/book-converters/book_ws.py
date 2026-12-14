"""Wikisource books (proofread HTML) in descriptive notation -> interactive books.
Move tables become main-line blocks; chess-diagram templates become exact positions."""
import re, sys, json, html, chess
from bs4 import BeautifulSoup
sys.path.insert(0, '/home/claude/scripts')
import linker, ocr_book, skeleton   # ocr_book sets descriptive notation with check-validation
W = '/home/claude/books/ws'
PC = {'king': 'k', 'queen': 'q', 'rook': 'r', 'bishop': 'b', 'knight': 'n', 'pawn': 'p'}
PIECE = r"(?:Kt|[KQRBP])"

CYR = str.maketrans({'К': 'K', 'Р': 'P', 'В': 'B', 'Т': 'T', 'Н': 'H', 'М': 'M', 'О': 'O', 'С': 'C', 'Е': 'E', 'Х': 'x', 'х': 'x', 'к': 'k', 'о': 'o', 'р': 'p', 'е': 'e', 'а': 'a', 'с': 'c', 'у': 'y'})
def norm(t):
    t = t.translate(CYR)
    t = t.replace('\xa0', ' ').replace('​', '').replace('―', '-').replace('—', '-').replace('–', '-')
    t = re.sub(r"(?<=[KQRBPt])\s*-\s*(?=[KQRBP])", "-", t)
    for _ in range(3):  # "Q B 3" -> "QB3", "K Kt 4" -> "KKt4"
        t = re.sub(r"(?<=[-×x(])\s*((?:Q|K|R|B|Kt)+)\s+(?=Kt|[QKRB]|\d)", r"\1", t)
        t = re.sub(r"(?<=[-×x])((?:Q|K|R|B|Kt)+)\s+(?=\d)", r"\1", t)
    t = re.sub(r"(?<=[-x×])O(?=B|R|Kt)", "Q", t)                                  # OB3 -> QB3
    t = re.sub(r"(?<![\w.])I\.(?=\s*(?:P|Kt|[KQRB])-)", "1.", t)                   # I. P-Q4
    t = re.sub(r"(?<![\w.])(\d{1,2}),\s(?=(?:P|Kt|[KQRB])-)", r"\1. ", t)          # 1, P-K4
    t = re.sub(r"\b((?:Q|K)?(?:R|B|Kt)?)\s+P\s*×", lambda m: m.group(1) + 'P×' if m.group(1) else m.group(0), t)
    t = re.sub(r"(?<=[KQRBPt])\s*×\s*(?=[KQRBP])", "x", t)
    t = re.sub(r"(?<=\d)\s+(ch\b|mate\b)", r" \1", t)
    t = re.sub(r"\b((?:[KQRB]|Kt)-(?:Q|K|QB|KB|QR|KR|QKt|KKt|B|R|Kt))\s?sq\.?", r"\g<1>1", t)
    t = re.sub(r"(?<=[x×])((?:Q|K)?(?:R|B|Kt)?)\s+P\b", r"\1P", t)
    t = re.sub(r"\b((?:[KQRB]|Kt)(?:\s?\([QK]?(?:R|B|Kt)?\d?\))?-(?:Q|K|QB|KB|QR|KR|QKt|KKt|B|R|Kt))(?=[\s,;.)!?]|$)(?! ?\d\b(?!\.))", r"\g<1>1", t)
    t = re.sub(r"\(\s*([QK]?(?:R|B|Kt)?\d?)\s*\)\s*-\s*", r"(\1)-", t)
    t = re.sub(r"\.\s?\.\s?\.(?:\s?\.)*", "...", t)
    t = re.sub(r"(?<=[,;.] )(Kt|[KQRB]) (?=(?:(?:Q|K)(?:R|B|Kt)?|R|B|Kt)[1-8]\b)", r"\1-", t)  # "2. P-QB4, Kt KB3"
    return t

def diagram(div):
    b = chess.Board(None)
    for img in div.find_all('img'):
        m = re.match(r"([a-h][1-8]) (white|black) (king|queen|rook|bishop|knight|pawn)", img.get('alt', ''))
        if m: b.set_piece_at(chess.parse_square(m.group(1)), chess.Piece.from_symbol(PC[m.group(3)].upper() if m.group(2) == 'white' else PC[m.group(3)]))
    if len(b.pieces(chess.KING, True)) != 1 or len(b.pieces(chess.KING, False)) != 1: return None
    return b

def move_table(tb):
    lines = []
    for tr in tb.find_all('tr'):
        cells = [norm(td.get_text(' ', strip=True)) for td in tr.find_all('td')]
        if not cells or not re.fullmatch(r"\d{1,3}\.?", cells[0].strip()): return None
        n = cells[0].strip().rstrip('.')
        w = cells[1] if len(cells) > 1 else ''; bl = cells[2] if len(cells) > 2 else ''
        w = '...' if re.fullmatch(r"[.\s…]*", w) and bl else w
        lines.append(f"{n}. {w} {bl}".strip())
    return '\n'.join(lines) if lines else None

def items_from(path, chapter_title):
    soup = BeautifulSoup(open(path, encoding='utf-8').read(), 'html.parser')
    for s in soup.find_all(['style', 'link']): s.decompose()
    for s in soup.select('.ws-pagenum, .pagenum, .ws-noexport, sup.reference, .mw-editsection'): s.decompose()
    items = [{'t': 'h', 'text': chapter_title}]
    root = soup.find(class_='mw-parser-output') or soup
    seen = set()
    for el in root.find_all(['h2', 'h3', 'h4', 'p', 'table', 'div']):
        if any(id(p) in seen for p in el.parents): continue
        if el.name == 'div':
            cb = el.find(class_='chess-board') if 'chess-board' not in (el.get('class') or []) else el
            if 'thumb' in ' '.join(el.get('class') or []) and cb is not None:
                seen.add(id(el)); b = diagram(cb)
                cap = el.get_text(' ', strip=True)
                cap = re.sub(r"\s+", " ", cap).strip()
                mnum = re.search(r"Diagram\s+(?:No\.\s*)?(\d{1,3}|[IVXLC]{1,7})\b", cap)
                if b is not None: items.append({'t': 'fig', 'fen': b.fen(), 'num': (lambda t: int(t) if t.isdigit() else sum({'I':1,'V':5,'X':10,'L':50,'C':100}[c] * (-1 if i + 1 < len(t) and {'I':1,'V':5,'X':10,'L':50,'C':100}[t[i+1]] > {'I':1,'V':5,'X':10,'L':50,'C':100}[c] else 1) for i, c in enumerate(t)))(mnum.group(1)) if mnum else None})
                if cap and len(cap) < 200 and not re.fullmatch(r"[a-h1-8\s]+", cap): items.append({'t': 'c', 'text': norm(cap), 'reset': False})
            continue
        if el.name == 'table':
            if el.find(class_='chess-board') is not None: continue
            mt = move_table(el)
            seen.add(id(el))
            if mt: items.append({'t': 'moves', 'text': mt, 'mainline': True})
            continue
        if el.find_parent('table') is not None: continue
        txt = norm(re.sub(r"\s+", " ", el.get_text(' ', strip=True))).strip()
        if not txt: continue
        if el.name in ('h2', 'h3', 'h4') or (len(txt) < 70 and txt.isupper()):
            low = re.sub(r"[^a-z ]", "", txt.lower()).strip()
            if low in re.sub(r"[^a-z ]", "", chapter_title.lower()) or re.fullmatch(r"(part|chapter|book)\s+[ivx\d]+", low) or low in ('my chess career', 'my system', 'first part', 'second part', 'the elements', 'contents') or len(re.sub(r'[^A-Za-z]', '', txt)) < 4:
                continue
        if el.name in ('h2', 'h3', 'h4'): items.append({'t': 'c', 'text': txt, 'reset': True}); continue
        if re.match(r"^(GAME|Game) No\.? ?\d+", txt) or (len(txt) < 70 and re.match(r"^(White|Black)\s*:", txt) is None and txt.isupper()):
            items.append({'t': 'c', 'text': txt, 'reset': True}); continue
        ml = re.match(rf"^\d{{1,3}}\.\s*(?:\.\.\.\s*)?{PIECE}[-x]", txt) is not None and len(txt) < 90
        sk = skeleton.parse(txt)
        if sk: items.append({'t': 'fig', 'fen': sk[0].fen(), 'src': 'described'})
        items.append({'t': 'p', 'text': txt, 'mainline': ml})
    return items

def build(folder, order, var, out_js, year=1930, player=None):
    items = []
    for idx, title in order: items += items_from(f"{W}/{folder}/{idx:02d}.html", title)
    out, st = linker.link(items)
    import oracle_pass, game_attach
    out, st, n = oracle_pass.relink(items, out, year, player)
    out = [b for b in out if b['t'] != 'game']
    out, found = game_attach.attach(out, year)
    print('  oracle sections', n, 'games attached', len(found))
    linker.write_book(out, var, out_js)
    json.dump(out, open(f"/home/claude/book_{var.lower()}.json", 'w'))
    return out, st

if __name__ == '__main__':
    out, st = build('mcc', [(13, 'Preface'), (1, "Author's Note")] + [(i, f'Chapter {n}') for n, i in zip(range(1, 11), [2, 4, 5, 6, 7, 8, 9, 10, 11, 3])] + [(12, 'Conclusion')],
                    'BOOK_MCC', '/home/claude/app/data/book_mcc.js', 1920, 'Capablanca')
    print('My Chess Career', st, len(out))
    out, st = build('ms', [(8, "Translator's Preface"), (1, 'Biographical Note'), (4, 'Part 1, Chapter 1: The Centre and Development'), (5, 'Part 1, Chapter 2: Open Files'),
                           (6, 'Part 1, Chapter 3: The 7th and 8th Ranks'), (7, 'Part 1, Chapter 4: The Passed Pawn')], 'BOOK_MS', '/home/claude/app/data/book_ms.js', 1925)
    print('My System', st, len(out))
