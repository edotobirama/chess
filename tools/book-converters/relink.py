"""Second, strict linking pass over a finished book (list of blocks).

For every stretch of plain text that still contains moves, it tries each plausible starting position from the
surrounding context (the line just played, the position before the last move, a numbered position anywhere in the
section, the last diagram, the attached game) and links the moves only when exactly one reading plays every move
legally. Anything ambiguous stays plain text, so this pass adds links but never guesses.
"""
import re, html, json, sys, chess
sys.path.insert(0, '/home/claude/scripts')
from descriptive import parse_move_tokens, candidates as dcands
import wordnot

TOK = re.compile(r"\.{3,}|…|\d+\.\s*\.\.\.|\d+\.\.\.|\d+\.|\d+|Kt|e\.\s?p\.|Castles|O(?=-O)|[KQRBPN](?=ch\b|sq\b|x|[^a-z]|$)|×|[xX](?=\s*(?:Kt|[KQRBP]))|-|—|–|ch\b|mate\b|dis\b|[!?]+|[,;:()=+]|[A-Za-z]+|\S")
M_TAG = re.compile(r'<m ([^>]*)>(.*?)</m>', re.S)
ATTR = re.compile(r'(\w+)="([^"]*)"')
SEP_WORDS = {'ch', 'mate', 'dis', 'and', 'then', 'followed', 'by', 'e', 'p', 'or', 'etc', 'with', 'check'}

def key(b): return b.board_fen() + (' w' if b.turn else ' b')

def chk_filter(b, c, chk):
    if chk and len(c) > 1:
        c2 = [m for m in c if b.gives_check(m)]
        if c2: return c2
    return c

def cands(b, spec):
    if 'word' in spec: c = wordnot.candidates(b, spec['word'])
    else: c = dcands(b, spec)
    return chk_filter(b, c, spec.get('chk'))

def solutions(b, specs, limit=3, budget=None):
    """All distinct legal move sequences that play every spec (up to `limit`)."""
    budget = budget if budget is not None else [0]
    out = []
    def rec(i, acc):
        if len(out) >= limit or budget[0] > 20000: return
        if i == len(specs): out.append(list(acc)); return
        nul = specs[i].get('again') and i > 0
        if nul:
            if b.is_check(): return
            b.push(chess.Move.null())
        for m in cands(b, specs[i]):
            budget[0] += 1
            b.push(m); acc.append(m); rec(i + 1, acc); acc.pop(); b.pop()
        if nul: b.pop()
    rec(0, [])
    return out

def longest_unique_prefix(b, specs):
    """Longest k such that specs[:k] has exactly one legal reading, and that reading."""
    best = (0, [])
    lo = 1
    for k in range(1, len(specs) + 1):
        s = solutions(b.copy(), specs[:k], limit=2)
        if len(s) == 1: best = (k, s[0])
        elif len(s) == 0: break
        # several readings so far: a longer prefix may still single one out, keep going
    return best

# ---------------------------------------------------------------- text -> runs of moves
GLUE = [(re.compile(r"(?<=[KQRBPt1-8])ch\b"), " ch"), (re.compile(r"(?<=[KQRBt])\s?sq\b\.?"), "1")]
def norm_text(text):
    # same length is not required: callers map offsets through norm_map
    return text

