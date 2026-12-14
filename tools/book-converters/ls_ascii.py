"""Chess Strategy (Gutenberg #5614) plain-text edition: the transcribers typed every diagram as text. Parse them."""
import re, chess, json
L = open('/home/claude/books/ls_txt/5614-0.txt', encoding='utf-8').read().split('\n')
P = {'K': 'k', 'Q': 'q', 'R': 'r', 'B': 'b', 'Kt': 'n', 'N': 'n', 'P': 'p'}
diags = {}; i = 0; bad = []
while i < len(L):
    if re.match(r"^\s*8 \|(.*)\|\s*$", L[i]):
        rows = []; j = i
        while j < len(L) and len(rows) < 8:
            mm = re.match(r"^\s*([1-8]) \|(.*)\|\s*$", L[j])
            if mm: rows.append((int(mm.group(1)), mm.group(2)))
            j += 1
        cap = None
        for k in range(j, min(j + 8, len(L))):
            c = re.search(r"(?i)DIAG(?:RAM)?\.?\s*#?(\d+)", L[k])
            if c: cap = int(c.group(1)); j = k; break
        fen_rows = []; ok = len(rows) == 8 and [r for r, _ in rows] == list(range(8, 0, -1))
        for r, s in rows:
            cells = s.split('|')
            if len(cells) != 8: ok = False; break
            fr = ''; e = 0
            for c in cells:
                c = c.strip()
                mm = re.fullmatch(r"([#^])\s*(Kt|[KQRBNP])", c)
                if not mm:
                    if c and not re.fullmatch(r"[*x.\-o+]+", c): ok = False
                    e += 1; continue
                if e: fr += str(e); e = 0
                sym = P[mm.group(2)]; fr += sym if mm.group(1) == '#' else sym.upper()
            if e: fr += str(e)
            fen_rows.append(fr)
        if ok and cap: diags[cap] = '/'.join(fen_rows)
        else: bad.append((i + 1, cap, ok))
        i = j + 1; continue
    i += 1
if __name__ == '__main__':
    print(len(diags), 'parsed; problems', bad)
    print('missing', [n for n in range(1, 168) if n not in diags])
    json.dump(diags, open('/home/claude/books/ls_txt/diagrams.json', 'w'))
