import json, re, sys, html, itertools, chess
from bs4 import BeautifulSoup
sys.path.insert(0, '/home/claude/scripts')
from descriptive import tokenize, parse_move_tokens, candidates, TOK

SRC = '/home/claude/books/cf/33870-h/33870-h.htm'
FENS = json.load(open('/home/claude/book_fens.json'))
CELLS = json.load(open('/home/claude/cell_final.json'))
META = json.load(open('/home/claude/cells_meta.json'))
cells_by_fig = {}
for i, m in enumerate(META): cells_by_fig.setdefault(m[0], []).append((m[1], m[2], CELLS[str(i)][0], CELLS[str(i)][1]))

def grid_from_fig(fig):
    g = [['.'] * 8 for _ in range(8)]
    for y, x, p, amb in cells_by_fig[fig]: g[y][x] = p
    return g

def grid_to_fen(g, turn='w', num=1):
    rows = []
    for r in g:
        s = ''; e = 0
        for ch in r:
            if ch == '.': e += 1
            else:
                if e: s += str(e); e = 0
                s += ch
        if e: s += str(e)
        rows.append(s)
    b = chess.Board(None)
    b.set_board_fen('/'.join(rows))
    b.turn = turn == 'w'
    b.fullmove_number = num
    cr = ''
    if b.piece_at(chess.E1) == chess.Piece(chess.KING, True):
        if b.piece_at(chess.H1) == chess.Piece(chess.ROOK, True): cr += 'K'
        if b.piece_at(chess.A1) == chess.Piece(chess.ROOK, True): cr += 'Q'
    if b.piece_at(chess.E8) == chess.Piece(chess.KING, False):
        if b.piece_at(chess.H8) == chess.Piece(chess.ROOK, False): cr += 'k'
        if b.piece_at(chess.A8) == chess.Piece(chess.ROOK, False): cr += 'q'
    b.set_castling_fen(cr or '-')
    return b

MANUAL = {
 'Fig48': '2kr4/ppp1qp2/4bQ2/8/3P2r1/N1P5/PP4P1/R1B2RK1',
 'Fig71': '5qk1/p6p/1p3r2/2bP1b2/P1P1r1p1/1Q1Bp1P1/1R2N1KP/5R2',
 'Fig91': 'r3r1k1/2pq1p1p/p5p1/1p1pP3/3P4/3Q4/PP3PPP/2R1R1K1',
 'Fig92': '2r3k1/1q3p1p/p1p1r1p1/1pRpP3/3P4/Q7/PP3PPP/2R3K1',
 'Fig94': '5r1k/3q3p/p1p1r1p1/1pRpPp2/1P1P1PP1/2R3KP/P7/2Q5'}
def manual_grid(fig):
    b = chess.Board(None); b.set_board_fen(MANUAL[fig])
    return [[(b.piece_at(chess.square(x, 7 - y)).symbol() if b.piece_at(chess.square(x, 7 - y)) else '.') for x in range(8)] for y in range(8)]
def variants(fig):
    if fig in MANUAL:
        yield manual_grid(fig); return
    yield from _variants(fig)
def _variants(fig):
    """yield candidate grids: original, then flips of kings/queens/ambiguous cells"""
    g = grid_from_fig(fig)
    flat0 = "".join("".join(r) for r in g)
    if flat0.count("K") == 1 and flat0.count("k") == 1: yield g
    cand = [(y, x) for y, x, p, amb in cells_by_fig[fig] if p != '.' and (amb or p.lower() in 'kq')]
    cand = cand[:7]
    opts = lambda p: [p, p.swapcase()] + ([{'k': 'q', 'q': 'k', 'K': 'Q', 'Q': 'K'}[p], {'k': 'Q', 'q': 'K', 'K': 'q', 'Q': 'k'}[p]] if p.lower() in 'kq' else [])
    choices = [opts(g[y][x]) for y, x in cand]
    for combo in itertools.product(*choices):
        g2 = [r[:] for r in g]
        for (y, x), p in zip(cand, combo): g2[y][x] = p
        flat = ''.join(''.join(r) for r in g2)
        if flat.count('K') != 1 or flat.count('k') != 1: continue
        yield g2

# ---------------- run parsing ----------------
NUM = re.compile(r'^(\d+)(\.\.\.|\.)?$')