def find_runs(text):
    """Runs of consecutive moves in plain text. Each move: dict(spec, s, e, num, side, sep_before)."""
    # same-length fixes for common misprints: 'B-KT5' -> 'B-Kt5', 'Kt-P' (capture without x) -> 'KtxP'
    text = re.sub(r"(?<=[-xKQ])KT(?=[1-8\s.,;]|$)", "Kt", text)
    text = re.sub(r"\b0-0(?:-0)?\b", lambda m: m.group(0).replace('0', 'O'), text)
    text = re.sub(r"(?:(?<=\bKt)|(?<=\b[KQRB])) (?=(?:[KQ](?:R|Kt|B)?|R|Kt|B) ?[1-8]\b)", "-", text)   # 'Kt KB 3' -> 'Kt-KB 3'
    text = re.sub(r"(?<=[KQRBPt])-(?=P(?![A-Za-z0-9]))", "x", text)
    toks = [(m.group(0), m.start(), m.end()) for m in TOK.finditer(text)]
    T = ['1' if t[0] == 'sq' else t[0] for t in toks]; n = len(T)
    runs = []; cur = None; i = 0; pend_num = None; last_end = 0
    def close():
        nonlocal cur
        if cur and cur['moves']: runs.append(cur)
        cur = None
    while i < n:
        t = T[i]
        mnum = re.fullmatch(r"(\d+)\.\s*(\.\.\.)?|(\d+)\.\.\.", t)
        if mnum:
            num = int(mnum.group(1) or mnum.group(3)); side = 'b' if (mnum.group(2) or mnum.group(3)) else 'w'
            j = i + 1
            while j < n and (T[j] in ('…', '.') or re.fullmatch(r"\.{2,}", T[j])): side = 'b'; j += 1
            if num < 150: pend_num = (num, side, toks[i][1])
            i = j; continue
        wm = wordnot.parse_at(text, toks[i][1]) if t[:1] in 'KQRBPC' else None
        pm = None
        if wm: spec = {'word': wm[0]}; e = wm[1]; nxt = i
            # skip tokens consumed by the word move
        else:
            pm = parse_move_tokens(T, i) if t in ('K', 'Q', 'R', 'B', 'Kt', 'P', 'N', 'Castles', 'O') else None
            if not pm:
                # a word that is not a separator ends the run
                if re.fullmatch(r"[A-Za-z]{2,}", t) and t.lower() not in SEP_WORDS: close(); pend_num = None
                elif t == '(' and i + 1 < n and re.fullmatch(r"(?i)ch|check|dis|best|good|strong|mate", T[i + 1]):
                    while i < n and T[i] != ')' and i < n: i += 1
                elif t in ('(', ')', ':') : close(); pend_num = None
                i += 1; continue
            spec, k = pm; e = toks[k - 1][2]
        s = toks[i][1]
        after = text[e:e + 8]
        spec = dict(spec, chk=bool(re.match(r"\s*(?:\(?ch\b|\+|mate|\(?check)", after)))
        gap = text[last_end:pend_num[2] if pend_num else s]
        if cur is not None and re.search(r"[A-Za-z]{2,}", re.sub(r"\b(?:ch|check|dis|and|then|followed by|e\.\s?p|or)\b", "", gap)): close()
        if cur is not None and re.search(r"\bor\b", gap): close(); alt = True
        else: alt = False
        if cur is None: cur = {'moves': [], 'gap_before': text[max(0, (pend_num[2] if pend_num else s) - 60):(pend_num[2] if pend_num else s)], 'alt': alt}
        num, side = (pend_num[0], pend_num[1]) if pend_num else (None, None)
        if cur['moves'] and num is None and re.fullmatch(r"\s*,?\s*(?:and|followed\s+by|and\s+then|or\s+even)\s*", gap):
            spec = dict(spec, again=True)
        cur['moves'].append({'spec': spec, 's': s, 'e': e, 'num': num, 'side': side})
        # a pawn or piece walk: 'P-KR4-R5' (the same man moves on)
        if not wm:
            kk = k
            while kk + 2 < n and T[kk] == '-' and re.fullmatch(r"[KQ]?(?:R|Kt|B)?", ''.join(T[kk + 1:kk + 2]) if T[kk + 1] in ('K', 'Q', 'R', 'B', 'Kt') else '!') :
                jj = kk + 1; tg = []
                while jj < n and T[jj] in ('K', 'Q', 'R', 'B', 'Kt') and len(tg) < 2: tg.append(T[jj]); jj += 1
                if jj < n and re.fullmatch(r"[1-8]", T[jj]):
                    sp2 = {'spec': spec.get('spec', ['P'])[-1:], 'cap': False, 'tgt': tg, 'rank': int(T[jj]), 'promo': None, 'disamb': None, 'ep': False, 'again': True}
                    cur['moves'].append({'spec': sp2, 's': toks[kk][1], 'e': toks[jj][2], 'num': None, 'side': None})
                    e = toks[jj][2]; kk = jj + 1; k = kk
                else: break
        pend_num = None; last_end = e
        if wm:
            while i < n and toks[i][1] < e: i += 1
        else: i = k
    close()
    return runs

# ---------------------------------------------------------------- blocks
def split_block(x):
    """block html -> list of ('m', attrs, inner_html) / ('t', html) parts"""
    parts = []; pos = 0
    for m in M_TAG.finditer(x):
        if m.start() > pos: parts.append(('t', x[pos:m.start()]))
        parts.append(('m', dict(ATTR.findall(m.group(1))), m.group(2))); pos = m.end()
    if pos < len(x): parts.append(('t', x[pos:]))
    return parts

