"""Fill the {?} notes of skel.py's skeletons with plain, checkable notes, add level-ranged lineplans from
Stockfish's line, and give each lesson an id and a name. Ideas are left as '@idea TODO' to be written by hand.
usage: python3 autonote.py <course> <skeleton file> <id prefix> "<opening name>" [first-last] > /tmp/auto.txt"""
import os, sys, re, json, chess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import coverage, res
cid, skf, pfx, oname = sys.argv[1:5]
rng = sys.argv[5] if len(sys.argv) > 5 else '1-9999'
lo, hi = map(int, rng.split('-'))
cs = json.load(open(coverage.CJ)); c = next(x for x in cs if x['id'] == cid); ME = chess.WHITE if c['side'] == 'w' else chess.BLACK
OPP = 'Black' if ME == chess.WHITE else 'White'
NAME = {1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king'}
VAL = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 100}
used = {l['id'] for x in cs for l in x['lines']}; del cs; import gc; gc.collect()
# every position of the course -> lesson name, for transposition notes
pos = {}
for l in c['lines']:
    b = chess.Board()
    for m in l['moves']:
        b.push_san(m); pos.setdefault(coverage.k4(b), l.get('name') or l['id'])

def sqn(s): return chess.square_name(s)
def pn(b, s):
    p = b.piece_at(s); return f"{sqn(s)}-{NAME[p.piece_type]}" if p.piece_type != chess.KING else 'king'
def lst(xs):
    xs = list(dict.fromkeys(xs))
    return xs[0] if len(xs) == 1 else ', '.join(xs[:-1]) + ' and ' + xs[-1]
def defended(b, s, col): return bool(b.attackers(col, s))
def threats(a, to, col):
    """enemy pieces the piece on `to` now attacks that are worth more, or undefended"""
    me = a.piece_at(to); out = []
    for s in a.attacks(to):
        t = a.piece_at(s)
        if not t or t.color == col or t.piece_type == chess.KING: continue
        if VAL[t.piece_type] > VAL[me.piece_type] or not defended(a, s, not col): out.append(s)
    return sorted(out, key=lambda s: -VAL[a.piece_at(s).piece_type])[:2]
def pins(a, col):
    """enemy pieces pinned to their king or queen by a piece of col"""
    out = []
    for s, p in a.piece_map().items():
        if p.color == col or p.piece_type in (chess.KING,): continue
        for tgt_t in (chess.KING, chess.QUEEN):
            for t in a.pieces(tgt_t, not col):
                if t == s or not chess.SquareSet(chess.between(t, s)).isdisjoint(chess.SquareSet(a.occupied)): continue
                if not chess.ray(t, s): continue
                df = (chess.square_file(s) > chess.square_file(t)) - (chess.square_file(s) < chess.square_file(t))
                dr = (chess.square_rank(s) > chess.square_rank(t)) - (chess.square_rank(s) < chess.square_rank(t))
                f, r = chess.square_file(s) + df, chess.square_rank(s) + dr
                while 0 <= f < 8 and 0 <= r < 8:
                    x = chess.square(f, r); e = a.piece_at(x)
                    if e:
                        diag = df != 0 and dr != 0
                        if e.color == col and (e.piece_type == chess.QUEEN or (diag and e.piece_type == chess.BISHOP) or (not diag and e.piece_type == chess.ROOK)):
                            # a piece that moves along the same line can simply take the pinner: no pin
                            # a queen lined up against the queen only offers a queen trade: no pin
                            if not (p.piece_type == chess.QUEEN or (diag and p.piece_type == chess.BISHOP) or (not diag and p.piece_type == chess.ROOK)) \
                               and not (tgt_t == chess.QUEEN and e.piece_type == chess.QUEEN):
                                out.append((x, s, tgt_t))
                        break
                    f += df; r += dr
    return out
