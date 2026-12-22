"""Replace the @lineplans of a course file's line with mlplans.py output read from stdin.
usage: python3 mlplans.py X | python3 setplans.py <course file> "<@line title start>" """
import sys, re
p, title = sys.argv[1:3]; new = [x.split('   #')[0] for x in sys.stdin.read().strip().split('\n') if x.startswith('@lineplans')]
L = open(p).read().split('\n')
i = next(k for k, x in enumerate(L) if x.startswith('@line') and title in x)
j = i + 1
while j < len(L) and L[j].strip(): j += 1
blk = L[i:j]; k = next((n for n, x in enumerate(blk) if x.startswith('@')and n > 0), len(blk))
blk = [x for x in blk if not x.startswith('@lineplans')]
blk[k:k] = new
L[i:j] = blk
open(p, 'w').write('\n'.join(L)); print('set', len(new))
