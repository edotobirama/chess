"""Put level marks (^N) into a course's main line, and append moves to it.
usage: python3 marks.py <course file> "<@line title start>" "10:2 12:3 14:4 16:5 18:6 22:7" [extension file]
The extension file holds extra 'Move {note}' lines to add at the end of the line's moves (before its @ directives)."""
import sys, re
p, title, spec = sys.argv[1:4]; ext = open(sys.argv[4]).read().strip('\n').split('\n') if len(sys.argv) > 4 else []
L = open(p).read().split('\n')
i = next(k for k, x in enumerate(L) if x.startswith('@line') and title in x)
j = i + 1
while j < len(L) and L[j].strip() and not L[j].startswith('@'): j += 1
body = [x for x in L[i + 1:j] if not re.match(r'^\^\d+\s*$', x)] + ext
# count plies: a body line is either several bare moves (a prefix) or one move with notes
out = []; ply = 0; want = {int(a): int(b) for a, b in (t.split(':') for t in spec.split())}
for x in body:
    toks = x.split(' {')[0].split('[')[0].split('<')[0].split()
    if len(toks) > 1 and '{' not in x: n = len(toks)
    else: n = 1
    if ply in want and n == 1: out.append('^%d' % want.pop(ply))
    out.append(x); ply += n
L[i + 1:j] = out
open(p, 'w').write('\n'.join(L))
print('plies', ply, 'unplaced', want)
