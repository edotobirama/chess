"""Scanned (archive.org OCR) books in descriptive notation -> interactive book via linker."""
import re, sys, json
sys.path.insert(0, '/home/claude/scripts')
import linker
import book as B          # descriptive find_runs
from descriptive import candidates
def find_runs_chk(text):
    runs = B.find_runs(text)
    for r in runs:
        r['moves'] = [(dict(sp, chk=bool(re.search(r"ch\b|ch\.|mate|\+", text[s:e + 6].split(' ')[0] + text[e:e + 6]))) if 'spec' in sp or 'castle' in sp else sp, s, e) for sp, s, e in r['moves']]
    return runs
def cand_chk(b, sp):
    c = candidates(b, sp)
    if sp.get('chk') and len(c) > 1:
        c2 = [m for m in c if b.gives_check(m)]
        if c2: c = c2
    return c
linker.NOTATION.update(find_runs=find_runs_chk, candidates=cand_chk)

PIECE = r"(?:Kt|[KQRBP])"
MOVE_TOKEN = re.compile(rf"^(?:\d+\.?|\.{{2,}}|…|{PIECE}+\s*[-x×X]\s*{PIECE}*\d?(?:ch\.?|mate)?[.,;!?]*|Castles\.?|[-—]?{PIECE}*\d?\.?|ch\.?|sq\.?|\(\w+\)|resigns\.?|[,;]|White\.?|Black\.?)$", re.I)

def garbage(line):
    s = re.sub(r"[\^■»«©®§¥*]", "", line).strip()
    if not s: return bool(line.strip())
    if re.fullmatch(r"\d{1,3}\.", s): return False
    if re.search(r"//|\\\\", s): return True
    al = sum(c.isalnum() for c in s)
    if al < 0.55 * len(s.replace(' ', '')): return True
    if len(s) <= 3 and not re.fullmatch(r"\d+\.?|[KQRBP]-?|-\w+|Kt", s): return True
    return False

def pre(t):
    t = t.replace('—', '-').replace('–', '-').replace('■', '-').replace('•', ' ')
    t = re.sub(r"\b([KQRB]|Kt|P)\s?X\s?(?=[KQRBP]|Kt)", r"\1x", t)
    t = re.sub(r"(?<=[KQRBPt])\s*-\s*-?\s*(?=[KQRBP])", "-", t)
    return t

def moveish(par):
    par = pre(par)
    toks = par.replace(',', ' , ').replace(';', ' ; ').split()
    if not toks: return False
    ok = sum(1 for t in toks if MOVE_TOKEN.match(t))
    if re.fullmatch(r"\d{1,3}\.?", par.strip()): return True
    return ok >= 0.8 * len(toks) and re.search(rf"{PIECE}\s*[-x×]|Castles", par) is not None

def norm_moves(t):
    t = pre(t)
    t = re.sub(r"\b((?:[KQRB]|Kt)-(?:Q|K|QB|KB|QR|KR|QKt|KKt|B|R|Kt))\s?sq\.?", r"\g<1>1", t)
    t = re.sub(r"\b((?:[KQR])-(?:Q|K|QB|KB|QR|KR|QKt|KKt|B|R|Kt))(?=[\s,;.)]|$)(?!\s?\d)", r"\g<1>1", t)
    t = re.sub(r"(?<=[KQRBPt])\s*-\s*-?\s*(?=[KQRBP])", "-", t)        # "P— K4", "R- -R7"
    t = re.sub(r"(?<=[KQRBPt])\s*-\s*(?=[KQRBP]|\d)", "-", t)
    t = re.sub(r"\b([KQRBP]|Kt)\s{2,}(K|Q|KB|QB|KR|QR|B|R|Kt|KKt|QKt)(\d)\b", r"\1-\2\3", t)  # lost dash: "B     K2"
    t = re.sub(r"\((\d{1,3})\)\s*[,.…]+\s*", r"\1. ... ", t)            # "(20) , K-Q" -> "20. ... K-Q"
    t = re.sub(r"\((\d{1,3})\)", r"\1.", t)
    t = re.sub(r"(?<=\d)\s*\.\s*\.\.\.+", ". ...", t)
    t = re.sub(r"\bsq\.", "sq", t)
    t = re.sub(r"\b(K|Q|R|B|Kt|KB|QB|KR|QR|KKt|QKt)\s(\d)\b", r"\1\2", t)
    t = re.sub(r"(?<=[-x])(K|Q|R|B|Kt|KB|QB|KR|QR|KKt|QKt)I\b", r"\g<1>1", t)
    t = re.sub(r"(?<=[-x])(K|Q|R|B|Kt|KB|QB|KR|QR|KKt|QKt)0\b", r"\g<1>8", t)   # Q0 -> ? rare; keep consistent
    t = re.sub(r"\b([KQRBP]|Kt)X([KQRBP]|Kt)", r"\1x\2", t)
    return t

