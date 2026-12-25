"""Calculation for masters: ten lessons with the hardest puzzles of the Lichess database (practice made by pickhard.py; the seven depths start at about 1500 and end above 2750)"""
GMCALC = [
dict(id='gc_candidates', title='Candidate moves: write the list before you count', say=[
 'Strong players do not calculate more moves than others. They calculate the right moves. So before you go deep, make a short list: two, three or four candidate moves.',
 'Look for them in a fixed order: checks, captures, threats, and then the quiet moves that improve a piece or take a square away.',
 'Then follow each candidate once, to a clear end, and compare the ends. Do not jump back and forth between the lines: this costs the most time and gives the most mistakes.'],
 deep=[(5,7,'When every candidate fails, look at why. The reason why the best one fails is often the hint for a move that was not on your list: change the order of the moves, or first remove the piece that spoils the line.')]),
dict(id='gc_quiet', title='The quiet killer', say=[
 'The hardest moves to find are not the sacrifices. They are the calm moves in the middle of a forcing line: a king step, a small rook move, a pawn move that takes one square away.',
 'You miss them because you look only at checks and captures. So whenever your forcing line stops one step before the goal, ask: what if I do nothing forcing here? Has he a good defence at all?',
 'If the answer is no, the quiet move wins.'],
 deep=[(5,7,'A quiet move is possible when he has no checks and no strong threats. So first count his forcing moves. If there are none, you have a free move, and the position is decided by how well you use it.')]),
dict(id='gc_defence', title='Calculate for the defender', say=[
 'Many combinations fail because of one good defence that the attacker did not look at. Strong players change sides in their head after every move: what would I play now if I were him?',
 'Look for three kinds of defence: giving material back, a check in between, and a counterattack on your queen or king.',
 'In this practice you are the defender. Usually only one move holds. Find it, and check that it really holds against his strongest answer.'],
 deep=[(5,7,'When you must choose between two bad-looking positions, take the one in which he has to find only moves. This is not a trick, it is probability.')]),
dict(id='gc_between', title='The move in between, five moves deep', say=[
 'After a capture we expect the recapture. Exactly there strong players look for something else: a check, a bigger threat, an attack on the queen.',
 'Such a move in between changes the whole line, because the captured piece does not run away. You can take back one move later, in a better position.',
 'Use this habit: at every recapture in your line, stop for a second, for both sides.'],
 deep=[(5,7,'When there are several captures in a row, the order can matter more than the captures themselves. Try each order once before you decide.')]),
dict(id='gc_hunt', title='The long king hunt', say=[
 'When a king is driven across the board, lines become very long. But they are also narrow: he has often only one or two legal moves.',
 'So do not be afraid of the length. Follow the king step by step and ask at every step: which squares does he have left?',
 'Look for the moment when a check only helps him, and a quiet move that closes the last door is better.'],
 deep=[(5,7,'Before you start a hunt, make sure that you have at least a draw in your hand, usually a perpetual check. Then you can look for the win without fear.')]),
dict(id='gc_sacrifice', title='The sacrifice without a clear end', say=[
 'Some sacrifices can be calculated to the end. Others cannot. Then you need a judgement at the end of your line: how many of my pieces attack, how many of his defend, and can new pieces join?',
 'The rule of thumb: the attack needs more pieces near the king than the defence has. The queen counts double.',
 'In this practice the sacrifice can be calculated, but the line is long. Go to the end before you play it.'],
 deep=[(5,7,'Mark a stop in your line where you must be able to say "I am better here", even without seeing the finish. If you cannot find such a stop, the sacrifice is a gamble.')]),
dict(id='gc_endgame', title='Endgames that must be calculated', say=[
 'In endgames general rules help, but many positions are decided by one exact move. Pawns run, kings race, and one tempo changes everything.',
 'Calculate forcing lines first: pawn pushes and checks. Then compare who queens first and what happens one move after that.',
 'Do not stop at the new queen. The next check often decides.'],
 deep=[(5,7,'Always look at the move that seems to lose time: a king step, or a rook move behind the pawn. In endgames zugzwang and the tempo are real weapons.')]),
dict(id='gc_pawnend', title='Deep pawn endings', say=[
 'Pawn endings are pure calculation. There is no guessing: every position is won, drawn or lost, and you can find out which.',
 'Work with key squares, the opposition and the square of the pawn. They make your lines shorter, because you can stop as soon as you reach a position that you know.',
 'And count the spare pawn moves of both sides before the first move.'],
 deep=[(5,7,'Before you trade the last pieces, calculate the pawn ending to the end. This is the most important calculation in the whole game, because there is no way back.')]),
dict(id='gc_zugzwang', title='Zugzwang: win by waiting', say=[
 'Sometimes every move makes his position worse. Then the best thing you can do is nothing: a move that changes nothing and gives him the turn.',
 'Look for it when he has few moves left: his pawns are blocked and his pieces guard something important.',
 'Ask: if he had to move now, what would he lose? If the answer is "something", look for a way to pass the move to him.'],
 deep=[(5,7,'Zugzwang also exists in the middlegame, when all his pieces are tied to defensive jobs. Then do not hurry. Take the last free moves away, one by one.')]),
dict(id='gc_all', title='Everything together', say=[
 'In a real game nobody tells you the theme. The positions in this lesson are long, and several ideas are mixed in each of them.',
 'Use the whole method: list the candidates, follow each one once, change sides after every move, and judge the last position.',
 'Give yourself time. Ten minutes for one position are better than ten positions in ten minutes.'],
 deep=[(5,7,'Write your line down before you play the first move. Then compare it with the solution. The place where your line leaves the solution shows you what to train.')]),
]
