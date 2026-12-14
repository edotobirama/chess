"""Scanned book -> interactive book: fresh OCR lines + recognised diagrams (in page order) -> linker."""
import csv, json, re, sys, os, glob, chess
sys.path.insert(0, '/home/claude/scripts')
import ocr_book, linker, abbyy_lines
csv.field_size_limit(10 ** 8)
REC = json.load(open('/home/claude/scans/recognised.json'))

_AB = {}
def page_lines(book, page, exclude=()):
    if book not in _AB: _AB[book] = abbyy_lines.parse(book)
    P = _AB[book]; ai = page - 1           # page images are numbered from 1, ABBYY pages from 0
    if 0 <= ai < len(P) and P[ai]['lines']:
        return abbyy_lines.rows(P[ai], 1700 / P[ai]['w'], exclude)
    f = f"/home/claude/scans/ocr/{book}_p{page:04d}.tsv"
    if not os.path.exists(f): return []
    rows = list(csv.DictReader(open(f, encoding='utf-8', errors='ignore'), delimiter='\t', quoting=csv.QUOTE_NONE))
    lines = {}
    for r in rows:
        if r.get('level') != '5' or not (r.get('text') or '').strip(): continue
        if float(r.get('conf') or -1) < 10 and len(r['text'].strip()) <= 2: continue
        k = (int(r['block_num']), int(r['par_num']), int(r['line_num']))
        L = lines.setdefault(k, {'y': int(r['top']), 'x': int(r['left']), 'w': [], 'h': int(r['height'])})
        L['w'].append(r['text'])
    out = []; last = None
    for k in sorted(lines, key=lambda k: (lines[k]['y'])):
        L = lines[k]; txt = ' '.join(L['w']).strip()
        out.append({'y': L['y'], 'x': L['x'], 'text': txt, 'par': k[:2]})
    return out

SCORE = re.compile(r"^\s*(?:\d{1,3}[.,]?\s+)?(?:\.{2,}|(?:K|Q|R|B|Kt|P)\s?(?:[—-]|x|X)|Castles|[KQ]\s?[RBK]t?\s?[—-])")
def split_columns(lines):
    """Score printed in two side-by-side columns: read the left column to the end, then the right one."""
    out = []; right = []
    for kind, it in lines:
        if kind != 'line': 
            out.extend(right); right = []; out.append((kind, it)); continue
        segs = [x for x in re.split(r"\s{3,}", it['text']) if x.strip()]
        if len(segs) >= 2 and sum(bool(SCORE.match(x)) for x in segs) >= 2:
            out.append(('line', dict(it, text=segs[0])))
            for x in segs[1:]: right.append(('line', dict(it, text=x)))
            continue
        if right and not SCORE.match(it['text']): out.extend(right); right = []
        out.append((kind, it))
    out.extend(right)
    return out

def stream(book, first, last, header_re, columns=False):
    """Yields ('line', text) / ('blank',) / ('fig', rec) in reading order."""
    recs = {}
    for r in REC.get(book, []):
        pg = int(re.search(r'p(\d+)\.png', r['f']).group(1)); recs.setdefault(pg, []).append(r)
    for pg in range(first, last + 1):
        figs = [{'y': r['box'][1], 'rec': r} for r in recs.get(pg, [])]
        L = page_lines(book, pg, [tuple(f['rec']['box']) for f in figs])
        # drop running header / page number: lines in the top 7% or bottom 5% of the page that are short
        if L: yield ('page', pg, L[0]['text'])
        if L:
            ys = [l['y'] for l in L]; top, bot = min(ys), max(ys)
            L = [l for i, l in enumerate(L) if not ((l['y'] - top < 40 or bot - l['y'] < 10) and (len(l['text']) < 45 and (re.fullmatch(r'[\d\s.,]+', l['text']) or re.search(header_re, l['text'], re.I))))]
        items = [('line', l) for l in L] + [('fig', f) for f in figs]
        items.sort(key=lambda x: x[1]['y'])
        if columns: items = split_columns(items)
        prev = None
        for kind, it in items:
            if kind == 'fig': yield ('blank',); yield ('fig', it['rec']); prev = None; continue
            if prev is not None and it['par'] != prev['par'] and (it['y'] - prev['y'] > 1.9 * 34 or it['x'] - prev['x'] > 25): yield ('blank',)
            yield ('line', it['text']); prev = it
        # page break: keep paragraphs flowing unless the next page starts indented (handled by blank from par change)

