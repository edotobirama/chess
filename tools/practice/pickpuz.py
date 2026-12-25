"""Pick practice puzzles from the Lichess puzzle database (CC0) for every lesson outside the openings: 12 for each of the
seven depths, well rated and often played. usage: python3 pickpuz.py <lichess_db_puzzle.csv.zst> <out.json>"""
import os, sys, io, csv, json, random, time, zstandard, chess
random.seed(3); PER = 12; POOL = 60
BANDS = [(1, 500, 1000), (2, 1000, 1300), (3, 1300, 1600), (4, 1600, 1850), (5, 1850, 2100), (6, 2100, 2350), (7, 2350, 3200)]
def lv(r):
    for n, a, b in BANDS:
        if a <= r < b: return n
    return 0
# ---- what a puzzle looks like: p = {fen, mv (uci list, first is the opponent's), r, th (set), op (opening tags)}
def bd(p):
    if 'b' not in p: b = chess.Board(p['fen']); b.push_uci(p['mv'][0]); p['b'] = b
    return p['b']
def sol(p): return chess.Move.from_uci(p['mv'][1])
def piece(p): return bd(p).piece_type_at(sol(p).from_square)
def cap(p): return bd(p).piece_type_at(sol(p).to_square) or 0
def rel(p, sq): return chess.square_name(sq if bd(p).turn else chess.square_mirror(sq))
def to(p): return rel(p, sol(p).to_square)
def last(p):
    if 'l' not in p:
        b = bd(p).copy()
        for u in p['mv'][1:-1]: b.push_uci(u)
        m = chess.Move.from_uci(p['mv'][-1]); a = b.copy(); a.push(m); p['l'] = (b, m, a)
    return p['l']
def matt(p):
    """material from the solver's side: ('KRP', 'KR')"""
    b = bd(p); f = lambda c: ''.join(x * len(b.pieces(t, c)) for x, t in (('K', 6), ('Q', 5), ('R', 4), ('B', 3), ('N', 2), ('P', 1)))
    return f(b.turn), f(not b.turn)
def only(p, mine, theirs):
    a, d = matt(p); return a.rstrip('P') == mine and d.rstrip('P') == theirs
def pc(p): a, d = matt(p); return a.count('P'), d.count('P')
def gives_up(p):
    """the first move puts a piece where it can be taken for less"""
    b = bd(p); m = sol(p); v = {1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 0}; a = b.copy(); a.push(m)
    return v[b.piece_type_at(m.from_square)] - v.get(b.piece_type_at(m.to_square) or 0, 0) >= 2 and bool(a.attackers(a.turn, m.to_square))
def kingside(p):
    b = bd(p); k = b.king(not b.turn); return chess.square_file(k) >= 5 and (chess.square_rank(k) if not b.turn else 7 - chess.square_rank(k)) <= 1
def uncastled(p): b = bd(p); return rel(p, b.king(not b.turn)) in ('e8', 'd8')
def queenside(p): b = bd(p); return rel(p, b.king(not b.turn)) in ('a8', 'b8', 'c8', 'a7', 'b7')
def forks(p, t):
    b, m, a = None, sol(p), None
    if 'fork' not in p['th'] or piece(p) != t and len(p['mv']) <= 2: return False
    q = bd(p).copy()
    for i, u in enumerate(p['mv'][1:]):
        m = chess.Move.from_uci(u)
        if i % 2 == 0 and q.piece_type_at(m.from_square) == t:
            c = q.turn; q.push(m); hit = [s for s in q.attacks(m.to_square) if q.piece_at(s) and q.piece_at(s).color != c and q.piece_type_at(s) >= (2 if t == 1 else 4)]
            return len(hit) >= 2
        q.push(m)
    return False
def matepiece(p, t, sqs, helper=None, hsq=None):
    b, m, a = last(p)
    if not a.is_checkmate() or b.piece_type_at(m.from_square) != t: return False
    nm = lambda s: chess.square_name(s if b.turn else chess.square_mirror(s))
    if nm(m.to_square) not in sqs: return False
    if helper is None: return True
    return any(b.piece_type_at(s) == helper and (hsq is None or nm(s) in hsq) for s in b.attackers(b.turn, m.to_square) if s != m.from_square)
def ladder(p):
    b, m, a = last(p)
    if not a.is_checkmate() or b.piece_type_at(m.from_square) not in (4, 5): return False
    k = a.king(a.turn); r = chess.square_rank(k)
    if r not in (0, 7) or chess.square_rank(m.to_square) != r: return False
    r2 = 1 if r == 0 else 6
    return any(chess.square_rank(s) == r2 for t in (4, 5) for s in a.pieces(t, not a.turn)) and not any(chess.square_rank(s) == r2 for s in a.pieces(1, a.turn))
def greco(p):
    b, m, a = last(p)
    if not a.is_checkmate() or b.piece_type_at(m.from_square) not in (4, 5): return False
    k = a.king(a.turn); g8 = chess.G8 if not a.turn else chess.G1
    return k in ((chess.H8,) if not a.turn else (chess.H1,)) and chess.square_file(m.to_square) == 7 and any(a.piece_type_at(s) == 3 for s in a.attackers(not a.turn, g8))