def paragraphs(lines, header_re=None):
    pars = []; cur = []
    for ln in lines:
        s = ln.rstrip()
        if header_re and re.fullmatch(header_re, s.strip(), re.I): continue
        if re.fullmatch(r"\s*\d{1,3}\s*", s) or garbage(s):
            if cur and not s.strip().isdigit(): pars.append(cur); cur = []
            continue
        if not s.strip():
            if cur: pars.append(cur); cur = []
            continue
        cur.append(re.sub(r"[\^■»«©®§¥*]", "", s).strip())
    if cur: pars.append(cur)
    out = []
    for p in pars:
        text = ''
        for l in p:
            if text.endswith('-') and l[:1].islower(): text = text[:-1] + l
            else: text = (text + ' ' + l).strip()
        text = re.sub(r"\s+", " ", text)
        out.append(text)
    # merge consecutive move-ish paragraphs (OCR splits score columns into tiny pieces)
    merged = []
    for t in out:
        if moveish(t) and merged and merged[-1][0] == 'moves': merged[-1][1] += ' ' + t
        else: merged.append(['moves' if moveish(t) else 'p', t])
    res = []
    for k, t in merged:
        t = norm_moves(t)
        t = re.sub(r"(?m)(^|(?<=[\s;]))(\d{1,3})\s+(?=(?:Kt|[KQRBP])[-x]|Castles)", r"\1\2. ", t)
        if k == 'moves': t = re.sub(r"(?<=\w)-\s+-(?=\w)", "-", t); t = re.sub(r"\s+(?=\d+\.\s)", "\n", t).strip()
        res.append((k, t))
    return res

def build(src, start, end, heads, var, out_js, header_re=None, extra_fix=None):
    L = open(src, encoding='utf-8', errors='ignore').read().split('\n')
    L = L[start:end]
    if extra_fix: L = extra_fix(L)
    items = []
    chunks = []; cur_title = None; buf = []
    for i, ln in enumerate(L):
        title = heads(ln, i, L)
        if title:
            keep = isinstance(title, tuple)
            if keep: title = title[0]
            if buf or cur_title: chunks.append((cur_title, buf))
            cur_title = title; buf = [ln] if keep else []; continue
        buf.append(ln)
    chunks.append((cur_title, buf))
    for title, lines in chunks:
        if title: items.append({'t': 'h', 'text': title})
        for k, t in paragraphs(lines, header_re):
            if len(t) < 3: continue
            if k == 'c': items.append({'t': 'c', 'text': t, 'reset': True}); continue
            ml = k == 'moves' or re.match(r"^\d{1,3}\.\s*(?:\.\.\.\s*)?(?:Kt|[KQRBP])[-x]|^\d{1,3}\.\s*Castles", t) is not None
            items.append({'t': 'moves' if k == 'moves' else 'p', 'text': t, 'mainline': ml})
    out, st = linker.link(items)
    linker.write_book(out, var, out_js)
    json.dump(out, open(out_js.replace('.js', '.json').replace('/app/data/', '/'), 'w'))
    return out, st
