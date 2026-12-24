# Pawn structures. moves: an opening that reaches the structure; paras: what it is (1), plans (2-4), deep notes per depth; arrows for the plans.
G='rgba(46,160,67,.85)'; R='rgba(210,70,60,.85)'
def a(s,c): return [{'from':x[:2],'to':x[2:],'color':c} for x in s.split()]
STRUCT = [
dict(id='benoni', title='The Benoni: a centre pawn against a majority', orientation='b', moves='d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7 Be2 O-O O-O Re8 Nd2 Na6', paras=[
 'Black has traded his e-pawn for White\'s c-pawn. White has more pawns in the centre, and Black has three pawns against two on the queenside.',
 'White wants to push e4-e5. If the pawns roll forward, Black is crushed. White prepares it with f4, or he keeps e4 safe with f3 and puts a knight on c4, where it attacks the d6-pawn.',
 'Black pushes ...b5, with help from ...a6 and ...Rb8, and he presses on the e-file and on the long diagonal with the g7-bishop.',
 'The structure is sharp: both sides have a pawn majority, and the one who gets his pawns moving first is usually better.'],
 arrows=a('d2c4 e4e5',R)+a('b7b5 e8e4',G), deep=[(3,5,'The c4-square is White\'s best knight square. That is why Black often answers a knight on c4 with ...b5 or trades it with ...Nb6 or ...Ne5.'),(5,7,'Typical exchange: Black gives his light-squared bishop for the f3-knight with ...Bg4 and ...Bxf3. White loses a guard of e5, and Black has a little more room for his other pieces.')]),
dict(id='caro', title='The Caro structure: d4 against c6 and e6', orientation='w', moves='e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6', paras=[
 'White\'s d4-pawn has more space. Black has a solid wall on c6 and e6, with an open d-file between them. It appears in the Caro-Kann, the Scandinavian and the Rubinstein French.',
 'White uses his space: a knight on e5, a queen on e2 or f3, and the pawn breaks d4-d5 or c4-c5. With castling on opposite sides he can also attack.',
 'Black wants to trade a few pieces, because then the space means less. His breaks are ...c5 and, less often, ...e5. After ...c5 the d4-pawn often disappears, and the game is equal.',
 'In the endgame White has a small plus because of his majority on the queenside, but Black\'s structure has no weak pawn.'],
 arrows=a('f3e5 d4d5',G)+a('c6c5',R), deep=[(3,5,'Ask before every black ...c5: can White answer d4-d5? If the d5-square is well guarded, the break is good.'),(5,7,'White often plays c4-c5 to stop the break ...c5 for good. The price is the d5-square: a black knight will live there.')]),
dict(id='grunfeld', title='The big centre: Grünfeld', orientation='b', moves='d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Rb1 O-O Be2', paras=[
 'White has pawns on c3, d4 and e4. Black has no pawn in the centre at all, but his pieces look at it from the side.',
 'Black attacks d4 again and again: ...c5, ...Nc6, ...Bg4 and the bishop on g7 all aim at that pawn. The aim is to make it move, or to trade it.',
 'White wants to push d4-d5 at the right moment. A passed pawn on d5 or d6 can decide the game, and with the queens on, e4-e5 and h4-h5 lead to an attack.',
 'If the queens come off, Black\'s queenside majority and his active king often give him a good endgame.'],
 arrows=a('d4d5 h2h4',R)+a('c5d4 g7d4',G), deep=[(3,5,'Black should trade on d4 only when it helps him. Often it is better to keep the tension, because White\'s pieces are tied to the pawn.'),(5,7,'After d4-d5 look at the c3-pawn and the long diagonal: the g7-bishop is suddenly free, and the d5-pawn needs constant help.')]),
dict(id='openfile', title='One open e-file: the symmetrical centre', orientation='w', moves='e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4', paras=[
 'Pawns on d4 and d5, and no e-pawns: this comes from the Exchange French, the Petrov and some lines of the Queen\'s Gambit. Everything is symmetrical, so the first small difference counts.',
 'The rooks meet on the e-file. The side that controls it can bring a rook to e1 and a knight to e5, the best square on the board.',
 'If all the rooks are traded on the e-file, the game is close to a draw. To play for a win, keep some rooks, or change the structure with c4.',
 'With c4 White gets an isolated pawn or more space, and the symmetry is gone. Black has the same idea with ...c5.'],
 arrows=a('f1e1 f3e5 c2c4',G)+a('f8e8 f6e4',R), deep=[(3,5,'A knight on e5 or e4 is strong only when it cannot be chased by the f-pawn. If the enemy plays f3 or ...f6, look at the hole on e3 or e6.'),(5,7,'Do not copy your opponent for ever. The side to move can break the symmetry when his threat comes first.')]),
dict(id='scheven', title='The small centre: Scheveningen', orientation='b', moves='e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6 Be2 Be7 O-O O-O f4 Nc6 Be3 a6', paras=[
 'Black has two pawns on d6 and e6, and an open c-file. White has a pawn on e4 and more space. The small centre is very flexible: no white piece gets a square on d5 or f5.',
 'White attacks on the kingside: f4, g4 or f4-f5 against the e6-pawn. When the e6-pawn moves to e5 or takes on f5, the square d5 becomes free for a knight.',
 'Black plays on the c-file and with ...b5 and ...Bb7 against the e4-pawn. His freeing move is ...d5: when it works, Black is at least equal.',
 'The rule for both: White has to attack, because in the endgame Black\'s extra centre pawn is good for him.'],
 arrows=a('f4f5 g2g4',R)+a('b7b5 d6d5',G), deep=[(3,5,'White\'s other break is e4-e5. It attacks the f6-knight and opens lines, so Black must look at it before every quiet move.'),(5,7,'The exchange sacrifice ...Rxc3 belongs to this structure. When the e4-pawn falls after it, Black usually has enough.')]),
dict(id='ruy', title='The closed centre with tension: Ruy Lopez', orientation='w', moves='e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7', paras=[
 'White has pawns on d4 and e4, Black on d6 and e5. The pawns stand face to face, and nobody has to take. This is called tension.',
 'White has three choices: close the centre with d5 and gain space, take on e5 or c5 and use the d5-square, or simply wait and improve his pieces. The famous knight path is d2-f1-g3 or e3, looking at f5.',
 'Black holds e5 and waits for his chance: ...exd4 opens the e-file and the c-file, and ...d5 frees his game when White is slow.',
 'The side that releases the tension too early usually helps the other one. Keep it as long as your pieces can still get better.'],
 arrows=a('b1d2 d4d5',G)+a('d6d5 e5d4',R), deep=[(3,5,'After d4-d5 the centre is closed: White has more space, and Black needs ...f5 or play on the c-file. Then piece moves are slower, and plans count more than single threats.'),(5,7,'The knight that reaches f5 forces Black to choose: let it stand there, or take it and open the e-file or the g-file for White.')]),
dict(id='triangle', title='The Slav triangle: c6, d5, e6', orientation='b', moves='d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 Bd6', paras=[
 'Black has built a triangle on c6, d5 and e6. It is as solid as a wall, but the c8-bishop is locked in behind it.',
 'Black has two ways to free himself: ...dxc4 followed by ...b5 or ...c5, and ...e5 in the centre. Both open a way for the c8-bishop.',
 'White has more space. His natural move is e4: after the trades in the centre he gets open lines for his bishops and rooks.',
 'The big question for Black is always the light-squared bishop. If it finds a good diagonal, usually on b7 after ...b5 and ...c5, his game is fine.'],
 arrows=a('e3e4',R)+a('e6e5 d5c4 c6c5',G), deep=[(3,5,'Wait with ...dxc4 until White has moved his bishop from f1. Then he has to spend a second move to take back.'),(5,7,'After ...dxc4, ...b5 and ...c5 Black gives White the centre and gets the c-file, the long diagonal and quick piece play. White must act in the centre at once.')]),
]
