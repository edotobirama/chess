import os
"""Builds data/curriculum.js: concept lessons (opening principles, strategy, calculation) and tactic motif lessons
from the Lichess puzzle set. Every ask-move is checked with Stockfish."""
import json, chess, chess.engine, re, sys
S = lambda t, a=None: ('say', t, a or [])
M = lambda san, t='': ('move', san, t)
A = lambda san, t='': ('ask', san, t)
F = lambda fen, t='', a=None: ('fen', fen, t, a or [])
G = 'rgba(46,160,67,.85)'; R = 'rgba(210,70,60,.85)'; O = 'rgba(230,140,30,.9)'
def ar(s, col=G): return [{'from': x[:2], 'to': x[2:4], 'color': col} for x in s.split()]

LESSONS = [
# ---------------- Unit 1: opening principles ----------------
dict(id='op_centre', unit='principles', title='Fight for the centre', orientation='w', steps=[
  S('The four squares in the middle, d4, e4, d5 and e5, are the most important on the board. A piece in the centre controls more squares and can reach either side quickly.', ar('d4d5 e4e5 d5d4 e5e4', O)),
  M('e4', 'White puts a pawn in the centre. It controls d5 and f5, and opens lines for the queen and the bishop.'),
  M('e5', 'Black does the same: an equal share of the centre.'),
  S('Now White wants to develop a piece and attack e5 at the same time. Find the move.'),
  A('Nf3', 'Yes! The knight develops towards the centre and attacks the e5-pawn. One move, two jobs.'),
  M('Nc6', 'Black defends e5 and develops too.'),
  M('d4', 'White challenges the centre again: if Black takes, White recaptures with a piece that stands in the middle.'),
  S('The rule: occupy the centre with pawns, control it with pieces, and do not let your opponent have it for free.'),
]),
dict(id='op_develop', unit='principles', title='Develop: knights before bishops', orientation='w', steps=[
  S('In the opening, every move should bring a new piece into play. Knights usually come out before bishops, because their best squares (f3, c3, f6, c6) are clear early, while the bishops wait to see where they belong.'),
  M('e4'), M('e5'), M('Nf3', 'Knight out.'), M('Nc6', 'Knight out.'),
  M('Bc4', 'Now the bishop knows its best diagonal: aiming at f7.'),
  M('Bc5', 'Black copies.'),
  S('Count the pieces that are out: each side has two, and each side can castle next move. Moving the same piece twice, or pushing too many pawns, falls behind in this count.'),
  A('O-O', 'Right: castle now. Your king is safe and the rook comes towards the centre.'),
]),
dict(id='op_king', unit='principles', title='Castle early: the king in the centre', orientation='w', steps=[
  S('A king left in the centre is in danger as soon as lines open. Here is a famous example: the Fried Liver Attack.'),
  M('e4'), M('e5'), M('Nf3'), M('Nc6'), M('Bc4'), M('Nf6'),
  M('Ng5', 'White attacks f7 twice: with the knight and the bishop.'),
  M('d5', 'Black blocks the bishop. Good so far.'),
  M('exd5'),
  M('Nxd5', 'A natural recapture, but now the black king is still in the centre and f7 is weak.'),
  S('White can sacrifice the knight to drag the king out. Find it!'),
  A('Nxf7', 'The Fried Liver! The knight is given up to pull the king into the open.'),
  M('Kxf7'),
  M('Qf3+', 'The queen checks and attacks the d5-knight, which is pinned to the king.'),
  M('Ke6', 'The king must protect the knight, and now it stands in the middle of the board.'),
  M('Nc3', 'More pieces join the attack. Black\'s king will be hunted for the rest of the game.'),
  S('The lesson: castle early, before the centre opens. And do not leave f7 (or f2) weak while your king is still on e8.'),
]),
dict(id='op_queen', unit='principles', title='Don\'t bring the queen out too early', orientation='b', steps=[
  S('The queen is your strongest piece, so the opponent can chase it with weaker pieces and gain time. Here White does just that.'),
  M('e4'), M('e5'),
  M('Qh5', 'The queen comes out on move two: it attacks e5 and aims at f7.'),
  S('Protect e5 and develop a piece at the same time. Find the best move.'),
  A('Nc6', 'Yes: the knight develops and protects e5.'),
  M('Bc4', 'Now Qxf7 would be mate: f7 is attacked twice.'),
  S('Block the attack on f7 while hitting the queen. Find it.'),
  A('g6', 'Exactly. The queen must move again: Black gains time.'),
  M('Qf3', 'Threatening mate on f7 again.'),
  A('Nf6', 'Block and develop. Black has two pieces out and is ready for ...Bg7, ...O-O and ...Nd4 with tempo on the queen.'),
  S('The rule: develop minor pieces first. An early queen usually loses time.'),
]),
dict(id='op_legal', unit='principles', title='Punish greed: Légal\'s mate', orientation='w', steps=[
  S('Sometimes a pin is not really a pin. In this famous trap, Black thinks the knight on f3 is pinned to the queen.'),
  M('e4'), M('e5'), M('Nf3'), M('d6'), M('Bc4'),
  M('Bg4', 'Black pins the knight to the white queen.'),
  M('Nc3'),
  M('g6', 'A slow move. Black is not developing his kingside.'),
  S('White can ignore the pin! Find the knight move that wins material.'),
  A('Nxe5', 'If Black takes the queen with 5...Bxd1, then 6.Bxf7+ Ke7 7.Nd5 is checkmate. And if 5...dxe5, then 6.Qxg4 wins a pawn.'),
  S('The pin was never real: the knight could move because White had a mate ready. You can play the whole trap in the Opening traps unit.'),
  S('The lesson: before grabbing material, look at the checks and captures your opponent gets after it.'),
]),
# ---------------- Unit 3: strategy ----------------
dict(id='st_outpost', unit='strategy', title='Outposts: a knight that cannot be chased', orientation='w', steps=[
  S('An outpost is a square in the enemy half that the enemy pawns can never attack. A knight placed there is a monster. In the Sveshnikov Sicilian, the d5-square is the classic outpost.'),
  M('e4'), M('c5'), M('Nf3'), M('Nc6'), M('d4'), M('cxd4'), M('Nxd4'), M('Nf6'), M('Nc3'),
  M('e5', 'Black gains time and space, but leaves a hole on d5: no black pawn can ever cover it again.', ),
  M('Ndb5'), M('d6'), M('Bg5'), M('a6'), M('Na3'), M('b5'),
  M('Bxf6', 'White removes the knight that could guard d5.'),
  M('gxf6'),
  S('Now find the square for White\'s knight.', ar('c3d5', O)),
  A('Nd5', 'The knight lands on the outpost. No pawn can chase it, and from d5 it eyes c7, e7, f6 and b6.'),
  S('Black\'s compensation is the two bishops and the ...f5 break. But remember the idea: create a hole in the enemy camp, then plant a knight in it.'),
]),
dict(id='st_seventh', unit='strategy', title='Open files and the seventh rank', fen='5rk1/pp3ppp/2p5/8/8/2P5/PP3PPP/3R2K1 w - - 0 25', orientation='w', steps=[
  S('Rooks need open files. White owns the open d-file. The next goal is the seventh rank, where the rook attacks pawns from the side and traps the enemy king on the back rank.'),
  A('Rd7', 'The rook reaches the seventh rank. It hits b7 and f7, and Black must defend passively.'),
  M('Rb8', 'Black has to protect b7.'),
  S('Now the white rook dominates and the black rook is tied down. White improves the king next with Kf1, Ke2 and Ke3, while Black can do nothing active.'),
]),
dict(id='st_minority', unit='strategy', title='The minority attack', orientation='w', steps=[
  S('In the Carlsbad structure (White pawns a2, b2, d4, e3; Black pawns a7, b7, c6, d5), White attacks with fewer pawns on the queenside: b4-b5. The aim is to leave Black with a weak pawn on c6 or d5.'),
  M('d4'), M('d5'), M('c4'), M('e6'), M('Nc3'), M('Nf6'), M('cxd5'), M('exd5'), M('Bg5'), M('Be7'), M('e3'), M('c6'), M('Bd3'), M('Nbd7'), M('Qc2'), M('O-O'), M('Nf3'), M('Re8'), M('O-O'), M('Nf8'),
  M('Rab1', 'The rook supports the b-pawn.', ),
  M('Ng6', 'Black regroups towards the kingside.'),
  S('Start the minority attack.', ar('b2b4 b4b5', O)),
  A('b4', 'The b-pawn advances. Next b5: after ...cxb5 Black gets an isolated d5-pawn; after bxc6 bxc6 Black has a weak c6-pawn on an open file.'),
  S('Black\'s counterplay is on the kingside, with ...Ne4 and ...f5. That is the typical race of this structure.'),
]),
dict(id='st_passed', unit='strategy', title='Passed pawns must be pushed', fen='8/5pk1/6p1/1P5p/8/6P1/5PKP/8 w - - 0 40', orientation='w', steps=[
  S('A passed pawn has no enemy pawns in front of it or on the files next to it. Its "lust to expand", as Nimzowitsch put it, ties down the enemy pieces. Here White has a passed b-pawn.'),
  A('b6|Kh3|Kf3', 'Pushing the pawn (or first bringing the king closer) wins. The black king has to run to the queenside, and then the white king eats the kingside pawns.'),
  S('Remember: the further a passed pawn advances, the more enemy force it ties down. A passed pawn on the sixth rank is worth almost a piece.'),
]),
dict(id='st_majority', unit='strategy', title='The queenside majority', fen='8/pp3pkp/6p1/8/8/6P1/PPP2PK1/8 w - - 0 30', orientation='w', steps=[
  S('Material is equal: five pawns each. But White has three pawns against two on the queenside, and Black has three against two on the kingside. A healthy majority can create a passed pawn.'),
  S('Usually a queenside majority is an advantage in the endgame: its passed pawn appears far from the kings. Here Black\'s pieces are a little better placed, so White must use the majority actively.'),
  A('c4', 'The candidate pawn (the one without an opponent on its file) goes first: c4, then b4 and c5 or b5. "Candidate first" is the rule for creating a passed pawn.'),
]),
dict(id='st_bishop', unit='strategy', title='Good and bad bishops', orientation='w', steps=[
  S('A bishop is "bad" when its own pawns stand on squares of its colour and block it. In the French Advance, Black\'s light-squared bishop on c8 is shut in by the pawns on e6 and d5.'),
  M('e4'), M('e6'), M('d4'), M('d5'), M('e5'), M('c5'), M('c3'), M('Nc6'), M('Nf3'), M('Qb6'), M('a3'), M('c4'), M('Nbd2'), M('Na5'), M('Be2'),
  M('Bd7', 'The bad bishop looks for a way out, for example via b5 to trade itself off.'),
  M('O-O'),
  S('White\'s pawns are on dark squares, d4 and e5, so White\'s light-squared bishop is the good one: it has open diagonals. A useful rule: put your pawns on the colour opposite to your remaining bishop.', ar('e2b5 d7b5', O)),
]),
dict(id='st_opposite', unit='strategy', title='Opposite-side castling: the pawn storm', orientation='w', steps=[
  S('When the kings castle on opposite sides, both sides can throw their pawns at the enemy king without weakening their own. It becomes a race: speed matters more than material.'),
  M('e4'), M('c5'), M('Nf3'), M('d6'), M('d4'), M('cxd4'), M('Nxd4'), M('Nf6'), M('Nc3'), M('g6'), M('Be3'), M('Bg7'), M('f3'), M('O-O'), M('Qd2'), M('Nc6'), M('Bc4'), M('Bd7'),
  M('O-O-O', 'The Yugoslav Attack against the Dragon: the kings are on opposite sides.'),
  M('Rc8'), M('Bb3'), M('Ne5'),
  S('White\'s plan: h4-h5 to open the h-file, Bh6 to trade the Dragon bishop, and mate on h7. Black\'s plan: ...Nc4, ...Rxc3 sacrifices and ...b5-b4 against White\'s king.', ar('h2h4 h4h5 e3h6', G) + ar('e5c4 c8c3', R)),
  A('Kb1|h4|a3|Rhe1', 'Both are typical: h4 starts the storm, Kb1 first makes the king a little safer. In these races, one tempo often decides.'),
]),
dict(id='st_prophylaxis', unit='strategy', title='Prophylaxis: what does my opponent want?', orientation='w', steps=[
  S('Before every move, ask: what does my opponent want to do? Stopping his best idea is often stronger than pushing your own. The Italian Game is full of such moves.'),
  M('e4'), M('e5'), M('Nf3'), M('Nc6'), M('Bc4'), M('Bc5'), M('c3'), M('Nf6'), M('d3'), M('d6'), M('O-O'), M('O-O'), M('Re1'), M('a6'),
  S('Black wants ...b5, kicking the bishop and gaining space. Prevent it.', ar('b7b5', R)),
  A('a4', 'a4 stops ...b5. It is not an attacking move: it simply takes away the opponent\'s idea.'),
  M('Ba7'),
  S('Next Black would like ...Bg4, pinning the knight. Stop that too.', ar('c8g4', R)),
  A('h3', 'h3 takes g4 from the bishop (and from the knight). Two quiet moves, and Black\'s two active ideas are gone.'),
]),
dict(id='st_trades', unit='strategy', title='When to trade pieces', fen='r4rk1/pp3ppp/2n2n2/3p4/8/2N1PN2/PP3PPP/R4RK1 w - - 0 16', orientation='w', steps=[
  S('Trades change the character of a position. Four rules help: trade when you are ahead in material; trade your bad pieces for the opponent\'s good ones; trade the defenders of a weakness; and avoid trades when you have more space or attack the king.'),
  S('Here Black has an isolated pawn on d5. In the middlegame it gives Black activity, but every trade makes it weaker: in an endgame it is just a target. So White wants to blockade it and swap pieces.', ar('f3d4', O)),
  A('Nd4|Rfd1|Rac1|Nb5|b3', 'Good. The knight on d4 blockades the isolated pawn, and White can now offer trades: Nxc6, Rfd1 and Rac1 pile up on the pawn.'),
]),
# ---------------- Unit 7: calculation ----------------
dict(id='calc_cct', unit='calc', title='Checks, captures, threats', fen='r1b1k2r/ppppnppp/2n2q2/2b5/3NP3/2P1B3/PP3PPP/RN1QKB1R w KQkq - 0 7', orientation='w', steps=[
  S('Before every move in a sharp position, list the forcing moves: first all checks, then all captures, then all threats, for both sides. Forcing moves leave your opponent the fewest answers, so they are the easiest to calculate.'),
  S('In this position, look at Black\'s threats first: the queen and the c5-bishop both aim at your d4-knight and at f2.', ar('f6f2 c5d4', R)),
  A('Qd2|Nc2|Nf3|Nxc6|Qe2', 'Good: you protected d4, or moved the knight to safety. Spotting what the opponent threatens is half of calculation.'),
  S('The habit: checks, captures, threats. Do it every move and you will blunder far less.'),
]),
dict(id='calc_blunder', unit='calc', title='The blunder check', fen='r2qkb1r/pp2pppp/2n2n2/3p4/3P2b1/2N1PN2/PP3PPP/R1BQKB1R w KQkq - 0 6', orientation='w', steps=[
  S('Before you touch a piece, do a blunder check: after my move, what are all of my opponent\'s checks and captures? Which of my pieces are undefended?'),
  S('Here White wants to play Qb3, hitting b7. It looks good, so check it.', ar('d1b3', O)),
  A('Qb3|Be2|h3|Bb5', 'Fine. Before playing Qb3 you should see that after ...Bxf3 gxf3 your pawns are damaged but b7 still hangs; and that ...Na5 attacks the queen. A five-second check like this saves points every game.'),
]),
]

