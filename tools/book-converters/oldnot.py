"""Mid-1800s English notation ("Kt. to K. B's 3rd", "R. takes P. (ch.)") -> standard descriptive ("Kt-KB3", "RxP ch")."""
import re
Q = r"['’`]?"
MOVER = re.compile(r"(?<![A-Za-z])((?:(?:K|Q)\.?\s*)?(?:R|B|Kt)\.?\s*P|(?:(?:K|Q)\.?\s*)?(?:R|B|Kt)|K|Q|P)\s?\.?,?\s+(to|takes|take\*|tks\.?)\s+")
SQUARE = re.compile(rf"((?:K|Q)\.?\s*(?:{Q}s\.?\s*)?(?:R|B|Kt)|R|B|Kt|K|Q)\s*{Q}\s*s?\b\.?\s*(sq(?:uare|\.)?|\d)(?:st|nd|rd|th|d)?\.?(?:\s*sq\.?)?")
TARGET = re.compile(r"((?:(?:K|Q)\.?\s*)?(?:(?:R|B|Kt)\.?\s*)?P|(?:(?:K|Q)\.?\s*)?(?:R|B|Kt)|K|Q)\b\.?")

def clean(s): return re.sub(r"[.\s'’`s]", "", s) if s else s

PAWN_STEP = re.compile(r"(?<![A-Za-z])((?:K|Q)\.?\s*(?:(?:R|B|Kt)\.?\s*)?)P\.?\s+(one|two)\b")
def pawn_step(m):
    f = re.sub(r"[.\s]", "", m.group(1)); return f"P-{f}{'3' if m.group(2) == 'one' else '4'}"
def convert(text):
    text = re.sub(r"\b(K|Q)['’]s\.?\s+(?=(?:Kt|B|R|P)\b|Kt\.|B\.|R\.|P\.)", r"\1. ", text)   # "K's Kt." = "K. Kt."
    text = PAWN_STEP.sub(pawn_step, text)
    text = re.sub(r"take\*|takes\*", "takes", text)
    text = re.sub(r"\?s\b", "'s", text).replace("£>.", "P.").replace("K'ssq", "K's sq").replace("It's", "K's")
    text = text.replace("Q,.", "Q.").replace("K,.", "K.").replace("K. II.", "K. R.").replace("Q. II.", "Q. R.")
    text = re.sub(r"\b(\d)(?:rd|rcl|nd)\b", r"\1rd", text); text = re.sub(r"\bSrd\b", "3rd", text); text = re.sub(r"\b(?:6th|Gth)\b", "6th", text)
    text = re.sub(r"\b[ae]q\.", "sq.", text); text = re.sub(r"\((?:eh|cb|oh)\.?\)", "(ch.)", text)
    text = re.sub(r"\bKt\s*,", "Kt.", text); text = re.sub(r"(?<=\s)B\s*,(?=\s+(?:to|takes))", "B.", text)
    out = []; pos = 0
    for m in MOVER.finditer(text):
        if m.start() < pos: continue
        mover = re.sub(r"[.\s]", "", m.group(1)); verb = m.group(2)
        rest = text[m.end():]
        if verb.startswith('to'):
            hm = re.match(r"(?:his|her|its)\s+(sq(?:uare|\.)?|\d)(?:st|nd|rd|th|d)?\.?", rest)
            if hm:
                fileword = mover[:-1] if mover.endswith('P') and len(mover) > 1 else ('K' if mover == 'K' else 'Q' if mover == 'Q' else mover)
                rk = '1' if hm.group(1).startswith('sq') else hm.group(1)
                mv = f"{mover}-{fileword}{rk}"; end = m.end() + hm.end()
                ch = re.match(r"\s*\(?\s*(ch|check)\.?\s*[)y]?", text[end:])
                if ch: mv += " ch"; end += ch.end()
                out.append(text[pos:m.start()]); out.append(mv); pos = end; continue
            sm = SQUARE.match(rest)
            if not sm: continue
            sq = re.sub(r"[.\s'’`]|(?<=[KQRBt])s(?=$|[RBK])", "", sm.group(1))
            sq = sq.replace("Ks", "K").replace("Qs", "Q")
            rk = '1' if sm.group(2).startswith('sq') else sm.group(2)
            mv = f"{mover}-{sq}{rk}"; end = m.end() + sm.end()
        else:
            tm = TARGET.match(rest)
            if not tm: continue
            mv = f"{mover}x{re.sub(r'[.\s]', '', tm.group(1))}"; end = m.end() + tm.end()
        ch = re.match(r"\.?\s*\(?\s*(ch|check)\.?\s*[)y]?", text[end:])
        if ch: mv += " ch"; end += ch.end()
        out.append(text[pos:m.start()]); out.append(mv); pos = end
    out.append(text[pos:])
    t = ''.join(out)
    t = re.sub(r"\bCastles on (?:the )?Q(?:ueen)?'?s?\.?'?s? side\.?", "O-O-O", t)
    t = re.sub(r"\bCastles on (?:the )?K(?:ing)?'?s?\.?'?s? side\.?", "O-O", t)
    t = re.sub(r"\s*in passing\.?", " e.p.", t)
    t = re.sub(r"\bCastles\s*\(\s*ch\.?\s*\)", "Castles ch", t)
    t = re.sub(r"(?m)^(\d{1,3})\.\s*(.+?)\s+\1\.\s+(.+)$", r"\1. \2 \3", t)   # "64. R-B4 ch 64. K-Kt5"
    t = re.sub(r"(?<![\w.])(\d{1,3})\.\s*(.+?)\s{2,}\1\.\s+", r"\1. \2 ", t)
    return t

if __name__ == '__main__':
    for s in ["64. R. to B's 4th (ch.) 64. K. to Kt's 5th.", "1. P. to K's 4th. 1. P. to K's 4th.", "2. K. Kt. to B's 3rd. 2. Q. Kt. to B's 3rd.",
              "63. R. takes P. 63. K. takes R.", "60. P. to Q's 5th. 60. P. to K. B s 5th.", "73. P. to K. B's 5th. 73. R. to K. R's 8th.",
              "63. K. to K's sq. 63. Kt. to Kt's 6th.", "67. K. to Rs sq.", "5. Castles. 5. Kt. takes K. P.", "12. Q. takes Q. Kt. P. (ch.)"]:
        print(s, '->', convert(s))
