import re, sys
sys.path.insert(0, '/home/claude/scripts')
import scan_book, oldnot
TITLES = {'1': 'Lecture 1: General principles of the opening', '3': 'Lecture 3: More on the Ruy Lopez and other king’s pawn openings', '4': 'Lecture 4: The Evans Gambit',
          '5': 'Lecture 5: The King’s Bishop’s Gambit', '6': 'Lecture 6: A close opening', '7': 'Lectures 7 and 8: The middle game', '9': 'Lecture 9: The principles of defence',
          '10': 'Lectures 10 to 12: The endgame'}
def fix(line):
    line = re.sub(r"(?<=[-—x×X])\s*O(?=R|B|Kt|\d)", "Q", line)
    line = re.sub(r"(?<=[-—])\s*O\b", "Q", line)
    line = re.sub(r"\bK\s?X\s?", "Kx", line)
    return line
def heads(line):
    s = line.strip()
    if s.startswith('PREFACE'): return 'Preface'
    m = re.match(r"^\.?\s*N[o0]s?[.,]\s*(\d+)", s)
    if m and len(s) < 22: return TITLES.get(m.group(1), 'Lecture ' + m.group(1))
    return None
out, st = scan_book.build('commonsenseinche00laskrich', 9, 145, heads, 'BOOK_CS', '/home/claude/app/data/book_cs.js', r'COMMON\s+SENSE|CHESS', convert=fix)
print(st, len(out), 'figs', sum(1 for b in out if b['t'] == 'fig'))

import json, oracle_pass, game_attach, linker
items = json.load(open('/home/claude/items_book_cs.json'))
out, st, n = oracle_pass.relink(items, out, 1896)
out = [b for b in out if b['t'] != 'game']
out, found = game_attach.attach(out, 1896)
linker.write_book(out, 'BOOK_CS', '/home/claude/app/data/book_cs.js'); json.dump(out, open('/home/claude/book_cs.json', 'w'))
print('oracle pass', st, n, 'games', len(found))