def note(b, mv, prev, prev_cap=False):
    col = b.turn; mine = col == ME; a = b.copy(); a.push(mv); p = b.piece_at(mv.from_square); nm = NAME[p.piece_type]
    def say(m_txt, o_txt): return m_txt if mine else o_txt
    chk = a.is_check()
    if b.is_castling(mv): return say('Castle.' if not chk else 'Castle with check.', f"{OPP} castles.")
    if b.is_check():
        if b.is_capture(mv):
            withp = '' if p.piece_type == chess.PAWN else f' with the {nm}'
            if prev_cap and prev is not None and prev.to_square == mv.to_square: return say(f'Take back{withp}.', f"{OPP} takes back{withp}.")
            return say('Take the checking piece.', f"{OPP} takes the checking piece.")
        if p.piece_type == chess.KING: return say('The king steps out of check.', f"{OPP}'s king steps out of check.")
        return say('Block the check.', f"{OPP} blocks the check.")
    if b.is_capture(mv):
        ts = mv.to_square; tp = b.piece_at(ts) or chess.Piece(chess.PAWN, not col)
        withp = '' if p.piece_type == chess.PAWN else f' with the {nm}'
        if prev_cap and prev is not None and prev.to_square == ts: t = say(f"Take back{withp}", f"{OPP} takes back{withp}")
        elif tp.piece_type == chess.PAWN: t = say(f"Take the {sqn(ts)}-pawn", f"{OPP} takes your {sqn(ts)}-pawn")
        else: t = say(f"Take the {NAME[tp.piece_type]}", f"{OPP} takes your {NAME[tp.piece_type]}")
        return t + (' with check.' if chk else '.')
    if chk: return say('Check.', f"{OPP} gives check.")
    head = None; third = not mine   # third person verbs after the head?
    was_hit = p.piece_type != chess.PAWN and (any(VAL[b.piece_at(x).piece_type] < VAL[p.piece_type] for x in b.attackers(not col, mv.from_square)) or
        (b.attackers(not col, mv.from_square) and not defended(b, mv.from_square, col)))
    first = p.piece_type in (chess.KNIGHT, chess.BISHOP) and chess.square_rank(mv.from_square) == (0 if col else 7)
    oldpins = {(x[1], x[2]) for x in pins(b, col) if x[0] == mv.from_square}
    newpins = [x for x in pins(a, col) if x[0] == mv.to_square and a.piece_at(x[1]).piece_type != chess.PAWN]
    if was_hit:
        back = (chess.square_rank(mv.to_square) - chess.square_rank(mv.from_square)) * (1 if col else -1) < 0
        head = say(f"The {nm} steps {'back' if back else 'away'}", f"{OPP}'s {nm} steps {'back' if back else 'away'}"); third = True
        if newpins:
            _, ps, pt = newpins[0]
            return head + (' and keeps the pin.' if (ps, pt) in oldpins else f" and pins {'the' if mine else 'your'} {pn(a, ps)} to the {NAME[pt]}.")
    elif newpins:
        _, ps, pt = newpins[0]
        if (ps, pt) in oldpins: return say('Keep the pin.', f"{OPP} keeps the pin.")
        return say(f"Pin the {pn(a, ps)} to the {NAME[pt]}.", f"{OPP} pins your {pn(a, ps)} to the {NAME[pt]}.")
    elif first:
        head = say(f"Develop the {nm}", f"{OPP} develops the {nm}")
    v_hit = 'hits' if third else 'hit'; v_pro = 'protects' if third else 'protect'
    # what the piece now attacks
    tail = []
    trade = None; hits = []
    for s in a.attacks(mv.to_square):
        t = a.piece_at(s)
        if not t or t.color == col or t.piece_type == chess.KING: continue
        if t.piece_type == p.piece_type and p.piece_type in (2, 3, 4, 5) and (defended(a, s, not col) or p.piece_type == 5):
            trade = t.piece_type; continue
        if VAL[t.piece_type] > VAL[p.piece_type] or (VAL[t.piece_type] == VAL[p.piece_type] and t.piece_type in (2, 3)) or not defended(a, s, not col):
            hits.append(s)
    hits = sorted(hits, key=lambda s: -VAL[a.piece_at(s).piece_type])[:2]
    if hits:
        tt = lst(['queen' if a.piece_at(s).piece_type == 5 else ('rook' if a.piece_at(s).piece_type == 4 and False else pn(a, s)) for s in hits])
        tail.append(f"{v_hit} {'your ' if not mine else 'the '}{tt}")
    elif trade:
        tail.append(f"{'offers' if third else 'offer'} a {NAME[trade]} trade")
    prot = []
    for s, q in a.piece_map().items():
        if q.color != col or s == mv.to_square or q.piece_type == chess.KING: continue
        if mv.to_square in a.attackers(col, s) and len(a.attackers(col, s)) > len(b.attackers(col, s)):
            if a.attackers(not col, s) or (p.piece_type == chess.PAWN and q.piece_type == chess.PAWN and chess.square_file(s) in (3, 4)):
                prot.append(pn(a, s))
    if prot and len(tail) < 1:
        tail.append(f"{v_pro} the {lst(prot[:2])}")
    if p.piece_type == chess.PAWN and not tail:
        pp = [x for x in a.attacks(mv.to_square) if a.piece_at(x) and a.piece_at(x).color != col and a.piece_at(x).piece_type == chess.PAWN]
        if pp: tail.append(f"{v_hit} {'your ' if not mine else 'the '}{sqn(pp[0])}-pawn")
    if p.piece_type == chess.PAWN:
        # a bishop still at home that this pawn move frees
        for bs in a.pieces(chess.BISHOP, col):
            if chess.square_rank(bs) == (0 if col else 7) and mv.from_square in chess.SquareSet(chess.BB_DIAG_ATTACKS[bs][0]) if False else (chess.square_rank(bs) == (0 if col else 7) and mv.from_square in b.attacks(bs) and b.piece_at(mv.from_square) and chess.square_distance(bs, mv.from_square) == 1):
                tail.append(f"{'opens' if third else 'open'} {'your ' if mine else 'the '}{sqn(bs)}-bishop"); break
    if head is None and tail:
        s0 = tail[0]
        if not mine: s0 = f"{OPP} " + s0.replace('hit ', 'hits ').replace('protect ', 'protects ').replace('open ', 'opens ').replace('offer ', 'offers ') if not third else f"{OPP} " + s0
        head, tail = s0, tail[1:]
    if head is None and p.piece_type == chess.PAWN and b.attackers(not col, mv.from_square) and not defended(b, mv.from_square, col) and not tail:
        head = say(f"The {chess.FILE_NAMES[chess.square_file(mv.from_square)]}-pawn steps out of the attack", f"{OPP}'s {chess.FILE_NAMES[chess.square_file(mv.from_square)]}-pawn steps out of the attack")
    if head is None and p.piece_type == chess.PAWN:
        pp = [x for x in a.attacks(mv.to_square) if a.piece_at(x) and a.piece_at(x).color != col and a.piece_at(x).piece_type == chess.PAWN]
        if pp: head = say(f"Hit the {sqn(pp[0])}-pawn", f"{OPP} hits your {sqn(pp[0])}-pawn")
    if head is None and p.piece_type == chess.PAWN:
        sq = sqn(mv.to_square); fl = chess.square_file(mv.to_square)
        if (col and sq == 'h3') or (not col and sq == 'h6'):
            head = say('Stop Bg5 and Ng5' if not col else 'Stop ...Bg4 and ...Ng4', f"{OPP} stops ...Bg4 and ...Ng4" if col else f"{OPP} stops Bg5 and Ng5")
        elif (col and sq == 'a3') or (not col and sq == 'a6'):
            head = say('Stop Bb5 and Nb5' if not col else 'Stop ...Bb4 and ...Nb4', f"{OPP} stops ...Bb4 and ...Nb4" if col else f"{OPP} stops Bb5 and Nb5")
        elif fl in (2, 3, 4, 5): head = say('Take space in the centre', f"{OPP} takes space in the centre")
        else: head = say('Gain space', f"{OPP} gains space")
    if head is None:
        if p.piece_type == chess.ROOK:
            head = say(f"The rook comes to the {chess.FILE_NAMES[chess.square_file(mv.to_square)]}-file", f"{OPP}'s rook comes to the {chess.FILE_NAMES[chess.square_file(mv.to_square)]}-file")
        else:
            head = say(f"The {nm} comes to {sqn(mv.to_square)}", f"{OPP}'s {nm} comes to {sqn(mv.to_square)}")
    s_ = head + (' and ' + ' and '.join(tail) if tail else '')
    return s_[0].upper() + s_[1:] + '.'
