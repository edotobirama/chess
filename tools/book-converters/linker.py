"""Generic book linker: turns a list of text items (headings, paragraphs, move lists, diagrams) into the app's
interactive book blocks, where every move in the text becomes <m f=FEN u=UCI s=SAN>original text</m>.
Notation is pluggable: NOTATION['find_runs'](text) -> runs, NOTATION['candidates'](board, spec) -> legal moves."""
import re, html, json, chess, sys
sys.path.insert(0, '/home/claude/scripts')

NOTATION = {}

def ply_index(num, side): return (num - 1) * 2 + (0 if side == 'w' else 1)
def pidx(b): return ply_index(b.fullmove_number, 'w' if b.turn else 'b')

ORACLE = {}
def okey(b): return b.board_fen() + (' w' if b.turn else ' b')
def cands(b, spec):
    c = NOTATION['candidates'](b, spec)
    if ORACLE and c:
        u = ORACLE.get(okey(b))
        if u:
            mv = chess.Move.from_uci(u)
            if mv in c: return [mv]
    return c

def dfs_full(b, specs, i, budget):
    if i >= len(specs): return []
    c = cands(b, specs[i])
    best = []
    for m in c:
        budget[0] += 1
        if budget[0] > 6000: break
        b.push(m); rest = dfs_full(b, specs, i + 1, budget); b.pop()
        if len(rest) + 1 > len(best): best = [m] + rest
        if len(best) == len(specs) - i: break
    return best

def play_run(board, run):
    seq = dfs_full(board.copy(), [m[0] for m in run['moves']], 0, [0])
    b = board.copy(); out = []
    for m, (spec, s, e) in zip(seq, run['moves']):
        san = b.san(m); b.push(m); out.append((b.fen(), m.uci(), san, s, e))
    return out, b

class Main:
    def __init__(self, base):
        self.base = base.copy(); self.flat = []; self.moves = []; self.p0 = pidx(base)
    def end_ply(self): return self.p0 + len(self.moves)
    def board_at(self, p):
        k = p - self.p0
        if k < 0 or k > len(self.moves): return None
        b = self.base.copy()
        for m in self.moves[:k]: b.push(m)
        return b
    def board(self): return self.board_at(self.end_ply())
    def append(self, run):
        n0 = len(self.flat)
        for i, mv in enumerate(run['moves']): self.flat.append((mv[0], run, i))
        # only re-solve the new tail from the current end position (old moves are fixed)
        b = self.board_at(self.p0 + len(self.moves))
        tail = dfs_full(b.copy(), [f[0] for f in self.flat[n0:]], 0, [0])
        self.moves = self.moves[:n0] + tail
        self.flat = self.flat[:n0 + len(tail)]
        b2 = b.copy(); run['res'] = run.get('res') or []
        for (spec, r, i), m in zip(self.flat[n0:], tail):
            san = b2.san(m); b2.push(m); s, e = r['moves'][i][1], r['moves'][i][2]
            r['res'].append((b2.fen(), m.uci(), san, s, e))
        return len(tail)

def bridge(main, gap, run):
    """OCR lost `gap` plies: find filler moves after which the whole run plays legally."""
    b = main.board(); need = len(run['moves'])
    if ORACLE:
        bb = b.copy(); fill = []
        for _ in range(gap):
            u = ORACLE.get(okey(bb))
            if not u: fill = None; break
            fill.append(chess.Move.from_uci(u)); bb.push(fill[-1])
        if fill:
            for m in fill: main.moves.append(m); main.flat.append((None, None, 0))
            return True
    if need < 2 and gap > 1: return False
    def ok(bb):
        seq = dfs_full(bb.copy(), [m[0] for m in run['moves']], 0, [0]); return len(seq) == need
    found = []
    for m1 in b.legal_moves:
        b.push(m1)
        if gap == 1:
            if ok(b): found.append([m1])
            if len(found) > 1: b.pop(); break
        else:
            for m2 in b.legal_moves:
                b.push(m2)
                if ok(b): found.append([m1, m2])
                b.pop()
                if len(found) > 1: break
        b.pop()
        if len(found) > 1: break
    if len(found) != 1: return False
    for m in found[0]: main.moves.append(m); main.flat.append((None, None, 0))
    return True

