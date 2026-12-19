# Rewritten thin lessons (same ids, so progress is kept) and new strategy and calculation lessons.
# Imported by curriculum.py: OVERRIDES replace lessons with the same id, MORE_LESSONS are added.
S = lambda t, a=None: ('say', t, a or [])
M = lambda san, t='': ('move', san, t)
A = lambda san, t='': ('ask', san, t)
F = lambda fen, t='', a=None: ('fen', fen, t, a or [])
G = 'rgba(46,160,67,.85)'; R = 'rgba(210,70,60,.85)'; O = 'rgba(230,140,30,.9)'
def ar(s, col=G): return [{'from': x[:2], 'to': x[2:4], 'color': col} for x in s.split()]

OVERRIDES = [
dict(id='st_seventh', unit='strategy', title='Open files and the seventh rank', fen='2r3k1/pp3ppp/2p5/8/8/2P5/PP3PPP/3R2K1 w - - 0 25', orientation='w', steps=[
  S('Rooks need open files. White\'s rook owns the open d-file. Black\'s rook on c8 has no open file at all: the c6-pawn blocks it. One rook is active, the other is a spectator.', ar('d1d8', G) + ar('c8c6', R)),
  S('An open file is a road. The rook uses it to reach the seventh rank, where enemy pawns stand side by side and cannot protect each other. Find the move.'),
  A('Rd7|Kf1', 'Rd7! The rook reaches the seventh rank. It attacks b7 and keeps the black king from coming out via e7 or d7.'),
  M('Rb8', 'Black must protect b7 with the rook, which becomes even more passive.'),
  S('Now Black can only wait. When the opponent has no active plan, improve your worst piece. Which one is it?'),
  A('Kf1|g3|h4', 'The king! In an endgame the king is a fighting piece. It walks towards the centre while the rook holds Black down.'),
  M('g6', 'Black makes an escape square for the king.'),
  A('Ke2|g3|h4|Rc7', 'Good: White improves step by step. The king heads for d3 and c4, or the rook goes to c7 to hit c6.'),
  S('Remember three ideas. Put rooks on open files. Use the file to reach the seventh rank. Two rooks on the seventh ("pigs on the seventh") are even stronger: they attack every pawn on the rank and often force mate or perpetual check.'),
]),
dict(id='st_passed', unit='strategy', title='Passed pawns must be pushed', fen='8/5pk1/6p1/1P5p/8/6P1/5PKP/8 w - - 0 40', orientation='w', steps=[
  S('A passed pawn has no enemy pawns in front of it or on the files next to it. Nothing can stop it except pieces. Nimzowitsch said a passed pawn has a "lust to expand". White has a passed b-pawn.', ar('b5b8', G)),
  A('b6|Kh3|Kf3', 'Push it! The pawn needs only two more moves to promote.'),
  S('The rule of the square: draw a square from the pawn to its promotion square, here b6-b8-d8-d6. If the defending king cannot step into that square on its move, the pawn promotes by itself. Black\'s king on g7 is far outside it.', ar('b6b8 b8d8 d8d6 d6b6', O)),
  M('Kf6', 'Black tries to catch it anyway.'),
  A('b7', 'Keep going.'),
  M('Ke7'),
  M('b8=Q', 'A new queen. The king was one move too slow, exactly as the square said.'),
  F('1r4k1/5ppp/8/P7/8/8/5PPP/R5K1 w - - 0 1', 'The second rule: rooks belong behind passed pawns (Tarrasch). White\'s rook supports the a-pawn from behind: the further the pawn goes, the more squares the rook controls. Black\'s rook will have to stop the pawn from the front.', ar('a1a5', G)),
  A('a6|Kf1|h4', 'Good. The pawn advances, or the king comes first; both keep White\'s rook behind the pawn.'),
  M('Ra8', 'Black\'s rook goes in front of the pawn. It has no other job now.'),
  S('Compare the rooks. White\'s rook can leave the a-file at any moment; Black\'s rook is tied to a8. White\'s king now walks to the queenside or eats Black\'s kingside pawns.'),
  F('8/5k2/8/3p4/3N4/8/5K2/8 w - - 0 1', 'The defender\'s rule: blockade a passed pawn. A knight standing right in front of the pawn is the ideal blockader: the pawn cannot push it away, and the knight still works in all directions.', ar('d4d5', O)),
]),
dict(id='st_majority', unit='strategy', title='Pawn majorities: a healthy majority wins', fen='4k3/1pp2ppp/p1p5/8/4P3/8/PPP2PPP/4K3 w - - 0 1', orientation='w', steps=[
  S('This is the pawn ending of the Exchange Ruy Lopez. Both sides have seven pawns. White has four against three on the kingside. Black has four against three on the queenside, but the c-pawns are doubled.', ar('e4e8 f2f8', G) + ar('c7c6', R)),
  S('A majority is useful only if it can make a passed pawn. White\'s kingside majority can. Black\'s cannot: three white pawns hold four black ones because two of them stand on the same file.'),
  A('Ke2|Kd2', 'First the king: in a pawn ending it is the strongest piece. It goes to the centre.'),
  M('Ke7'),
  A('Ke3|Kd3|f4', 'The king keeps coming.'),
  M('Kd6'),
  A('Kf4|Kd4|f4', 'The king supports the kingside majority.'),
  M('Ke6'),
  S('Now push the majority. The rule: the candidate pawn goes first. That is the pawn with no enemy pawn in front of it, here the e-pawn.'),
  A('e5|h4|g4', 'The majority starts moving. White will play f4, g4 and f5 to create a passed pawn, and Black has no answer on the queenside.'),
  S('Lasker won many games with this ending, and it is why the Exchange Ruy is still played. When you choose a pawn structure, look at the majorities: a healthy one is a winning plan for the endgame.'),
]),
dict(id='st_trades', unit='strategy', title='When to trade pieces', fen='r4rk1/pp3ppp/2n2n2/3p4/8/2N1PN2/PP3PPP/R4RK1 w - - 0 16', orientation='w', steps=[
  S('Trades change the character of a position. Four rules help. Trade when you are ahead in material. Trade your bad pieces for the opponent\'s good ones. Trade the defenders of a weakness. Avoid trades when you have more space or are attacking the king.'),
  S('Here Black has an isolated pawn on d5. In the middlegame it gives Black open lines and activity. In the endgame it is just a weak pawn. So White wants to trade pieces.', ar('d5d5', O)),
  A('Rfd1|h3|Rac1|Rad1|Nd4', 'Good. The rooks go to the files that matter: d1 aims at the isolated pawn, c1 at the open c-file.'),
  M('Rfd8', 'Black protects d5.'),
  A('Nd4|Rac1|h3|Rd2', 'The knight goes to d4, the square in front of the isolated pawn. From there it blockades d5 and offers a trade.'),
  M('Nxd4', 'Black trades.'),
  A('Rxd4|exd4', 'Recapture. Every trade removes a black piece that could have used the open lines.'),
  S('Black\'s isolated pawn will be weaker with each trade, and White\'s king can come to d4 in the endgame. In positions with an isolated pawn, the defending side trades; the side with the isolated pawn avoids trades and attacks.'),
]),
dict(id='calc_cct', unit='calc', title='Checks, captures, threats', fen='r1b1k2r/ppppnppp/2n2q2/2b5/3NP3/2P1B3/PP3PPP/RN1QKB1R w KQkq - 0 7', orientation='w', steps=[
  S('Before every move in a sharp position, list the forcing moves: first all checks, then all captures, then all threats, for both sides. Forcing moves leave your opponent the fewest answers, so they are the easiest to calculate.'),
  S('Start with the opponent. Black\'s queen and the c5-bishop both aim at your d4-knight, and the queen also hits f2.', ar('f6f2 c5d4', R)),
  A('Qd2|Nc2|Nf3|Nxc6|Qe2', 'Good: you protected d4 or moved the knight to safety. Spotting what the opponent threatens is half of calculation.'),
  F('r1bqk1nr/pppp1ppp/2n5/2b1p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 4 4', 'Now look for your opponent\'s checks and captures in a position from the opening. White has just played Qh5. List White\'s threats against your king.', ar('h5f7 c4f7', R)),
  A('Qe7|g6|Qf6', 'Right. f7 is attacked twice and protected only by the king: Qxf7 would be mate. Any move that defends f7 works.'),
  S('The habit: before every move, ask "what are the checks, captures and threats?" first for your opponent, then for you. Do it every move and you will blunder far less, and you will find more combinations.'),
]),
dict(id='calc_blunder', unit='calc', title='The blunder check', fen='r2qkb1r/pp2pppp/2n2n2/3p4/3P2b1/2N1PN2/PP3PPP/R1BQKB1R w KQkq - 0 6', orientation='w', steps=[
  S('Before you touch a piece, do a blunder check: after my move, what are all of my opponent\'s checks and captures? Which of my pieces are undefended?'),
  S('Here White wants to play Qb3, hitting b7. It looks good, so check it first.', ar('d1b3', O)),
  A('Qb3|Be2|h3|Bb5', 'Fine. Before Qb3 you should see the replies: ...Bxf3 gxf3 damages your pawns, and ...Na5 attacks the queen. A five-second check like this saves points every game.'),
  F('rnbqkbnr/ppp2ppp/8/3pp3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3', 'Another everyday check: are all my pieces protected? Black has just played ...d5 against your e4-pawn.', ar('d5e4', R)),
  A('exd5|Nxe5|Nc3|d3', 'Good. Now one more check: after exd5, can Black take back on d5? Yes, with the queen, but then Nc3 gains time on it. That is the point of the blunder check: you look one move further.'),
  S('Make it a ritual: decide on a move, then before playing it look at all checks and captures for your opponent. Most lost games are lost by one move that this ritual would have caught.'),
]),
]