def build(book, first, last, heads, var, out_js, header_re, convert=None, title_items=None, page_hook=None, columns=False):
    items = list(title_items or [])
    buf = []
    def flush():
        nonlocal buf
        if not buf: return
        lines = buf; buf = []
        for k, t in ocr_book.paragraphs(lines, None):
            if len(t) < 3: continue
            if k == 'c': items.append({'t': 'c', 'text': t, 'reset': True}); continue
            ml = k == 'moves' or re.match(r"^\d{1,3}\.\s*(?:\.\.\.\s*)?(?:Kt|[KQRBP])[-x]|^\d{1,3}\.\s*Castles", t) is not None
            items.append({'t': 'moves' if k == 'moves' else 'p', 'text': t, 'mainline': ml})
    for ev in stream(book, first, last, header_re, columns):
        if ev[0] == 'page':
            if page_hook:
                hh = page_hook(ev[1], ev[2])
                if hh: flush(); items.append({'t': 'h', 'text': hh})
            continue
        if ev[0] == 'fig':
            flush(); r = ev[1]
            if r['ok']: items.append({'t': 'fig', 'fen': r['fen'] + ' w - - 0 1', 'alts': r['alts'], 'src': 'scan'})
            continue
        if ev[0] == 'blank': buf.append(''); continue
        line = ev[1]
        if convert: line = convert(line)
        sub = line if isinstance(line, list) else [line]
        if len(sub) > 1:
            for x in sub[:-1]: buf.append(x)
            buf.append('')
        line = sub[-1]
        h = heads(line)
        if h:
            flush()
            for hh in (h if isinstance(h, list) else [h]):
                if isinstance(hh, tuple): items.append({'t': hh[1], 'text': hh[0], 'reset': True})
                else: items.append({'t': 'h', 'text': hh})
            continue
        buf.append(line)
    flush()
    # diagrams printed with White at the top ("WHITE." above, "BLACK." below): turn them round
    cap = lambda it: it and it['t'] in ('p', 'moves') and re.fullmatch(r"\s*(WHITE|BLACK|White|Black)\.?\s*", it.get('text', '')) and it['text'].strip().upper().rstrip('.')
    for i, it in enumerate(items):
        if it['t'] != 'fig': continue
        before = cap(items[i - 1]) if i > 0 else None; after = cap(items[i + 1]) if i + 1 < len(items) else None
        if before == 'WHITE' and after in ('BLACK', None) or (after == 'WHITE' and False):
            b = chess.Board(it['fen']); fl = b.transform(chess.flip_vertical).transform(chess.flip_horizontal)
            fl.turn = b.turn; it['fen'] = fl.fen()
            it['alts'] = {chess.square_name(chess.square_mirror(chess.parse_square(k)) ^ 7): v for k, v in (it.get('alts') or {}).items()}
    items = [it for it in items if not cap(it) and not (it['t'] == 'p' and re.fullmatch(r"\s*(White|Black|WHITE|BLACK)\.?\s*(White|Black|WHITE|BLACK)?\.?\s*(White|Black|WHITE|BLACK)?\.?\s*(White|Black|WHITE|BLACK)?\.?\s*", it['text']))]
    json.dump(items, open('/home/claude/items_' + os.path.basename(out_js).replace('.js', '.json'), 'w'))
    out, st = linker.link(items)
    linker.write_book(out, var, out_js)
    json.dump(out, open('/home/claude/' + os.path.basename(out_js).replace('.js', '.json'), 'w'))
    return out, st