def bishopmate(p): b, m, a = last(p); return a.is_checkmate() and b.piece_type_at(m.from_square) == 3 and len(b.pieces(3, b.turn)) == 2 and len(b.pieces(2, b.turn)) >= 1
def stalemated(p): b, m, a = last(p); return a.is_stalemate() or 'equality' in p['th'] and len(b.pieces(4, b.turn)) + len(b.pieces(5, b.turn)) >= 1 and sum(1 for _ in b.piece_map()) <= 12
def T(*x): return lambda p: all(t in p['th'] for t in x)
def has(p, *x): return any(t in p['th'] for t in x)
def op(p, *x): return any(t in p['op'] for t in x)
O = 'opening'
F = {  # lesson key -> filter
 'c-fs_rook': lambda p: len(p['mv']) == 2 and piece(p) == 4 and cap(p) >= 2, 'c-fs_bishop': lambda p: len(p['mv']) == 2 and piece(p) == 3 and cap(p) >= 2,
 'c-fs_queen': lambda p: len(p['mv']) == 2 and piece(p) == 5 and cap(p) >= 2, 'c-fs_knight': lambda p: len(p['mv']) == 2 and piece(p) == 2 and cap(p) >= 2,
 'c-fs_king': lambda p: len(p['mv']) == 2 and piece(p) == 6, 'c-fs_pawn': lambda p: len(p['mv']) == 2 and piece(p) == 1, 'c-fs_check': lambda p: len(p['mv']) == 2 and bd(p).is_check(),
 'c-fs_firstmate': lambda p: T('mateIn1')(p) and len(bd(p).piece_map()) <= 14, 'c-fs_board': lambda p: len(p['mv']) == 2 and T('hangingPiece')(p),
 'c-b_check': T('mateIn1'), 'c-b_values': lambda p: T('hangingPiece')(p) and cap(p) >= 3, 'c-b_hanging': T('hangingPiece'), 'c-b_scholar': T('attackingF2F7'),
 'c-b_castle': lambda p: has(p, 'exposedKing') and has(p, O), 'c-b_special': lambda p: has(p, 'promotion', 'enPassant'), 'c-b_mates': T('mateIn1'), 'c-b_think': lambda p: has(p, 'short', 'oneMove') and has(p, 'middlegame'),
 'c-op_centre': lambda p: has(p, O) and piece(p) == 1 and to(p) in ('d4', 'e4', 'd5', 'e5', 'd6', 'e6'), 'c-op_develop': lambda p: has(p, O) and piece(p) in (2, 3) and not cap(p),
 'c-op_king': lambda p: has(p, O) and uncastled(p) and has(p, 'exposedKing', 'mate', 'sacrifice'), 'c-op_queen': lambda p: has(p, O) and has(p, 'trappedPiece') and any(True for _ in bd(p).pieces(5, not bd(p).turn)),
 'c-op_legal': lambda p: has(p, O) and gives_up(p) and has(p, 'mate'), 'c-op_opera': lambda p: has(p, O) and has(p, 'sacrifice') and uncastled(p), 'c-op_tempo': lambda p: has(p, O) and has(p, 'fork', 'discoveredAttack'),
 'c-op_gambit': lambda p: has(p, O) and has(p, 'defensiveMove'), 'c-op_damiano': lambda p: has(p, O) and has(p, 'attackingF2F7'), 'c-op_rim': lambda p: has(p, O) and (has(p, 'trappedPiece') or piece(p) == 2 and has(p, 'fork')),
 'c-mp_backrank': T('backRankMate'), 'c-mp_smothered': T('smotheredMate'), 'c-mp_anastasia': T('anastasiaMate'), 'c-mp_arabian': T('arabianMate'), 'c-mp_boden': T('bodenMate'), 'c-mp_epaulette': T('epauletteMate'),
 'c-mp_damiano': lambda p: has(p, 'mate') and matepiece(p, 5, ('h7',), 1, ('g6',)), 'c-mp_lolli': lambda p: has(p, 'mate') and matepiece(p, 5, ('g7',), 1), 'c-mp_greco': lambda p: has(p, 'mate') and greco(p),
 'c-mp_morphy': T('morphysMate'), 'c-mp_blackburne': lambda p: has(p, 'mate') and bishopmate(p), 'c-mp_qn': lambda p: has(p, 'mate') and matepiece(p, 5, ('h7', 'g7', 'f7', 'e7', 'h8', 'f8'), 2), 'c-mp_ladder': lambda p: has(p, 'mate') and ladder(p),
 'c-calc_cct': lambda p: has(p, 'middlegame') and has(p, 'short'), 'c-calc_blunder': lambda p: has(p, 'defensiveMove') and has(p, 'middlegame'), 'c-calc_count': T('capturingDefender'), 'c-calc_better': lambda p: has(p, 'quietMove', 'intermezzo') and not has(p, 'mate'),
 'c-calc_forktrick': lambda p: has(p, O) and forks(p, 1), 'c-calc_endgame': T('pawnEndgame'), 'c-calc_race': lambda p: has(p, 'pawnEndgame') and has(p, 'promotion', 'advancedPawn'),
 'c-calc_candidates': lambda p: has(p, 'middlegame') and has(p, 'long') and not has(p, 'mate') and not cap(p), 'c-calc_long': T('veryLong', 'middlegame'), 'c-calc_quiet': T('quietMove', 'mate'), 'c-calc_between': T('intermezzo'),
 'c-calc_defend': lambda p: has(p, 'defensiveMove') and has(p, 'long', 'veryLong'), 'c-calc_sacrifice': lambda p: has(p, 'sacrifice') and gives_up(p) and has(p, 'long', 'veryLong'),
 'c-at_greek': lambda p: piece(p) == 3 and to(p) == 'h7' and gives_up(p) and kingside(p), 'c-at_rooklift': lambda p: has(p, 'kingsideAttack') and piece(p) == 4 and to(p)[0] == 'h', 'c-at_battery': lambda p: has(p, 'kingsideAttack') and matepiece(p, 5, ('h7',), 3),
 'c-at_lasker': lambda p: has(p, 'kingsideAttack') and piece(p) == 3 and gives_up(p) and len(bd(p).pieces(3, bd(p).turn)) == 2 and has(p, 'long', 'veryLong'), 'c-at_exchsac': lambda p: has(p, 'sacrifice') and piece(p) == 4 and cap(p) in (2, 3) and gives_up(p),
 'c-mc_immortal': lambda p: has(p, 'mate') and has(p, 'sacrifice') and has(p, 'veryLong'), 'c-at_reti_tart': T('doubleCheck', 'mate'), 'c-at_kinghunt': lambda p: has(p, 'exposedKing') and has(p, 'mateIn4', 'mateIn5'), 'c-at_evergreen': lambda p: has(p, 'mate') and has(p, 'sacrifice') and has(p, 'discoveredCheck', 'doubleCheck'),
 'c-at_g7': lambda p: to(p) == 'g7' and gives_up(p) and kingside(p), 'c-at_h6': lambda p: to(p) == 'h6' and cap(p) == 1 and gives_up(p) and kingside(p), 'c-at_f7': lambda p: to(p) == 'f7' and gives_up(p) and uncastled(p), 'c-at_e6': lambda p: to(p) == 'e6' and gives_up(p) and uncastled(p),
 'c-at_hpawn': lambda p: has(p, 'kingsideAttack') and has(p, 'quietMove'), 'c-at_centre': lambda p: has(p, 'exposedKing') and uncastled(p) and has(p, 'middlegame', O), 'c-at_queenside': lambda p: has(p, 'queensideAttack') and queenside(p), 'c-at_doublecheck': lambda p: has(p, 'discoveredCheck', 'doubleCheck'),
 'c-def_perpetual': lambda p: has(p, 'equality') and piece(p) == 5 and bd(p).gives_check(sol(p)), 'c-def_fortress': lambda p: has(p, 'equality') and has(p, 'endgame') and has(p, 'bishopEndgame', 'knightEndgame', 'pawnEndgame'),
 'c-def_stalemate': lambda p: last(p)[2].is_stalemate() or has(p, 'equality') and has(p, 'sacrifice') and has(p, 'endgame'), 'c-def_ocb': lambda p: has(p, 'bishopEndgame'), 'c-def_greek': lambda p: has(p, 'defensiveMove') and has(p, 'middlegame') and piece(p) == 6,
 'c-def_twoknights': lambda p: has(p, O) and has(p, 'defensiveMove'), 'c-def_centre': lambda p: has(p, 'middlegame') and piece(p) == 1 and to(p) in ('d4', 'e4', 'd5', 'e5') and not cap(p),
 'c-def_onlymove': lambda p: has(p, 'defensiveMove') and has(p, 'middlegame'), 'c-def_counter': lambda p: has(p, 'defensiveMove') and bd(p).gives_check(sol(p)), 'c-def_giveback': lambda p: has(p, 'equality') and has(p, 'middlegame') and gives_up(p),
 'c-def_swindle': lambda p: has(p, 'equality') and has(p, 'middlegame', 'endgame'), 'c-def_king': lambda p: has(p, 'middlegame') and piece(p) == 6 and has(p, 'defensiveMove'), 'c-def_endgame': lambda p: has(p, 'equality') and has(p, 'rookEndgame', 'queenEndgame', 'pawnEndgame'),
 'm-knightFork': lambda p: forks(p, 2), 'm-pawnFork': lambda p: forks(p, 1),
}
for t in ('fork pin skewer discoveredAttack doubleCheck deflection attraction capturingDefender backRankMate intermezzo clearance trappedPiece hangingPiece mateIn1 mateIn2 mateIn3 discoveredCheck sacrifice quietMove defensiveMove exposedKing advancedPawn promotion zugzwang interference xRayAttack attackingF2F7 kingsideAttack hookMate operaMate pillsburysMate enPassant underPromotion queensideAttack collinearMove '
          'dovetailMate swallowstailMate doubleBishopMate cornerMate killBoxMate triangleMate vukovicMate balestraMate blindSwineMate').split(): F['m-' + t] = T(t)