MORE_LESSONS = [
dict(id='st_bishoppair', unit='strategy', title='The bishop pair', orientation='b', steps=[
  S('Two bishops together control both colours of squares from far away. In open positions they are often worth more than a bishop and a knight, or two knights. The Exchange Ruy Lopez shows how both sides play around them.'),
  M('e4'), M('e5'), M('Nf3'), M('Nc6'), M('Bb5'), M('a6'),
  M('Bxc6', 'White gives up the bishop pair to double Black\'s c-pawns.'),
  M('dxc6', 'Take towards the centre: your bishops get open diagonals.'),
  M('O-O', 'White castles and prepares d4.'),
  S('Black has two bishops and quick development; White has the healthier pawns. Black\'s rule: keep the bishops and open the position. White\'s rule: keep it closed and trade a pair of bishops.'),
  A('f6|Bg4|Qd6|Qf6', 'Good. ...f6 is the most solid way to hold e5; ...Bg4 develops at once.'),
  M('d4', 'White opens the centre to trade pieces and use the kingside majority.'),
  M('exd4'),
  M('Nxd4'),
  S('Now gain space and kick the knight. Which pawn move does both?'),
  A('c5|Ne7', 'Yes, ...c5 chases the knight and opens the diagonals for your bishops.'),
  S('In the endgame that follows, Black\'s bishops are the long-term trump, while White hopes the healthy kingside majority will decide. Remember: with the bishop pair, open the position; against it, keep it closed and trade one bishop.'),
]),
dict(id='st_knightbishop', unit='strategy', title='Good knight against bad bishop', fen='3b2k1/5p1p/3p2p1/p2Pp3/P3P3/1N4P1/5P1P/6K1 w - - 0 1', orientation='w', steps=[
  S('Black\'s bishop is "bad": Black\'s pawns on a5, d6 and e5 stand on dark squares, the bishop\'s own colour, so it only defends them. White\'s knight has no such problem: it can go to any square.', ar('d8a5 d8e7', R)),
  S('The plan with the better minor piece is slow and simple: bring the king forward, then use the knight to attack the pawns that the bishop must protect.'),
  A('Kf1|Nd2|Kg2', 'The king starts its walk to the queenside, where it can attack the pawns together with the knight.'),
  M('Kf8'),
  A('Ke2|Nd2', 'Keep coming.'),
  M('Ke7'),
  A('Kd3|Nd2', 'The king reaches d3. The next stops are c4 and b5, or the knight goes to c4 to hit a5 and d6.'),
  S('Notice that Black\'s bishop has no target at all: White\'s pawns on a4, d5 and e4 are on light squares, out of its reach. A good knight against a bad bishop is often a winning endgame, even with equal pawns.'),
]),
dict(id='st_breaks', unit='strategy', title='Pawn breaks: how to open the position', orientation='b', steps=[
  S('When the pawns lock, the game is decided by pawn breaks: pawn moves that attack the enemy chain and open lines. Every pawn structure has its breaks. The French Defence is the clearest example.'),
  M('e4'), M('e6'), M('d4'), M('d5'),
  M('e5', 'White locks the centre and gains space.'),
  S('White\'s pawn chain runs d4-e5. Attack its base, the d4-pawn. Which break is it?', ar('d4e5', O)),
  A('c5|Bd7|Ne7', 'Yes, ...c5 hits the base of the chain, d4. If it falls, e5 hangs in the air.'),
  M('c3', 'White supports d4.'),
  M('Nc6', 'More pressure on d4.'),
  M('Nf3'),
  M('Qb6', 'Three pieces now hit d4.'),
  S('Black\'s second break is ...f6, against the head of the chain, e5. With ...c5 and ...f6 Black opens both the c-file and the f-file.'),
  S('The rule: attack a pawn chain at its base. In every structure, ask yourself which pawn moves open lines for your pieces, and prepare them with your pieces first.'),
]),
dict(id='calc_count', unit='calc', title='Counting attackers and defenders', fen='r1bqkb1r/pp3ppp/2n1pn2/3p4/2PP4/2N2N2/PP3PPP/R1BQKB1R w KQkq - 0 6', orientation='w', steps=[
  S('Most tactics in the centre come down to counting. When a pawn or piece is attacked, count the attackers and the defenders. If there are more attackers, you can usually win it.'),
  S('Look at d5. White attacks it with the c4-pawn and the c3-knight. Black defends it with the e6-pawn, the f6-knight and the queen.', ar('c4d5 c3d5', G) + ar('e6d5 f6d5 d8d5', R)),
  S('Two attackers against three defenders: taking on d5 does not win anything, it only changes the structure. Develop instead, and add pressure later with Bg5 or Qb3.'),
  A('Bg5|cxd5|a3|Bf4|g3', 'Good. Bg5 pins the f6-knight: a pinned defender does not count fully, so d5 is now under real pressure.'),
  S('The rules: count attackers and defenders; a pinned piece is a weak defender; and when values differ, count the material, not only the number of pieces. Trading a pawn for a pawn is equal, trading a knight for a pawn is not.'),
]),
]

