import re, sys, difflib
sys.path.insert(0, '/home/claude/scripts')
import scan_book, oldnot
from book_morphy import OPEN, SECT
state = {'n': 0, 'sect': None, 'pending': None}
def page_hook(pg, top):
    t = re.sub(r"[^A-Z ]", " ", top.upper())
    if 'MEMOIR' in t and state['sect'] is None: state['sect'] = 'memoir'; return 'A Memoir of Paul Morphy'
    m = re.search(r"\b(?:WITH|AT|IN)\s+([A-Z][A-Z ]{3,})", t)
    if m:
        name = m.group(1).strip()
        for k, v in SECT:
            if difflib.SequenceMatcher(None, k, name).ratio() > 0.6 or k in name:
                if v != state['sect']: state['sect'] = v; state['pending'] = v
                break
    for k, v in SECT:
        if k in t and v != state['sect'] and ('BLIND' in t or 'CONSULT' in t or 'ODDS' in t or 'CASUAL' in t or 'MISCELL' in t):
            state['sect'] = v; state['pending'] = v
    return None
def conv(line):
    t = oldnot.convert(line)
    m = re.match(r"^\s*((?:WHITE|BLACK)\.?\s*\([^)]*\)\s*(?:BLACK|WHITE)\.?\s*\([^)]*\)\.?)\s*(\d.*)$", t, re.I)
    if m: return [m.group(1), '', m.group(2)]
    if re.match(r"^\s*(?:WHITE|BLACK)\.?\s*\(", t, re.I) and re.search(r"(?:BLACK|WHITE)\.?\s*\([^)]*\)\.?\s*$", t, re.I): return [t, '', '']
    return t
def heads(line):
    m = re.match(r"^\s*GAME\s+([IVXLC1l]+)\.?\s*[—\-–.]*\s*(.*)$", line)
    if m:
        nm = m.group(2).strip(" .—-").title()
        best = difflib.get_close_matches(nm, OPEN, n=1, cutoff=0.55) if nm else []
        state['n'] += 1
        title = f"GAME {state['n']}. {best[0] if best else nm}".rstrip('. ')
        if state['pending']:
            p = state['pending']; state['pending'] = None
            return [(p, 'h'), (title, 'c')]
        return (title, 'c')
    return None
# allow heads() to return several headings
_build = scan_book.build
def heads_multi(line):
    r = heads(line)
    return r
if __name__ == '__main__':
    out, st = scan_book.build('morphysgamesofch00morpiala', 13, 545, heads, 'BOOK_MORPHY', '/home/claude/app/data/book_morphy.js',
                              r"M\S{0,3}R\S{0,3}H\S{0,2}Y|WITH\s|GAMES|MEMOIR", convert=conv, page_hook=page_hook)
    print(st, len(out), 'games', state['n'], 'figs', sum(1 for b in out if b['t'] == 'fig'))
    import oracle_pass, json, linker
    items = json.load(open('/home/claude/items_book_morphy.json'))
    out, st, n = oracle_pass.relink(items, out, 1859, player='Morphy')
    found = [b for b in out if b['t'] == 'game']
    linker.write_book(out, 'BOOK_MORPHY', '/home/claude/app/data/book_morphy.js'); json.dump(out, open('/home/claude/book_morphy.json', 'w'))
    print('oracle pass', st, 'sections with a game', n, 'full games attached', len(found))
