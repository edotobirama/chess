"""Apply patches/*.txt to courses/*.txt.
Patch format:
  @file w1_italian.txt
  === 2                     (line number in that file, 1-based)
  + more moves {why} [alt: reply {why}] ...      (appended to the end of the line's moves)
  @lineplans w: ... || b: ...                      (optional: replaces the line's plans)
  @idea Title | text | demo moves                  (added after the plans)
Idempotent: a line that already has @idea lines is skipped."""
import sys, re, glob, os
D = os.path.dirname(os.path.abspath(__file__))
def apply(pf):
    groups = []
    for raw in open(pf).read().split('\n'):
        if raw.startswith('@file'): groups.append([raw.split()[1], []]); continue
        if groups: groups[-1][1].append(raw)
    for fname, rows in groups: apply_one(fname, rows)
def apply_one(fname, rows):
    blocks = []
    for raw in rows:
        m = re.match(r'^===\s*(\d+)', raw)
        if m: blocks.append({'n': int(m.group(1)), 'add': [], 'plans': None, 'ideas': []}); continue
        if not blocks or not raw.strip() or raw.startswith('#'): continue
        b = blocks[-1]
        if raw.startswith('+'): b['add'].append(raw[1:].strip())
        elif raw.startswith('@lineplans'): b['plans'] = raw.strip()
        elif raw.startswith('@idea'): b['ideas'].append(raw.strip())
        else: b['add'].append(raw.strip())
    path = os.path.join(D, 'courses', fname); L = open(path).read().split('\n')
    starts = [i for i, x in enumerate(L) if x.startswith('@line ')]
    for b in sorted(blocks, key=lambda x: -x['n']):
        s = starts[b['n'] - 1]; e = starts[b['n']] if b['n'] < len(starts) else len(L)
        seg = L[s:e]
        if any(x.startswith('@idea') for x in seg): print('skip (has ideas)', fname, b['n']); continue
        pi = next((k for k, x in enumerate(seg) if x.startswith('@lineplans')), None)
        if pi is None:  # no plans: insert before trailing blanks
            pi = len(seg)
            while pi > 0 and not seg[pi - 1].strip(): pi -= 1
            seg.insert(pi, b['plans'] or ''); 
        elif b['plans']: seg[pi] = b['plans']
        if b['add']: seg[pi:pi] = b['add']; pi += len(b['add'])
        seg[pi + 1:pi + 1] = b['ideas']
        L[s:e] = seg
    open(path, 'w').write('\n'.join(L)); print('patched', fname, len(blocks), 'lines')
for pf in sys.argv[1:] or sorted(glob.glob(os.path.join(D, 'patches', '*.txt'))): apply(pf)
