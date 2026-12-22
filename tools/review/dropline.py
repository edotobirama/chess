"""Remove whole lessons from the course files: python3 dropline.py <line id> [...]"""
import sys, glob, os
CDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'course-builder', 'courses')
for lid in sys.argv[1:]:
    for p in glob.glob(os.path.join(CDIR, '*.txt')):
        L = open(p).read().split('\n')
        s = next((i for i, x in enumerate(L) if x.startswith(f'@line [{lid}]')), None)
        if s is None: continue
        e = s + 1
        while e < len(L) and not L[e].startswith('@line ') and not L[e].startswith('@course'): e += 1
        del L[s:e]; open(p, 'w').write('\n'.join(L)); print('dropped', lid, 'from', os.path.basename(p)); break
    else: print('not found', lid)