# traps: puzzles that really came up in games with that opening
for k, tags in {'t_fool': ['Bird_Opening', 'Grob_Opening', "Barnes_Opening"], 't_petrov': ['Russian_Game', 'Petrovs_Defense'], 't_siberian': ['Sicilian_Defense_Smith-Morra_Gambit', 'Sicilian_Defense_Smith-Morra_Gambit_Accepted'], 't_tarrasch': ['Ruy_Lopez_Open', 'Ruy_Lopez_Open_Variations'],
     't_magnus': ['Sicilian_Defense_Classical_Variation', 'Sicilian_Defense_Sozin'], 't_legal': ['Philidor_Defense'], 't_blackburne': ['Italian_Game_Blackburne-Kostic_Gambit', 'Italian_Game_Rousseau_Gambit'], 't_elephant': ['Queens_Gambit_Declined'], 't_lasker': ['Queens_Gambit_Declined_Albin_Countergambit'],
     't_noah': ['Ruy_Lopez_Morphy_Defense', 'Ruy_Lopez_Steinitz_Defense'], 't_englund': ['Englund_Gambit', 'Englund_Gambit_Complex'], 't_kieninger': ['Indian_Defense_Budapest_Defense', 'Budapest_Defense', 'Indian_Defense_Budapest_Gambit'], 't_mortimer': ['Ruy_Lopez_Berlin_Defense'], 't_stafford': ['Russian_Game_Stafford_Gambit', 'Petrovs_Defense_Stafford_Gambit'], 't_carokann': ['Caro-Kann_Defense'],
     't_rubinstein': ['Queens_Gambit_Declined'], 't_fishing': ['Ruy_Lopez_Berlin_Defense', 'Ruy_Lopez'], 't_monticelli': ['Bogo-Indian_Defense', 'Queens_Indian_Defense'], 't_cambridge': ['Queens_Gambit_Declined_Cambridge_Springs_Defense'], 't_friedliver': ['Italian_Game_Two_Knights_Defense'], 't_wurzburger': ['Vienna_Game'], 't_marshallfr': ['French_Defense'], 't_dutch': ['Dutch_Defense'], 't_qgatrap': ['Queens_Gambit_Accepted'], 't_scandi': ['Scandinavian_Defense']}.items():
    F['c-' + k] = (lambda tg: lambda p: has(p, O) and bool(p['op'] & tg))(set(tags))