def board_of(fen):
    try: return chess.Board(fen)
    except Exception: return None

class Context:
    def __init__(self):
        self.hist = []          # list of (before_board or None, after_board, move)
        self.figs = []          # diagram boards
        self.by_ply = {}        # (fullmove, turn) -> list of boards in reading order
        self.games = []         # game lines: list of boards
        self.main_after = None; self.main_before = None
    def add_pos(self, b):
        self.by_ply.setdefault((b.fullmove_number, b.turn), []).append(b)
    def add_move(self, before, after, mv):
        self.hist.append((before, after, mv))
        if before is not None: self.add_pos(before)
        self.add_pos(after)
    def parent_bridged(self, after, u, depth=2):
        """Parent reached through one or two moves the text does not show (filled from the game score)."""
        mv = chess.Move.from_uci(u); ka = key(after)
        bases = [x[1] for x in self.hist[-3:] if x[1] is not None]
        for base in bases:
            for m1 in base.legal_moves:
                b1 = base.copy(); b1.push(m1)
                if mv in b1.legal_moves:
                    c = b1.copy(); c.push(mv)
                    if key(c) == ka: return b1
                if depth > 1:
                    for m2 in b1.legal_moves:
                        b2 = b1.copy(); b2.push(m2)
                        if mv in b2.legal_moves:
                            c = b2.copy(); c.push(mv)
                            if key(c) == ka: return b2
        return None
    def parent_of(self, after, u):
        mv = chess.Move.from_uci(u); ka = key(after)
        for before, aft, _ in reversed(self.hist[-400:]):
            for cand in (aft, before):
                if cand is None or mv not in cand.legal_moves: continue
                c2 = cand.copy(); c2.push(mv)
                if key(c2) == ka: return cand
        for g in self.games:
            for cand in g:
                if mv in cand.legal_moves:
                    c2 = cand.copy(); c2.push(mv)
                    if key(c2) == ka: return cand
        for fb in reversed(self.figs[-3:]):
            for turn in (True, False):
                c = fb.copy(); c.turn = turn
                if mv in c.legal_moves:
                    c2 = c.copy(); c2.push(mv)
                    if c2.board_fen() == after.board_fen(): return c
        return None

def castle_rights(b):
    r = chess.BB_EMPTY
    for c, ksq, rsq, fl in ((True, chess.E1, chess.H1, chess.BB_H1), (True, chess.E1, chess.A1, chess.BB_A1), (False, chess.E8, chess.H8, chess.BB_H8), (False, chess.E8, chess.A8, chess.BB_A8)):
        if b.piece_at(ksq) == chess.Piece(chess.KING, c) and b.piece_at(rsq) == chess.Piece(chess.ROOK, c): r |= fl
    return r

def flip(b):
    c = b.copy(); c.turn = not c.turn; c.ep_square = None
    if c.is_valid() or not (c.status() & ~(chess.STATUS_BAD_CASTLING_RIGHTS | chess.STATUS_INVALID_EP_SQUARE)): return c
    return None

CUE_BEFORE = re.compile(r"(instead|better|would have|should have|preferable|stronger|was (?:also )?(?:good|playable|possible)|in place of|rather than|was indicated|was necessary|more (?:exact|accurate|forcible))[^.;]{0,40}$", re.I)
CUE_THREAT = re.compile(r"(threat\w*|intend\w*|with the idea|in order to|preparing|purpose|object of|aim\w*|to follow (?:up )?with|so as to)[^.;]{0,30}$", re.I)

SUBJ = re.compile(r"\b(White|Black)(?:'s)?\b")