PREF = set() if os.environ.get('NOPREF') else set(c.get('prefer', []))
def steered(b, n=10):
    # the engine's line, but at your turns a move of your system when it is within 35 cp of the best
    bb = b.copy(); out = []
    for _ in range(n):
        if bb.is_game_over(): break
        sf = res.ev(bb, 12, 4 if bb.turn == ME else 1)
        if not sf or not sf[0][1]: break
        mv = chess.Move.from_uci(sf[0][1][0])
        if bb.turn == ME:
            sg = 1 if ME == chess.WHITE else -1
            for sc_, pv in sf:
                if pv and sc_ is not None and sf[0][0] is not None and sg * (sf[0][0] - sc_) <= 35 and bb.san(chess.Move.from_uci(pv[0])).rstrip('+#') in PREF:
                    mv = chess.Move.from_uci(pv[0]); break
        out.append(mv.uci()); bb.push(mv)
    return out
def plans(b):
    sf = res.ev(b, 14, 1)
    if not sf or not sf[0][1]: return None
    if PREF: sf = [(sf[0][0], steered(b))]
    def side_lists(skip):
        bb = b.copy(); w, bl = [], []
        for u in sf[0][1][:10]:
            m = chess.Move.from_uci(u)
            if m not in bb.legal_moves: break
            s = bb.san(m); pc = bb.piece_at(m.from_square)
            # recaptures and piece trades are not plans: keep pawn breaks and quiet moves
            if not (skip and bb.is_capture(m) and pc.piece_type != chess.PAWN):
                (w if bb.turn else bl).append(s if bb.turn else '...' + s)
            bb.push(m)
        return w, bl
    w, bl = side_lists(True)
    if len(w) < 2 or len(bl) < 2:
        w2, bl2 = side_lists(False); w = w if len(w) >= 2 else w2; bl = bl if len(bl) >= 2 else bl2
    if not w or not bl: return None
    return f"w: {lst(w[:3])}. || b: {lst(bl[:3])}."