E = {'kqk': lambda p: only(p, 'KQ', 'K'), 'krk': lambda p: only(p, 'KR', 'K') or only(p, 'KRR', 'K'), 'kbbk': lambda p: only(p, 'KBB', 'K') or only(p, 'KBB', 'KB'), 'kbnk': lambda p: only(p, 'KBN', 'K') or only(p, 'KBN', 'KN') or only(p, 'KBN', 'KB'),
 'square': lambda p: only(p, 'K', 'K') and has(p, 'promotion', 'advancedPawn'), 'kpk_win': lambda p: only(p, 'K', 'K') and sum(pc(p)) <= 2, 'kpk_draw': lambda p: only(p, 'K', 'K') and has(p, 'equality'), 'k6th': lambda p: only(p, 'K', 'K') and piece(p) == 6 and sum(pc(p)) <= 4,
 'rookpawn_kpk': lambda p: only(p, 'K', 'K') and has(p, 'equality'), 'rookpawn_def': lambda p: only(p, 'K', 'K') and piece(p) == 6, 'reti': lambda p: only(p, 'K', 'K') and piece(p) == 6 and has(p, 'equality', 'advancedPawn'), 'outside': lambda p: only(p, 'K', 'K') and sum(pc(p)) >= 5,
 'breakthrough': lambda p: only(p, 'K', 'K') and piece(p) == 1 and sum(pc(p)) >= 5 and has(p, 'sacrifice', 'promotion'), 'triang': lambda p: only(p, 'K', 'K') and has(p, 'zugzwang', 'quietMove'), 'protected': lambda p: only(p, 'K', 'K') and sum(pc(p)) >= 3 and piece(p) == 6, 'passed_two': lambda p: only(p, 'K', 'K') and pc(p)[0] >= 2 and has(p, 'promotion', 'advancedPawn'),
 'rvp': lambda p: only(p, 'KR', 'K') and pc(p)[1] >= 1, 'rvp_draw': lambda p: only(p, 'K', 'KR') or only(p, 'KR', 'K') and has(p, 'equality'), 'lucena': lambda p: only(p, 'KR', 'KR') and sum(pc(p)) <= 3 and pc(p)[0] >= 1, 'philidor': lambda p: only(p, 'KR', 'KR') and has(p, 'equality'), 'vancura': lambda p: only(p, 'KR', 'KR') and has(p, 'equality') and piece(p) == 4,
 'rook_vs_apawn': lambda p: only(p, 'KR', 'KR') and pc(p)[1] >= 1 and has(p, 'defensiveMove', 'equality', 'quietMove'), 'saavedra': lambda p: has(p, 'underPromotion'), 'cutoff': lambda p: only(p, 'KR', 'KR') and piece(p) == 4 and sum(pc(p)) <= 5 and not cap(p),
 'wrong_bishop': lambda p: (only(p, 'KB', 'K') or only(p, 'K', 'KB')), 'bishop_rook_pawn_win': lambda p: only(p, 'KB', 'K') or only(p, 'KB', 'KN'), 'knight_pawn_draw': lambda p: only(p, 'KN', 'K') or only(p, 'K', 'KN'), 'opp_bishops': lambda p: only(p, 'KB', 'KB'),
 'q_vs_p': lambda p: only(p, 'KQ', 'K') and pc(p)[1] >= 1, 'qvp_c': lambda p: only(p, 'KQ', 'K') and pc(p)[1] >= 1 and not cap(p), 'qvr': lambda p: only(p, 'KQ', 'KR') or only(p, 'KQ', 'KRR'),
 'corresponding': lambda p: only(p, 'K', 'K') and piece(p) == 6 and has(p, 'long', 'veryLong'), 'connected': lambda p: only(p, 'K', 'K') and pc(p)[0] >= 2, 'fortress_q': lambda p: only(p, 'KR', 'KQ') or only(p, 'KQ', 'KR'), 'rr_active': lambda p: only(p, 'KR', 'KR') and piece(p) == 4 and sum(pc(p)) >= 4,
 'rr_king': lambda p: only(p, 'KR', 'KR') and piece(p) == 6, 'rr_behind': lambda p: only(p, 'KR', 'KR') and has(p, 'advancedPawn'), 'r7': lambda p: only(p, 'KRR', 'KRR') or only(p, 'KRR', 'KR'), 'r2p': lambda p: only(p, 'KR', 'K') and pc(p)[1] >= 2 or only(p, 'KR', 'KR') and pc(p)[1] >= 2,
 'rb_r': lambda p: only(p, 'KRB', 'KR') or only(p, 'KRB', 'KRB'), 'rn_r': lambda p: only(p, 'KRN', 'KR') or only(p, 'KRN', 'KRN') or only(p, 'KRN', 'KRB'), 'r_n': lambda p: only(p, 'KR', 'KN') or only(p, 'KN', 'KR'), 'r_b': lambda p: only(p, 'KR', 'KB') or only(p, 'KB', 'KR'),
 'nvn': lambda p: only(p, 'KN', 'KN'), 'bvn': lambda p: only(p, 'KB', 'KN'), 'nvb': lambda p: only(p, 'KN', 'KB'), 'samebishops': lambda p: only(p, 'KB', 'KB'), 'bb_adv': lambda p: only(p, 'KBB', 'KBN') or only(p, 'KBB', 'KB') or only(p, 'KBB', 'KN'), 'qvq': lambda p: only(p, 'KQ', 'KQ'), 'qp_check': lambda p: only(p, 'KQ', 'KQ') and has(p, 'equality', 'promotion', 'advancedPawn'),
 'q_2r': lambda p: only(p, 'KQ', 'KRR') or only(p, 'KRR', 'KQ'), 'zug': lambda p: has(p, 'zugzwang') and has(p, 'endgame'), 'promo': lambda p: has(p, 'endgame') and has(p, 'promotion') and has(p, 'long', 'veryLong')}