def find_runs(text):
    """Find move runs. Returns list of runs: {start, num, side, moves:[(spec, tokstart, tokend)], unnumbered}"""
    toks = [(m.group(0), m.start(), m.end()) for m in TOK.finditer(text)]
    T = [t[0] for t in toks]
    runs = []; i = 0; n = len(T)
    while i < n:
        m = NUM.match(T[i])
        start_i = i; num = None; side = None
        if m and int(m.group(1)) < 120:
            num = int(m.group(1)); j = i + 1; side = 'w'
            if m.group(2) == '...': side = 'b'
            while j < n and (T[j] in ('.', '…') or re.fullmatch(r'\.{3,}', T[j])):
                side = 'b'; j += 1
            pm = parse_move_tokens(T, j)
            if not pm: i += 1; continue
        else:
            pm = parse_move_tokens(T, i) if T[i] in ('K', 'Q', 'R', 'B', 'Kt', 'P', 'Castles', 'O') else None
            if not pm: i += 1; continue
            # unnumbered single move (only if previous token is not a piece letter)
            j = i
        run = {'num': num, 'side': side, 'moves': [], 'comma': num is None and i > 0 and T[i - 1] == ','}
        while pm:
            spec, k = pm
            run['moves'].append((spec, toks[j][1], toks[k - 1][2]))
            j = k
            # next: direct reply, ", reply", "; N move"
            if j < n and T[j] in (',',): j2 = j + 1
            else: j2 = j
            while j2 < n and (re.fullmatch(r'\.{3,}', T[j2]) or T[j2] == '…'): j2 += 1
            pm2 = parse_move_tokens(T, j2) if j2 < n else None
            if pm2 and num is not None: pm = pm2; j = j2; continue
            if j < n and T[j] == ';' and j + 1 < n:
                m2 = NUM.match(T[j + 1])
                if m2 and num is not None:
                    j3 = j + 2
                    while j3 < n and (T[j3] in ('.', '…') or re.fullmatch(r'\.{3,}', T[j3])): j3 += 1
                    pm3 = parse_move_tokens(T, j3)
                    if pm3: pm = pm3; j = j3; continue
            break
        runs.append(run); i = max(j, i + 1)
    return runs

def ply_index(num, side): return (num - 1) * 2 + (0 if side == 'w' else 1)

class Line:
    """positions keyed by ply index -> board BEFORE that ply"""
    def __init__(self): self.before = {}
    def set_base(self, board):
        self.before = {}
        p = ply_index(board.fullmove_number, 'w' if board.turn else 'b')
        self.before[p] = board.copy(); self.last = p
    def board_at(self, p): return self.before.get(p)

import chess.engine
_ENG = None
def engine():
    global _ENG
    if _ENG is None:
        _ENG = chess.engine.SimpleEngine.popen_uci(['node', '/home/claude/npmdl/x/stockfish-19.0.1/package/bin/stockfish-19-lite-single.js'])
    return _ENG
_evcache = {}
def quick_eval(board):
    k = board.fen()
    if k not in _evcache:
        try:
            info = engine().analyse(board, chess.engine.Limit(depth=9))
            _evcache[k] = info['score'].pov(not board.turn).score(mate_score=10000)
        except Exception: _evcache[k] = 0
    return _evcache[k]

def _dfs(b, moves, i):
    """returns best list of moves (python-chess Move) parsing moves[i:]"""
    if i >= len(moves): return []
    spec = moves[i][0]
    c = candidates(b, spec)
    if not c: return []
    if len(c) == 1:
        b.push(c[0]); rest = _dfs(b, moves, i + 1); b.pop(); return [c[0]] + rest
    best = None; bestkey = None
    for m in c:
        b.push(m); rest = _dfs(b, moves, i + 1)
        key = (len(rest), quick_eval(b)); b.pop()
        if bestkey is None or key > bestkey: best, bestkey = [m] + rest, key
    return best

def play_run(board, run, record=None):
    b = board.copy(); out = []
    seq = _dfs(board.copy(), run['moves'], 0)
    for m, (spec, s, e) in zip(seq, run['moves']):
        san = b.san(m); b.push(m)
        out.append((b.fen(), m.uci(), san, s, e))
    return out, b

class Main:
    def __init__(self, base):
        self.base = base.copy(); self.flat = []; self.moves = []
        self.p0 = ply_index(base.fullmove_number, 'w' if base.turn else 'b')
    def end_ply(self): return self.p0 + len(self.moves)
    def board_at(self, p):
        k = p - self.p0
        if k < 0 or k > len(self.moves): return None
        b = self.base.copy()
        for m in self.moves[:k]: b.push(m)
        return b
    def solve(self):
        b = self.base.copy()
        specs = [(f[0], 0, 0) for f in self.flat]
        res = dfs_full(b, specs, 0)
        self.moves = res
        return len(res)
    def append(self, run):
        n0 = len(self.flat)
        for i, (spec, s, e) in enumerate(run['moves']): self.flat.append((spec, run, i))
        got = self.solve()
        if got < len(self.flat):
            # drop unparsed tail so later runs can still attach
            self.flat = self.flat[:got]; self.solve()
        self.assign()
        return got - n0
    def assign(self):
        b = self.base.copy()
        touched = set()
        for (spec, run, i), m in zip(self.flat, self.moves):
            if id(run) not in touched: run['res'] = []; touched.add(id(run))
            san = b.san(m); b.push(m)
            s, e = run['moves'][i][1], run['moves'][i][2]
            run['res'].append((b.fen(), m.uci(), san, s, e))
    def board(self): return self.board_at(self.end_ply())