def variants(fen, alts, limit=160):
    """Boards that differ from a recognised diagram in its uncertain squares (and K/Q swaps), closest first."""
    base = chess.Board(fen); out = []
    def put(b, sq, sym):
        b.remove_piece_at(sq)
        if sym != '.': b.set_piece_at(sq, chess.Piece.from_symbol(sym))
    singles = [(chess.parse_square(sq), sym) for sq, opts in (alts or {}).items() for sym in opts]
    for color in (True, False):
        ks = list(base.pieces(chess.KING, color)); qs = list(base.pieces(chess.QUEEN, color))
        if len(ks) == 1 and qs:
            for q in qs:
                b = base.copy(); kk = ks[0]
                b.set_piece_at(kk, chess.Piece(chess.QUEEN, color)); b.set_piece_at(q, chess.Piece(chess.KING, color)); out.append(b)
    for sq, sym in singles:
        b = base.copy(); put(b, sq, sym); out.append(b)
    for i in range(len(singles)):
        for j in range(i + 1, len(singles)):
            if singles[i][0] == singles[j][0]: continue
            b = base.copy(); put(b, *singles[i]); put(b, *singles[j]); out.append(b)
            if len(out) > limit: return out
    return out

def repair(blk, run, turn_w, num):
    """Try diagram variants; return (board, results) that plays the most of `run`."""
    best = None
    for vb in [chess.Board(blk['fen'])] + variants(blk['fen'], blk.get('alts')):
        if len(vb.pieces(chess.KING, True)) != 1 or len(vb.pieces(chess.KING, False)) != 1: continue
        vb.turn = turn_w; vb.fullmove_number = num or 1; vb.castling_rights = 0
        vb.castling_rights = chess.BB_EMPTY
        for c, ksq, rsq, fl in ((True, chess.E1, chess.H1, chess.BB_H1), (True, chess.E1, chess.A1, chess.BB_A1), (False, chess.E8, chess.H8, chess.BB_H8), (False, chess.E8, chess.A8, chess.BB_A8)):
            if vb.piece_at(ksq) == chess.Piece(chess.KING, c) and vb.piece_at(rsq) == chess.Piece(chess.ROOK, c): vb.castling_rights |= fl
        try:
            if vb.is_check() and False: pass
            res, endb = play_run(vb, run)
        except Exception: continue
        if best is None or len(res) > len(best[1]): best = (vb, res)
        if len(res) == len(run['moves']) and len(run['moves']) >= 2: break
    return best