from new_lessons import NEW_LESSONS  # checkmate patterns and attacking the king
LESSONS += NEW_LESSONS
from lessons_more import OVERRIDES, MORE_LESSONS  # rewritten thin lessons (same ids) and new lessons
_ov = {L['id']: L for L in OVERRIDES}
LESSONS = [_ov.get(L['id'], L) for L in LESSONS]
_pos = {}
for L in MORE_LESSONS:  # insert each new lesson after the last lesson of its unit
    idx = [i for i, x in enumerate(LESSONS) if x['unit'] == L['unit']]
    LESSONS.insert(idx[-1] + 1 if idx else len(LESSONS), L)

MOTIFS = [
  ('fork', 'Fork', 'One piece attacks two or more targets at once. The opponent can save only one.'),
  ('pin', 'Pin', 'A piece cannot move without exposing a more valuable piece behind it. Pinned pieces are targets: attack them again.'),
  ('skewer', 'Skewer', 'Like a pin in reverse: a valuable piece is attacked and must move, and the piece behind it falls.'),
  ('discoveredAttack', 'Discovered attack', 'One piece moves out of the way and uncovers an attack by the piece behind it. The moving piece can make its own threat at the same time.'),
  ('doubleCheck', 'Double check', 'Two pieces give check at once. The king must move: no capture or block can answer both checks.'),
  ('deflection', 'Deflection', 'Force a defending piece away from the square or piece it guards.'),
  ('attraction', 'Decoy (attraction)', 'Sacrifice to lure a piece, often the king, onto a square where it can be hit by a tactic.'),
  ('capturingDefender', 'Removing the defender', 'Capture the piece that guards a key square or piece, then win what it was guarding.'),
  ('backRankMate', 'Back-rank mate', 'A king trapped behind its own pawns can be mated on the back rank by a rook or queen.'),
  ('intermezzo', 'In-between move', 'Instead of the expected recapture, first play a forcing move (a check or threat) that improves your position.'),
  ('clearance', 'Clearance', 'Move a piece out of the way, often with tempo, to open a square or line for another piece.'),
  ('trappedPiece', 'Trapped piece', 'A piece with no safe squares can be attacked and won.'),
  ('hangingPiece', 'Hanging piece', 'Undefended pieces are the easiest tactical targets. Always look for them, for both sides.'),
  ('mateIn2', 'Mate in two', 'Checks first: forcing moves are the shortest path to mate.'),
  ('discoveredCheck', 'Discovered check', 'Move a piece out of the way to give check with the piece behind it. The moving piece can then capture or attack anything, because the opponent must answer the check first.'),
  ('sacrifice', 'Sacrifice', 'Give up material to get something bigger: mate, more material back, or a winning attack. Calculate the forcing line to its end before you give anything.'),
  ('quietMove', 'Quiet move', 'Not every winning move is a check or a capture. A quiet move can set up a threat that cannot be stopped, or take away the last escape square.'),
  ('defensiveMove', 'Defensive move', 'Sometimes the best move only defends: it stops the opponent\'s threat and keeps your advantage. Look at the opponent\'s threats before your own.'),
  ('exposedKing', 'Exposed king', 'A king without pawn cover is a target. Bring pieces towards it and open lines with checks; the attack often plays itself.'),
  ('advancedPawn', 'Advanced pawn', 'A pawn on the sixth or seventh rank is worth far more than a pawn: it threatens to promote and ties down the defence.'),
  ('promotion', 'Promotion', 'Clear the way for a pawn to promote: deflect the blocker, win the square in front of it, or sacrifice to break through.'),
  ('zugzwang', 'Zugzwang', 'Any move the opponent makes worsens the position. Often the winning move is a waiting move that hands over the duty to move.'),
  ('interference', 'Interference', 'Put a piece between an enemy piece and the square or piece it protects, cutting the line of defence.'),
  ('xRayAttack', 'X-ray attack', 'A piece attacks through an enemy piece. When the front piece is traded or moves, the piece behind it is exposed.'),
  ('attackingF2F7', 'Attacking f2 and f7', 'At the start f2 and f7 are protected only by the king. Many early attacks and traps aim at these squares.'),
  ('kingsideAttack', 'Kingside attack', 'When both kings have castled short, attacks often break through with sacrifices on h7, g7 or f7, or with a pawn storm.'),
  ('hookMate', 'Hook mate', 'A rook protected by a knight, itself protected by a pawn, mates the king on the edge of the board.'),
  ('operaMate', 'Opera mate', 'A rook mates on the back rank, protected by a bishop from far away. Named after Morphy\'s Opera Game of 1858.'),
  ('pillsburysMate', 'Pillsbury\'s mate', 'A rook mates on the g-file or the back rank while a bishop on the long diagonal covers the escape square.'),
  ('enPassant', 'En passant', 'A pawn that has just moved two squares can be captured as if it had moved one. Sometimes this rare capture is the winning move.'),
]