def autoidea(ours, end, pl):
    """one idea for the lesson from what it shows: a pin, material won, a hit on the queen, a trade, else the plan"""
    v = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9}
    def cnt(bd): return sum(v.get(p.piece_type, 0) * (1 if p.color == ME else -1) for p in bd.piece_map().values())
    # settle pending captures: play the engine line while it is forcing (captures, checks, check evasions)
    q = end.copy(); sf = res.ev(q, 14, 1)
    for u in (sf[0][1] if sf and sf[0][1] else [])[:10]:
        m = chess.Move.from_uci(u)
        if not (q.is_capture(m) or q.is_check() or q.gives_check(m) or m.promotion): break
        q.push(m)
    mat = cnt(q)
    # a material idea only when the engine agrees the material stays: a pawn that is won back is no extra pawn
    mev = (sf[0][0] if sf and sf[0][0] is not None else 0) * (1 if ME == chess.WHITE else -1)
    if mat >= 3 and mev < 200: mat = 1 if mev >= 70 else 0
    elif mat >= 1 and mev < 70: mat = 0
    for san, t in ours:
        if t.startswith('Pin the '):
            return f"@idea The pin | {san} pins the {t[8:].rstrip('.')}: that piece cannot move without losing more."
    if mat >= 5: return "@idea Won material | At the end of this line you are well up in material. Bring your king to safety and trade pieces."
    def d(pt): return len(q.pieces(pt, ME)) - len(q.pieces(pt, not ME))
    pd, nd = d(chess.PAWN), d(chess.KNIGHT) + d(chess.BISHOP)
    if mat >= 1 and nd > 0 and pd < 0 and d(chess.ROOK) == 0 and d(chess.QUEEN) == 0:
        return f"@idea A piece for {'a pawn' if pd == -1 else str(-pd) + ' pawns'} | At the end of this line you have an extra piece and {'Black' if ME == chess.WHITE else 'White'} has {'a pawn' if pd == -1 else str(-pd) + ' pawns'} for it. Finish your development: in the long run the piece counts more.".replace('White has', ('Black' if ME == chess.WHITE else 'White') + ' has')
    if mat >= 3: return "@idea An extra piece | At the end of this line you are a piece up. Bring your king to safety and trade pieces."
    if mat >= 1: return f"@idea An extra pawn | At the end of this line you are {'a pawn' if mat == 1 else str(mat) + ' pawns'} up. Finish your development and keep it."
    for san, t in ours:
        if 'the queen' in t and (t.lower().startswith('hit') or ' hit' in t):
            return f"@idea Gain time | {san} hits the queen and gains time."
    for san, t in ours:
        m = re.search(r'[Oo]ffer a (\w+) trade', t)
        if m: return f"@idea Trade pieces | {san} offers a {m.group(1)} trade, and {'Black' if ME == chess.WHITE else 'White'} has to decide whether to take."
    if pl:
        side = 'w' if ME == chess.WHITE else 'b'
        part = [x for x in pl.split(' || ') if x.startswith(side + ':')]
        if part: return f"@idea The plan | Next come {part[0][3:].strip().rstrip('.')}."
    return '@idea TODO | TODO'