E['shoulder'] = lambda p: only(p, 'K', 'K') and piece(p) == 6 and sum(pc(p)) <= 5
E['rr_side'] = lambda p: only(p, 'KR', 'KR') and piece(p) == 4 and bd(p).gives_check(sol(p))
for k, f in E.items(): F['eg-' + k] = f
# practical endings: a text and real positions, no fixed line
for k, e in {'end_active': 'rr_active', 'end_seventh': 'r7', 'end_zug': 'zug', 'end_promo': 'promo', 'end_bishops': 'bb_adv', 'end_nvb': 'nvb', 'end_queens': 'qvq', 'end_minor': 'rn_r', 'end_rbr': 'rb_r', 'end_rvminor': 'r_b', 'end_q2r': 'q_2r', 'end_checks': 'qp_check'}.items(): F['c-' + k] = E[e]
for k in ('rr_active', 'r7', 'zug', 'promo', 'bb_adv', 'nvb', 'qvq', 'rn_r', 'rb_r', 'q_2r', 'connected'): F.pop('eg-' + k)
# tactics from an opening: puzzles that came up in games with it, solved by the side the course is written for
OPT = {'italian': ('w', ['Italian_Game']), 'petrov_w': ('w', ['Russian_Game', 'Petrovs_Defense']), 'philidor_w': ('w', ['Philidor_Defense']), 'elephant_w': ('w', ['Elephant_Gambit']), 'latvian_w': ('w', ['Latvian_Gambit']), 'damiano_w': ('w', ['Damiano_Defense']),
 'ruy': ('w', ['Ruy_Lopez']), 'scotch': ('w', ['Scotch_Game']), 'vienna': ('w', ['Vienna_Game']), 'alapin': ('w', ['Sicilian_Defense_Alapin']), 'sicilian_w': ('w', ['Sicilian_Defense_Open', 'Sicilian_Defense_Modern', 'Sicilian_Defense_Najdorf', 'Sicilian_Defense_Taimanov', 'Sicilian_Defense_Kan', 'Sicilian_Defense_Nyezhmetdinov', 'Sicilian_Defense_Old_Sicilian']),
 'french_adv': ('w', ['French_Defense_Advance']), 'caro_adv_w': ('w', ['Caro-Kann_Defense_Advance']), 'scandi_w': ('w', ['Scandinavian_Defense']), 'pirc_w': ('w', ['Pirc_Defense']), 'modern_w': ('w', ['Modern_Defense']), 'alekhine_w': ('w', ['Alekhine_Defense']), 'e4_rest_w': ('w', ['Nimzowitsch_Defense', 'Owen_Defense', 'St_George_Defense', 'Borg_Defense']),
 'qg_w': ('w', ['Queens_Gambit']), 'catalan': ('w', ['Catalan_Opening']), 'indian_w': ('w', ['Kings_Indian_Defense', 'Grunfeld_Defense', 'Benoni_Defense']), 'd4_rest': ('w', ['Dutch_Defense', 'Indian_Defense_Budapest', 'Englund_Gambit', 'Queens_Gambit_Declined_Chigorin']), 'london_w': ('w', ['Queens_Pawn_Game_Accelerated_London', 'Queens_Pawn_Game_London']), 'tromp': ('w', ['Trompowsky_Attack']), 'english': ('w', ['English_Opening']),
 'italian_b': ('b', ['Italian_Game']), 'ruy_b': ('b', ['Ruy_Lopez_Morphy', 'Ruy_Lopez_Closed', 'Ruy_Lopez_Exchange']), 'berlin_b': ('b', ['Ruy_Lopez_Berlin']), 'scotch_b': ('b', ['Scotch_Game']), 'fourknights_b': ('b', ['Four_Knights_Game', 'Three_Knights_Opening']), 'vienna_b': ('b', ['Vienna_Game']), 'kg_b': ('b', ['Kings_Gambit']), 'e5_gambits': ('b', ['Bishops_Opening', 'Center_Game', 'Ponziani_Opening', 'Danish_Gambit', 'Kings_Pawn_Game']), 'petrov': ('b', ['Russian_Game', 'Petrovs_Defense']),
 'najdorf': ('b', ['Sicilian_Defense_Najdorf']), 'najdorf2': ('b', ['Sicilian_Defense_Najdorf', 'Sicilian_Defense_Modern']), 'antisic_b': ('b', ['Sicilian_Defense_Closed', 'Sicilian_Defense_Alapin', 'Sicilian_Defense_Bowdler', 'Sicilian_Defense_McDonnell', 'Sicilian_Defense_Smith-Morra']), 'accel': ('b', ['Sicilian_Defense_Accelerated_Dragon', 'Sicilian_Defense_Hyperaccelerated']), 'french_b': ('b', ['French_Defense']), 'caro': ('b', ['Caro-Kann_Defense']), 'scandi_b': ('b', ['Scandinavian_Defense']),
 'kid': ('b', ['Kings_Indian_Defense']), 'kid2': ('b', ['Kings_Indian_Defense']), 'grunfeld': ('b', ['Grunfeld_Defense']), 'd4sys_b': ('b', ['Indian_Defense', 'Trompowsky_Attack', 'Torre_Attack']), 'nimzo': ('b', ['Nimzo-Indian_Defense']), 'nimzo2': ('b', ['Nimzo-Indian_Defense', 'Queens_Indian_Defense']), 'qgd': ('b', ['Queens_Gambit_Declined']), 'slav': ('b', ['Slav_Defense']), 'dutch': ('b', ['Dutch_Defense']), 'benko': ('b', ['Benko_Gambit']), 'english_b': ('b', ['English_Opening', 'Zukertort_Opening', 'Reti_Opening']), 'flank_b': ('b', ['Bird_Opening', 'Nimzo-Larsen_Attack', 'Polish_Opening', 'Hungarian_Opening', 'Vant_Kruijs_Opening', 'Grob_Opening']),
 # the new courses
 'kg_w': ('w', ['Kings_Gambit']), 'dragon_b': ('b', ['Sicilian_Defense_Dragon']), 'svesh_b': ('b', ['Sicilian_Defense_Lasker-Pelikan', 'Sicilian_Defense_Open', 'Sicilian_Defense_Old_Sicilian']), 'twoknights_b': ('b', ['Italian_Game_Two_Knights', 'Italian_Game_Anti-Fried_Liver']), 'semislav_b': ('b', ['Semi-Slav_Defense']), 'benoni_b': ('b', ['Benoni_Defense']), 'qga_b': ('b', ['Queens_Gambit_Accepted']), 'morra_w': ('w', ['Sicilian_Defense_Smith-Morra']),
 'closedsic_w': ('w', ['Sicilian_Defense_Closed', 'Sicilian_Defense_McDonnell', 'Sicilian_Defense_Grand_Prix']), 'french_nc3_w': ('w', ['French_Defense_Winawer', 'French_Defense_Classical', 'French_Defense_Rubinstein', 'French_Defense_Paulsen', 'French_Defense_Steinitz']), 'caro_nc3_w': ('w', ['Caro-Kann_Defense_Classical', 'Caro-Kann_Defense_Karpov', 'Caro-Kann_Defense_Main', 'Caro-Kann_Defense_Bronstein']), 'tarrasch_b': ('b', ['Tarrasch_Defense', 'Queens_Gambit_Declined_Tarrasch']), 'budapest_b': ('b', ['Indian_Defense_Budapest']), 'albin_b': ('b', ['Queens_Gambit_Declined_Albin']), 'pirc_b': ('b', ['Pirc_Defense']), 'modern_b': ('b', ['Modern_Defense']), 'alekhine_b': ('b', ['Alekhine_Defense']), 'philidor_b': ('b', ['Philidor_Defense']),
 'marshall_b': ('b', ['Ruy_Lopez_Marshall', 'Ruy_Lopez_Closed']), 'openruy_b': ('b', ['Ruy_Lopez_Open']), 'taimanov_b': ('b', ['Sicilian_Defense_Taimanov', 'Sicilian_Defense_Paulsen']), 'kan_b': ('b', ['Sicilian_Defense_Kan']), 'stonewall_b': ('b', ['Dutch_Defense']), 'kia_w': ('w', ['Kings_Indian_Attack', 'Reti_Opening', 'Zukertort_Opening']), 'bird_w': ('w', ['Bird_Opening']), 'larsen_w': ('w', ['Nimzo-Larsen_Attack']), 'colle_w': ('w', ['Queens_Pawn_Game_Colle', 'Queens_Pawn_Game_Zukertort']), 'jobava_w': ('w', ['Rapport-Jobava_System']), 'bdg_w': ('w', ['Blackmar-Diemer_Gambit']), 'fourknights_w': ('w', ['Four_Knights_Game']), 'danish_w': ('w', ['Danish_Gambit', 'Center_Game']), 'bishops_w': ('w', ['Bishops_Opening']), 'ponziani_w': ('w', ['Ponziani_Opening']), 'englund_b': ('b', ['Englund_Gambit'])}
