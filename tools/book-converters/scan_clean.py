"""Drop OCR junk (opening tables, scrambled columns) from scanned books; keep prose, diagrams and linked moves."""
import re, html
def quality(x):
    t = html.unescape(re.sub(r'<m [^>]*>.*?</m>', ' M ', x)); t = re.sub(r'<[^>]+>', ' ', t)
    words = re.findall(r"[A-Za-z][A-Za-z'’]+", t); toks = t.split()
    good = [w for w in words if len(w) >= 3 and re.search(r'[aeiouy]', w.lower()) and not re.fullmatch(r'(?:Kt|KKt|QKt|[KQRBP]{1,3})', w)]
    linked = x.count('<m ')
    return (len(good) + 2 * linked) / max(1, len(toks))
def clean(blocks, minq=0.45):
    out = []
    for b in blocks:
        if b['t'] in ('p', 'moves'):
            q = quality(b.get('x', ''))
            if q < minq and b.get('x', '').count('<m ') < 3: continue
        out.append(b)
    return out
