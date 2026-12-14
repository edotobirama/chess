"""Morphy's Games of Chess (Löwenthal, 1859; Bell 1898 printing), archive.org scan -> interactive book."""
import re, sys, difflib
sys.path.insert(0, '/home/claude/scripts')
import ocr_book, oldnot, linker
SRC = '/home/claude/books/ia/morphysgamesofch00morpiala.txt'
L = open(SRC, encoding='utf-8', errors='ignore').read().split('\n')
start = next(i for i, l in enumerate(L) if l.startswith('A   MEMOIR'))
end = next(i for i, l in enumerate(L) if l.startswith('INDEX'))
L = L[start:end]
OPEN = ["Evans' Gambit", "Evans' Gambit Declined", "Ruy Lopez", "Ruy Lopez Knight's Game", "Irregular Opening", "Sicilian Opening", "French Opening", "Philidor's Defence",
        "King's Gambit", "King's Gambit Declined", "Petroff's Defence", "Two Knights' Defence", "Giuoco Piano", "Scotch Gambit", "Queen's Gambit", "Queen's Gambit Declined",
        "King's Bishop's Gambit", "Centre Counter Gambit", "Allgaier Gambit", "Salvio Gambit", "Kieseritzky Gambit", "Muzio Gambit", "Cunningham Gambit",
        "King's Knight's Opening", "King's Knight's Gambit", "Queen's Pawn Opening", "English Opening", "Dutch Defence", "Fianchetto", "Scotch Game", "Vienna Opening",
        "Bishop's Opening", "Centre Gambit", "Queen's Bishop's Pawn Opening", "Knight's Opening", "Evans' Gambit Refused", "Danish Gambit", "Petroff Defence", "Lopez Gambit"]
SECT = [('ANDERSSEN', 'Match with Anderssen'), ('HARRWITZ', 'Match with Harrwitz'), ('LOWENTHAL', 'Match with Löwenthal'), ('MONGREDIEN', 'Match with Mongredien'),
        ('ALTER', 'Match with "Alter"'), ('BIRMINGHAM', 'Blindfold games at Birmingham'), ('LONDON CHESS CLUB', 'Blindfold games at the London Chess Club'),
        ('GEORGE', "Blindfold games at the St. George's Chess Club"), ('REGENCE', 'Blindfold games at the Café de la Régence'), ('NEW ORLEANS', 'Blindfold games at New Orleans'),
        ('NEW YORK', 'Blindfold games at the New York Chess Club'), ('CONSULTATION', 'Consultation games'), ('SIMULTANEOUS', 'Simultaneous games'), ('CASUAL', 'Casual games'),
        ('ODDS', 'Games at odds'), ('MISCELLANEOUS', 'Miscellaneous games')]
state = {'sect': 'Memoir', 'n': 0, 'pend_match': 0}
def fuzzy_sect(s):
    s2 = re.sub(r"[^A-Z ]", "", s.upper())
    for k, v in SECT:
        if difflib.SequenceMatcher(None, k, s2).find_longest_match(0, len(k), 0, len(s2)).size >= max(5, len(k) - 2): return v
    return None
def heads(ln, i, LL):
    s = ln.strip()
    if s.startswith('A   MEMOIR'): return 'A Memoir of Paul Morphy'
    if re.fullmatch(r"MATCH\.?", s): state['pend_match'] = 8; return None
    if state['pend_match']:
        state['pend_match'] -= 1
        if re.match(r"M[RB]\.?\s+MOR", s):
            v = fuzzy_sect(s.split('AND', 1)[-1]); state['pend_match'] = 0
            if v and v != state['sect']: state['sect'] = v; return v
    if re.match(r"^(BLIND|CONSULT|SIMULT|CASUAL|GAMES\s+AT\s+OD|MISCELL)", s) and len(s) < 70 and s.upper() == s:
        v = fuzzy_sect(s)
        if v and v != state['sect']: state['sect'] = v; return v
    return None
def game_heads(lines):
    # tag game lines with a marker we turn into 'c' items afterwards
    out = []
    for ln in lines:
        m = re.match(r"^\s*GAME\s+([IVXLC1l]+)\.?\s*[—\-–]*\s*(.*)$", ln)
        if m:
            nm = m.group(2).strip(" .—-").title()
            best = difflib.get_close_matches(nm, OPEN, n=1, cutoff=0.55) if nm else []
            state['n'] += 1
            out.append(f"@@GAME {state['n']}. {best[0] if best else nm}".rstrip('. ')); continue
        out.append(oldnot.convert(ln))
    return out
_par = ocr_book.paragraphs
def paragraphs(lines, header_re=None):
    res = []
    buf = []
    for ln in game_heads(lines):
        if ln.startswith('@@'):
            res += _par(buf, header_re); buf = []; res.append(('c', ln[2:])); continue
        buf.append(ln)
    return res + _par(buf, header_re)
ocr_book.paragraphs = paragraphs
_build_items = ocr_book.build
HDR = r"(M[O0][RBEK][PF][HI]+[YTV]?\s*['’S ]*\s*G[A.]*M[EM]?S\.?.*|W[IT][TH]+\s+[A-Z.\s]{4,}\.?\s*\d*|\d+\s+M[O0]R.*|BOOK\s+[IVL]+[.,]?|BLACK\.?|WHITE\.?|\(?[A-Z]\.?\)?)"
def build():
    items_holder = {}
    orig_link = linker.link
    def link(items, stats=None):
        for it in items:
            if it['t'] == 'c': it['reset'] = True
        return orig_link(items, stats)
    linker.link = link
    out, st = ocr_book.build(SRC, start, end, heads, 'BOOK_MORPHY', '/home/claude/app/data/book_morphy.js', header_re=HDR)
    linker.link = orig_link
    return out, st
if __name__ == '__main__':
    out, st = build()
    print(st, len(out), 'games', state['n'])