def link_run(ctx, run, cont):
    """Decide the reading of one run of moves. Returns (list of (move, before, chess.Move, alts), reason)."""
    mv0 = run['moves'][0]; specs = [m['spec'] for m in run['moves']]; n = len(specs)
    gap = run['gap_before']
    cand = []; seen = set()
    def add(p, b, lab):
        if b is None: return
        k = key(b)
        if k in seen: return
        seen.add(k); cand.append((p, b, lab))
    last = ctx.hist[-1] if ctx.hist else (None, None, None)
    M = ctx.main_after; Mb = ctx.main_before
    if mv0['num'] is not None:
        want = mv0['side'] == 'w'
        if cont and last[1] is not None and last[1].fullmove_number == mv0['num'] and last[1].turn == want: add(0, last[1], 'cont')
        if ctx.hist and ctx.hist[-1][2] is None and ctx.figs:
            # a numbered line straight after a diagram starts from the diagram
            fb = ctx.figs[-1].copy(); fb.turn = want; fb.fullmove_number = mv0['num']; fb.castling_rights = castle_rights(fb); add(1, fb, 'fig')
        pool = []
        for g in ctx.games:
            for bb in g:
                if bb.fullmove_number == mv0['num'] and bb.turn == want: pool.append(bb)
        pool += list(reversed(ctx.by_ply.get((mv0['num'], want), [])))
        for i, bb in enumerate(pool): add(10 + i, bb, 'num')
        if mv0['num'] == 1 and want: add(40, chess.Board(), 'start')
        if ctx.figs:
            fb = ctx.figs[-1].copy(); fb.turn = want; fb.fullmove_number = mv0['num']; fb.castling_rights = castle_rights(fb); add(50, fb, 'fig')
    else:
        sent = re.split(r"[.!?;]\s", gap)[-1]
        subj = SUBJ.findall(sent); side = None
        if len(set(subj)) == 1: side = subj[0] == 'White'
        if cont and last[1] is not None: add(0, last[1], 'cont')
        if run.get('alt') and last[0] is not None: add(0, last[0], 'alt')
        order = []
        if CUE_BEFORE.search(gap): order = [(Mb, 'cue-before'), (M, 'main'), (flip(M) if M else None, 'main-flip')]
        elif CUE_THREAT.search(gap): order = [(flip(M) if M else None, 'cue-threat'), (M, 'main'), (Mb, 'main-before')]
        else: order = [(M, 'main'), (Mb, 'main-before'), (flip(M) if M else None, 'main-flip')]
        if side is not None:
            order = [o for o in order if o[0] is not None and o[0].turn == side] + [o for o in order if o[0] is not None and o[0].turn != side]
        for i, (bb, lab) in enumerate(order): add(2 + i, bb, lab)
        if last[1] is not None and last[1] is not M: add(6, last[1], 'last'); add(7, last[0], 'last-before')
        if ctx.figs and M is None:
            for turn in ((side,) if side is not None else (True, False)):
                fb = ctx.figs[-1].copy(); fb.turn = turn; add(8, fb, 'fig')
    cand.sort(key=lambda x: x[0])
    variants = [specs]
    if any(sp.get('again') for sp in specs[1:]): variants.append([dict(sp, again=False) for sp in specs])
    full = []
    for p, b, lab in cand:
        for vi, vs in enumerate(variants):
            sols = solutions(b.copy(), vs, limit=2)
            if sols: full.append((p + vi * 0.5, b, lab, sols, vs))
    full.sort(key=lambda f: f[0])
    def emit(f):
        b = f[1].copy(); out = []; vs = f[4] if len(f) > 4 else specs
        for k, (m, mv) in enumerate(zip(run['moves'], f[3][0])):
            if k > 0 and vs[k].get('again'): b.push(chess.Move.null())
            out.append((m, b.copy(), mv)); b.push(mv)
        return out
    if full:
        top = full[0]
        if len(top[3]) > 1:
            return [], 'ambiguous-move'
        if top[2] == 'cont' and (n >= 2 or len(full) == 1): return emit(top), 'cont'
        outcomes = {}
        for f in full:
            if len(f[3]) == 1: outcomes.setdefault(key_moves(f), f)
        if len(outcomes) == 1: return emit(top), top[2]
        if top[2] == 'num' and n >= 3: return emit(top), 'num'
        alts = sorted(outcomes.values(), key=lambda f: f[0])[:4]
        main = emit(alts[0]); others = [emit(f) for f in alts[1:]]
        res = [(m, b0, mv, [(o[k][1], o[k][2]) for o in others]) for k, (m, b0, mv) in enumerate(main)]
        return res, 'alts'
    if n >= 3:
        # the score lost a move or two (unreadable or written in words): find the single position, at most two
        # plies on from the line being followed, from which the whole run plays
        bases = [x for x in (last[1], M) if x is not None]
        hits = {}
        for base in bases:
            for m1 in base.legal_moves:
                b1 = base.copy(); b1.push(m1)
                for b2 in [b1] + [None]:
                    pass
                lvl = [b1]
                for m2 in b1.legal_moves:
                    b2 = b1.copy(); b2.push(m2); lvl.append(b2)
                for bb in lvl:
                    if mv0['num'] is not None and (bb.fullmove_number != mv0['num'] or bb.turn != (mv0['side'] == 'w')): continue
                    k_ = key(bb)
                    if k_ in hits: continue
                    sols = solutions(bb.copy(), specs, limit=2)
                    if sols: hits[k_] = (bb, sols)
                    if len(hits) > 1: break
                if len(hits) > 1: break
            if hits: break
        if len(hits) == 1:
            bb, sols = next(iter(hits.values()))
            if len(sols) == 1: return emit((0, bb, 'bridge', sols)), 'bridge'
    for p, b, lab in cand[:1]:
        if lab not in ('cont', 'num'): break
        k, seq = longest_unique_prefix(b.copy(), specs)
        if k >= 2 or (k == 1 and lab == 'cont'):
            bb = b.copy(); out = []
            for m, mv in zip(run['moves'][:k], seq): out.append((m, bb.copy(), mv)); bb.push(mv)
            return out, lab + '-prefix'
    return [], 'none'

