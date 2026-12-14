"""ABBYY FineReader XML -> per-page text lines with positions; fragments on the same baseline are merged into one row."""
import gzip, re, pickle, os, sys
import xml.etree.ElementTree as ET
NS = '{http://www.abbyy.com/FineReader_xml/FineReader6-schema-v1.xml}'
def parse(book):
    cache = f'/home/claude/scans/abbyy/{book}.pkl'
    if os.path.exists(cache): return pickle.load(open(cache, 'rb'))
    pages = []; pi = -1
    for ev, el in ET.iterparse(gzip.open(f'/home/claude/scans/abbyy/{book}.gz'), events=('start', 'end')):
        if ev == 'start' and el.tag == NS + 'page': pi += 1; W = int(el.get('width')); cur = {'w': W, 'h': int(el.get('height')), 'lines': []}; bi = 0
        if ev == 'end' and el.tag == NS + 'block':
            bi += 1
            if el.get('blockType') in ('Text', 'Table'):
                for pj, par in enumerate(el.iter(NS + 'par')):
                    for line in par.iter(NS + 'line'):
                        txt = []
                        for ch in line.iter(NS + 'charParams'):
                            if ch.get('wordStart') == 'true' and txt and txt[-1] != ' ': txt.append(' ')
                            txt.append(ch.text or ' ')
                        t = re.sub(r'\s+', ' ', ''.join(txt)).strip()
                        if t: cur['lines'].append({'l': int(line.get('l')), 't': int(line.get('t')), 'r': int(line.get('r')), 'b': int(line.get('b')), 'base': int(line.get('baseline')), 'text': t, 'par': (bi, pj)})
            el.clear()
        if ev == 'end' and el.tag == NS + 'page': pages.append(cur); el.clear()
    pickle.dump(pages, open(cache, 'wb'))
    return pages
def rows(page, scale, exclude):
    L = [l for l in page['lines'] if not any(x0 <= (l['l'] + l['r']) / 2 * scale <= x0 + w and y0 <= (l['t'] + l['b']) / 2 * scale <= y0 + h for x0, y0, w, h in exclude)]
    L.sort(key=lambda l: (l['base'], l['l']))
    out = []
    for l in L:
        hgt = max(10, l['b'] - l['t'])
        if out and abs(out[-1]['base'] - l['base']) < 0.45 * hgt and l['l'] > out[-1]['r'] - 5:
            o = out[-1]; gap = l['l'] - o['r']
            o['text'] += ('   ' if gap > 2 * hgt else ' ') + l['text']; o['r'] = l['r']; continue
        out.append(dict(l))
    # score columns printed side by side but not on one baseline: pair rows that start with the same move number
    num = lambda t: (re.match(r'^\s*(\d{1,3})[.,]', t) or [None, None])[1]
    merged = []; i = 0
    while i < len(out):
        o = out[i]
        if i + 1 < len(out):
            n1, n2 = num(o['text']), num(out[i + 1]['text']); q = out[i + 1]; hgt = max(10, o['b'] - o['t'])
            if n1 and n1 == n2 and abs(q['t'] - o['t']) < 1.4 * hgt and abs(q['l'] - o['l']) > 0.15 * page['w']:
                a, b = (o, q) if o['l'] < q['l'] else (q, o)
                m = dict(a); m['text'] = a['text'] + '   ' + b['text']; m['t'] = min(a['t'], b['t']); m['r'] = max(a['r'], b['r'])
                merged.append(m); i += 2; continue
        merged.append(o); i += 1
    out = merged
    return [{'y': int(o['t'] * scale), 'x': int(o['l'] * scale), 'text': o['text'], 'par': o['par']} for o in out]
if __name__ == '__main__':
    P = parse(sys.argv[1]); pg = int(sys.argv[2]); p = P[pg]
    for r in rows(p, 1700 / p['w'], []): print(r['y'], r['x'], r['text'])