def opf(side, pre):
    pre = tuple(pre)
    return lambda p: (p['fen'].split(' ')[1] == 'b') == (side == 'w') and any(t.startswith(pre) for t in p['op']) and (O in p['th'] or int(p['fen'].rsplit(' ', 1)[1]) <= 16)
for k, (sd, pre) in OPT.items(): F['o-' + k] = opf(sd, pre)
for k in ('mc_reti', 'mc_saavedra', 'mc_fischer', 'mc_rubinstein', 'mc_steinitz', 'mc_botvinnik', 'mc_zugzwang', 'mc_kasparov', 'mc_fischer6', 'mc_alekhine', 'mc_marshall', 'mc_short'): F['c-' + k] = None
MASTER = lambda p: has(p, 'superGM', 'masterVsMaster')
# second run (ONLY=second): lessons written after the first run; puzzles used in the first are not used again
SECOND = {'c-op_twice': lambda p: has(p, O) and has(p, 'trappedPiece', 'fork', 'discoveredAttack') and not has(p, 'mate'), 'c-op_trade': lambda p: has(p, O) and has(p, 'intermezzo', 'capturingDefender', 'deflection'),
 'c-op_pin': lambda p: has(p, O) and has(p, 'pin'), 'c-op_bpawn': lambda p: has(p, O) and has(p, 'trappedPiece'), 'c-op_rooks': lambda p: has(p, 'middlegame') and piece(p) == 4 and not cap(p) and not has(p, 'mate'), 'c-op_after': lambda p: has(p, 'middlegame') and has(p, 'quietMove') and not has(p, 'mate'),
 'c-t_halosar': lambda p: any(t.startswith('Blackmar-Diemer') for t in p['op']), 'c-t_greco': lambda p: any(t.startswith(('Owen_Defense', 'English_Defense', 'Nimzowitsch_Defense')) for t in p['op']), 'c-t_modern': lambda p: any(t.startswith(('Modern_Defense', 'Pirc_Defense', 'Rat_Defense')) for t in p['op']) and has(p, O),
 'c-t_dragon': lambda p: any(t.startswith(('Sicilian_Defense_Dragon', 'Sicilian_Defense_Accelerated')) for t in p['op']) and p['fen'].split(' ')[1] == 'b', 'c-t_icbm': lambda p: any(t.startswith(('Zukertort_Opening', 'Reti_Opening', 'Tennison')) for t in p['op']) and has(p, O),
 'c-mc_spassky': lambda p: any(t.startswith('Kings_Gambit') for t in p['op']) and has(p, 'sacrifice', 'mate'), 'c-mc_nezh': lambda p: has(p, 'exposedKing') and has(p, 'quietMove'), 'c-mc_tal': lambda p: has(p, 'sacrifice') and piece(p) == 2 and gives_up(p) and has(p, 'middlegame') and not has(p, 'mate'),
 'c-mc_petrosian': lambda p: has(p, 'sacrifice') and piece(p) == 5 and gives_up(p) and not has(p, 'mate'), 'c-mc_fp': lambda p: only(p, 'KRR', 'KRN') or only(p, 'KRB', 'KRB') or only(p, 'KRB', 'KRN') or only(p, 'KRRB', 'KRRB') or only(p, 'KRRN', 'KRRB'), 'c-mc_unzicker': lambda p: has(p, 'middlegame') and has(p, 'zugzwang', 'trappedPiece'),
 'c-mc_octopus': lambda p: has(p, 'middlegame') and piece(p) == 2 and not cap(p) and to(p) in ('d3', 'e3', 'c3', 'f3', 'd6', 'e6', 'c6', 'f6'), 'c-mc_yusupov': lambda p: has(p, 'kingsideAttack') and has(p, 'mateIn3', 'mateIn4', 'mateIn5'), 'c-mc_euwe': lambda p: has(p, 'deflection', 'attraction') and has(p, 'middlegame') and has(p, 'long', 'veryLong'),
 'c-mc_capa': lambda p: has(p, 'rookEndgame') and piece(p) == 6, 'c-mc_aronian': lambda p: has(p, 'middlegame') and piece(p) == 3 and has(p, 'sacrifice'), 'c-mc_weiyi': lambda p: has(p, 'exposedKing') and has(p, 'sacrifice') and has(p, 'mate'), 'c-mc_carlsen': lambda p: has(p, 'mate') and piece(p) == 5 and gives_up(p) and has(p, 'mateIn2', 'mateIn3')}
