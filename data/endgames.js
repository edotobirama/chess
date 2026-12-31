window.ENDGAMES=[
{
"id": "kqk",
"level": 1,
"title": "Queen mate",
"fen": "8/8/8/4k3/8/8/8/3QK3 w - - 0 1",
"goal": "win",
"concept": "Use the queen like a fence. Keep it a knight's move away from the enemy king to shrink its box, then bring your own king up and mate on the edge. Watch for stalemate!",
"hint": "Box the king in with the queen, then march your king up."
},
{
"id": "krk",
"level": 1,
"title": "Rook mate",
"fen": "8/8/8/4k3/8/8/8/R3K3 w - - 0 1",
"goal": "win",
"concept": "Rook plus king: use opposition. When the kings face each other, a rook check pushes the enemy king back one rank. Waiting moves with the rook are your secret weapon.",
"hint": "Get the kings face to face, then check."
},
{
"id": "kpk_win",
"level": 1,
"title": "King + pawn: key squares",
"fen": "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1",
"goal": "win",
"concept": "With the pawn this far back, your KING must go first. Get it in front of the pawn and take the opposition. The pawn follows later.",
"hint": "King first: Kd2-d3-d4 or Kf2-f3-f4, not pawn moves."
},
{
"id": "kpk_draw",
"level": 1,
"title": "Defend king + pawn (opposition)",
"fen": "8/8/4k3/8/3KP3/8/8/8 b - - 0 1",
"goal": "draw",
"concept": "The defender's weapon is the opposition: stand directly in front of the enemy king with one square between. When the pawn checks you, step straight back.",
"hint": "Take the opposition: ...Kd6."
},
{
"id": "square",
"level": 1,
"title": "Rule of the square",
"fen": "7k/8/8/8/p7/8/8/4K3 w - - 0 1",
"goal": "draw",
"concept": "Draw a square from the pawn to its promotion rank. If your king can step into that square, it catches the pawn.",
"hint": "Step into the square: Kd2."
},
{
"id": "reti",
"level": 2,
"title": "R\u00e9ti's miracle",
"fen": "7K/8/k1P5/7p/8/8/8/8 w - - 0 1",
"goal": "draw",
"concept": "The king walks diagonally to do two jobs at once: chase the h-pawn AND support its own c-pawn. A diagonal walk is as fast as a straight one.",
"hint": "Kg7! Walk the diagonal."
},
{
"id": "wrong_bishop",
"level": 2,
"title": "Wrong rook-pawn bishop",
"fen": "7k/8/6KP/8/8/8/8/5B2 b - - 0 1",
"goal": "draw",
"concept": "A bishop that can't control the promotion corner, plus a rook pawn, is a draw if the defending king gets to that corner. Shuffle between g8 and h8.",
"hint": "Stay in the corner: ...Kg8."
},
{
"id": "lucena",
"level": 2,
"title": "Lucena: build a bridge",
"fen": "1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1",
"goal": "win",
"concept": "The most important rook ending. Cut off the enemy king, bring your rook to the 4th rank, then walk your king out. When the checks come, block them with your rook: that is 'building a bridge'.",
"hint": "Rd1+ first, then Rd4."
},
{
"id": "philidor",
"level": 2,
"title": "Philidor: 3rd-rank defence",
"fen": "4k3/8/8/3KP3/8/8/R7/7r b - - 0 1",
"goal": "draw",
"concept": "Put your rook on your 3rd rank (here the 6th) to keep the enemy king out. Once the pawn advances, the king has no cover, so drop the rook back and check from behind.",
"hint": "...Rh6! Hold the 6th rank."
},
{
"id": "vancura",
"level": 3,
"title": "Vancura defence",
"fen": "R7/8/P4k2/8/8/8/1r6/6K1 b - - 0 1",
"goal": "draw",
"concept": "Against an a-pawn with the rook in front of it, attack the pawn from the SIDE (...Rf6-type). The white rook stays tied down and your king is safe on g7.",
"hint": "Get the rook to the 6th rank to hit the pawn from the side."
},
{
"id": "q_vs_p",
"level": 2,
"title": "Queen vs pawn on the 7th",
"fen": "8/8/8/Q7/8/8/3pk3/7K w - - 0 1",
"goal": "win",
"concept": "Use checks and pins to force the enemy king IN FRONT of its pawn. That buys a free move to bring your king closer. Repeat until you win the pawn. (Against a- and c-pawns there are stalemate tricks!)",
"hint": "Check, check: force the king to d1."
},
{
"id": "outside",
"level": 2,
"title": "Outside passed pawn",
"fen": "8/5kpp/8/8/P7/7P/6K1/8 w - - 0 1",
"goal": "win",
"concept": "An outside passed pawn is a decoy. Push it, the enemy king has to go after it, and your king eats the pawns it left behind.",
"hint": "Push the a-pawn and pull the king away."
},
{
"id": "saavedra",
"level": 3,
"title": "Saavedra study",
"fen": "8/8/1KP5/3r4/8/8/8/k7 w - - 0 1",
"goal": "win",
"concept": "A famous study. Escape the checks with your king, and when Black sets a stalemate trap, promote to a ROOK, not a queen!",
"hint": "c7, then walk the king up the b-file. Underpromote at the end."
},
{
"id": "kbbk",
"level": 3,
"title": "Two bishops mate",
"fen": "8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1",
"goal": "win",
"concept": "Bishops side by side make a wall. Use them with your king to push the enemy king into a corner.",
"hint": "Bishops side by side, king in support."
},
{
"id": "kbnk",
"level": 4,
"title": "Bishop + knight mate",
"fen": "8/8/8/4k3/8/8/8/1N2KB2 w - - 0 1",
"goal": "win",
"concept": "The hardest basic mate. You can only mate in a corner your bishop controls (here h1/a8). Learn Deletang's 'W' manoeuvre with the knight. You have 50 moves.",
"hint": "Drive the king to a corner, then to h1 or a8."
},
{
"id": "breakthrough",
"level": 3,
"title": "Pawn breakthrough",
"fen": "6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1",
"goal": "win",
"concept": "With three pawns against three and the kings far away, b6! breaks through and one pawn queens.",
"hint": "b6!! (axb6 c6!, or cxb6 a6!)"
},
{
"id": "k6th",
"level": 1,
"title": "King on the 6th rank wins",
"fen": "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
"goal": "win",
"concept": "With your king on the sixth rank in front of the pawn, you win whoever is to move (rook pawns aside). Use the opposition to shoulder the enemy king away.",
"hint": "Kd6 or Kf6: step to the side and the pawn walks in."
},
{
"id": "rookpawn_kpk",
"level": 1,
"title": "Rook pawns are drawish",
"fen": "k7/8/K7/P7/8/8/8/8 w - - 0 1",
"goal": "draw",
"concept": "With a rook pawn, the defending king just runs to the corner. White can never push it out without stalemating it. Here, as White, see that there is no way through.",
"hint": "Try anything: Black just shuffles Kb8-a8."
},
{
"id": "rookpawn_def",
"level": 1,
"title": "Defend: get to the corner",
"fen": "8/8/8/8/8/1k6/7P/7K b - - 0 1",
"goal": "draw",
"concept": "Against a rook pawn you only need to reach the corner in front of it, or block the king on the f-file. Run!",
"hint": "Head for h8: ...Kc4, ...Kd5, ...Ke6, ...Kf7."
},
{
"id": "qvr",
"level": 4,
"title": "Queen vs rook",
"fen": "3k4/3r4/8/3K4/8/8/8/7Q w - - 0 1",
"goal": "win",
"concept": "Queen against rook is a win, but it is hard. Push the king to the edge, then use zugzwang and forks to separate the rook from its king and win it.",
"hint": "Centralise the queen and keep the rook pinned to its king."
},
{
"id": "qvp_c",
"level": 2,
"title": "Queen vs c-pawn: stalemate trick",
"fen": "7Q/8/8/8/8/4K3/2p5/1k6 w - - 0 1",
"goal": "win",
"concept": "Against a c- or a-pawn on the 7th, the defending king can use stalemate tricks. Here your king is close enough to win. Combine checks with king moves.",
"hint": "Use checks to win time, and bring your king to the pawn."
},
{
"id": "rvp",
"level": 2,
"title": "Rook vs pawn: cut the king off",
"fen": "8/8/8/8/2k5/8/2p5/R3K3 w - - 0 1",
"goal": "win",
"concept": "A rook beats a pawn if your king can reach it in time. Use the rook to cut off the enemy king or stop the pawn, then bring your king.",
"hint": "Rook to c1 or along the 1st rank, then walk the king over."
},
{
"id": "rvp_draw",
"level": 3,
"title": "Rook vs pawn: when the pawn holds",
"fen": "8/8/8/8/8/2k5/1p6/1R3K2 b - - 0 1",
"goal": "draw",
"concept": "If the king supports its pawn and the enemy king is far away, a rook cannot always win. Keep your king next to the pawn.",
"hint": "Protect the pawn with your king: ...Kc2."
},
{
"id": "rook_vs_apawn",
"level": 3,
"title": "Defend against the a-pawn",
"fen": "r7/8/8/P7/8/5k2/8/R5K1 b - - 0 1",
"goal": "draw",
"concept": "White's rook is behind the a-pawn, which is ideal, but your king is close and your rook blocks the pawn from in front. Keep the rook on the a-file (or checking from behind) and bring the king toward the pawn: a draw.",
"hint": "Bring your king toward the queenside: ...Ke4, ...Kd5."
},
{
"id": "triang",
"level": 3,
"title": "Triangulation",
"fen": "8/2k5/8/1pP5/1P6/1K6/8/8 w - - 0 1",
"goal": "win",
"concept": "Triangulation: your king loses a move by walking a small triangle while the enemy king can't copy it, handing your opponent the move (zugzwang).",
"hint": "Get the opposition with tempo: think about Kc3-d4-c3 patterns."
},
{
"id": "passed_two",
"level": 2,
"title": "Two connected passed pawns",
"fen": "8/8/8/8/8/1k6/6PP/6K1 w - - 0 1",
"goal": "win",
"concept": "Connected passed pawns protect each other and usually beat a lone king. Advance them side by side, with the king nearby.",
"hint": "Push them together; keep them on the same rank or a knight's move apart."
},
{
"id": "knight_pawn_draw",
"level": 3,
"title": "Knight stops the pawn",
"fen": "8/8/8/8/8/k7/2p5/4N2K w - - 0 1",
"goal": "draw",
"concept": "A knight in front of a pawn, or covering its queening square, often draws. Watch the squares in front of the pawn.",
"hint": "Control c1/c2: Nd3 or Nb2 ideas."
},
{
"id": "bishop_rook_pawn_win",
"level": 2,
"title": "Right-coloured bishop wins",
"fen": "7k/8/6KP/8/8/8/8/2B5 w - - 0 1",
"goal": "win",
"concept": "With the RIGHT bishop (one that controls the promotion square), a rook pawn wins. Cover the queening square and push.",
"hint": "h8 is a dark square and this bishop is dark-squared: it controls the queening square. Keep the black king boxed in and push."
},
{
"id": "opp_bishops",
"level": 3,
"title": "Opposite-coloured bishops draw",
"fen": "8/4k3/8/2b1P3/4K3/8/8/5B2 b - - 0 1",
"goal": "draw",
"concept": "With bishops of opposite colours, even an extra pawn is often a draw. Blockade the pawn on a square your bishop controls, and never let it advance.",
"hint": "Keep your king in front of the pawn and your bishop on the diagonal that stops it."
},
{
"id": "pr_rook_0",
"level": 5,
"title": "Practical rook ending #1",
"fen": "R7/8/7P/8/6K1/1k4P1/p1r5/8 b - - 0 65",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle FeOpI).",
"hint": "The tablebase's first move is Rc4+."
},
{
"id": "pr_rook_1",
"level": 5,
"title": "Practical rook ending #2",
"fen": "8/8/1k3K2/8/5P2/R7/p1r5/8 b - - 0 57",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle sR5mA).",
"hint": "The tablebase's first move is Rc6+."
},
{
"id": "pr_rook_2",
"level": 5,
"title": "Practical rook ending #3",
"fen": "2R5/8/4PK2/8/8/2k1r3/p7/8 b - - 5 54",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle 6cviJ).",
"hint": "The tablebase's first move is Kb2."
},
{
"id": "pr_rook_3",
"level": 5,
"title": "Practical rook ending #4",
"fen": "6R1/8/8/P7/1P5k/2K5/5rp1/8 b - - 0 47",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle Eoq6h).",
"hint": "The tablebase's first move is Rf3+."
},
{
"id": "pr_rook_4",
"level": 5,
"title": "Practical rook ending #5",
"fen": "8/PK6/1R4p1/8/6p1/7k/8/r7 w - - 0 54",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle EMZxj).",
"hint": "The tablebase's first move is Ra6."
},
{
"id": "pr_rook_5",
"level": 5,
"title": "Practical rook ending #6",
"fen": "8/RP4p1/1r6/6k1/8/3K4/8/8 w - - 2 71",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle txzpn).",
"hint": "The tablebase's first move is Kc4."
},
{
"id": "pr_rook_6",
"level": 5,
"title": "Practical rook ending #7",
"fen": "8/2k5/2P2R2/1p1K4/1r6/8/8/8 w - - 0 58",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle 1Agr9).",
"hint": "The tablebase's first move is Rf7+."
},
{
"id": "pr_rook_7",
"level": 5,
"title": "Practical rook ending #8",
"fen": "r7/4P3/8/6p1/5k2/8/7R/5K2 w - - 0 57",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle 1kyFF).",
"hint": "The tablebase's first move is Rf2+."
},
{
"id": "pr_rook_8",
"level": 5,
"title": "Practical rook ending #9",
"fen": "8/PR6/1K3k1p/8/r5p1/8/8/8 w - - 0 48",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle mgY5k).",
"hint": "The tablebase's first move is Kb5."
},
{
"id": "pr_rook_9",
"level": 5,
"title": "Practical rook ending #10",
"fen": "4R3/8/8/8/8/3k1prP/7K/8 b - - 8 53",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle ERncd).",
"hint": "The tablebase's first move is Rg2+."
},
{
"id": "pr_rook_10",
"level": 5,
"title": "Practical rook ending #11",
"fen": "8/PKR3p1/7k/7p/8/8/8/r7 w - - 1 67",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle CVeo6).",
"hint": "The tablebase's first move is Rc6+."
},
{
"id": "pr_rook_11",
"level": 5,
"title": "Practical rook ending #12",
"fen": "8/6KP/1R6/8/8/1pk5/8/6r1 w - - 3 60",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle LXDtR).",
"hint": "The tablebase's first move is Rg6."
},
{
"id": "pr_rook_12",
"level": 5,
"title": "Practical rook ending #13",
"fen": "3R4/8/8/7P/4k3/6K1/2rp4/8 b - - 0 58",
"goal": "win",
"concept": "Rook endings are the most common endings of all. Activate the rook (behind passed pawns, on the 7th rank), activate the king, and cut off the enemy king. This position comes from a real game (Lichess puzzle 1UwI3).",
"hint": "The tablebase's first move is Rc3+."
},
{
"id": "pr_pawn_0",
"level": 5,
"title": "Practical pawn ending #1",
"fen": "8/6k1/5p1p/5K1p/4P2P/8/8/8 w - - 0 60",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle uvYEE).",
"hint": "The tablebase's first move is Ke6."
},
{
"id": "pr_pawn_1",
"level": 5,
"title": "Practical pawn ending #2",
"fen": "8/8/8/p3k3/P1p5/2P5/3K4/8 b - - 8 48",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle 4SnRb).",
"hint": "The tablebase's first move is Kf4."
},
{
"id": "pr_pawn_2",
"level": 5,
"title": "Practical pawn ending #3",
"fen": "8/8/3k4/7p/2K3pP/8/6P1/8 b - - 0 60",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle 5AiPU).",
"hint": "The tablebase's first move is Ke5."
},
{
"id": "pr_pawn_3",
"level": 5,
"title": "Practical pawn ending #4",
"fen": "8/7p/6k1/6p1/6P1/6P1/8/7K b - - 0 52",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle 40wXd).",
"hint": "The tablebase's first move is Kf6."
},
{
"id": "pr_pawn_4",
"level": 5,
"title": "Practical pawn ending #5",
"fen": "8/8/4p3/5p2/2k2P2/4KP2/8/8 b - - 4 63",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle Kwla4).",
"hint": "The tablebase's first move is Kc3."
},
{
"id": "pr_pawn_5",
"level": 5,
"title": "Practical pawn ending #6",
"fen": "8/5k2/3p4/1p1P4/1P2K3/8/8/8 b - - 7 59",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle SwXQE).",
"hint": "The tablebase's first move is Kg6."
},
{
"id": "pr_pawn_6",
"level": 5,
"title": "Practical pawn ending #7",
"fen": "8/4k2p/4p1p1/4P1P1/2K5/8/8/8 w - - 7 65",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle KMxtj).",
"hint": "The tablebase's first move is Kc5."
},
{
"id": "pr_pawn_7",
"level": 5,
"title": "Practical pawn ending #8",
"fen": "8/4k3/1p6/1P6/3K4/8/8/8 w - - 5 65",
"goal": "win",
"concept": "In pawn endings every tempo counts. Calculate races exactly, use the opposition, and create a passed pawn. This position comes from a real game (Lichess puzzle 2KTG5).",
"hint": "The tablebase's first move is Ke5."
}
];