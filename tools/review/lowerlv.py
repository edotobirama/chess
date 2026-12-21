"""Apply the easy fixes deeper.py finds: where a gap's answer already exists at a deeper level, show it earlier
(lower the lesson's @level, its ^N marks up to that move, or the side line's N+ tag). Prints what it changed
and the gaps that need new moves.  usage: python3 lowerlv.py <course> <course file> [levels]"""
import os, sys, io, re, json, contextlib, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage
cid, cf = sys.argv[1], sys.argv[2]; a, b = ((sys.argv[3] if len(sys.argv) > 3 else '1-7').split('-') + ['7'])[:2]
cs = json.load(open(coverage.CJ)); c = next(x for x in cs if x['id'] == cid)
with contextlib.redirect_stdout(io.StringIO()): out = coverage.run(cid, list(range(int(a), int(b) + 1)), quiet=True)
where = {}
for l in c['lines']:
    lv0 = l.get('level') or 1; bd = chess.Board(); dep = l.get('depth') or []
    for i, m in enumerate(l['moves']):
        need = max([lv0] + [lv for ply, lv in dep if ply <= i])
        for al in (l.get('alts') or {}).get(str(i), []):
            b2 = bd.copy(); b2.push_san(al[0]); r = ((l.get('altlv') or {}).get(str(i)) or {}).get(al[0])
            where.setdefault(coverage.k4(b2), []).append((max(need, r[0] if r else 1), l['id'], 'alt', i, al[0]))
        bd.push_san(m)
        if i + 1 < len(l['moves']):
            where.setdefault(coverage.k4(bd), []).append((max([lv0] + [lv for ply, lv in dep if ply <= i + 1]), l['id'], 'ply', i, m))
want = {}   # (line id, kind, index, move) -> lowest level it is needed at
new = []
for n, gs in out.items():
    for kind, path, m, sh, reach, k in gs:
        bd = chess.Board()
        for x in list(path) + [m]: bd.push_san(x)
        w = sorted(where.get(coverage.k4(bd), []))
        if not w: new.append((n, path, m)); continue
        key = w[0][1:]
        want[key] = min(n, want.get(key, 9))
s = open(cf).read(); blocks = re.split(r'(?=^@line )', s, flags=re.M)
byid = {}
for j, bl in enumerate(blocks):
    mm = re.match(r'@line \[([^\]]+)\]', bl)
    if mm: byid[mm.group(1)] = j
L = {l['id']: l for l in c['lines']}
changed = []
for (lid, kind, i, mv), n in sorted(want.items()):
    l = L[lid]; j = byid[lid]; bl = blocks[j]
    lv0 = l.get('level') or 1
    if lv0 > n:
        bl = re.sub(r'^@level \d+\n', '' if n <= 1 else f'@level {n}\n', bl, count=1, flags=re.M); changed.append((lid, 'level', lv0, n)); lv0 = n
    # ^N marks at or before the move: lower them (drop a mark that is no deeper than the lesson)
    ply_needed = i + (1 if kind == 'ply' else 0)
    for ply, lv in (l.get('depth') or []):
        if ply <= ply_needed and lv > n:
            # find the k-th ^lv mark that sits before move index ply: rewrite all ^lv marks before that move
            toks = bl.split('\n'); cnt = -1; out2 = []
            for t in toks:
                if t.startswith('^') and t[1:].strip().isdigit():
                    if cnt + 1 == ply and int(t[1:]) == lv:
                        t = '' if n <= lv0 else f'^{n}'
                        changed.append((lid, f'^{lv} at {ply}', lv, n))
                out2.append(t)
                if t and not t.startswith('@') and not t.startswith('^') and not t.startswith('#'):
                    cnt += len(re.findall(r'(?:^|\s)((?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)[+#]?)(?=\s|$|\{|\[)', re.sub(r'\{[^}]*\}|\[[^\]]*\]|<[^>]*>', ' ', t)))
            bl = '\n'.join(x for x in out2 if x != '' or True)
    if kind == 'alt':
        r = ((l.get('altlv') or {}).get(str(i)) or {}).get(mv)
        if r and r[0] > n:
            pat = re.compile(r'\[' + str(r[0]) + r'\+ ' + re.escape(mv) + ':')
            if pat.search(bl):
                bl = pat.sub('[' + (f'{n}+ ' if n > lv0 else '') + mv + ':', bl, count=1); changed.append((lid, 'alt ' + mv, r[0], n))
    blocks[j] = bl
open(cf, 'w').write(''.join(blocks))
for x in changed: print('changed', x)
print(len(new), 'gaps need new moves')