THIRD = {'eg-gap_pawns': lambda p: only(p, 'K', 'K') and pc(p)[0] >= 2 and has(p, 'promotion', 'advancedPawn', 'quietMove'), 'eg-corner_race': lambda p: only(p, 'K', 'K') and has(p, 'promotion') and has(p, 'long', 'veryLong'), 'eg-a7_trick': lambda p: only(p, 'KR', 'KR') and has(p, 'skewer', 'advancedPawn'),
 'eg-a7_draw': lambda p: only(p, 'KR', 'KR') and has(p, 'defensiveMove', 'equality'), 'eg-backrank_g': lambda p: only(p, 'KR', 'KR') and sum(pc(p)) <= 4, 'eg-opp_two': lambda p: only(p, 'KB', 'KB') and max(pc(p)) >= 2, 'eg-qr_philidor': lambda p: only(p, 'KQ', 'KR'), 'eg-rb_philidor': lambda p: only(p, 'KRB', 'KR'), 'eg-rb_cochrane': lambda p: only(p, 'KRB', 'KR') or only(p, 'KR', 'KRB'),
 'c-st_flank': lambda p: has(p, 'middlegame')}
THIRD.pop('c-st_flank')
if os.environ.get('ONLY') == 'second': F = SECOND
if os.environ.get('ONLY') == 'third': F = THIRD
# fourth run (ONLY=fourth): the champions' games, and tactics for the courses added in version 146
OPT4 = {'najdorf_w': ('w', ['Sicilian_Defense_Najdorf']), 'nimzo_w': ('w', ['Nimzo-Indian_Defense']), 'kid_w': ('w', ['Kings_Indian_Defense']), 'winawer_b': ('b', ['French_Defense_Winawer', 'French_Defense_Paulsen']),
 'svesh_w': ('w', ['Sicilian_Defense_Lasker-Pelikan', 'Sicilian_Defense_Accelerated', 'Sicilian_Defense_Four_Knights', 'Sicilian_Defense_Old_Sicilian', 'Sicilian_Defense_Kalashnikov']), 'classicsic_b': ('b', ['Sicilian_Defense_Classical', 'Sicilian_Defense_Richter-Rauzer', 'Sicilian_Defense_Sozin', 'Sicilian_Defense_Boleslavsky', 'Sicilian_Defense_Open', 'Sicilian_Defense_Modern']),
 'grunfeld_w': ('w', ['Grunfeld_Defense', 'Neo-Grunfeld']), 'opensic_w': ('w', ['Sicilian_Defense_Kan', 'Sicilian_Defense_Taimanov', 'Sicilian_Defense_Paulsen', 'Sicilian_Defense_Scheveningen', 'Sicilian_Defense_French']), 'qid_w': ('w', ['Queens_Indian_Defense']), 'dragon_w': ('w', ['Sicilian_Defense_Dragon']),
 'ragozin_b': ('b', ['Queens_Gambit_Declined_Ragozin', 'Queens_Gambit_Declined_Vienna', 'Queens_Gambit_Declined_Modern', 'Queens_Gambit_Declined_Three_Knights', 'Queens_Gambit_Declined_Harrwitz']), 'frenchtar_w': ('w', ['French_Defense_Tarrasch']), 'bogo_b': ('b', ['Bogo-Indian_Defense']), 'arkh_b': ('b', ['Ruy_Lopez_Morphy_Defense_Arkhangelsk', 'Ruy_Lopez_Morphy_Defense_Neo-Arkhangelsk', 'Ruy_Lopez_Morphy_Defense_Moller', 'Ruy_Lopez_Morphy_Defense']),
 'scheven_b': ('b', ['Sicilian_Defense_Scheveningen', 'Sicilian_Defense_French']), 'panov_w': ('w', ['Caro-Kann_Defense_Panov', 'Caro-Kann_Defense_Exchange']), 'reti_w': ('w', ['Reti_Opening']), 'kalash_b': ('b', ['Sicilian_Defense_Kalashnikov', 'Sicilian_Defense_Lowenthal', 'Sicilian_Defense_Lasker-Pelikan']),
 'cambridge_b': ('b', ['Queens_Gambit_Declined_Cambridge_Springs', 'Queens_Gambit_Declined_Traditional', 'Queens_Gambit_Declined_Modern', 'Queens_Gambit_Declined']), 'ruyexch_w': ('w', ['Ruy_Lopez_Exchange']), 'dutchcl_b': ('b', ['Dutch_Defense']), 'chigorin_b': ('b', ['Queens_Gambit_Declined_Chigorin', 'Queens_Pawn_Game_Chigorin']),
 'schliemann_b': ('b', ['Ruy_Lopez_Schliemann']), 'oldindian_b': ('b', ['Old_Indian_Defense']), 'torre_w': ('w', ['Torre_Attack', 'Indian_Defense_Torre', 'Queens_Pawn_Game_Torre', 'East_Indian_Defense', 'Queens_Pawn_Game']), 'scotchgam_w': ('w', ['Scotch_Game_Scotch_Gambit', 'Scotch_Game_Haxo', 'Scotch_Game_Goring', 'Scotch_Game']), 'sokolsky_w': ('w', ['Polish_Opening', 'Sokolsky'])}