MORE_LESSONS += [
dict(id='def_perpetual', unit='defence', title='Perpetual check', fen='3r1rk1/5p1p/8/8/8/8/3Q1PPP/6K1 w - - 0 1', orientation='w', steps=[
  S('You are two rooks down. In a normal game that is lost, but chess has a rescue: perpetual check. If you can check the enemy king forever, the game is a draw by repetition.'),
  S('Black\'s king has lost the g-pawn. The g5- and f6-squares are open to your queen, and the king cannot escape to f8 because its own rook stands there.', ar('d2g5 g5f6', O)),
  A('Qg5+', 'Check! The king has only one square.'),
  M('Kh8'),
  A('Qf6+', 'Check again, from the other side.'),
  M('Kg8'),
  A('Qg5+', 'And again. Black cannot escape the checks, so the position repeats and the game is drawn.'),
  S('How to find perpetuals: look for an exposed king with few squares, and two or three squares from which your queen can check it in turn. Before you resign, always ask: can I check forever?'),
]),
dict(id='def_fortress', unit='defence', title='The fortress: the wrong bishop', fen='8/5k2/8/4K2P/8/8/4B3/8 b - - 0 1', orientation='b', steps=[
  S('White is a bishop and a pawn up, yet this is a draw if you know one trick. White\'s pawn will queen on h8, a dark square. White\'s bishop moves on light squares, so it can never drive your king out of the h8-corner.', ar('h5h8', O)),
  S('A fortress is a position the stronger side cannot break, however long it tries. Here the fortress is your king in the corner. Go there.'),
  A('Kg7|Kg8|Kf8', 'Yes: the king heads for the h8-corner. Once it gets there, White can never win.'),
  M('Bd3', 'White tries to keep your king away.'),
  A('Kh8|Kh6|Kg8', 'Good. Your king reaches the corner or stays next to it. White can only stalemate you or let you shuffle forever.'),
  S('Remember the rule: with a rook\'s pawn, a bishop that does not control the promotion square cannot win against a king in the corner. The same idea holds many fortresses: when you are worse, look for a set-up the opponent cannot break, then just wait.'),
]),
dict(id='def_stalemate', unit='defence', title='Stalemate: trick and trap', fen='7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', orientation='w', steps=[
  S('Stalemate means the side to move has no legal moves and is not in check. It is a draw. For the winning side it is a trap; for the losing side it is a hope.'),
  S('You are winning easily. Black\'s king is in the corner. Careful: Qf7?? would take away every square without giving check, and the game would be a draw by stalemate.', ar('f1f7', R)),
  A('Qf8#', 'Checkmate. The queen gives check along the eighth rank, and your king covers g7 and h7.'),
  F('6k1/8/8/8/8/6q1/7R/7K w - - 0 1', 'Now you are the one losing: Black has a queen against your rook. Your king on h1 has no moves at all. That is your chance: if you can get rid of the rook, it is stalemate or a dead draw.', ar('h2h8', O)),
  A('Rg2', 'Rg2! The rook attacks the queen and blocks it. If Black takes, Qxg2+ Kxg2 leaves king against king: a draw. Black\'s queen must run, and your rook keeps checking or offering itself.'),
  S('Rh8+ looks tempting, but after ...Kf7 the black king walks out of the checks and you lose. The desperado rook only works when it cannot be ignored: Rg2 attacks the queen and gives Black no good answer. When your king has no moves, look for a way to give away your last piece.'),
]),
]