def dfs_full(b, specs, i, budget=[0]):
    if i == 0: budget[0] = 0
    if i >= len(specs): return []
    c = candidates(b, specs[i][0])
    if not c: return []
    if len(c) > 1: c = sorted(c, key=lambda m: 0)
    best = []
    for m in c:
        budget[0] += 1
        if budget[0] > 20000: break
        b.push(m); rest = dfs_full(b, specs, i + 1, budget); b.pop()
        if len(rest) + 1 > len(best): best = [m] + rest
        if len(best) == len(specs) - i: break
    return best

def build():
    soup = BeautifulSoup(open(SRC, encoding='latin-1').read(), 'html.parser')
    body = soup.body
    started = False
    blocks = []
    main = None; var_lines = []
    pending_fig = None
    ctx = [None, None]
    stats = {'runs': 0, 'moves': 0, 'figs': 0, 'figs_fixed': 0, 'figs_main': 0}
    for el in body.children:
        if not getattr(el, 'name', None): continue
        if el.name == 'h2': started = True; continue
        if not started or el.name == 'hr': continue
        if el.name == 'h3':
            t = el.get_text(' ', strip=True)
            if t.lower().startswith('notes'): break
            blocks.append({'t': 'h', 'x': t}); continue
        if el.name == 'div' and 'figcenter' in (el.get('class') or []):
            img = el.find('img')
            if not img or 'Fig' not in img['src']: continue
            fig = img['src'].split('/')[-1][:-4]
            stats['figs'] += 1
            rec = grid_to_fen(manual_grid(fig) if fig in MANUAL else grid_from_fig(fig))
            if main is not None:
                mb = main.board()
                occ = [sq for sq in chess.SQUARES if rec.piece_at(sq) or mb.piece_at(sq)]
                diff = sum(1 for sq in occ if rec.piece_at(sq) != mb.piece_at(sq))
                if diff <= max(1, len(occ) // 10):
                    blocks.append({'t': 'fig', 'fig': fig, 'main': main, 'ply': main.end_ply(), 'src': 'line'}); stats['figs_main'] += 1
                    continue
            blk = {'t': 'fig', 'fig': fig, 'fen': rec.fen(), 'src': 'image'}
            blocks.append(blk); pending_fig = (fig, blk); main = None; var_lines = []; ctx = [None, None]
            continue
        if el.name not in ('p', 'table'): continue
        cls = el.get('class') or []
        if el.name == 'table':
            text = '\n'.join(r.get_text(' ', strip=True) for r in el.find_all('tr')); kind = 'moves'
        else:
            text = el.get_text(' ', strip=False)
            text = re.sub(r'\{\d+\}', '', text)
            text = re.sub(r'\s+', ' ', text.replace('\xa0', ' ')).strip()
            if not text: continue
            kind = 'c' if 'cenhead' in cls else 'p'
        text = text.replace('\xa0', ' ')
        mainline_block = kind in ('moves', 'c')
        runs = find_runs(text)
        var_board = None
        for run in runs:
            run['res'] = []
            stats['runs'] += 1; stats['moves'] += len(run['moves'])
            if run['num'] is None and run.get('comma') and ctx[0] is not None:
                c0 = ctx[0]
                res, endb = play_run(c0, run)
                if len(res) == len(run['moves']):
                    pp0 = ply_index(c0.fullmove_number, 'w' if c0.turn else 'b')
                    if main is not None and main.end_ply() == pp0 and main.board().fen() == c0.fen():
                        run['num'], run['side'] = c0.fullmove_number, 'w' if c0.turn else 'b'
                        main.append(run); ctx = [main.board(), c0]; continue
                    run['res'] = res
                    vl = {pp0: c0.copy()}; bb = c0.copy()
                    for fen, u, *_ in res: bb.push_uci(u); vl[ply_index(bb.fullmove_number, 'w' if bb.turn else 'b')] = bb.copy()
                    var_lines.append(vl); var_board = bb; ctx = [bb, c0]
                    continue
            if run['num'] is None:
                # a move mentioned in passing (threat, idea, alternative): show as an arrow on the most relevant position
                cands = [var_board, ctx[0], ctx[1], main.board() if main else None] + [max(vl.items())[1] for vl in var_lines[::-1][:3] if vl]
                seenf = set()
                for base in cands:
                    if base is None or base.fen() in seenf: continue
                    seenf.add(base.fen())
                    res, endb = play_run(base, run)
                    if len(res) == len(run['moves']):
                        run['res'] = [r + (base.fen(), 'i') for r in res]; break
                continue
            p = ply_index(run['num'], run['side'])
            if pending_fig:
                fig, blk = pending_fig; pending_fig = None
                vbest = None
                for g in variants(fig):
                    try: b0 = grid_to_fen(g, run['side'], run['num'])
                    except Exception: continue
                    if not b0.king(True) or not b0.king(False): continue
                    if b0.status() & ~(chess.STATUS_BAD_CASTLING_RIGHTS | chess.STATUS_INVALID_EP_SQUARE): continue
                    res, endb = play_run(b0, run)
                    if vbest is None or len(res) > len(vbest[1]):
                        vbest = (b0, res)
                        if len(res) == len(run['moves']): break
                if vbest:
                    b0 = vbest[0]
                    if b0.fen() != blk['fen']: stats['figs_fixed'] += 1
                    blk['fen'] = b0.fen(); blk['src'] = 'image+text' if vbest[1] else 'image'
                    main = Main(b0); var_lines = []
            if p == 0 and (main is None or (mainline_block and main.end_ply() > 0)):
                if mainline_block or main is None:
                    main = Main(chess.Board()); var_lines = []
            k0 = 0
            if main is not None and p == main.end_ply():
                got = main.append(run)
                if got > 0:
                    mb = main.board(); ctx = [mb, main.board_at(main.end_ply() - 1)]
                    k0 = got
                    if got >= len(run['moves']): continue
            # variation (or the unparsed remainder of a run): try every known position at that ply
            extra = []
            while k0 < len(run['moves']):
                pp = p + k0
                sub = {'num': pp // 2 + 1, 'side': 'w' if pp % 2 == 0 else 'b', 'moves': run['moves'][k0:]}
                best = None
                lines = ([main] if main else []) + var_lines[::-1]
                for L in lines:
                    base = L.board_at(pp) if isinstance(L, Main) else L.get(pp)
                    if base is None: continue
                    res, endb = play_run(base, sub)
                    if res and (best is None or len(res) > len(best[0])): best = (res, base, L)
                if pp == 0:
                    res, endb = play_run(chess.Board(), sub)
                    if res and (best is None or len(res) > len(best[0])): best = (res, chess.Board(), None)
                if not best: k0 += 1; continue  # skip one move and try to resync
                res, base, L = best
                extra += res
                vl = {}
                if L is not None and not isinstance(L, Main): vl = {k: v for k, v in L.items() if k <= pp}
                elif isinstance(L, Main): vl = {k: L.board_at(k) for k in range(max(L.p0, pp - 6), pp + 1) if L.board_at(k) is not None}
                bb = base.copy(); prev = bb.copy()
                for fen, u, san, s, e in res:
                    vl[ply_index(bb.fullmove_number, 'w' if bb.turn else 'b')] = bb.copy(); prev = bb.copy(); bb.push_uci(u)
                vl[ply_index(bb.fullmove_number, 'w' if bb.turn else 'b')] = bb.copy()
                var_lines.append(vl); var_board = bb; ctx = [bb, prev]
                k0 += len(res)
            run['res'] = run['res'] + extra
        blocks.append({'t': kind, 'text': text, 'runs': runs})
    # render
    out_blocks = []; ok = 0
    for blk in blocks:
        if blk['t'] == 'fig':
            fen = blk['fen'] if 'fen' in blk else blk['main'].board_at(blk['ply']).fen()
            out_blocks.append({'t': 'fig', 'fig': blk['fig'], 'fen': fen, 'src': blk['src']}); continue
        if 'text' not in blk: out_blocks.append(blk); continue
        text = blk['text']; spans = []
        for r in blk['runs']: spans += r.get('res', [])
        ok += len(spans)
        o = []; pos = 0
        for sp in sorted(spans, key=lambda x: x[3]):
            fen, u, san, s, e = sp[:5]
            if s < pos: continue
            extra = f' b="{sp[5]}" k="i"' if len(sp) > 5 else ''
            o.append(html.escape(text[pos:s])); o.append(f'<m f="{fen}" u="{u}" s="{san}"{extra}>{html.escape(text[s:e])}</m>'); pos = e
        o.append(html.escape(text[pos:]))
        out_blocks.append({'t': blk['t'], 'x': ''.join(o).replace('\n', '<br>')})
    stats['movesok'] = ok
    return out_blocks, stats

if __name__ == '__main__':
    var_board_line = None
    blocks, stats = build()
    print(stats)
    if _ENG: _ENG.quit()
    json.dump(blocks, open('/home/claude/book_cf.json', 'w'))