def mvtok(line):
    """'Nf3 {?} [3+ d4: Bxd4 {?}] +MORE' -> (san, [(lvtag, alt, reply)], transposes)"""
    san = line.split(' {')[0].strip()
    alts = re.findall(r'\[(\d\+ )?([^:\]]+): (\S+) \{\?\}\]', line)
    return san, alts, '(transposes)' in line
blocks = re.split(r'\n(?=# )', open(skf).read())
k = 0; out = []
for bl in blocks:
    if not bl.startswith('# ') or bl.startswith('# lines'): continue
    k += 1
    if k < lo or k > hi: continue
    L = [x for x in bl.split('\n') if x.strip()]
    title = L[1].split('?: ')[1]; lvl = int(L[2].split()[1])
    # an empty prefix (course root '-') leaves no prefix line
    if '{' in L[3] or L[3].startswith('^'): pre = []; L.insert(3, '')
    else: pre = L[3].split()
    slug = re.sub(r'[^a-z0-9]+', '-', title.lower().replace('...', '-')).strip('-')
    lid = f"{pfx}-{slug}"; n = 2
    while lid in used: lid = f"{pfx}-{slug}-{n}"; n += 1
    used.add(lid)
    b = chess.Board(); prev = None; pcap = False
    for m in pre: mv = b.parse_san(m); pcap = b.is_capture(mv); prev = mv; b.push(mv)
    body = []; secs = []; cur = lvl; tr = None; ours = []
    for x in L[4:]:
        if x.startswith('^'): secs.append((cur, b.copy())); cur = int(x[1:]); body.append(x); continue
        san, alts, t = mvtok(x)
        mv = b.parse_san(san); txt = note(b, mv, prev, pcap)
        alt_txt = ''
        for tag, am, ar in alts:
            b2 = b.copy(); m1 = b2.parse_san(am); c1 = b2.is_capture(m1); b2.push(m1); m2 = b2.parse_san(ar)
            alt_txt += f" [{tag}{am}: {ar} {{{note(b2, m2, m1, c1)}}}]"
        if b.turn == ME: ours.append((('...' if ME == chess.BLACK else '') + san, txt))
        pcap = b.is_capture(mv); b.push(mv); prev = mv
        if t:
            where = pos.get(coverage.k4(b)); tr = where
            if where: txt = txt[:-1] + f": this is the same position as in the lesson \"{where}\"."
        body.append(f"{san} {{{txt}}}{alt_txt}")
    secs.append((cur, b.copy()))
    out.append(f"\n@line [{lid}] {oname}: {title}\n@level {lvl}\n{' '.join(pre)}")
    out += body
    if tr:
        out.append(f"@idea Same position, other order | This move order reaches a position taught in the lesson \"{tr}\". The plans are the same.")
        continue
    last_pl = None
    for j, (lv, bb) in enumerate(secs):
        top = (secs[j + 1][0] - 1) if j + 1 < len(secs) else 7
        pl = plans(bb); last_pl = pl or last_pl
        if pl: out.append(f"@lineplans {lv}-{top} {pl}" if len(secs) > 1 else f"@lineplans {pl}")
    out.append(autoidea(ours, b, last_pl) if os.environ.get('AUTOIDEA') else '@idea TODO | TODO')
print('\n'.join(out))
if res.eng: res.eng.quit()