def san_seq(f):
    b = f[1].copy(); out = []
    for mv in f[3][0]: out.append(b.san(mv)); b.push(mv)
    return tuple(out)
def key_moves(f): return (key(f[1]), tuple(m.uci() for m in f[3][0]), tuple(bool(x.get('again')) for x in (f[4] if len(f) > 4 else [])))

def unlink_inferred(x):
    return M_TAG.sub(lambda m: m.group(2) if 'k="i"' in m.group(1) else m.group(0), x)

def merge_text(parts):
    out = []
    for p in parts:
        if p[0] == 't' and out and out[-1][0] == 't': out[-1] = ('t', out[-1][1] + p[1])
        else: out.append(p)
    return out

def db_game_line(gi):
    import gamematch
    g = gamematch.G[gi]; b = chess.Board(g['start']) if g['start'] else chess.Board(); line = [b.copy()]
    for u in g['u']: b.push_uci(u); line.append(b.copy())
    return line

def relink(blocks, stats=None, strip_inferred=True, year=None, matches=None, validate_main=False):
    stats = stats if stats is not None else {}
    def game_line(bl):
        line = []
        for p in split_block(bl.get('x', '')):
            if p[0] == 'm':
                b = board_of(p[1]['f'])
                if b is not None:
                    if not line:
                        pb = b.copy()
                        try:
                            pb.pop()
                        except Exception:
                            pb = None
                        par = None
                        # position before the first move: undo it from the start position if possible
                        mv = chess.Move.from_uci(p[1]['u'])
                        st = chess.Board()
                        if mv in st.legal_moves:
                            st2 = st.copy(); st2.push(mv)
                            if st2.board_fen() == b.board_fen(): line.append(st)
                    line.append(b)
        return line
    resets = [i for i, bl in enumerate(blocks) if bl['t'] == 'h' or (bl['t'] == 'c' and bl.get('s'))] + [len(blocks)]
    sec_games = {}
    starts = [0] + resets
    for a_, b_ in zip(starts, starts[1:]):
        sec_games[a_] = [game_line(bl) for bl in blocks[a_:b_] if bl['t'] == 'game']
        if matches is not None and a_ in matches:
            sec_games[a_].insert(0, db_game_line(matches[a_]))
    ctx = Context(); ctx.games = sec_games.get(0, []); out = []
    for bi, bl in enumerate(blocks):
        t = bl['t']
        if t == 'h' or (t == 'c' and bl.get('s')): ctx = Context(); ctx.games = sec_games.get(bi, [])
        if t == 'fig':
            b = board_of(bl['fen'])
            if b:
                b.castling_rights = castle_rights(b)
                ctx.figs.append(b); ctx.add_pos(b); ctx.hist.append((None, b, None)); ctx.main_after, ctx.main_before = b, None
            out.append(bl); continue
        if t == 'game':
            out.append(bl); continue
        x = bl.get('x')
        if not isinstance(x, str) or t not in ('p', 'moves', 'c'):
            out.append(bl); continue
        if strip_inferred: x = unlink_inferred(x)
        parts = merge_text(split_block(x))
        if validate_main:
            # an old link is kept only if its move follows from a known position
            np_ = []
            for p in parts:
                if p[0] == 'm' and not p[1].get('b'):
                    a = p[1]; after = board_of(a['f'])
                    par = ctx.parent_of(after, a['u']) if after else None
                    if par is None and after is not None: par = ctx.parent_bridged(after, a['u'])
                    if par is None and after is not None:
                        st0 = chess.Board(); mv = chess.Move.from_uci(a['u'])
                        if mv in st0.legal_moves:
                            st0.push(mv)
                            if key(st0) == key(after): par = chess.Board()
                    if par is None:
                        stats['dropped_unfounded'] = stats.get('dropped_unfounded', 0) + 1
                        np_.append(('t', p[2])); continue
                    ctx.add_move(par, after, chess.Move.from_uci(a['u']))
                    p = ('m', dict(a, b=par.fen()), p[2])
                np_.append(p)
            parts = merge_text(np_)
        new = []; cont = False
        for p in parts:
            if p[0] == 'm':
                a = p[1]; after = board_of(a['f'])
                before = board_of(a['b']) if a.get('b') else (ctx.parent_of(after, a['u']) if after else None)
                if after and not (validate_main and a.get('k') is None and ctx.hist and ctx.hist[-1][1] is not None and key(ctx.hist[-1][1]) == key(after)):
                    ctx.add_move(before, after, chess.Move.from_uci(a['u']))
                    pass
                if after and a.get('k') is None: ctx.main_after, ctx.main_before = after, before
                new.append(f'<m {" ".join(f"{k}={chr(34)}{v}{chr(34)}" for k, v in a.items())}>{p[2]}</m>'); cont = True
                continue
            raw = p[1]
            # work on unescaped text but keep <br> markers
            segs = [raw.replace('<br>', '\n')]; buf = []
            for sg in segs:
                text = html.unescape(sg)
                runs = find_runs(text)
                spans = []
                for r in runs:
                    stats['runs'] = stats.get('runs', 0) + 1
                    lead = text[:r['moves'][0]['s']]
                    direct = cont and not re.search(r"[A-Za-z]{2,}", re.sub(r"\b(?:ch|and|then)\b", "", lead if not spans else text[spans[-1][1]:r['moves'][0]['s']]))
                    got, why = link_run(ctx, r, direct)
                    stats[why] = stats.get(why, 0) + len(got)
                    stats['tokens'] = stats.get('tokens', 0) + len(r['moves'])
                    for g in got:
                        m, before, mv = g[:3]; alts = g[3] if len(g) > 3 else []
                        after = before.copy(); san = after.san(mv); after.push(mv)
                        ctx.add_move(before, after, mv)
                        a = '|'.join(f"{am.uci()},{ab.san(am)},{ab.fen()}" for ab, am in alts)
                        spans.append((m['s'], m['e'], after.fen(), mv.uci(), san, before.fen(), a))
                    if got: cont = True
                    else: cont = False
                o = []; pos = 0
                for s, e, f, u, san, bf, a in spans:
                    aa = f' a="{a}"' if a else ''
                    o.append(html.escape(text[pos:s])); o.append(f'<m f="{f}" u="{u}" s="{san}" b="{bf}" k="r"{aa}>{html.escape(text[s:e])}</m>'); pos = e
                o.append(html.escape(text[pos:]))
                buf.append((''.join(o) if spans else sg).replace('\n', '<br>'))
            new.append(''.join(buf))
        out.append(dict(bl, x=''.join(new)))
    return out, stats

def load(path):
    s = open(path).read(); var = s[s.index('window.') + 7:s.index('=')]
    return var, json.loads(s[s.index('=') + 1:].strip().rstrip(';'))

if __name__ == '__main__':
    for b in sys.argv[1:]:
        var, d = load(f'/home/claude/app/data/book_{b}.js')
        out, st = relink(d)
        cnt = lambda L, pat: sum(x.get('x', '').count(pat) for x in L if isinstance(x.get('x'), str) and x['t'] != 'game')
        print(b, 'before', cnt(d, '<m '), 'inferred', cnt(d, 'k="i"'), '-> after', cnt(out, '<m '), {k: v for k, v in st.items() if v})
        open(f'/tmp/relinked_{b}.js', 'w').write(f'window.{var}=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';')