def fourth():
    import plus_champions as PC
    F4 = {'o-' + k: opf(sd, pre) for k, (sd, pre) in OPT4.items()}
    for g in PC.GAMES:
        a, b = g['theme']; F4['c-ch_' + g['id']] = (lambda a, b, sd: lambda p: a in p['th'] and b in p['th'] and (p['fen'].split(' ')[1] == 'b') == (sd == 'w'))(a, b, g['hero'])
    return F4
if os.environ.get('ONLY') == 'fourth': SECOND = F = fourth()
if __name__ == '__main__':
    RARE = {'equality', 'underPromotion', 'castling', 'superGM', 'doubleBishopMate', 'balestraMate', 'bodenMate', 'vukovicMate', 'dovetailMate'}; OPENK = {n: list(F) for n in range(1, 8)}
    R = {k: {n: [] for n in range(1, 8)} for k in F}; seen = {}; OLD = {x[3] for a in json.load(open('/home/claude/data/pick.json')).values() for b in a.values() for x in b} if F in (SECOND, THIRD) else set(); t0 = time.time(); N = kept = 0
    f = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(open(sys.argv[1], 'rb')), encoding='utf-8')
    rd = csv.reader(f); next(rd); themes = {}; err = {}
    for row in rd:
        N += 1
        if N % 500000 == 0: print(N, kept, int(time.time() - t0), flush=True)
        r = int(row[3])
        if N > 1800000 and N % 100000 == 0: OPENK = {n: [k for k in F if len(R[k][n]) < 40] for n in range(1, 8)}   # enough of the common ones: from here only the lessons that still need positions
        if int(row[4]) > 95 or int(row[5]) < 88 or int(row[6]) < 400:
            if int(row[4]) > 110 or int(row[5]) < 75 or int(row[6]) < 100 or not (RARE & set(row[7].split()) or len(row) > 9 and row[9]): continue
        n = lv(r)
        if not n or row[0] in OLD: continue
        kept += 1; p = {'id': row[0], 'fen': row[1], 'mv': row[2].split(), 'r': r, 'th': set(row[7].split()), 'op': set(row[9].split()) if len(row) > 9 else set()}
        for t in p['th']: themes[t] = themes.get(t, 0) + 1
        for k in OPENK[n]:
            fn = F[k] or MASTER
            L = R[k][n]; c = seen.get((k, n), 0)
            if len(L) >= POOL and random.random() > POOL / (c + 1): 
                # the pool is full: look at only a fair share of the rest
                seen[(k, n)] = c + 1; continue
            try: ok = fn(p)
            except Exception as e: err[k] = str(e); ok = False
            if not ok: continue
            seen[(k, n)] = c + 1; it = [p['fen'], ' '.join(p['mv']), r, p['id']]
            if len(L) < POOL: L.append(it)
            else: L[random.randrange(POOL)] = it
    out = {}; used = set()
    for k in F:
        out[k] = {}
        for n in range(1, 8):
            L = R[k][n]; random.shuffle(L); L.sort(key=lambda x: x[3] in used); pick = L[:8 if k.startswith('o-') else 16 if k.startswith('c-ch_') and n >= 6 else PER]
            for x in pick: used.add(x[3])
            if pick: out[k][n] = sorted(pick, key=lambda x: x[2])
    json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':'))
    print('puzzles', N, 'good', kept, 'errors', err)
    for k in out: print(k, [len(out[k].get(n, [])) for n in range(1, 8)])
    print('themes', sorted(themes.items(), key=lambda x: -x[1]))