def link(items, stats=None):
    stats = stats if stats is not None else {}
    stats.setdefault('moves', 0); stats.setdefault('linked', 0)
    blocks = []; main = None; var_lines = []; ctx = [None, None]; pending_fig = None; games = {}; figs = {}; lastfig = None
    ROMAN = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}
    def rnum(t):
        if t.isdigit(): return int(t)
        v = 0
        for a, b2 in zip(t, t[1:] + ' '): v += -ROMAN[a] if ROMAN.get(b2, 0) > ROMAN[a] else ROMAN[a]
        return v
    for it in items:
        t = it['t']
        if t in ('h', 'c') and it.get('reset', t == 'h'):
            main = None; var_lines = []; ctx = [None, None]; pending_fig = None; lastfig = None
            ORACLE.clear()
            if it.get('oracle'):
                ob = chess.Board(it['oracle'].get('start') or chess.STARTING_FEN)
                for u in it['oracle']['u']: ORACLE[okey(ob)] = u; ob.push_uci(u)
        if t == 'fig':
            b = chess.Board(it['fen']) if it.get('fen') else None
            if b is None: continue
            if main is not None and main.end_ply() > main.p0 and it.get('alts') is not None:
                mb = main.board(); diff = sum(1 for sq in chess.SQUARES if mb.piece_at(sq) != b.piece_at(sq))
                if diff <= 6:   # a scanned diagram of the position the moves have reached: trust the moves
                    blocks.append({'t': 'fig', 'fen': mb.fen(), 'src': 'line'}); continue
            if main is not None and main.end_ply() > main.p0 and main.board().board_fen() == b.board_fen():
                blocks.append({'t': 'fig', 'fen': main.board().fen(), 'src': 'line'}); continue
            blk = {'t': 'fig', 'fen': b.fen(), 'src': it.get('src', 'diagram')}
            if it.get('alts') is not None: blk['alts'] = it['alts']
            if it.get('num'): figs[it['num']] = blk
            lastfig = blk
            blocks.append(blk); pending_fig = blk; main = None; var_lines = []; ctx = [b, None]
            continue
        if t in ('img', 'raw'):
            blocks.append({k: v for k, v in it.items() if k != 'text'}); continue
        text = it['text']
        if t in ('h', 'c') and not it.get('moves_in_heading'):
            blocks.append({'t': t, 'x': html.escape(text), **({'s': 1} if t == 'c' and it.get('reset') else {})})
            if it.get('game'): games[it['game']] = None; it['_g'] = it['game']
            continue
        if it.get('fork') is not None and it['fork'][0] in games and games[it['fork'][0]]:
            src = games[it['fork'][0]]; n = it['fork'][1]
            main = Main(src.base); main.flat = src.flat[:n]; main.moves = src.moves[:n]; var_lines = []; ctx = [main.board(), None]
        mainline = it.get('mainline', t == 'moves')
        refs = []
        for m in re.finditer(r"[Dd]iagram\s+(?:No\.\s*)?(\d{1,3}|[IVXLC]{1,7})\b", text):
            try: n = rnum(m.group(1))
            except Exception: continue
            if n in figs: refs.append(chess.Board(figs[n]['fen']))
        if refs and main is None and pending_fig is None: ctx = [refs[-1], None]
        runs = NOTATION['find_runs'](text); var_board = None; prev_end = 0; prev_main = True
        for run in runs:
            run['res'] = []; stats['moves'] += len(run['moves'])
            gap_ok = re.fullmatch(r"(?:[\s.,;:…!?]|\((?:ch|check|dis|best|the best|good|strong|weak|bad)[^)]{0,12}\))*", text[prev_end:run['moves'][0][1]], re.I) is not None
            prev_end = run['moves'][-1][2]
            if run['num'] is None:
                if mainline and main is not None and gap_ok and prev_main:
                    c0 = main.board(); run['num'], run['side'] = c0.fullmove_number, 'w' if c0.turn else 'b'
                    main.append(run); ctx = [main.board(), c0]; continue
                if pending_fig and pending_fig.get('alts') is not None and len(run['moves']) >= 2:
                    got = max([repair(pending_fig, run, t, 1) for t in (True, False)], key=lambda x: len(x[1]) if x else -1)
                    if got and len(got[1]) == len(run['moves']):
                        b0 = got[0]; pending_fig['fen'] = b0.fen(); pending_fig = None
                        main = Main(b0); run['num'] = b0.fullmove_number; run['side'] = 'w' if b0.turn else 'b'
                        main.append(run); ctx = [main.board(), b0]; continue
                if pending_fig and ctx[0] is not None:
                    # an unnumbered move straight after a diagram: try both sides to move
                    for turn in (ctx[0].turn, not ctx[0].turn):
                        b0 = ctx[0].copy(); b0.turn = turn
                        if not b0.is_valid() and b0.status() & ~(chess.STATUS_BAD_CASTLING_RIGHTS | chess.STATUS_INVALID_EP_SQUARE): continue
                        res, endb = play_run(b0, run)
                        if len(res) == len(run['moves']):
                            pending_fig['fen'] = b0.fen(); pending_fig = None
                            main = Main(b0); run['num'] = b0.fullmove_number; run['side'] = 'w' if turn else 'b'
                            main.append(run); ctx = [main.board(), b0]; break
                    if run['res']: continue
                cand = [var_board, ctx[0], ctx[1], main.board() if main else None]
                for rb in refs:
                    for turn in (True, False): bb = rb.copy(); bb.turn = turn; cand.append(bb)
                seen = set()
                for base in cand:
                    if base is None or base.fen() in seen: continue
                    seen.add(base.fen()); res, endb = play_run(base, run)
                    if len(res) == len(run['moves']): run['res'] = [r + (base.fen(), 'i') for r in res]; break
                continue
            p = ply_index(run['num'], run['side'])
            if pending_fig:
                blk = pending_fig; pending_fig = None
                b0 = chess.Board(blk['fen'])
                best = None
                if blk.get('alts') is not None:
                    best = repair(blk, run, run['side'] == 'w', run['num'])
                else:
                    for turn in (run['side'] == 'w', run['side'] != 'w'):
                        bb = b0.copy(); bb.turn = turn; bb.fullmove_number = run['num']
                        if turn != (run['side'] == 'w'): continue
                        res, endb = play_run(bb, run)
                        if best is None or len(res) > len(best[1]): best = (bb, res)
                if best and best[1]:
                    blk['fen'] = best[0].fen(); main = Main(best[0]); var_lines = []
            if p <= 1 and lastfig is not None and (main is None or main.base.board_fen() != chess.STARTING_BOARD_FEN or pending_fig is not None):
                # "1. K-R3 ..." right after a diagram: the moves start from the diagram, not from the opening position
                got = repair(lastfig, run, run['side'] == 'w', run['num']) if lastfig.get('alts') is not None else None
                if got is None:
                    bb = chess.Board(lastfig['fen']); bb.turn = run['side'] == 'w'; bb.fullmove_number = run['num']
                    try: got = (bb, play_run(bb, run)[0])
                    except Exception: got = None
                if got and len(got[1]) == len(run['moves']) and (len(got[1]) >= 2 or not mainline or main is None):
                    lastfig['fen'] = got[0].fen(); pending_fig = None
                    main = Main(got[0]); var_lines = []; main.append(run); ctx = [main.board(), got[0]]; prev_main = True; continue
            rep_black = False
            if p == 0 and main is not None and mainline and main.end_ply() == 1 and main.p0 == 0 and run['side'] == 'w':
                res0, _ = play_run(main.board(), run); rep_black = len(res0) == len(run['moves'])
            if p == 0 and (main is None or mainline) and not rep_black:
                if main is None or main.end_ply() > 0: main = Main(chess.Board()); var_lines = []
                if it.get('_game_owner'): games[it['_game_owner']] = main
            if main is None and mainline and 0 < p <= 2:
                main = Main(chess.Board()); var_lines = []
                if not bridge(main, p, run): main = None
            elif main is not None and mainline and 0 < p - main.end_ply() <= (6 if ORACLE else 2) and main.end_ply() > main.p0:
                bridge(main, p - main.end_ply(), run)
            if main is not None and mainline and run['side'] == 'w' and main.end_ply() - p == 1 and main.end_ply() > main.p0:
                # same number repeated after White's move: it is Black's reply ("6. B-Kt5 ... 6 KtxP")
                res, endb = play_run(main.board(), run)
                if len(res) == len(run['moves']):
                    run['side'] = 'b'; p += 1
            if main is not None and mainline and 0 < main.end_ply() - p <= 2 and p >= main.p0:
                # only a restatement of the same moves may rewind the main line; otherwise it is a variation
                k = p - main.p0; bb = main.board_at(p)
                c0 = cands(bb, run['moves'][0][0]) if bb is not None else []
                if c0 and main.moves[k] in c0:
                    main.flat = main.flat[:k]; main.moves = main.moves[:k]
            if main is not None and p == main.end_ply() and (mainline or main.end_ply() == main.p0 or not var_lines):
                got = main.append(run); ctx = [main.board(), main.board_at(main.end_ply() - 1)]
                while ORACLE and got < len(run['moves']) and mainline:
                    u = ORACLE.get(okey(main.board()))
                    if not u: break
                    main.moves.append(chess.Move.from_uci(u)); main.flat.append((None, None, 0))   # unreadable move: the game score fills it in
                    rest = {'num': None, 'side': None, 'moves': run['moves'][got + 1:], 'res': run['res']}
                    if not rest['moves']: got = len(run['moves']); break
                    g2 = main.append(rest); got += 1 + g2
                    if g2 == 0 and not ORACLE.get(okey(main.board())): break
                ctx = [main.board(), main.board_at(main.end_ply() - 1)]
                prev_main = got >= len(run['moves'])
                if got >= len(run['moves']): continue
                k0 = got
            else: k0 = 0; prev_main = False
            extra = []
            while k0 < len(run['moves']):
                pp = p + k0
                sub = {'num': pp // 2 + 1, 'side': 'w' if pp % 2 == 0 else 'b', 'moves': run['moves'][k0:]}
                best = None
                lines = ([main] if main else []) + var_lines[::-1][:12]
                for L in lines:
                    base = L.board_at(pp) if isinstance(L, Main) else L.get(pp)
                    if base is None: continue
                    res, endb = play_run(base, sub)
                    if res and (best is None or len(res) > len(best[0])): best = (res, base, L)
                    if best and len(best[0]) == len(sub['moves']): break
                if not best and k0 == 0 and run['side'] == 'w':
                    # repeated number = Black's reply on any recent line
                    sub2 = {'num': sub['num'], 'side': 'b', 'moves': sub['moves']}
                    for L in lines:
                        base = L.board_at(pp + 1) if isinstance(L, Main) else L.get(pp + 1)
                        if base is None: continue
                        res, endb = play_run(base, sub2)
                        if res and len(res) == len(sub2['moves']): best = (res, base, L); p += 1; pp += 1; break
                if pp == 0 and not best:
                    res, endb = play_run(chess.Board(), sub)
                    if res: best = (res, chess.Board(), None)
                if not best: k0 += 1; continue
                res, base, L = best; extra += res
                vl = {} if (L is None or isinstance(L, Main)) else {k: v for k, v in L.items() if k <= pp}
                if isinstance(L, Main): vl = {k: L.board_at(k) for k in range(max(L.p0, pp - 6), pp + 1) if L.board_at(k) is not None}
                bb = base.copy(); prev = bb
                for fen, u, *_ in res: vl[pidx(bb)] = bb.copy(); prev = bb.copy(); bb.push_uci(u)
                vl[pidx(bb)] = bb.copy()
                var_lines.append(vl); var_board = bb; ctx = [bb, prev]; k0 += len(res)
            run['res'] = run['res'] + extra
        if it.get('game_owner') and main is not None: games[it['game_owner']] = main
        blocks.append({'t': 'moves' if mainline and t != 'c' else t, 'text': text, 'runs': runs})
    out = []
    for blk in blocks:
        if 'text' not in blk: out.append({k: v for k, v in blk.items() if k != 'alts'}); continue
        text = blk['text']; spans = [sp for r in blk['runs'] for sp in r.get('res', [])]; stats['linked'] += len(spans)
        o = []; pos = 0
        for sp in sorted(spans, key=lambda x: x[3]):
            fen, u, san, s, e = sp[:5]
            if s < pos: continue
            extra = f' b="{sp[5]}" k="i"' if len(sp) > 5 else ''
            o.append(html.escape(text[pos:s])); o.append(f'<m f="{fen}" u="{u}" s="{san}"{extra}>{html.escape(text[s:e])}</m>'); pos = e
        o.append(html.escape(text[pos:]))
        out.append({'t': blk['t'], 'x': ''.join(o).replace('\n', '<br>')})
    return out, stats

def write_book(out, var, path):
    open(path, 'w').write(f'window.{var}=' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';')
