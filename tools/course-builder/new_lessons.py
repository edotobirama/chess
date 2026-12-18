# New lesson units: checkmate patterns and attacking the king. Imported by curriculum.py.
S = lambda t, a=None: ('say', t, a or [])
M = lambda san, t='': ('move', san, t)
A = lambda san, t='': ('ask', san, t)
F = lambda fen, t='', a=None: ('fen', fen, t, a or [])
G = 'rgba(46,160,67,.85)'; R = 'rgba(210,70,60,.85)'; O = 'rgba(230,140,30,.9)'
def ar(s, col=G): return [{'from': x[:2], 'to': x[2:4], 'color': col} for x in s.split()]

NEW_LESSONS = [
# ---------------- Unit: checkmate patterns ----------------
dict(id='mp_backrank', unit='mates', title='The back-rank mate', orientation='w', steps=[
  F('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', 'Black\'s king is behind its own three pawns. They were meant to protect it, but now they block every escape square.', ar('g8f8 g8h8', R)),
  S('A rook or a queen that reaches the eighth rank gives mate, because the king cannot step forward. Find the mate.'),
  A('Re8#', 'Checkmate! The rook covers the whole back rank and the pawns on f7, g7 and h7 take away every flight square.'),
  S('How to avoid it in your own games: make "luft", an escape square, with h3 (or ...h6) once the rooks are off the back rank, and keep a rook or a minor piece guarding your first rank.'),
]),
dict(id='mp_smothered', unit='mates', title='The smothered mate', orientation='w', steps=[
  F('3r3k/6pp/8/3Q2N1/8/8/6PP/6K1 w - - 0 1', 'Black\'s king is in the corner, surrounded by its own pieces. A lone knight can give mate when the king has no free squares at all. This is Philidor\'s Legacy.', ar('g5f7 d5g8', O)),
  S('Start with a check that drives the king into the corner.'),
  A('Nf7+', 'Check! The king has only one square to go to.'),
  M('Kg8', 'The king steps out.'),
  S('Now a double check: move the knight so that both the knight and the queen give check.'),
  A('Nh6+', 'Double check! The knight checks from h6 and the queen now checks along the d5-g8 diagonal. The king must move.'),
  M('Kh8', 'Back into the corner.'),
  S('Now the famous sacrifice: give the queen on g8 so that the rook has to take it and fill the last free square.'),
  A('Qg8+', 'The queen sacrifice! The king cannot take because the knight on h6 guards g8, so the rook must take, and that fills the king\'s last free square.'),
  M('Rxg8', 'Forced.'),
  A('Nf7#', 'Smothered mate! The king is boxed in by its own rook and pawns, and the knight gives mate.'),
]),
dict(id='mp_anastasia', unit='mates', title='Anastasia\'s mate', orientation='w', steps=[
  F('5rk1/5ppp/8/3N3Q/8/4R3/5PPP/6K1 w - - 0 1', 'A knight on e7 controls g8 and g6. If the h-file opens, a rook gives mate on it. This pattern is called Anastasia\'s mate.', ar('d5e7', O)),
  S('First bring the knight to e7 with check.'),
  A('Ne7+', 'Check! The king has only one square.'),
  M('Kh8'),
  S('Now open the h-file with check. Look at h7.'),
  A('Qxh7+', 'The queen sacrifice opens the h-file. The king must take.'),
  M('Kxh7'),
  A('Rh3#', 'Checkmate! The rook checks down the h-file, the knight covers g8 and g6, and Black\'s own g7-pawn takes the last square.'),
]),
dict(id='mp_arabian', unit='mates', title='The Arabian mate', orientation='w', steps=[
  F('7k/R7/5N2/8/8/8/6PP/6K1 w - - 0 1', 'A rook and a knight together are deadly against a king in the corner. This is one of the oldest known mates, from Arabic manuscripts over a thousand years old.'),
  S('The knight on f6 covers g8 and h7. Find the mate with the rook.'),
  A('Rh7#', 'Checkmate! The rook gives check and covers g7, the knight protects the rook and covers g8.'),
  S('Remember the shape: knight on f6 (or f3), rook on h7 (or h2), king in the corner.'),
]),
dict(id='mp_boden', unit='mates', title='Boden\'s mate', orientation='w', steps=[
  F('2kr4/pp1n4/2n5/8/5B2/5Q2/8/5BK1 w - - 0 1', 'Black has castled long. Two bishops on crossing diagonals can give mate when the king is boxed in by its own pieces. This is Boden\'s mate, from a game played in London in 1853.'),
  S('The bishop on f4 already controls b8 and c7. Find the queen sacrifice that opens the a6-c8 diagonal.'),
  A('Qxc6+', 'The queen sacrifice! Black must take with the b-pawn, and that opens the diagonal to c8.'),
  M('bxc6'),
  A('Ba6#', 'Checkmate! The two bishops cross: a6 checks along a6-c8, f4 covers b8 and c7, and Black\'s own rook and knight on d8 and d7 block the rest.'),
]),
dict(id='mp_epaulette', unit='mates', title='The epaulette mate', orientation='w', steps=[
  F('3rkr2/8/8/8/8/1Q6/8/4K3 w - - 0 1', 'Black\'s rooks stand on both sides of the king, like the epaulettes on a uniform\'s shoulders. They take away the king\'s side squares.'),
  S('Find the queen move that gives mate.'),
  A('Qe6#', 'Checkmate! The queen covers d7, e7 and f7, and the king\'s own rooks block d8 and f8.'),
  S('The lesson: pieces next to your king can be as dangerous as enemy pieces when they block its escape.'),
]),
dict(id='mp_damiano', unit='mates', title='Damiano\'s mate: queen and pawn', orientation='w', steps=[
  F('5rk1/5p2/6P1/7Q/8/8/8/6K1 w - - 0 1', 'A pawn on g6 next to the black king is a powerful attacker: it protects h7 and f7. With the queen it gives Damiano\'s mate, first published in 1512.'),
  A('Qh7#', 'Checkmate! The pawn on g6 protects the queen, the queen covers g7 and h8, and Black\'s own rook and pawn block f8 and f7.'),
  S('In real games this pattern appears after a pawn advances to g6 (or h6) against a castled king: always look for a queen check on h7 or g7.'),
]),
# ---------------- Unit: attacking the king ----------------
dict(id='at_greek', unit='attack', title='The Greek gift: Bxh7+', orientation='w', steps=[
  F('rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', 'The classic bishop sacrifice on h7. Check the recipe: White has a bishop on d3, a knight that can jump to g5 and a queen that can reach h5. Black has no knight on f6 to guard h7, and no bishop on e7 to take on g5.', ar('d3h7 f3g5 d1h5', O)),
  S('Here every ingredient is there. Find the sacrifice.'),
  A('Bxh7+', 'The Greek gift! The bishop is given up to drag the king forward.'),
  M('Kxh7', 'Black takes. (Declining with ...Kh8 just leaves White a pawn up with an attack.)'),
  A('Ng5+', 'The knight checks and opens the way for the queen.'),
  M('Kg8', 'The safest-looking retreat.'),
  A('Qh5|Qd3', 'The queen joins the attack and threatens mate on h7. Black\'s only defence is ...Qxg5, giving up the queen for the knight: White wins.'),
  S('Before you play Bxh7+ in a game, check the defences: can Black answer Ng5+ with ...Bxg5, ...Kg6 or ...Kh6, or bring a knight to f6? If none of them works, the sacrifice wins.'),
]),
dict(id='at_rooklift', unit='attack', title='Open the h-file against a fianchetto', orientation='w', steps=[
  F('r1bq1rk1/pp2ppbp/2np1np1/8/3NP3/2N1BP2/PPPQ2PP/R3KB1R w KQ - 0 1', 'A Dragon-style position: Black\'s king hides behind the g7-bishop and the pawns on f7, g6 and h7. White\'s plan is old and simple: open the h-file and swap off the defending bishop.', ar('h2h5 e3h6', O)),
  S('Start the attack: push the h-pawn so it can hit g6.'),
  A('h4|O-O-O|g4|Bc4', 'The h-pawn marches towards h5 to break open the kingside. (Castling long first is just as good.)'),
  S('The full plan: O-O-O, Bh6 to trade the g7-bishop, h5 and hxg6, then Qh6 and mate on h7. Against a fianchetto, trading the fianchetto bishop removes the king\'s best defender.'),
]),
dict(id='at_battery', unit='attack', title='The queen and bishop battery', orientation='w', steps=[
  F('5rk1/5pp1/8/8/8/3Q4/8/1B4K1 w - - 0 1', 'A queen in front of a bishop on the same diagonal is called a battery. Aimed at h7, it is one of the most common attacking weapons against a castled king.', ar('b1h7', O)),
  S('Black has no h-pawn and no knight on f6. Find the mate.'),
  A('Qh7#', 'Checkmate! The queen checks on h7 and the bishop on b1 protects her along the same diagonal.'),
  S('In your games: when your bishop points at h7, put the queen in front of it (Qd3, Qc2 or Qe4). Black must always keep a knight on f6 or a pawn on h7 or g6 against this battery.'),
]),
]
