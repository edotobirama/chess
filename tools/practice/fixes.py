"""Corrections of older lessons whose first source was edited by hand in data/*.js. Applied by build.py after the old additions are taken out;
every correction can be applied again without harm."""
def rep(l, a, b):
    n = 0
    for s in l['steps']:
        for k in ('say', 'then'):
            if a in s.get(k, ''): s[k] = s[k].replace(a, b); n += 1
    if not n and not any(b in s.get(k, '') for s in l['steps'] for k in ('say', 'then')): raise SystemExit(f"{l['id']}: text not found: {a[:60]}")
def smothered(l):
    # before, the queen could also mate on d8 at once; now the smothered mate is the only win
    l['steps'][0]['fen'] = '4r2k/6pp/8/3Q2N1/8/8/1q4PP/6K1 w - - 0 1'
    l['steps'][0]['say'] = "Black's king is in the corner, surrounded by its own pieces, and Black threatens to win with his queen and rook. A lone knight can give mate when the king has no free squares at all. This is Philidor's Legacy."
def hanging(l):
    # before, 3.Bc4 Nxe4 4.Nxe4 d5 won the piece back; after 3.Nf3 the knight is really free
    s = next(s for s in l['steps'] if s.get('san') in ('Bc4', 'Nf3')); s['san'] = 'Nf3'
    s = next(s for s in l['steps'] if s.get('ask')); s['then'] = 'Correct. Black won a pawn and lost a knight: White is 2 points ahead. If Black attacks the knight with ...d5, it simply steps away.'
def castle(l):
    # before, castling allowed ...Nd4 with gain of material; this is a normal position from the Scandinavian Defence
    l['steps'][0]['fen'] = 'r3kbnr/ppp1pppp/2n5/3q4/6b1/5N2/PPPPBPPP/RNBQK2R w KQkq - 4 5'
    s = next(s for s in l['steps'] if s.get('san') == 'O-O-O'); s['say'] = "Black castles on the queen's side: the king goes to c8 and the rook to d8, straight onto the half-open d-file."
def saavedra(l):
    s = [s for s in l['steps'] if s.get('ask')][-1]; assert s['san'] == 'Kb3'; s['accept'] = ['Kb3']   # Kc3 lets Black draw
    rep(l, 'but the pawn is one step from promoting', 'but the pawn needs only two more steps to promote')
FIX = {'mp_smothered': smothered, 'b_hanging': hanging, 'b_castle': castle, 'mc_saavedra': saavedra}
def apply(L):
    for l in L:
        if l['id'] in FIX: FIX[l['id']](l)
