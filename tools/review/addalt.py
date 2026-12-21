"""Insert side lines into lessons: addalt.insert(text, line_id, index, alt_markup) puts alt_markup (e.g.
'[7+ Bb6: Re1 {...}]') after the main move with that index (0 = 1.e4) and its note and side lines."""
import re
def _skip(s, j, o, c):
    d = 0
    while True:
        if s[j] == o: d += 1
        elif s[j] == c: d -= 1
        if d == 0: return j + 1
        j += 1
def insert(text, lid, idx, markup):
    m = re.search(r'^@line \[' + re.escape(lid) + r'\][^\n]*\n', text, re.M)
    assert m, lid
    start = m.end(); nxt = re.search(r'^@line ', text[start:], re.M)
    end = start + nxt.start() if nxt else len(text)
    s = text; i = start; cnt = -1
    while i < end:
        if s[i] == '\n' or s[i].isspace(): i += 1; continue
        ls = s.rfind('\n', 0, i) + 1
        if s[ls] == '@' or s[ls] == '^':          # directive or depth mark: skip the line
            i = s.find('\n', i); i = end if i < 0 else i; continue
        if s[i] in '{[<': i = _skip(s, i, s[i], {'{': '}', '[': ']', '<': '>'}[s[i]]); continue
        j = i
        while j < len(s) and not s[j].isspace() and s[j] not in '{[<': j += 1
        cnt += 1
        if cnt == idx:
            k = j
            while True:   # past the move's note and its side lines
                k2 = k
                while k2 < end and s[k2] in ' \t': k2 += 1
                if k2 < end and s[k2] in '{[': k = _skip(s, k2, s[k2], '}' if s[k2] == '{' else ']'); continue
                break
            return s[:k] + ' ' + markup + s[k:]
        i = j
    raise ValueError(f'{lid}: move {idx} not found')
