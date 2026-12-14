import re, sys, json
sys.path.insert(0, '/home/claude/scripts')
import scan_book, linker, scan_clean
B = 'principlesofches00masoiala'; OFF = 12
toc = {}; part = 'Elements of Chess'
for pg in range(9, 13):
    for l in scan_book.page_lines(B, pg):
        t = l['text'].strip()
        if re.fullmatch(r"(GENERAL PRINCIPLES|PRACTICAL PLAY|ELEMENTS OF CHESS|[A-Z][A-Z' ]{8,})\.?", t) and 'SYNOPSIS' not in t and 'PAGE' not in t.upper():
            part = t.title().rstrip('.')
        m = re.match(r"^([A-Za-z][A-Za-z'’ ,\-—]+?)[\s.»•'\"r]*?(\d{1,3})(?:\s*[-–]\s*\d{1,3})?\s*$", t)
        if m and len(m.group(1).strip()) > 3:
            name = re.sub(r"\s+", " ", m.group(1)).strip(" .—-")
            name = name[0].upper() + name[1:].lower() if name.isupper() else name
            toc.setdefault(int(m.group(2)), []).append((part, name))
print(len(toc), 'toc pages', list(toc.items())[:8])
last = {'p': None}
def page_hook(pg, top):
    e = toc.get(pg - OFF)
    if not e: return None
    names = [n for p, n in e]; p = e[0][0]
    fix = lambda x: re.sub(r'\bop\b', 'of', re.sub(r'\bbules\b', 'rules', x.replace('Kino', 'King').replace('Studt', 'Study').replace('Laws op', 'Laws of')))
    title = fix((p + ': ' if p != last['p'] else '') + ' · '.join(names[:3])); last['p'] = p
    title = re.sub(r'\b([A-Z]{3,})\b', lambda m: m.group(1).capitalize(), title)
    return title
def heads(line): return None
out, st = scan_book.build(B, 7, 300, heads, 'BOOK_MASON', '/home/claude/app/data/book_mason.js', r'ELEMENTS|PRINCIPLES|GENERAL|CHESS|NOTATION|FORCES|CHESSBOARD|RULES|SYNOPSIS', page_hook=page_hook, columns=True,
                          title_items=[{'t': 'h', 'text': 'Preface'}])
out = [b for b in out]
# drop the synopsis pages themselves (they are the contents list)
i0 = next((i for i, b in enumerate(out) if b['t'] == 'h' and b['x'] != 'Preface'), None)
pref_end = next((i for i, b in enumerate(out) if b['t'] in ('p', 'moves') and 'SYKOPSIS' in b.get('x', '') or 'SYNOPSIS' in b.get('x', '')), None)
out = scan_clean.clean(out, 0.5)
linker.write_book(out, 'BOOK_MASON', '/home/claude/app/data/book_mason.js'); json.dump(out, open('/home/claude/book_mason.json', 'w'))
print(st, len(out), 'figs', sum(1 for b in out if b['t'] == 'fig'), [re.sub('<[^>]+>', '', b['x']) for b in out if b['t'] == 'h'][:25])
