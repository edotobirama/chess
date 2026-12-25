"""Grandmaster strategy: ten lessons for strong players. Format as in plus_strategy.STRATEGY; examples and practice come from mine3.py."""
GMSTRAT = [
dict(id='gs_prophy', title='Prophylaxis: find his plan first', mine=['gs_prophy'], say=[
 'Weak players ask: what do I want to do? Strong players ask first: what does my opponent want to do? If his next move is strong, it is often best to stop it, even when you have a nice move of your own.',
 'Use a simple trick. Imagine that you pass, and he moves twice. What would he play? That move is his plan.',
 'Then look for a move that stops the plan and also helps you. A move that does both is almost always good. The world champion Tigran Petrosian was famous for it.'],
 deep=[(3,5,'Do not stop every threat. If his plan is slow or bad, let him play it, and use your move for something better.'),
 (6,7,'The best prophylactic moves do not look like defence. They improve a piece, and only later you see that the enemy plan has disappeared. When you compare two good moves, choose the one that takes more options away.')]),
dict(id='gs_pawnsac', title='The positional pawn sacrifice', mine=['gs_pawnsac'], say=[
 'A pawn can be given without any mate or attack in sight. In return you get active pieces, open lines, a strong square, or time while he goes to fetch the pawn.',
 'Ask three questions before you give it. Which of my pieces get better at once? Which of his pieces are out of play after the capture? And can he simply give the pawn back?',
 'If two of your pieces wake up and one of his goes to sleep, the pawn is a fair price.'],
 deep=[(3,5,'Count the moves that he loses: taking the pawn, bringing the piece back, finishing his development. Three free moves are worth about a pawn.'),
 (6,7,'A good positional sacrifice does not need to win the pawn back. Judge the position as if the material were equal: who has the easier moves? If it is clearly you, the engine usually agrees.')]),
dict(id='gs_ocb', title='Opposite bishops in the middlegame', mine=['gs_ocb'], say=[
 'In an endgame, bishops of opposite colours often mean a draw. With queens and rooks on the board it is the other way round: they help the side that attacks.',
 'The reason is simple. Your bishop attacks squares of one colour, and his bishop can never protect them. So on this colour you play with one piece more.',
 'Bring the queen, a rook and your bishop to the squares of that colour near his king. Your extra pieces decide, not your extra pawns.'],
 deep=[(3,5,'Keep the queens when you attack, trade them when you defend. This one decision often decides the game.'),
 (6,7,'The initiative is worth more than material here. Strong players give a pawn, sometimes two, to be the one who attacks. Put your own pawns on the colour that his bishop cannot reach.')]),
dict(id='gs_isolani', title='The isolated pawn: when to push', mine=['gs_isolani'], say=[
 'An isolated pawn in the centre gives space and open lines. In the endgame it is a weakness. So the side that has it must use it in the middlegame.',
 'The most important idea is the push: d4-d5 for White, ...d5-d4 for Black. The pawn gives itself, and all lines behind it open at the same moment.',
 'The push works when more of your pieces stand ready behind it than his. So bring the rooks and bishops first, and look at every move whether it already works.'],
 deep=[(3,5,'Against an isolated pawn do two things: put a knight on the square in front of it, and trade the light pieces one after another.'),
 (6,7,'The push does not have to win something. If it leads to a position with open lines, where you are one move ahead in development, it is already good. If the pieces come off without any gain, wait with it.')]),
dict(id='gs_manoeuvre', title='The knight journey: think in squares, not in moves', mine=['gs_manoeuvre'], say=[
 'A knight is slow. It needs three or four moves to change its place. Strong players do not look for the next move of the knight, they look for its best square.',
 'So ask: if I could put this knight on any square, where would it be strongest? Then find the way backwards from that square.',
 'Sometimes the way goes through the first rank. A step back is no loss when the last step brings the knight to a square where nobody can chase it.'],
 deep=[(3,5,'A long journey is possible only when the centre is closed or quiet. In an open position three slow moves are too many.'),
 (6,7,'Choose the road on which the knight threatens something on the way, so that he has no free moves. And check which road he can disturb with a pawn.')]),
dict(id='gs_tension', title='Keep the tension', mine=['gs_tension'], say=[
 'Two pawns stand against each other, and both sides can take. Beginners take at once, because the tension is uncomfortable. But the one who takes often helps the other side: he opens a line for him or brings his piece to the centre.',
 'Keep the tension as long as time works for you. Every useful move you make makes the capture better for you and worse for him.',
 'Take only when you have a reason: the capture wins something, it breaks his structure, or he is about to play a good move himself.'],
 deep=[(3,5,'Before you capture, look which enemy piece takes back. If it was a bad piece before, leave the pawns alone.'),
 (6,7,'The player who can wait longer is the one who is better developed. So in tense positions first make the moves you need anyway, and choose the moment of the capture when he has only bad moves left.')]),
dict(id='gs_transform', title='Change one advantage into another', mine=['gs_transform'], say=[
 'You have a wonderful knight in the enemy camp. Should you ever trade it for a passive bishop? Yes, if you get something better for it.',
 'An advantage is not there to look at. A strong knight can become an open file, an open file can become the seventh rank, and the seventh rank can become a pawn.',
 'Fischer showed this in 1971 against Petrosian: he gave his perfect knight for a poor bishop, and his rooks came in.'],
 deep=[(3,5,'Ask before the trade: which of his pieces defends everything? Often it is exactly the ugly one. A bad bishop can be a good defender.'),
 (6,7,'The best moment for a change is when he has just got used to your old advantage. All his pieces stand against the knight, and suddenly the fight is about a file.')]),
dict(id='gs_fix', title='Fix the weakness on the colour of your bishop', mine=['gs_fix'], say=[
 'A pawn that can move is hard to attack: when you come, it steps forward. So first stop it, and then attack it. This is called fixing a weakness.',
 'With a bishop on the board, look at the colour. His pawns should be fixed on squares of the colour of your bishop. There they are targets, and they block his own bishop if it has the same colour.',
 'Often a quiet pawn move at the edge is enough. It takes the last free step away from his pawns.'],
 deep=[(3,5,'Your own pawns belong on the other colour: then your bishop has free lines, and his bishop finds no targets.'),
 (6,7,'Do it before the endgame starts. A move like a4-a5 or h4-h5 costs nothing in the middlegame, and twenty moves later it decides the bishop ending.')]),
dict(id='gs_queenless', title='The middlegame without queens', mine=['gs_queenless'], say=[
 'The queens are gone early, and there are still rooks and light pieces on the board. This is not an endgame yet. The kings are safer, but plans, weak squares and open files matter more than ever.',
 'The king should stay near the centre. He does not need to castle any more, and later he is close to the action.',
 'Small things grow here: a better knight, a file, a pawn on the wrong colour. Improve one thing after another, because there is no attack that disturbs you.'],
 deep=[(3,5,'Before you trade the queens, compare the light pieces. The side with the better ones is happy about the trade.'),
 (6,7,'Magnus Carlsen wins many games in exactly this phase. The method: no risk, every move improves something, and he has to find only good moves for a long time.')]),
dict(id='gs_wings', title='Change the wing in one move', mine=['gs_wings'], say=[
 'A defender brings his pieces to the place where you attack. At that moment the other side of the board is empty.',
 'The queen and the rooks can cross the whole board in one move. So keep a free rank for them, the third or the fourth, and choose the moment when his pieces cannot follow.',
 'Count the pieces on each side: yours and his. Attack where you have more, not where it looks nicest.'],
 deep=[(3,5,'A piece in the centre can go to both sides. If you have space in the centre, you change wings faster than he does.'),
 (6,7,'Good preparation for such a switch is a threat on the first wing that ties his pieces, even if you never carry it out. The threat holds them there, and the blow comes on the other side.')]),
]