def check_lessons():
    eng = chess.engine.SimpleEngine.popen_uci(os.environ.get('STOCKFISH', '/usr/games/stockfish').split('|'))
    out = []; probs = []
    for L in LESSONS:
        b = chess.Board(L.get('fen') or chess.STARTING_FEN)
        steps = []
        if L.get('fen'): pass
        for st in L['steps']:
            if st[0] == 'say': steps.append({'say': st[1], 'arrows': st[2]} if st[2] else {'say': st[1]})
            elif st[0] == 'fen': b = chess.Board(st[1]); steps.append({'fen': st[1], 'say': st[2], **({'arrows': st[3]} if st[3] else {})})
            elif st[0] == 'move':
                try: mv = b.parse_san(st[1])
                except Exception: probs.append(f"ILLEGAL {L['id']} {st[1]} {b.fen()}"); break
                steps.append({'san': b.san(mv), **({'say': st[2]} if st[2] else {'words': True})}); b.push(mv)
            elif st[0] == 'ask':
                opts = st[1].split('|')
                try: mvs = [b.parse_san(x) for x in opts]
                except Exception: probs.append(f"ILLEGAL ASK {L['id']} {st[1]} {b.fen()}"); break
                info = eng.analyse(b, chess.engine.Limit(depth=18), multipv=5)
                best = info[0]['score'].pov(b.turn).score(mate_score=10000)
                ranks = {b.san(i['pv'][0]): i['score'].pov(b.turn).score(mate_score=10000) for i in info}
                for x in opts:
                    if x not in ranks:
                        bb = b.copy(); bb.push_san(x); r2 = eng.analyse(bb, chess.engine.Limit(depth=16)); ranks[x] = -r2['score'].pov(bb.turn).score(mate_score=10000)
                tol = st[3] if len(st) > 3 else 60  # a famous historical move may be kept if it still wins clearly
                ok = [x for x in opts if x in ranks and best - ranks[x] <= tol]
                if not ok:
                    probs.append(f"ASK {L['id']} {st[1]} not near best; engine: {[(k, best - v) for k, v in ranks.items()]}")
                    ok = opts[:1]
                main = ok[0] if opts[0] not in ok else opts[0]
                steps.append({'san': main, 'ask': True, 'accept': ok, 'then': st[2]})
                b.push(b.parse_san(main))
        start = L.get('fen') or chess.STARTING_FEN
        steps.insert(0, {**steps.pop(0), 'fen': start}) if steps and 'fen' not in steps[0] else None
        out.append({'id': L['id'], 'unit': L['unit'], 'title': L['title'], 'orientation': L['orientation'], 'steps': steps})
    eng.quit()
    return out, probs

