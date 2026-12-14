import re, sys, json
sys.path.insert(0, '/home/claude/scripts')
import scan_book, oracle_pass, game_attach, linker
state = {'sect': None, 'pending': None}
def page_hook(pg, top):
    t = re.sub(r"[^A-Z' ]", " ", top.upper()); t = re.sub(r"\s+", " ", t).strip()
    for name in ('RUY LOPEZ', 'DOUBLE RUY LOPEZ', 'SCOTCH GAMBIT', "TWO KNIGHTS' DEFENCE", "PETROFF'S DEFENCE", "PHILIDOR'S DEFENCE", 'STEINITZ TSCHIGORIN', 'LAWS OF THE GAME', 'NOTATION', 'TECHNICAL TERMS', 'TRAINING OF MIND'):
        if name in t:
            nm = {'STEINITZ TSCHIGORIN': 'The Steinitz–Tschigorin match games', 'TRAINING OF MIND': 'Chess as a training of the mind'}.get(name, name.title().replace("'S", "'s"))
            if nm != state['sect']: state['sect'] = nm; return nm
            return None
    return None
def heads(line):
    s = line.strip()
    m = re.match(r"^([A-Z][a-z]+(?:,? [A-Z][a-z]+)*(?: and [A-Z][a-z]+)?) v\. ([A-Z][a-z]+(?:,? [A-Z][a-z]+)*)\.?$", s)
    if m: return (s.rstrip('.'), 'c')
    return None
out, st = scan_book.build('modernchessinstr00steirich', 13, 239, heads, 'BOOK_STEINITZ', '/home/claude/app/data/book_steinitz.js', r'RUY|LOPEZ|GAMBIT|DEFENCE|STEINITZ|GAME|NOTATION|LAWS|TERMS|MIND|PREFACE|KNIGHT', page_hook=page_hook, columns=True)
print(st, len(out), 'figs', sum(1 for b in out if b['t'] == 'fig'))
items = json.load(open('/home/claude/items_book_steinitz.json'))
out, st, n = oracle_pass.relink(items, out, 1895)
out = [b for b in out if b['t'] != 'game']; out, found = game_attach.attach(out, 1895)
linker.write_book(out, 'BOOK_STEINITZ', '/home/claude/app/data/book_steinitz.js'); json.dump(out, open('/home/claude/book_steinitz.json', 'w'))
print('oracle', st, n, 'games attached', len(found)); [print('  ', f) for f in found[:12]]
# ---- curated edition: drop table junk, attach each named game from the database
import scan_clean, game_attach as GA, chess, html as H
ECO = {'Ruy Lopez': ('C6', 'C7', 'C8', 'C9'), 'Double Ruy Lopez': ('C46', 'C47', 'C48', 'C49'), 'Scotch Gambit': ('C44', 'C45'), "Two Knights' Defence": ('C55', 'C56', 'C57', 'C58', 'C59'),
       "Petroff's Defence": ('C42', 'C43'), "Philidor's Defence": ('C41',), 'The Steinitz–Tschigorin match games': ('',)}
GA.build_index()
used = set(); final = []; sect = None
for b in scan_clean.clean(out, 0.5):
    final.append(b)
    if b['t'] == 'h': sect = re.sub('<[^>]+>', '', b['x']); continue
    if b['t'] == 'c' and b.get('s'):
        t = H.unescape(re.sub('<[^>]+>', '', b['x']))
        m = re.match(r"(.+?) v\. (.+)$", t)
        if not m: continue
        wn = re.split(r'[ ,]', m.group(1).strip())[-1].lower(); bn = re.split(r'[ ,]', m.group(2).strip())[0].lower().rstrip('.')
        wn = {'tschigorin': 'chigorin'}.get(wn, wn); bn = {'tschigorin': 'chigorin'}.get(bn, bn)
        eco = ECO.get(sect, ('',))
        cands = [gi for gi, g in enumerate(GA.G) if wn in g['w'].lower() and bn in g['b'].lower() and g['y'][:4].isdigit() and int(g['y'][:4]) <= 1889 and (int(g['y'][:4]) == 1889 or sect != 'The Steinitz–Tschigorin match games') and gi not in used and (g['eco'].startswith(eco) if eco != ('',) else True)]
        cands.sort(key=lambda gi: (abs(int(GA.G[gi]['y'][:4]) - 1886), GA.G[gi]['y']))
        if cands:
            gi = cands[0]; used.add(gi); g = GA.G[gi]
            final.append({'t': 'game', 'title': f"{g['w']} – {g['b']}, {g['ev'] + ' ' if g['ev'] and g['ev'] != '?' else ''}{g['y']} ({g['res']}, {(len(g['u']) + 1) // 2} moves)", 'x': GA.game_html(g, gi), 'note': 'matched by players and opening; the book may give a different game between them'})
linker.write_book(final, 'BOOK_STEINITZ', '/home/claude/app/data/book_steinitz.js'); json.dump(final, open('/home/claude/book_steinitz.json', 'w'))
print('curated', len(final), 'blocks; games', sum(1 for b in final if b['t'] == 'game'), 'figs', sum(1 for b in final if b['t'] == 'fig'))