def motif_lessons():
    import subprocess
    js = subprocess.run(['node', '-e', 'global.window=global;require("'+__import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__),'..','..','data','puzzles.js')).replace('\\','/')+'");process.stdout.write(JSON.stringify(PUZZLES.filter(p=>p[3]<1950&&p[2].split(" ").length<=6)))'], capture_output=True, text=True).stdout
    P = json.loads(js)
    out = []
    for th, name, desc in MOTIFS:
        mateish = th.startswith('mate') or th.endswith('Mate')
        cands = [p for p in P if th in p[4].split() and (mateish or 'mate' not in p[4].split())]
        cands = [p for p in cands if th in p[4].split()]
        # prefer easy, short examples; relax only when the theme is rare
        strict = [p for p in cands if p[3] < 1650 and len(p[2].split()) <= 4]
        pool = strict if len(strict) >= 3 else cands
        pool.sort(key=lambda p: (abs(p[3] - 1450), p[0]))
        pick = pool[:3]
        out.append({'id': 'mt_' + th, 'unit': 'tactics', 'title': name, 'theme': th, 'desc': desc, 'puzzles': pick})
    return out

if __name__ == '__main__':
    concept, probs = check_lessons()
    motifs = motif_lessons()
    print('\n'.join(probs)); print(len(probs), 'problems', len(concept), 'concept lessons', len(motifs), 'motifs', [len(m['puzzles']) for m in motifs])
    open(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', '..', 'data', 'curriculum.js'), 'w').write('/* Lesson curriculum: concept lessons (checked with Stockfish) and tactic motifs (Lichess puzzles, CC0). */\nwindow.CURRICULUM=' + json.dumps({'concept': concept, 'motifs': motifs}, separators=(',', ':'), ensure_ascii=False) + ';\n')
