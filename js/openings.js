/* Openings: a course library you choose from, your own repertoire (empty until you add to it),
   and a trainer that explains every move, the opponent's other options and the plans. */
'use strict';
const LEGACY_LINES = { L00: 'italian-1', L01: 'italian-2', L02: 'italian-3', L03: 'italian-4', L04: 'italian-5', L05: 'italian-6', L06: 'italian-7', L07: 'alapin-1', L08: 'alapin-2', L09: 'alapin-3', L10: 'alapin-4', L11: 'alapin-5', L12: 'alapin-6', L13: 'french_adv-1', L14: 'french_adv-2', L15: 'french_adv-3', L16: 'caro_adv_w-1', L17: 'caro_adv_w-2', L18: 'scandi_w-1', L19: 'scandi_w-2', L20: 'scandi_w-3', L21: 'scandi_w-4', L22: 'pirc_w-1', L23: 'pirc_w-2', L24: 'alekhine_w-1', L25: 'alekhine_w-2', L26: 'caro-1', L27: 'caro-2', L28: 'caro-3', L29: 'caro-4', L30: 'caro-5', L31: 'caro-6', L32: 'caro-7', L33: 'caro-8', L34: 'caro-9', L35: 'caro-10', L36: 'qgd-1', L37: 'qgd-2', L38: 'qgd-3', L39: 'qgd-4', L40: 'qgd-5', L41: 'qgd-6', L42: 'qgd-7', L43: 'qgd-8', L44: 'qgd-9', L45: 'english_b-1', L46: 'english_b-2' };
const COURSE_GROUPS = [
  ['White', 'For White', c => c.side === 'w'],
  ['e4', 'For Black against 1.e4', c => c.side === 'b' && /1\.e4/.test(c.group)],
  ['d4', 'For Black against 1.d4, 1.c4 and 1.Nf3', c => c.side === 'b' && !/1\.e4/.test(c.group)]
];
/* opening families: every course of one opening together, for both colours (all the Sicilians in one place) */
const OPENING_FAMILIES = [
  { id: 'open', title: 'Open games: 1.e4 e5', desc: 'Italian, Ruy Lopez, Scotch, Vienna, Four Knights, Petrov and the gambits, for both sides.', w: ['italian', 'ruy', 'ruyexch_w', 'scotch', 'scotchgam_w', 'vienna', 'bishops_w', 'fourknights_w', 'ponziani_w', 'kg_w', 'danish_w', 'petrov_w', 'philidor_w', 'elephant_w', 'latvian_w', 'damiano_w'], b: ['italian_b', 'twoknights_b', 'ruy_b', 'marshall_b', 'openruy_b', 'arkh_b', 'schliemann_b', 'berlin_b', 'scotch_b', 'fourknights_b', 'vienna_b', 'kg_b', 'e5_gambits', 'petrov'] },
  { id: 'sicilian', title: 'Sicilian Defence: 1.e4 c5', desc: 'Every Sicilian course: the Alapin, the Open Sicilian against each Black system, the Grand Prix and the Smith-Morra for White; the Najdorf, Dragon, Sveshnikov, Kalashnikov, Classical, Scheveningen, Taimanov, Kan and Accelerated Dragon for Black.', w: ['alapin', 'sicilian_w', 'najdorf_w', 'dragon_w', 'svesh_w', 'opensic_w', 'closedsic_w', 'morra_w'], b: ['najdorf', 'najdorf2', 'dragon_b', 'svesh_b', 'kalash_b', 'classicsic_b', 'scheven_b', 'taimanov_b', 'kan_b', 'accel', 'antisic_b'] },
  { id: 'french', title: 'French Defence: 1.e4 e6', desc: 'The Advance, 3.Nc3 and the Tarrasch for White; the full French and the Winawer for Black.', w: ['french_adv', 'french_nc3_w', 'frenchtar_w'], b: ['french_b', 'winawer_b'] },
  { id: 'caro', title: 'Caro-Kann: 1.e4 c6', desc: 'The Advance, the Classical and the Panov for White; the full Caro-Kann for Black.', w: ['caro_adv_w', 'caro_nc3_w', 'panov_w'], b: ['caro'] },
  { id: 'scandi', title: 'Scandinavian: 1.e4 d5', desc: 'Both sides of 1...d5.', w: ['scandi_w'], b: ['scandi_b'] },
  { id: 'e4other', title: 'Pirc, Modern, Alekhine, Philidor and the rare replies', desc: 'Both sides of the other replies to 1.e4.', w: ['pirc_w', 'modern_w', 'alekhine_w', 'e4_rest_w'], b: ['pirc_b', 'modern_b', 'alekhine_b', 'philidor_b'] },
  { id: 'qg', title: 'Queen\'s Gambit and Slav: 1.d4 d5', desc: 'The Queen\'s Gambit for White; the Declined, Ragozin, Cambridge Springs, Accepted, Slav, Semi-Slav, Tarrasch, Albin and Chigorin for Black.', w: ['qg_w'], b: ['qgd', 'ragozin_b', 'cambridge_b', 'qga_b', 'slav', 'semislav_b', 'tarrasch_b', 'albin_b', 'chigorin_b'] },
  { id: 'indian', title: 'Indian defences: 1.d4 Nf6', desc: 'Catalan, the main lines against the Nimzo, Queen\'s Indian, King\'s Indian and Grünfeld, Trompowsky and Torre for White; Nimzo-Indian, Bogo-Indian, King\'s Indian, Old Indian, Grünfeld, Benoni, Benko and Budapest for Black.', w: ['catalan', 'indian_w', 'nimzo_w', 'qid_w', 'kid_w', 'grunfeld_w', 'tromp', 'torre_w'], b: ['nimzo', 'nimzo2', 'bogo_b', 'kid', 'kid2', 'oldindian_b', 'grunfeld', 'benoni_b', 'benko', 'budapest_b', 'd4sys_b'] },
  { id: 'd4sys', title: 'London, Colle, Dutch and 1.d4 sidelines', desc: 'The London, Jobava, Colle and Blackmar–Diemer for White, and White\'s answers to the sidelines; the Leningrad, Stonewall and Classical Dutch for Black.', w: ['london_w', 'jobava_w', 'colle_w', 'bdg_w', 'd4_rest'], b: ['dutch', 'stonewall_b', 'dutchcl_b'] },
  { id: 'flank', title: 'Flank openings: 1.c4, 1.Nf3, 1.f4, 1.b3, 1.b4', desc: 'The English, Réti, King\'s Indian Attack, Bird, Larsen and Sokolsky for White; Black\'s answers to all of them.', w: ['english', 'reti_w', 'kia_w', 'bird_w', 'larsen_w', 'sokolsky_w'], b: ['english_b', 'flank_b'] },
];
const FAMILY_ORDER = OPENING_FAMILIES.flatMap(f => [...f.w, ...f.b]);
const familyOf = id => OPENING_FAMILIES.find(f => f.w.includes(id) || f.b.includes(id));
const PACKAGES = [
  { id: 'e4', side: 'w', short: 'Italian, plus an answer to every Black defence', title: '1.e4 (complete)', desc: 'Italian Game, plus an answer to every Black defence: Alapin vs the Sicilian, Advance vs the French and Caro-Kann, and lines vs the Scandinavian, Pirc, Modern and Alekhine.', courses: ['italian', 'petrov_w', 'philidor_w', 'elephant_w', 'latvian_w', 'damiano_w', 'alapin', 'french_adv', 'caro_adv_w', 'scandi_w', 'pirc_w', 'modern_w', 'alekhine_w', 'e4_rest_w'] },
  { id: 'qg', side: 'w', short: 'The classical 1.d4 d5 2.c4', title: '1.d4: Queen\'s Gambit', desc: 'The classical 1.d4 d5 2.c4, with the Declined, Accepted, Slav, Semi-Slav, Cambridge Springs, Albin, Tarrasch and Chigorin, plus the Dutch, Budapest and Englund.', courses: ['qg_w', 'd4_rest'] },
  { id: 'london', side: 'w', short: 'One easy set-up against everything', title: '1.d4: London System', desc: 'One set-up against everything: easy to learn and solid.', courses: ['london_w'] },
  { id: 'e5', side: 'b', vs: 'e4', short: 'Classical open games, every White try', title: '1...e5', desc: 'Classical open games: Italian, Ruy Lopez (Berlin and Closed), Scotch, Four Knights, King\'s Gambit, Vienna, plus the Evans, Scotch Gambit, Ponziani, Bishop\'s Opening, Centre Game and Danish.', courses: ['italian_b', 'ruy_b', 'berlin_b', 'scotch_b', 'fourknights_b', 'vienna_b', 'kg_b', 'e5_gambits'] },
  { id: 'caro', side: 'b', vs: 'e4', short: 'Rock-solid and simple', title: 'Caro-Kann', desc: 'Rock-solid: Advance, Classical, Exchange, Panov and all side lines.', courses: ['caro'] },
  { id: 'qgd', side: 'b', vs: 'd4', short: 'Classical and solid', title: 'Queen\'s Gambit Declined', desc: 'Classical and solid, plus the London, Colle, Catalan, Jobava and gambits.', courses: ['qgd', 'english_b', 'flank_b'] },
  { id: 'kid', side: 'b', vs: 'd4', short: 'Fighting chess: attack the king', title: 'King\'s Indian', desc: 'Fighting chess: let White build a centre, then attack it and the king. Classical, Fianchetto, Sämisch, Four Pawns and Averbakh.', courses: ['kid', 'kid2', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'ruy', side: 'w', short: 'The two big classical answers to 1...e5', title: '1.e4: Ruy Lopez and Scotch', desc: 'The two big classical answers to 1...e5. Add them to your 1.e4 to replace or vary the Italian.', courses: ['ruy', 'scotch'] },
  { id: 'catalan', side: 'w', short: 'd4, c4, g3: long-term pressure', title: '1.d4: Catalan', desc: 'd4, c4 and g3: long-term pressure on the long diagonal, with the same fianchetto against the King\'s Indian, Grünfeld, Benoni, Benko and the Bogo-Indian check.', courses: ['catalan', 'indian_w', 'd4_rest'] },
  { id: 'najdorf', side: 'b', vs: 'e4', short: 'The sharpest Sicilian', title: 'Sicilian Najdorf', desc: 'The fighting Sicilian: every White 6th move (Be3, Bg5, Be2, Bc4, h3, f3, f4, g3) and the anti-Sicilians: 3.Bb5+, Alapin, Smith-Morra, Grand Prix and Closed.', courses: ['najdorf', 'najdorf2', 'antisic_b'] },
  { id: 'french', side: 'b', vs: 'e4', short: 'Solid pawn chain, counterplay', title: 'French Defence', desc: 'A solid pawn chain and counterplay: Advance, Classical (4.e5 and 4.Bg5), Tarrasch, Exchange and the King\'s Indian Attack.', courses: ['french_b'] },
  { id: 'scandi', side: 'b', vs: 'e4', short: 'Hit e4 on move one', title: 'Scandinavian', desc: 'Hit e4 on move one and develop easily: 3.Nc3 Qa5 and 3.Nf3.', courses: ['scandi_b'] },
  { id: 'slav', side: 'b', vs: 'd4', short: 'Solid d5 and an active bishop', title: 'Slav Defence', desc: 'Protect d5 with ...c6 and develop the bishop to f5: main line, 4.e3 and the Exchange.', courses: ['slav', 'english_b', 'flank_b'] },
  { id: 'nimzo', side: 'b', vs: 'd4', short: 'Pin the knight, fight for e4', title: 'Nimzo-Indian', desc: 'Pin the c3-knight and fight for e4: Rubinstein, Classical, Sämisch, 4.f3 and Leningrad. Against 3.Nf3 the Queen\'s Indian, and the Queen\'s Gambit Declined for the rest.', courses: ['nimzo', 'nimzo2', 'qgd', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'sic2', side: 'w', short: 'Rossolimo, Moscow and the Open Sicilian', title: '1.e4: 2.Nf3 against the Sicilian', desc: 'A classical alternative to the Alapin: the Rossolimo and Moscow (Bb5 lines) and the Open Sicilian against 2...e6.', courses: ['sicilian_w'] },
  { id: 'vienna', side: 'w', short: '2.Nc3 and an early f4', title: '1.e4: Vienna Game', desc: '2.Nc3 and an early f4: the Vienna Gambit, plus answers to 2...Nc6 and 2...Bc5. A sharp alternative to the Italian.', courses: ['vienna'] },
  { id: 'english', side: 'w', short: 'Flexible queenside play', title: '1.c4: English Opening', desc: 'Fianchetto and play on the queenside: Reversed Sicilian, Symmetrical and the Botvinnik set-up.', courses: ['english'] },
  { id: 'tromp', side: 'w', short: '2.Bg5: little theory', title: '1.d4: Trompowsky', desc: '2.Bg5 against 1...Nf6: dodge the King\'s Indian, Grünfeld and Nimzo with little theory.', courses: ['tromp'] },
  { id: 'petrov', side: 'b', vs: 'e4', short: 'The most solid answer to 1.e4', title: 'Petrov Defence', desc: 'Counterattack e4 with 2...Nf6: the most solid answer to 1.e4, with the classical 5.d4, 5.Nc3 and 3.d4.', courses: ['petrov'] },
  { id: 'accel', side: 'b', vs: 'e4', short: 'The Dragon bishop, no Yugoslav Attack', title: 'Sicilian Accelerated Dragon', desc: 'The Dragon bishop without the Yugoslav Attack: the ...b5 trick, the Maróczy Bind and the Rossolimo.', courses: ['accel'] },
  { id: 'grunfeld', side: 'b', vs: 'd4', short: 'Let White build a centre, then hit it', title: 'Grünfeld Defence', desc: 'Let White build a big centre, then destroy it: the Exchange, the Russian System, 3.f3, 4.Bf4 and the fianchetto.', courses: ['grunfeld', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'dutch', side: 'b', vs: 'd4', short: '1...f5 and a kingside fianchetto', title: 'Dutch: Leningrad', desc: '1...f5 and a kingside fianchetto: main line, 2.Bg5 and the Staunton Gambit.', courses: ['dutch', 'english_b', 'flank_b'] },
  { id: 'benko', side: 'b', vs: 'd4', short: 'A pawn for lasting pressure', title: 'Benko Gambit', desc: 'Give a pawn for lasting pressure on the a- and b-files: accepted and declined.', courses: ['benko', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'gambits', side: 'w', short: 'Attack from move two', title: '1.e4: the gambit player', desc: 'The King\'s Gambit against 1...e5 and the Smith-Morra against the Sicilian, with solid answers to everything else.', courses: ['kg_w', 'morra_w', 'french_adv', 'caro_adv_w', 'scandi_w', 'pirc_w', 'modern_w', 'alekhine_w', 'e4_rest_w'] },
  { id: 'nc3', side: 'w', short: 'The classical main lines with 3.Nc3', title: '1.e4: the classical main lines', desc: 'The Ruy Lopez, 2.Nf3 against the Sicilian, and 3.Nc3 against the French and the Caro-Kann.', courses: ['french_nc3_w', 'caro_nc3_w', 'ruy', 'sicilian_w', 'petrov_w', 'philidor_w'] },
  { id: 'gp', side: 'w', short: '2.Nc3 and f4: one plan', title: '1.e4: Grand Prix against the Sicilian', desc: 'The Closed Sicilian and the Grand Prix Attack: one attacking plan instead of long theory.', courses: ['closedsic_w'] },
  { id: 'colle', side: 'w', short: 'The same set-up every game', title: '1.d4: Colle System', desc: 'Nf3, e3, Bd3 and castle, then Ne5 or e4. Little theory, clear plans.', courses: ['colle_w'] },
  { id: 'jobava', side: 'w', short: 'Nc3 and Bf4 with an attack', title: '1.d4: Jobava London', desc: 'Quick threats with Nb5, castling long and a pawn storm.', courses: ['jobava_w'] },
  { id: 'kia', side: 'w', short: 'One set-up against everything', title: '1.Nf3: King\'s Indian Attack', desc: 'Nf3, g3, Bg2, O-O, d3 and e4 in every game, with an attack on the king.', courses: ['kia_w'] },
  { id: 'dragon', side: 'b', vs: 'e4', short: 'The bishop on g7 breathes fire', title: 'Sicilian Dragon', desc: 'The Yugoslav Attack and every quieter line, plus the anti-Sicilians.', courses: ['dragon_b', 'antisic_b'] },
  { id: 'svesh', side: 'b', vs: 'e4', short: 'A hole on d5, a lot of play', title: 'Sicilian Sveshnikov', desc: '...Nc6, ...Nf6 and ...e5: Carlsen\'s choice in his 2018 title match. With the Rossolimo and the other sidelines.', courses: ['svesh_b', 'antisic_b'] },
  { id: 'taimanov', side: 'b', vs: 'e4', short: 'Flexible, less theory', title: 'Sicilian Taimanov', desc: '...e6, ...Nc6, ...Qc7 and ...a6: solid and flexible.', courses: ['taimanov_b', 'antisic_b'] },
  { id: 'kan', side: 'b', vs: 'e4', short: '4...a6 and wait', title: 'Sicilian Kan', desc: 'The most flexible Sicilian, with the Hedgehog against c4.', courses: ['kan_b', 'antisic_b'] },
  { id: 'marshall', side: 'b', vs: 'e4', short: 'A pawn for a lasting attack', title: '1...e5 with the Marshall', desc: 'The Marshall Attack against the Ruy Lopez, the Two Knights against the Italian, and the other open games.', courses: ['marshall_b', 'twoknights_b', 'ruy_b', 'scotch_b', 'fourknights_b', 'vienna_b', 'kg_b', 'e5_gambits'] },
  { id: 'pirc', side: 'b', vs: 'e4', short: 'Let White build, then hit back', title: 'Pirc Defence', desc: '...d6, ...Nf6, ...g6 and ...Bg7 against 1.e4: a King\'s Indian feeling.', courses: ['pirc_b'] },
  { id: 'alekhine', side: 'b', vs: 'e4', short: 'Attack e4 on move one', title: 'Alekhine Defence', desc: '1...Nf6: invite the white pawns forward and break them.', courses: ['alekhine_b'] },
  { id: 'philidor', side: 'b', vs: 'e4', short: 'A small fortress', title: 'Philidor: the Hanham', desc: '...d6, ...e5, ...Nbd7 and ...Be7: the same house in every game.', courses: ['philidor_b'] },
  { id: 'qga', side: 'b', vs: 'd4', short: 'Take the pawn, free your game', title: 'Queen\'s Gambit Accepted', desc: 'Give up the centre for a moment and hit it with ...c5 or ...e5.', courses: ['qga_b', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'semislav', side: 'b', vs: 'd4', short: 'Meran, Moscow and Botvinnik', title: 'Semi-Slav Defence', desc: 'The triangle c6, d5, e6 and the sharpest main lines of the Queen\'s Gambit.', courses: ['semislav_b', 'slav', 'english_b', 'flank_b'] },
  { id: 'benoni', side: 'b', vs: 'd4', short: 'Unbalanced from move three', title: 'Modern Benoni', desc: 'A queenside majority against a big centre: play for a win with Black.', courses: ['benoni_b', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'stonewall', side: 'b', vs: 'd4', short: 'A wall and a knight on e4', title: 'Dutch: Stonewall', desc: 'Pawns on f5, e6, d5 and c6, and an attack on the king.', courses: ['stonewall_b', 'dutch', 'english_b', 'flank_b'] },
  { id: 'tarrasch', side: 'b', vs: 'd4', short: 'Free pieces for a weak pawn', title: 'Tarrasch Defence', desc: 'An isolated pawn and active pieces from the start.', courses: ['tarrasch_b', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'gme4', side: 'w', short: 'The main lines that grandmasters play', title: '1.e4: the grandmaster repertoire', desc: 'The main line against every defence: the Ruy Lopez, the Open Sicilian against each system, 3.Nc3 against the French and the Caro-Kann, and an answer to everything else.', courses: ['ruy', 'najdorf_w', 'dragon_w', 'svesh_w', 'opensic_w', 'sicilian_w', 'french_nc3_w', 'caro_nc3_w', 'petrov_w', 'philidor_w', 'scandi_w', 'pirc_w', 'modern_w', 'alekhine_w', 'e4_rest_w'] },
  { id: 'gmd4', side: 'w', short: 'The main lines that grandmasters play', title: '1.d4: the grandmaster repertoire', desc: 'The Queen\'s Gambit and the main lines against the Nimzo-Indian, the Queen\'s Indian, the King\'s Indian and the Grünfeld, plus an answer to everything else.', courses: ['qg_w', 'nimzo_w', 'qid_w', 'kid_w', 'grunfeld_w', 'd4_rest'] },
  { id: 'opensic', side: 'w', short: '3.d4 against every Sicilian', title: '1.e4: the Open Sicilian', desc: 'The English Attack against the Najdorf, the Yugoslav Attack against the Dragon, and the main lines against the Sveshnikov, Taimanov, Kan and Scheveningen.', courses: ['najdorf_w', 'dragon_w', 'svesh_w', 'opensic_w', 'sicilian_w'] },
  { id: 'e4clear', side: 'w', short: 'Clear plans, fewer long lines', title: '1.e4: Exchange Ruy, Tarrasch and Panov', desc: 'The Exchange Ruy Lopez, the Tarrasch against the French, the Panov against the Caro-Kann and the Alapin against the Sicilian: structures that you can understand and play for years.', courses: ['ruyexch_w', 'frenchtar_w', 'panov_w', 'alapin', 'petrov_w', 'philidor_w', 'scandi_w', 'pirc_w', 'modern_w', 'alekhine_w', 'e4_rest_w'] },
  { id: 'scotchgam', side: 'w', short: 'Open lines from move four', title: '1.e4: Scotch Gambit', desc: '3.d4 and 4.Bc4: quick development and open lines for a pawn.', courses: ['scotchgam_w'] },
  { id: 'torre', side: 'w', short: 'Nf3 and Bg5, easy to learn', title: '1.d4: Torre Attack', desc: 'Nf3, Bg5, e3 and a quick attack: one plan against the Indian defences.', courses: ['torre_w'] },
  { id: 'reti', side: 'w', short: 'Control the centre from the side', title: '1.Nf3: Réti Opening', desc: 'Nf3, c4 and g3: let Black take the centre, and then attack it from both sides.', courses: ['reti_w', 'english'] },
  { id: 'sokolsky', side: 'w', short: 'A surprise on move one', title: '1.b4: Sokolsky', desc: 'The bishop comes to b2, and Black has to think from the first move.', courses: ['sokolsky_w'] },
  { id: 'classicsic', side: 'b', vs: 'e4', short: 'Knights out first', title: 'Sicilian: the Classical', desc: '...Nf6 and ...Nc6 before anything else: the Richter-Rauzer, the Sozin and the Boleslavsky, plus the anti-Sicilians.', courses: ['classicsic_b', 'antisic_b'] },
  { id: 'scheven', side: 'b', vs: 'e4', short: 'The small centre: d6 and e6', title: 'Sicilian Scheveningen', desc: 'Pawns on d6 and e6, flexible pieces and counterplay on the c-file. With the Keres Attack.', courses: ['scheven_b', 'antisic_b'] },
  { id: 'kalash', side: 'b', vs: 'e4', short: '4...e5, less theory than the Sveshnikov', title: 'Sicilian Kalashnikov', desc: '...Nc6 and 4...e5: the ideas of the Sveshnikov with less to remember.', courses: ['kalash_b', 'antisic_b'] },
  { id: 'winawer', side: 'b', vs: 'e4', short: 'The sharpest French', title: 'French: the Winawer', desc: '3...Bb4 against 3.Nc3, and the full French against everything else.', courses: ['winawer_b', 'french_b'] },
  { id: 'arkh', side: 'b', vs: 'e4', short: 'An active bishop against the Ruy Lopez', title: '1...e5 with the Arkhangelsk', desc: '...b5 and ...Bc5 or ...Bb7 against the Ruy Lopez, and the other open games.', courses: ['arkh_b', 'italian_b', 'ruy_b', 'scotch_b', 'fourknights_b', 'vienna_b', 'kg_b', 'e5_gambits'] },
  { id: 'schliemann', side: 'b', vs: 'e4', short: 'A gambit against the Ruy Lopez', title: '1...e5 with the Schliemann', desc: '3...f5 against the Ruy Lopez: open lines from move three, and the other open games.', courses: ['schliemann_b', 'italian_b', 'ruy_b', 'scotch_b', 'fourknights_b', 'vienna_b', 'kg_b', 'e5_gambits'] },
  { id: 'ragozin', side: 'b', vs: 'd4', short: 'Pin and strike', title: 'Queen\'s Gambit: the Ragozin', desc: '...Bb4 in the Queen\'s Gambit Declined: active and very popular with top players.', courses: ['ragozin_b', 'qgd', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'cambridge', side: 'b', vs: 'd4', short: 'A queen move with many traps', title: 'Queen\'s Gambit: Cambridge Springs', desc: '...Nbd7, ...c6 and ...Qa5: a classical defence full of tactics.', courses: ['cambridge_b', 'qgd', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'chigorin', side: 'b', vs: 'd4', short: 'Pieces before pawns', title: 'Chigorin Defence', desc: '2...Nc6 against the Queen\'s Gambit: quick piece play from the second move.', courses: ['chigorin_b', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'bogo', side: 'b', vs: 'd4', short: 'A check that frees your game', title: 'Nimzo-Indian and Bogo-Indian', desc: '...Bb4 against 3.Nc3 and against 3.Nf3: one idea, little theory.', courses: ['nimzo', 'bogo_b', 'qgd', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'oldindian', side: 'b', vs: 'd4', short: 'Solid and unusual', title: 'Old Indian Defence', desc: '...d6, ...e5, ...Nbd7 and ...Be7: a solid house without a fianchetto.', courses: ['oldindian_b', 'english_b', 'flank_b', 'd4sys_b'] },
  { id: 'dutchcl', side: 'b', vs: 'd4', short: '...f5, ...e6 and ...d6', title: 'Dutch: the Classical', desc: '...f5, ...e6, ...Be7 and ...d6: a flexible Dutch with play in the centre and against the king.', courses: ['dutchcl_b', 'dutch', 'english_b', 'flank_b'] }
];
const Openings = {
  view: 'library', line: null, idx: 0, board: null, errors: 0, queue: [], course: null,
  courses() { if (!this._sorted && window.COURSES) { const k = id => { const i = FAMILY_ORDER.indexOf(id); return i < 0 ? 999 : i; }; window.COURSES.forEach(c => c.lines.forEach(l => { if (typeof l.moves === 'string') l.moves = l.moves.split(' '); })); window.COURSES.sort((a, b) => k(a.id) - k(b.id)); this._sorted = true;
    if (Lazy.coursesN && window.COURSES.reduce((t, c) => t + c.lines.length, 0) !== Lazy.coursesN) setTimeout(() => App.mismatch(), 0); } return window.COURSES || []; },
  /* The list of courses is light; the explanations of a course come from its own file (data/courses/<id>.js) when the
     course is opened. The file name carries its version, so a list and a file of different versions never mix; offline an
     older copy may answer, and then only lines with the same moves take their texts from it. */
  mark(moves) { let h = 7; for (const ch of moves.join(' ')) h = (h * 31 + ch.charCodeAt(0)) % 4294967291; return h; },
  file(c) { return `data/courses/${c.id}.js?v=${c.v}` + (this._try ? '&r=' + this._try : ''); }, // a second try gets an address of its own, so it does not wait behind the first one
  missing(ids) { return [...new Set(ids)].map(id => this.courseById(id)).filter(c => c && c.v && !c.full); },
  need(ids) {
    const miss = this.missing(ids); if (!miss.length) return Promise.resolve(true);
    miss.forEach(c => { Lazy.files['course:' + c.id] = this.file(c); });
    return Lazy.load(miss.map(c => 'course:' + c.id)).then(() => miss.every(c => {
      if (c.full) return true;
      const F = (window.COURSE_FILES || {})[c.id], n = 'course:' + c.id; if (!F) { delete Lazy.done[n]; delete Lazy.pending[n]; return false; }
      let ok = 0; c.lines.forEach(l => { const d = F.L[l.id]; if (!d || F.v !== c.v && d.m !== this.mark(l.moves)) return; const { m, ...x } = d; Object.assign(l, { alts: {}, whynot: {}, why: [], ideas: [] }, x); ok++; });
      if (F.G) c.modelGames = F.G;
      delete COURSE_FILES[c.id]; if (!ok) { delete Lazy.done[n]; delete Lazy.pending[n]; App.mismatch(); return false; } c.lines.forEach(l => { if (!l.why) Object.assign(l, { alts: {}, whynot: {}, why: [], ideas: [] }); }); return c.full = true;
    }));
  },
  // run something that needs whole courses; at once when they are here
  with(ids, go) {
    if (!this.missing(ids).length) return go();
    const page = App.page, t = setTimeout(() => toast(T('Loading the course…'), 1500), 350);
    // no answer for a long time: say so, and let the next tap ask again
    const slow = setTimeout(() => { toast(T('This takes longer than usual. Your connection may be slow. Tap again to try once more.'), 5000); this.forget(ids); }, 9000);
    return this.need(ids).then(ok => { clearTimeout(t); clearTimeout(slow); if (App.page !== page) return; if (ok) go(); else toast(T('This course is not on your device yet. Connect to the internet once and open it, then it also works offline.'), 5000); });
  },
  forget(ids) { this._try = (this._try || 0) + 1; ids.forEach(id => { delete Lazy.pending['course:' + id]; delete Lazy.done['course:' + id]; }); },
  // a master game played in this opening, won by the side of the course (tools/practice/models.py)
  playGame(c, k) {
    this.with([c.id], () => Lessons.ready(() => { const g = (c.modelGames || [])[k]; if (!g) return; Lessons.from = c.id; Lessons.play({ key: 'g-' + g.id, title: g.title, build: lv => LessonLib.modelGame(c, g, lv) }); }));
  },
  gameRows(c) {
    const done = Store.data.lessons || {};
    return h('div', { class: 'card' }, h('div', { class: 'row between' }, h('h3', {}, T('Model games')), h('span', { class: 'small muted' }, T('Won by') + ' ' + T(c.side === 'w' ? 'White' : 'Black'))),
      h('p', { class: 'small muted' }, T('Real games by strong players that follow this course. See how the opening turns into a win, and find the key moves yourself.')),
      h('div', { class: 'lines' }, ...c.modelGames.map((g, k) => h('div', { class: 'line tap', role: 'button', tabindex: 0, onclick: () => this.playGame(c, k) },
        h('div', { class: 'lmain' }, h('b', { class: 'lname' }, g.title), h('span', { class: 'lsub small muted' }, `${T('Follows the course up to move')} ${Math.ceil(g.at / 2)}`)),
        h('span', { class: 'lbtns' }, h('span', { class: 'btn icon', 'aria-hidden': 'true' }, done['g-' + g.id] ? '✓' : '▶'))))));
  },
  // the courses of your repertoire are fetched in the background, so they are there without a connection (the service worker keeps them)
  async keep(ids, onstep) { let k = 0, ok = 0; for (const c of [...new Set(ids)].map(id => this.courseById(id)).filter(c => c && c.v)) { try { const q = await fetch(this.file(c)); if (q.ok) { await q.arrayBuffer(); ok++; } } catch (e) { } if (onstep) onstep(++k, ok); } return ok; },
  keepMine() { const ids = this.mineIds().map(id => { const c = this.courseOfLine(id); return c && c.id; }).filter(Boolean); return this.keep(ids); },
  // which courses the page to be drawn needs
  viewNeeds() {
    if (this.view === 'train') return [this.line, ...this.queue].filter(l => l && l.course).map(l => l.course).slice(0, 12);
    if (this.view === 'tree') return RepTree.scope ? RepTree.sourceLines(RepTree.scope).map(l => l.course).filter(Boolean) : [];
    return [];
  },
  courseById(id) { return this.courses().find(c => c.id === id); },
  // every line of every course by its id: looked up thousands of times when a player has many openings
  index() { if (!this._ix || this._ixOf !== window.COURSES) { this._ix = new Map(); this._ixOf = window.COURSES; for (const c of this.courses()) for (const l of c.lines) if (!this._ix.has(l.id)) this._ix.set(l.id, [c, l]); } return this._ix; },
  courseOfLine(id) { const x = this.index().get(id); return x ? x[0] : null; },
  lineById(id) {
    const x = this.index().get(id); if (x) return this.shape(x[0], x[1]);
    return (Store.data.openings.custom || []).find(x => x.id === id) || null;
  },
  shape(c, l) { return Object.assign(l, { side: c.side, chapter: c.name, course: c.id, note: (l.plans && (c.side === 'w' ? l.plans.w : l.plans.b)) || '' }); },
  migrate() {
    const O = Store.data.openings;
    if (O._v2) return; O._v2 = true;
    O.mine = O.mine || [];
    for (const [old, nu] of Object.entries(LEGACY_LINES)) {
      if (O.srs[old]) { O.srs[nu] = O.srs[nu] || O.srs[old]; delete O.srs[old]; if (!O.mine.includes(nu)) O.mine.push(nu); }
    }
    Store.save();
  },
  mineIds() { this.migrate(); return Store.data.openings.mine || (Store.data.openings.mine = []); },
  mineSet() { const M = this.mineIds(); if (this._msOf !== M || this._msN !== M.length) { this._ms = new Set(M); this._msOf = M; this._msN = M.length; } return this._ms; },
  inRep(id) { return this.mineSet().has(id); },
  all() { const L = this.mineIds().map(id => this.lineById(id)).filter(Boolean); return (Premium.locked('courses') ? L.filter(l => this.isFree(l)) : L).concat(Store.data.openings.custom || []); },
  card(id) { return Store.data.openings.srs[id]; },
  due(side) { return this.all().filter(l => (!side || l.side === side) && this.card(l.id) && SRS.isDue(this.card(l.id))); },
  unlearned(side) { return this.all().filter(l => (!side || l.side === side) && !this.card(l.id)); },
  isFree(l) { if (!l || l.custom) return true; const c = this.courseById(l.course); return !c || c.lines[0].id === l.id; },
  freeId(id) { const l = this.lineById(id); return this.isFree(l); },
  addLines(ids) {
    if (Premium.locked('courses')) { const keep = ids.filter(id => this.freeId(id)); if (keep.length < ids.length) setTimeout(() => toast(`⭐ ${T('Added the free line. Premium adds the other')} ${ids.length - keep.length} ${T('lines too.')}`, 5000), 400); ids = keep; }
    const M = this.mineIds(), has = new Set(M); ids.forEach(id => { if (!has.has(id)) { has.add(id); M.push(id); } }); Store.save();
  },
  removeLines(ids) { const out = new Set(ids); Store.data.openings.mine = this.mineIds().filter(id => !out.has(id)); Store.save(); },
  addCourse(cid) { const c = this.courseById(cid); if (c) this.addLines(c.lines.map(l => l.id)); },
  courseInRep(c) { const n = c.lines.filter(l => this.inRep(l.id)).length; return n === c.lines.length ? 'all' : n ? 'some' : 'none'; },
  pgn(moves, max = 99, start = 0) {
    return moves.slice(0, max * 2).map((m, i) => { const k = i + start; return (k % 2 === 0 ? (k / 2 + 1) + '.' : (i === 0 ? Math.floor(k / 2) + 1 + '...' : '')) + m; }).join(' ') + (moves.length > max * 2 ? ' …' : '');
  },
  // the trainer stays under Train when it was opened from Opening drills
  map(path) { this.view = 'library'; this.libBy = 'moves'; if (path) OpenMap.path = path; return App.go('openings', {}); },
  pg() { return this.home === 'drills' && this.view === 'train' ? 'drills' : 'openings'; },
  render(root, args = {}) {
    if (args.view) this.view = args.view;
    if (args.course) { this.course = args.course; this.view = 'course'; }
    const wait = this.viewNeeds();
    if (this.missing(wait).length) {
      const note = h('div', { class: 'card muted', role: 'status' }, T('Loading the course…')); root.append(note);
      const slow = setTimeout(() => { if (note.isConnected) note.append(h('p', { class: 'small' }, T('This takes longer than usual. Your connection may be slow.')), h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn primary', onclick: () => { this.forget(wait); App.go(this.pg()); } }, T('Try again')),
        h('button', { class: 'btn', onclick: () => App.refresh() }, T('Restart the app')))); }, 9000);
      this.need(wait).then(ok => { clearTimeout(slow); if (!note.isConnected) return; if (App.page !== this.pg()) return; if (ok) return App.go(this.pg()); this.view = 'library'; App.go(this.pg()); toast(T('This course is not on your device yet. Connect to the internet once and open it, then it also works offline.'), 5000); });
      return;
    }
    if (this.view === 'add') return this.renderAdd(root);
    if (this.view === 'train') return this.renderTrainer(root);
    if (this.view === 'course') return this.renderCourse(root);
    if (this.view === 'tree') return RepTree.render(root);
    if (this.view === 'library') return this.renderLibrary(root);
    return this.renderList(root);
  },
  tabs(cur) {
    const t = (k, label) => h('button', { class: cur === k ? 'on' : '', onclick: () => { this.view = k; App.go(this.pg()); } }, T(label));
    return h('div', { class: 'seg', role: 'tablist' }, t('library', 'All openings'), t('list', 'My repertoire'), t('add', '+ Add your own line'));
  },
  /* ---------- My repertoire ---------- */
  renderList(root) {
    const mine = this.all();
    if (Queue.session) root.append(h('div', { class: 'card hero' }, h('b', {}, T('Opening lines done.')), ' ', Queue.continueButton()));
    root.append(this.tabs('list'));
    if (!mine.length) return root.append(this.picker());
    const dueN = this.due().length, newN = this.unlearned().length;
    root.append(h('div', { class: 'card' },
      h('h2', {}, T('My repertoire')),
      h('p', { class: 'muted' }, `${mine.length} ${T('lines you chose. Only these are drilled in your daily review.')}`),
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn primary', disabled: !dueN, onclick: () => this.startQueue(this.due()) }, `${T('Review due lines')} (${dueN})`),
        h('button', { class: 'btn', disabled: !newN, onclick: () => this.startQueue(this.unlearned().slice(0, 3), 'study') }, `${T('Learn 3 new lines')} (${newN} ${T('left')})`),
        h('button', { class: 'btn', onclick: () => { this.view = 'library'; App.go(this.pg()); } }, T('Add more openings'))),
      h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
        ...['w', 'b'].filter(sd => mine.some(l => l.side === sd)).flatMap(sd => [
          h('button', { class: 'btn', onclick: () => RepTree.open({ side: sd }) }, '🌳 ' + T(sd === 'w' ? 'My White tree' : 'My Black tree')),
          h('button', { class: 'btn', onclick: () => RepTree.open({ side: sd }, 'recall') }, '🧠 ' + T(sd === 'w' ? 'Recall all my White lines' : 'Recall all my Black lines'))]))));
    const byCourse = {};
    for (const l of mine) (byCourse[l.course || 'custom'] ||= []).push(l);
    const fk = id => { const i = FAMILY_ORDER.indexOf(id); return i < 0 ? 999 : i; };
    for (const [cid, lines] of Object.entries(byCourse).sort((x, y) => fk(x[0]) - fk(y[0]))) {
      const c = this.courseById(cid); const F = c && familyOf(cid);
      root.append(h('div', { class: 'card' },
        F ? h('div', { class: 'small muted' }, T(F.title)) : '',
        h('div', { class: 'row between wrap' }, h('h3', {}, c ? (c.side === 'w' ? '♔ ' : '♚ ') + c.name : T('My own lines')),
          c ? h('div', { class: 'row gap wrap' }, h('button', { class: 'btn tiny primary', onclick: () => this.drillCourse(cid) }, '🎯 ' + T('Drill')), h('button', { class: 'btn tiny', onclick: () => RepTree.open({ course: cid }) }, '🌳 ' + T('Tree')), h('button', { class: 'btn tiny', onclick: () => RepTree.open({ course: cid }, 'recall') }, '🧠 ' + T('Recall')), h('button', { class: 'btn tiny', onclick: () => App.go('openings', { course: cid }) }, T('Open course')),
            h('button', { class: 'btn tiny', onclick: () => { if (confirm(T('Remove this whole opening from your repertoire? Your progress is kept if you add it again.'))) { this.removeLines(c.lines.map(l => l.id)); App.go(this.pg()); } } }, T('Remove'))) : ''),
        this.linesBox(lines, mine.length > 250, c)));
    }
  },
  linesBox(lines, fold, c) {
    const rows = () => lines.map(l => this.lineRow(l, true, false, { freq: c && c.lines[0] !== l ? Rarity.at(l.freq, Math.max(Depth.get(), l.level || 1)) : null }));
    const box = h('div', { class: 'lines' }); if (!fold) { box.append(...rows()); return box; }
    box.append(h('button', { class: 'btn tiny', onclick: e => { e.stopPropagation(); box.innerHTML = ''; box.append(...rows()); } }, `${T('Show the lines')} (${lines.length})`)); return box;
  },
  // the lessons of a course as a hierarchy: each one sits under the lesson it branches from, labelled with the move where it leaves it
  lessonTree(c) {
    const ls = c.lines, common = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; return k; };
    const out = ls.map((l, j) => { let par = null, at = -1; for (let i = 0; i < j; i++) { const k = common(ls[i].moves, l.moves); if (k > at) { at = k; par = ls[i]; } } return { l, par, at, kids: [] }; });
    const byId = new Map(out.map(x => [x.l.id, x]));
    const roots = [];
    for (const x of out) (x.par ? byId.get(x.par.id).kids : roots).push(x);
    const sort = arr => { arr.sort((a, b) => a.at - b.at || ls.indexOf(a.l) - ls.indexOf(b.l)); arr.forEach(x => sort(x.kids)); };
    roots.forEach(x => sort(x.kids));
    return roots;
  },
  branchLabel(moves, at) { const san = moves[at]; if (!san) return ''; return (at % 2 === 0 ? (at / 2 + 1) + '.' : ((at - 1) / 2 + 1) + '...') + san; },
  lineRow(l, mine, showSide, opt = {}) {
    const c = this.card(l.id);
    const st = !c ? 'new' : SRS.isDue(c) ? 'due' : 'ok';
    const lk = this.isFree(l) ? '' : Premium.lock('courses');
    const stop = f => e => { e.stopPropagation(); f(); };
    return h('div', { class: 'line tap' + (lk ? ' locked' : '') + (opt.depth ? ' sub' : ''), style: opt.depth ? `margin-left:${Math.min(4, opt.depth) * 14}px` : '',
        role: 'button', tabindex: 0, title: T('Watch the lesson') + ': ' + l.name, onclick: () => l.custom ? this.startQueue([l], 'study') : this.watch(l) },
      mine ? h('span', { class: 'pill ' + (st === 'new' ? '' : st === 'due' ? 'warn' : 'ok') }, st === 'new' ? T('new') : st === 'due' ? T('due') : '✓ ' + SRS.days(c) + 'd') : '',
      h('div', { class: 'lmain' },
        h('b', { class: 'lname' }, (opt.branch && !l.name.replace(/^[^:]+: /, '').startsWith(opt.branch.replace('...', '.')) && !l.name.includes(opt.branch) ? h('span', { class: 'mono branchlab' }, '↳ ' + opt.branch + ' ') : (opt.depth ? '↳ ' : '')), opt.mv && !l.name.includes(opt.mv) ? h('span', { class: 'mono branchlab' }, opt.mv + ' ') : '', (opt.seen ? '✓ ' : '') + (showSide ? (l.side === 'w' ? '♔ ' : '♚ ') : '') + l.name.replace(/^[^:]+: /, '') + lk),
        h('span', { class: 'lsub' }, opt.freq != null ? Rarity.chip(opt.freq) : '', opt.whatifs ? h('span', { class: 'tiny muted' }, '+' + opt.whatifs + ' ' + T(opt.whatifs === 1 ? 'side line' : 'side lines')) : '')),
      h('span', { class: 'lbtns' },
        h('button', { class: 'btn icon', title: T('Study: play through it with explanations'), 'aria-label': T('Study'), onclick: stop(() => this.startQueue([l], 'study')) }, '📖'),
        h('button', { class: 'btn icon', title: T('Drill: find the moves yourself'), 'aria-label': T('Drill'), onclick: stop(() => this.startQueue([l], 'drill')) }, '🎯'),
        !l.custom && !mine ? (this.inRep(l.id) ? h('button', { class: 'btn icon ok', title: T('In your repertoire: tap to remove'), 'aria-label': T('Remove from repertoire'), onclick: stop(() => { this.removeLines([l.id]); App.go(this.pg()); }) }, '✓')
          : h('button', { class: 'btn icon primary', title: T('Add to your repertoire'), 'aria-label': T('Add to your repertoire'), onclick: stop(() => { this.addLines([l.id]); toast(T('Added to your repertoire')); App.go(this.pg()); }) }, '+')) : '',
        l.custom ? h('button', { class: 'link small', onclick: stop(() => { if (confirm(T('Delete this custom line?'))) { Store.data.openings.custom = Store.data.openings.custom.filter(x => x.id !== l.id); Store.save(); App.go(this.pg()); } }) }, T('delete')) : ''));
  },
  picker() {
    const side = this.pickSide || 'w';
    const box = h('div', { class: 'card hero picker' },
      h('h2', {}, T('Build your repertoire')),
      h('p', { class: 'muted' }, T('Pick one opening for each situation. You can change it any time.')),
      h('div', { class: 'seg big', role: 'tablist' }, ...[['w', '♔ ' + T('As White')], ['b', '♚ ' + T('As Black')]].map(([k, lab]) =>
        h('button', { class: side === k ? 'on' : '', onclick: () => { this.pickSide = k; App.go(this.pg()); } }, lab))));
    const card = p => {
      const cs = p.courses.map(id => this.courseById(id)).filter(Boolean); if (!cs.length || !this.courseById(p.courses[0])) return null;
      const has = cs.every(c => this.courseInRep(c) === 'all'), first = cs[0], n = cs.reduce((t, c) => t + c.lines.length, 0);
      const toggle = e => { e.stopPropagation(); if (has) cs.forEach(c => this.removeLines(c.lines.map(l => l.id))); else { cs.forEach(c => this.addCourse(c.id)); toast('✓ ' + T(p.title) + ' · ' + T('added')); } App.go(this.pg()); };
      return h('div', { class: 'pkg2' + (has ? ' on' : ''), role: 'button', tabindex: 0, onclick: () => App.go('openings', { course: first.id }) },
        h('div', { class: 'mini', html: miniBoard(this.fenAfter(first.lines[0].moves.slice(0, Math.min(first.lines[0].moves.length, first.side === 'w' ? 5 : 4))), first.side) }),
        h('div', { class: 'pk' }, h('b', {}, T(p.title).replace(/^1\.(e4|d4|c4|Nf3|b4): /, '').replace(/^./, m => m.toUpperCase())), h('span', { class: 'small muted' }, T(p.short || '')), h('span', { class: 'tiny muted' }, n + ' ' + T('lessons'))),
        h('button', { class: 'btn tiny addbtn' + (has ? ' ok' : ' primary'), 'aria-label': has ? T('Remove') : T('Add'), onclick: toggle }, has ? '✓' : '+'));
    };
    // the four most played first; the others after a tap
    const sec = (title, list) => { const all = list.filter(p => p && this.courseById(p.courses[0])), key = side + title, open = (this._more ||= {})[key]; if (!all.length) return null;
      return h('div', { class: 'pickgrp' }, h('h3', {}, T(title)), h('div', { class: 'pkgs2' }, ...(open ? all : all.slice(0, 4)).map(card).filter(Boolean)), all.length > 4 && !open ? h('button', { class: 'link', style: 'margin-top:8px', onclick: () => { this._more[key] = true; App.go(this.pg()); } }, `${T('Show more choices')} (${all.length - 4})`) : ''); };
    const P = id => PACKAGES.find(p => p.id === id);
    if (side === 'w') box.append(...[
      sec('1.e4', ['e4', 'gme4', 'ruy', 'opensic', 'e4clear', 'gambits', 'scotchgam', 'vienna', 'sic2', 'nc3', 'gp'].map(P)),
      sec('1.d4', ['gmd4', 'qg', 'catalan', 'london', 'tromp', 'torre', 'colle', 'jobava'].map(P)),
      sec('1.c4', ['english'].map(P)), sec('1.Nf3', ['reti', 'kia'].map(P)), sec('1.b4', ['sokolsky'].map(P))].filter(Boolean));
    else box.append(...[
      sec('Against 1.e4', PACKAGES.filter(p => p.vs === 'e4')),
      sec('Against 1.d4, 1.c4 and the rest', PACKAGES.filter(p => p.vs === 'd4'))].filter(Boolean));
    box.append(h('p', { class: 'small muted' }, T('Tap a card to look inside first.')));
    return box;
  },
  /* ---------- all openings: a map of moves with a board (js/openmap.js), or a list by name ---------- */
  renderLibrary(root) {
    root.append(this.tabs('library'));
    const due = this.mineIds().length ? this.due().length : 0, by = this.libBy || 'moves';
    if (due) root.append(h('button', { class: 'btn primary', style: 'margin-bottom:10px', onclick: () => this.startQueue(this.due()) }, `${T('Review due lines')} (${due})`));
    if (by === 'moves') return OpenMap.renderAll(root);
    root.append(h('button', { class: 'btn', style: 'margin:4px 0 10px;display:block', onclick: () => { this.libBy = 'moves'; App.go(this.pg()); } }, '♟ ' + T('Choose on the board')));
    const card = c => { const st = this.courseInRep(c);
      return h('div', { class: 'pkg2' + (st === 'all' ? ' on' : ''), role: 'button', tabindex: 0, onclick: () => App.go('openings', { course: c.id }) },
        h('div', { class: 'mini', html: miniBoard(this.fenAfter(OpenMap.homes(c)[0]), c.side) }),
        h('div', { class: 'pk' }, h('b', {}, (c.side === 'w' ? '♔ ' : '♚ ') + OpenMap.short(c)), h('span', { class: 'small muted' }, T(c.side === 'w' ? 'As White' : 'As Black')), h('span', { class: 'tiny muted' }, OpenMap.nLessons(c.lines.length))),
        st === 'all' ? h('button', { class: 'btn tiny addbtn ok', 'aria-label': T('In your repertoire'), onclick: e => { e.stopPropagation(); this.removeLines(c.lines.map(l => l.id)); App.go(this.pg()); } }, '✓')
          : h('button', { class: 'btn tiny addbtn primary', 'aria-label': T('Add to your repertoire'), onclick: e => { e.stopPropagation(); this.addCourse(c.id); toast('✓ ' + c.name + ' · ' + T('added')); App.go(this.pg()); } }, '+')); };
    // a name to look for, or one family of openings at a time
    const out = h('div', {}), plain = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const draw = () => {
      out.innerHTML = ''; const q = plain(this.libFind || '').trim();
      if (q) { const hit = this.courses().filter(c => { const F = familyOf(c.id); return q.split(/\s+/).every(w => plain(c.name + ' ' + c.group + ' ' + (F ? F.title : '')).includes(w)); });
        out.append(hit.length ? h('div', { class: 'card' }, h('div', { class: 'pkgs2' }, ...hit.slice(0, 40).map(card))) : h('p', { class: 'muted' }, T('No course with this name.'))); return; }
      for (const F of OPENING_FAMILIES) {
        const cols = ['w', 'b'].map(sd => [sd, F[sd].map(id => this.courseById(id)).filter(Boolean)]).filter(([, l]) => l.length); if (!cols.length) continue;
        const open = this.openFam === F.id;
        out.append(h('div', { class: 'card unit' + (open ? ' open' : ''), id: 'fam-' + F.id },
          h('button', { class: 'unithead', 'aria-expanded': String(open), onclick: () => { this.openFam = open ? null : F.id; draw(); const e = document.getElementById('fam-' + F.id); if (e && e.getBoundingClientRect().top < 0) e.scrollIntoView({ block: 'start' }); } },
            h('span', { class: 'un' }, '♟'), h('span', { class: 'ut' }, h('b', {}, T(F.title)), h('small', { class: 'muted' }, T(F.desc))), h('span', { class: 'uprog' }, OpenMap.nCourses(cols.reduce((t, [, l]) => t + l.length, 0))), h('span', { class: 'chev' }, open ? '▾' : '▸')),
          open ? h('div', { class: 'unitbody' }, ...cols.map(([sd, list]) => h('div', { class: 'famside' }, h('div', { class: 'aplabel' }, T(sd === 'w' ? 'As White' : 'As Black')), h('div', { class: 'pkgs2' }, ...list.map(card))))) : ''));
      }
    };
    root.append(h('input', { type: 'search', class: 'omfind', placeholder: T('Search: Najdorf, London, Caro-Kann…'), 'aria-label': T('Search an opening'), value: this.libFind || '', oninput: e => { this.libFind = e.target.value; draw(); } }), out); draw();
    root.append(h('div', { class: 'card small' }, h('b', {}, T('Without internet')), h('p', { class: 'muted', style: 'margin:4px 0 8px' }, T('The courses of your repertoire are saved on this device by themselves. You can also save every course now.')),
      h('button', { class: 'btn', onclick: async e => { const b = e.currentTarget, all = this.courses().map(c => c.id); b.disabled = true; const ok = await this.keep(all, (k, n) => { b.textContent = `${T('Saving')} ${k}/${all.length}`; }); b.disabled = false; b.textContent = ok === all.length ? '✓ ' + T('All courses are saved for offline use') : `${ok}/${all.length} ${T('saved. Try again with a better connection.')}`; } }, '⬇ ' + T('Save all courses for offline use'))));
  },
  moveLabel(sans) { const i = sans.length - 1; return i < 0 ? '' : (i % 2 === 0 ? (i / 2 + 1) + '.' : ((i - 1) / 2 + 1) + '...') + sans[i]; },
  nodeName(sans) {
    const own = { 'Nf3': 'Réti and King\'s Indian Attack', 'e4 e5': 'Open Game', 'd4 d5': 'Closed Game', 'e4 e5 Nf3 Nc6': 'King\'s Knight Opening' }[sans.join(' ')];
    if (own) return own;
    const c = new Chess(); try { sans.forEach(m => c.move(m)); } catch (e) { return ''; }
    const n = window.OPENINGS && OPENINGS[c.fen().split(' ').slice(0, 4).join(' ')];
    return n ? n[1].replace(/Defense/g, 'Defence') : '';
  },
  fenAfter(moves) { const c = new Chess(); moves.forEach(m => { try { c.move(m); } catch (e) { } }); return c.fen(); },
  renderCourse(root) {
    const c = this.courseById(this.course); if (!c) { this.view = 'library'; return this.renderLibrary(root); }
    c.lines.forEach(l => this.shape(c, l));
    const st = this.courseInRep(c), books = h('div', {}), list = h('div', { class: 'lines' });
    root.append(
      h('div', { class: 'row gap wrap', style: 'margin-bottom:10px' }, h('button', { class: 'btn', onclick: () => { this.view = 'library'; App.go(this.pg()); } }, '← ' + T('All openings'))),
      h('div', { class: 'omcourse' }, h('h2', {}, (c.side === 'w' ? '♔ ' : '♚ ') + c.name), h('div', { class: 'small muted' }, `${OpenMap.nLessons(c.lines.length)} · ${T(c.side === 'w' ? 'You play White' : 'You play Black')} · ${T('Depth')} ${Depth.label(Depth.get())}`)));
    OpenMap.renderCourse(root, c);
    root.append(
      h('div', { class: 'card' }, h('h3', {}, T('The whole course')), h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn', title: T('Every line of this opening, in random order; the opponent only varies inside this opening'), onclick: () => this.drillCourse(c.id) }, '🎯 ' + T('Drill')),
        c.id === 'damiano_w' ? '' : h('button', { class: 'btn', title: T('Positions from real games with this opening, at your depth'), onclick: () => Lessons.ready(() => { Lessons.from = c.id; Lessons.play({ key: 'o-' + c.id, title: c.name, build: lv => LessonLib.openingTactics(c, lv) }); }) }, '🧩 ' + T('Tactics')),
        h('button', { class: 'btn', title: T('Every variation played through in order, automatically or step by step'), onclick: () => RepTree.open({ course: c.id }, 'revise') }, '⚡ ' + T('Revise all')),
        h('button', { class: 'btn', title: T('All lines as one tree'), onclick: () => RepTree.open({ course: c.id }) }, '🌳 ' + T('Tree')),
        h('button', { class: 'btn', title: T('Recall the whole course'), onclick: () => RepTree.open({ course: c.id }, 'recall') }, '🧠 ' + T('Recall')),
        st === 'all' ? h('button', { class: 'btn', onclick: () => { this.removeLines(c.lines.map(l => l.id)); App.go(this.pg()); } }, '✓ ' + T('In your repertoire (remove)')) : h('button', { class: 'btn', onclick: () => { this.addCourse(c.id); toast(T('Added to your repertoire')); App.go(this.pg()); } }, '+ ' + T('Add the whole course to my repertoire'))),
        h('details', { class: 'more' }, h('summary', {}, T('About this opening and the plans')),
          c.summary ? h('p', {}, c.summary) : '', ...c.intro.map(p => h('p', {}, p)),
          h('div', { class: 'plans' },
            h('div', {}, h('b', {}, '♔ ' + T('White\'s plans')), h('p', { class: 'small' }, c.plans.w || '')),
            h('div', {}, h('b', {}, '♚ ' + T('Black\'s plans')), h('p', { class: 'small' }, c.plans.b || '')))),
        h('details', { class: 'more', ontoggle: e => { if (e.target.open && !list.firstChild) this.with([c.id], () => { list.innerHTML = ''; list.append(...this.courseRows(c)); }); } }, h('summary', {}, T('All lessons in one list')), list)),
      books);
    // the explanations and the model games come from the course's own file: fetched now, so a lesson opens at once
    const games = () => { if ((c.modelGames || []).length && !books.firstChild) books.append(this.gameRows(c)); };
    if (this.missing([c.id]).length) this.need([c.id]).then(ok => { if (ok && books.isConnected) games(); }); else games();
  },
  courseRows(c) {
    const n = Depth.get(), rows = []; let deeper = 0;
    const add = (x, d) => {
      const hide = (x.l.level || 1) > n && !this.showDeep;
      if (hide) deeper++;
      else {
        const L = LessonLib.lineAt(c, x.l, n), k = Object.values(L.alts).reduce((a, v) => a + v.length, 0);
        rows.push(this.lineRow(x.l, false, false, { depth: d, branch: d ? this.branchLabel(x.l.moves, x.at) : '', whatifs: k, freq: d ? Rarity.at(x.l.freq, Math.max(n, x.l.level || 1)) : null }));
      }
      x.kids.forEach(y => add(y, d + 1));
    };
    this.lessonTree(c).forEach(x => add(x, 0));
    // lessons written for deeper levels are folded away, one tap shows them
    if (deeper || this.showDeep) rows.push(h('button', { class: 'link small', style: 'margin-top:8px', onclick: () => { this.showDeep = !this.showDeep; App.go(this.pg()); } },
      this.showDeep ? T('Hide the lessons for deeper levels') : `${T('Show the lessons for deeper levels')} (${deeper})`));
    return rows;
  },
  watch(l) {
    if (!this.isFree(l) && !Premium.gate('courses')) return;
    if (this.missing([l.course]).length) return this.with([l.course], () => this.watch(l));
    const c = this.courseById(l.course); if (App.page !== 'lessons') Lessons.from = this.view === 'course' ? c.id : App.page === 'openings' ? '@list' : null; else if (Lessons.from) Lessons.from = c.id; Lessons.open(LessonLib.courseLine(c, l)); Lessons.lastKey = 'rep-' + l.id; Lessons.playing = true; App.go('lessons', { view: 'player' }); },
  /* ---------- trainer: study (explanations shown) and drill (find the moves, opponent varies) ---------- */
  startQueue(lines, mode = 'drill') {
    if (mode === true) mode = 'study';
    if (lines.some(l => !this.isFree(l)) && !Premium.gate('courses')) return;
    this.home = App.page === 'drills' ? 'drills' : 'openings';
    this.queue = lines.slice(); this.mode = mode; this.view = 'train'; this.nextLine(); App.go(this.pg());
  },
  nextLine() { this.line = this.queue.shift() || null; this.idx = 0; this.errors = 0; this.offline = null; this.sideline = null; },
  renderTrainer(root) {
    if (!this.line) { this.view = 'list'; return this.renderList(root); }
    const l = this.line;
    const c = l.course ? this.courseById(l.course) : null;
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'oBoard' }),
        h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
          h('button', { class: 'btn', onclick: () => this.showMove() }, T('Show move')),
          h('button', { class: 'btn', onclick: () => this.restart() }, T('Restart line')),
          h('button', { class: 'btn', onclick: () => App.go('play', { fen: this.board.fen(), orientation: l.side }) }, T('Play from here')),
          h('button', { class: 'btn primary', onclick: () => { this.nextLine(); App.go(this.pg()); } }, this.queue.length ? `${T('Next line')} (${this.queue.length})` : T('Done')))),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('div', {}, h('div', { class: 'small muted' }, (l.side === 'w' ? T('You play White') : T('You play Black')) + ' · ' + (c ? c.name : l.chapter)), h('h2', {}, l.name)),
            h('button', { class: 'link', onclick: () => { if (this.home === 'drills') { this.view = 'list'; this.line = null; return App.go('drills'); } this.view = c ? 'course' : 'list'; App.go(this.pg()); } }, '← ' + T('back'))),
          h('div', { class: 'seg' }, ...[['study', 'Study'], ['drill', 'Drill']].map(([k, lab]) => h('button', { class: this.mode === k ? 'on' : '', onclick: () => { this.mode = k; App.go(this.pg()); } }, T(lab)))),
          h('div', { id: 'oStatus' }),
          h('div', { id: 'oWhy', class: 'why' }),
          h('div', { class: 'mono small olist', id: 'oMoves' })),
        h('div', { class: 'card', id: 'oAlts' }),
        h('div', { class: 'card small muted' }, this.mode === 'study'
          ? T('STUDY: the green arrow shows the course move and the dashed arrows show the ideas in the explanation. Want to try a different move? Just play it: the app answers with a real move, a different kind each time, explains the idea behind it, and you can keep playing or go back to the course line.')
          : T('DRILL: find the moves yourself. The opponent does not always play the main line: sometimes it picks one of the other options, and you must know the answer. Clean runs push the next review further out.')))));
    this.board = new Board($('#oBoard'), { orientation: l.side, movable: l.side, onUserMove: mv => this.userMove(mv) });
    this.restart();
  },
  restart() { this.idx = 0; this.offline = null; this.sideline = null; this.spar = null; this.ideas = null; this.board.setFen(new Chess().fen()); this.board.movable = this.line.side; $('#oWhy').innerHTML = ''; this.advance(); },
  userTurn() { return (this.idx % 2 === 0) === (this.line.side === 'w'); },
  /* ---------- which openings a course covers: a drill never leaves them ---------- */
  GENERIC: new Set(["King's Pawn Game", "Queen's Pawn Game", "King's Knight Opening", "Indian Defense", "Zukertort Opening", "Horwitz Defense", "Van't Kruijs Opening", "Hungarian Opening", "Mieses Opening", "Saragossa Opening"]),
  famOf(n) { // "Queen's Pawn Game: London System" -> "London System"; "Italian Game: Two Knights" -> "Italian Game"
    if (!n) return null; const p = n[1].split(':').map(x => x.trim());
    if (!this.GENERIC.has(p[0])) return p[0];
    const v = p[1] && p[1].split(',')[0].trim(); return v && v !== 'Normal Variation' ? v : null;
  },
  famsAlong(moves) { const c = new Chess(), out = new Set(); for (const m of moves) { try { c.move(m); } catch (e) { break; } const f = this.famOf(OPENINGS[c.fen().split(' ').slice(0, 4).join(' ')]); if (f) out.add(f); } return out; },
  scopeOf(cid) {
    this._scope ||= {}; if (this._scope[cid]) return this._scope[cid];
    const c = this.courseById(cid); const s = new Set(); if (c) for (const l of c.lines) for (const f of this.famsAlong(l.moves)) s.add(f);
    return this._scope[cid] = s;
  },
  // true when the opponent's deviation at ply i keeps the game inside the openings this course teaches
  inScope(l, i, o) {
    if (!l.course || !window.OPENINGS) return true;
    const moves = l.moves.slice(0, i).concat([o.alt, o.reply]);
    const c = new Chess(); let n = null; for (const m of moves) { try { c.move(m); } catch (e) { return false; } n = OPENINGS[c.fen().split(' ').slice(0, 4).join(' ')] || n; }
    const f = this.famOf(n), scope = this.scopeOf(l.course);
    return !!f && [...scope].some(x => f === x || f.includes(x) || x.includes(f));
  },
  drillOptions(i) { return this.options(i).filter(o => this.inScope(this.line, i, o)); },
  // drill every line of one opening (your repertoire lines of it, or the whole course if none are in it yet)
  drillCourse(cid) {
    const c = this.courseById(cid); if (!c) return;
    let lines = c.lines.filter(l => this.inRep(l.id)); if (!lines.length) lines = c.lines.slice();
    if (Premium.locked('courses')) lines = lines.filter(l => this.isFree(l));
    lines.forEach(l => this.shape(c, l));
    this.startQueue(lines.sort(() => Math.random() - .5), 'drill');
  },
  // all opponent options at ply i: authored alternatives first, then engine ones
  options(i) {
    const l = this.line; const out = [];
    for (const a of ((l.alts || {})[i] || [])) out.push({ alt: a[0], reply: a[1], why: a[2], ev: a[3], cont: a[4] || [], authored: true });
    for (const a of ((l.auto || {})[i] || [])) out.push({ alt: a[0], reply: a[1], why: '', ev: a[2], cont: a[3] || [] });
    return out;
  },
  showWhy(i, played) {
    const l = this.line; const el = $('#oWhy'); if (!el) return;
    const san = played || l.moves[i]; const w = (l.why || [])[i] || '';
    const mover = i % 2 === 0 ? 'White' : 'Black';
    const fenB = this.fenAfter(l.moves.slice(0, i));
    let text = w;
    if (!text) { const f = Explain.facts(fenB, san); text = f ? f.text : ''; }
    el.innerHTML = `<p><span class="pill">${T(mover)}</span> <b class="mvbig">${esc(san)}</b> ${esc(text)}</p>`;
    this.ideas = this.mode === 'study' && w ? BoardIdeas.parse(this.board.fen(), w, { me: l.side, skip: san }) : null;
    if (this.ideas) { this.board.marks = this.ideas.marks; this.board.render(); this.board.setArrows(this.ideas.arrows); }
    const wn = (l.whynot || {})[i];
    if (wn && this.mode === 'study') el.insertAdjacentHTML('beforeend', wn.map(x => `<p class="small"><b>${T('Why not')} ${esc(x[0])}?</b> ${esc(x[1])}${x[2] && x[2].length ? ` <span class="muted mono">${esc(this.pgn(x[2], 3, i + 1))}</span>` : ''}</p>`).join(''));
  },
  showAlts(i) {
    const box = $('#oAlts'); if (!box) return;
    const l = this.line; const opts = this.options(i);
    if (this.mode !== 'study' || !opts.length) { box.style.display = 'none'; return; }
    box.style.display = '';
    const them = i % 2 === 0 ? T('White') : T('Black');
    const fenB = this.fenAfter(l.moves.slice(0, i));
    box.innerHTML = '';
    box.append(h('h3', {}, `${T('If')} ${them} ${T('plays something else here')}`),
      h('p', { class: 'small muted' }, `${T('Main line')}: ${l.moves[i]}. ${T('Tap an option to see it on the board.')}`),
      ...opts.map(o => {
        let why = o.why;
        if (!why) { try { const c = new Chess(fenB); c.move(o.alt); const f = Explain.facts(c.fen(), o.reply); why = f ? f.text : ''; } catch (e) { } }
        const row = h('div', { class: 'altrow' },
          h('div', {}, h('b', { class: 'mono' }, (i % 2 ? '…' : '') + o.alt), ' → ', h('b', { class: 'mono good' }, o.reply), ' ', h('span', { class: 'small muted' }, `(${fmtScore(o.ev)})`)),
          h('div', { class: 'small' }, why, o.cont && o.cont.length ? h('span', { class: 'muted mono' }, ' ' + T('Then') + ': ' + o.cont.join(' ')) : ''));
        row.addEventListener('click', () => {
          const c = new Chess(fenB); const a = c.move(o.alt); const r = c.move(o.reply);
          this.board.setFen(fenB); this.board.setArrows([{ from: a.from, to: a.to, color: 'rgba(230,140,30,.9)' }, { from: r.from, to: r.to, color: 'rgba(46,160,67,.9)' }]);
          $$('.altrow.on').forEach(x => x.classList.remove('on')); row.classList.add('on');
          this.previewing = true; $('#oStatus').innerHTML = `<p class="small">${T('Preview')}: ${esc(o.alt)} ${T('and your answer')} ${esc(o.reply)}. <button class="btn tiny" id="oBackPrev">${T('Back to the line')}</button></p>`;
          $('#oBackPrev').onclick = () => { this.previewing = false; this.board.setFen(fenB); $$('.altrow.on').forEach(x => x.classList.remove('on')); this.advance(true); };
        });
        return row;
      }));
  },
  advance(noAuto) {
    const l = this.line; if (!$('#oMoves')) return;
    $('#oMoves').innerHTML = l.moves.map((m, i) => `<span class="${i < this.idx ? 'pl' : ''}${i === this.idx - 1 ? ' cur' : ''}">${i % 2 === 0 ? (i / 2 + 1) + '.' : ''}${esc(m)}</span>`).join(' ');
    if (this.sideline) return;
    if (this.idx >= l.moves.length) return this.complete();
    if (!this.userTurn()) {
      $('#oAlts').style.display = 'none';
      if (noAuto) return;
      const i = this.idx;
      setTimeout(() => {
        if (this.line !== l || this.idx !== i) return;
        // drill: sometimes the opponent leaves the main line
        const opts = this.drillOptions(i);
        if (this.mode === 'drill' && opts.length && Math.random() < 0.35) {
          const o = opts[Math.floor(Math.random() * opts.length)];
          this.board.play(o.alt); this.sideline = o; this.board.movable = l.side;
          $('#oStatus').innerHTML = `<p class="warn">${T('The opponent left the main line with')} <b>${esc(o.alt)}</b>. ${T('Find the best answer.')}</p>`;
          return;
        }
        this.board.play(l.moves[i]); this.idx++; this.showWhy(i); this.advance();
      }, 450);
      return;
    }
    const on = openingName(this.board.chess);
    $('#oStatus').innerHTML = `<p>${on ? '<span class="muted small">' + esc(on[0] + ' ' + on[1]) + '</span><br>' : ''}${T('Your move.')}</p>`;
    if (this.mode === 'study') {
      this.arrow();
      // what the course move does, before you play it
      if (this.idx > 0) this.showAlts(this.idx - 1);
      const w = (l.why || [])[this.idx];
      if (w) $('#oStatus').insertAdjacentHTML('beforeend', `<p class="small"><b class="good">${esc(l.moves[this.idx])}</b>: ${esc(w)}</p>`);
    }
  },
  arrow() { const c = new Chess(this.board.fen()); const m = c.move(this.line.moves[this.idx]); this.board.setArrows([...((this.ideas && this.ideas.arrows) || []).filter(a => a.from + a.to !== m.from + m.to), { from: m.from, to: m.to }]); },
  userMove(mv) {
    if (this.explaining) return false;
    const c = new Chess(this.board.fen());
    let m; try { m = c.move(mv); } catch (e) { return false; }
    if (!m) return false;
    if (this.previewing) { this.previewing = false; this.board.setFen(this.fenAfter(this.line.moves.slice(0, this.idx))); return false; }
    if (this.spar) { this.sparMove(mv); return true; }
    // answering a sideline in the drill
    if (this.sideline) {
      const o = this.sideline;
      if (m.san === o.reply) {
        this.board.play(mv); Sound.good();
        const f = o.why || (Explain.facts(new Chess(c.fen()).fen(), o.reply) || {}).text || '';
        $('#oStatus').innerHTML = `<p class="good">✓ ${T('Correct!')} ${esc(o.reply)}</p><p class="small">${esc(o.why || '')}</p>`;
        this.sideline = null; this.idx = this.line.moves.length; this.complete(true); return true;
      }
      this.errors++; Sound.bad();
      this.explainOther(mv, m, o.reply);
      return false;
    }
    const exp = this.line.moves[this.idx];
    if (m.san === exp) { this.board.play(mv); const i = this.idx; this.idx++; this.showWhy(i); $('#oAlts').style.display = 'none'; this.advance(); return true; }
    if (this.mode === 'study') { this.startSpar(this.board.fen(), exp); this.sparMove(mv); return true; }
    this.errors++;
    Sound.bad();
    this.explainOther(mv, m, exp);
    return false;
  },
  // the user played something other than the course move: say what it does and what happens next
  async explainOther(mv, m, exp) {
    const fen = this.board.fen();
    const st = $('#oStatus');
    st.innerHTML = `<p class="bad">${esc(m.san)} ${T('is not the course move.')} ${T('Let me show you what happens after it…')}</p>`;
    this.explaining = true;
    this.board.play(mv);
    try {
      const r = await Explain.deep(fen, m.san, { depth: 13 });
      if (this.line == null || !$('#oStatus')) return;
      const R = Explain.render(r);
      const cmp = await Explain.deep(fen, exp, { depth: 13 });
      st.innerHTML = R.html + (cmp && cmp.evalText ? `<p class="small">${T('The course move')} <b>${esc(exp)}</b>: ${esc(cmp.text)} <span class="muted">(${esc(cmp.evalText)})</span></p>` : '') +
        `<button class="btn tiny" id="oUndo">↶ ${T('Take it back')}</button>`;
      if (r && r.reply) { const cc = new Chess(this.board.fen()); try { const rm = cc.move(r.reply.san); this.board.setArrows([{ from: rm.from, to: rm.to, color: 'rgba(210,70,60,.85)' }]); } catch (e) { } }
    } finally { this.explaining = false; }
    const u = $('#oUndo'); if (u) u.onclick = () => { this.board.undo(); this.board.setArrows([]); if (this.sideline) { st.innerHTML = `<p>${T('Find the best answer to')} ${esc(this.sideline.alt)}.</p>`; } else this.advance(); };
  },
  /* ---------- sparring: you try your own moves, the app answers with real moves of different kinds and explains them ---------- */
  startSpar(fen, courseMove, afterLine) {
    this.spar = { fen, idx: this.idx, courseMove, afterLine, used: [], hist: [] };
    this.board.movable = this.line.side; this.board.setArrows([]);
    $('#oAlts').style.display = 'none';
    if (afterLine && this.board.chess.turn() !== this.line.side) this.sparReply();
    else this.sparPanel(`<p>${T('Your move. I will answer with a real move and explain the idea behind it.')}</p>`);
  },
  sparPanel(html) {
    const st = $('#oStatus'); if (!st) return;
    st.innerHTML = `<p class="pill">${T('Sparring')}</p>` + html;
    st.append(h('div', { class: 'row gap wrap', style: 'margin-top:6px' },
      this.spar && this.spar.hist.length ? h('button', { class: 'btn tiny', onclick: () => this.sparUndo() }, '↶ ' + T('Take back')) : '',
      h('button', { class: 'btn tiny primary', onclick: () => this.endSpar() }, this.spar && this.spar.afterLine ? '✓ ' + T('Stop') : '↩ ' + T('Back to the course line'))));
  },
  endSpar() {
    const S = this.spar; if (!S) return; this.spar = null; this.board.setFen(S.fen); this.board.movable = this.line.side;
    if (S.afterLine) { $('#oStatus').innerHTML = ''; this.complete(); return; }
    this.idx = S.idx; $('#oWhy').innerHTML = ''; this.advance(true);
  },
  sparUndo() { const S = this.spar; if (!S || !S.hist.length || this.explaining) return; this.board.setFen(S.hist.pop()); this.board.movable = this.line.side; this.sparPanel(`<p>${T('Your move.')}</p>`); },
  treeIdx(fen) { if (!window.OTREE) return null; Explorer.init(); const p = fen.split(' ').slice(0, 4); const k = Explorer.idx[p.join(' ')]; if (k != null) return k; p[3] = '-'; return Explorer.idx[p.join(' ')]; },
  // what kind of move is it? (to vary the replies and to name the idea)
  moveKind(fen, san) {
    const c = new Chess(fen); let m; try { m = c.move(san); } catch (e) { return ['quiet', 'A quiet improving move']; }
    const back = m.color === 'w' ? '1' : '8';
    if (m.flags.includes('k') || m.flags.includes('q')) return ['castle', 'King safety: castles'];
    if (m.san.includes('+')) return ['check', 'With check, gaining time'];
    if (m.captured) return ['capture', m.piece === 'p' ? 'A pawn capture that changes the structure' : 'A capture'];
    if (m.piece === 'p') return 'cdef'.includes(m.to[0]) ? ['centre', 'A central pawn strike'] : ['wing', 'A wing pawn move: space or a hook'];
    if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === back) return ['develop', 'Develops a piece'];
    if (m.piece === 'q') return ['queen', 'An active queen move'];
    if (m.piece === 'r') return ['rook', 'A rook to a better file'];
    if (m.piece === 'k') return ['king', 'A king move'];
    return ['reroute', 'Improves a piece'];
  },
  async sparMove(mv) {
    const S = this.spar; if (!S || this.explaining) return;
    const before = this.board.fen(); const m = this.board.play(mv); if (!m) return;
    S.hist.push(before);
    const f = Explain.facts(before, m.san);
    this.sparPanel(`<p><b class="mvbig">${esc(m.san)}</b> ${esc(f ? f.text : '')}</p><p class="muted small">${T('Thinking about my reply…')}</p>`);
    $('#oWhy').innerHTML = '';
    await this.sparReply(before, m.san);
  },
  async sparReply(userBefore, userSan) {
    const S = this.spar; if (!S) return;
    this.explaining = true; this.board.movable = 'none';
    try {
      const fen = this.board.fen(); const myTurn = new Chess(fen).turn();
      if (new Chess(fen).isGameOver()) { this.sparPanel(`<p>${T('The game is over.')}</p>`); return; }
      const [now, prev] = await Promise.all([Engine.analyse(fen, { depth: 12, multipv: 5 }), userBefore ? Engine.analyse(userBefore, { depth: 12 }) : null, Lazy.need(['tree'])]);
      if (this.spar !== S) return;
      // how good was your move?
      let verdict = '';
      if (prev && now && now.lines.length) {
        const loss = prev.score + now.score; // both from the mover's view: before (you) and after (me)
        const v = loss <= 25 ? ['ok', 'A good move.'] : loss <= 70 ? ['', 'Playable, but not the most precise.'] : loss <= 180 ? ['warn', 'An inaccuracy: it gives the opponent chances.'] : ['bad', 'A mistake: it loses material or the advantage.'];
        verdict = `<span class="pill ${v[0]}">${T(v[1])}</span>`;
        if (loss > 70 && prev.best) { try { const bm = new Chess(userBefore).move(uciToMove(prev.best)); verdict += ` <span class="small">${T('Better was')} <b>${esc(bm.san)}</b>.</span>`; } catch (e) { } }
      }
      // candidate replies: engine moves close to the best, plus known theory moves from the opening tree
      const best = now && now.lines.length ? now.lines[0].cp : 0;
      const cands = [];
      const add = (san, cp, theory) => { if (cands.some(x => x.san === san)) { if (theory) cands.find(x => x.san === san).theory = true; return; } const k = this.moveKind(fen, san); cands.push({ san, cp, theory, kind: k[0], label: k[1] }); };
      for (const L of (now ? now.lines : [])) { if (!L.pv || !L.pv[0]) continue; if (best - L.cp > 60 && cands.length) continue; try { add(new Chess(fen).move(uciToMove(L.pv[0])).san, L.cp, false); } catch (e) { } }
      try { Explorer.init(); const i = this.treeIdx(fen); if (i != null) { const n = Explorer.node(i); for (const k of Explorer.kids(n).slice(0, 4)) { const sgn = myTurn === 'w' ? 1 : -1; if (best - sgn * k.ev <= 60) add(k.san, sgn * k.ev, true); } } } catch (e) { }
      if (!cands.length) { this.sparPanel(`<p>${T('I could not find a reply.')}</p>`); return; }
      // vary the kind of reply: prefer a kind I have not used yet in this session
      const fresh = cands.filter(c => !S.used.includes(c.kind));
      const pool = (fresh.length ? fresh : cands).slice(0, 4);
      const pick = pool[Math.floor(Math.random() * pool.length)];
      S.used.push(pick.kind); if (S.used.length > 4) S.used.shift();
      await new Promise(r => setTimeout(r, 350));
      if (this.spar !== S) return;
      this.sparPlay(fen, pick, cands, verdict, userSan);
    } finally { this.explaining = false; if (this.board) this.board.movable = this.line.side; }
  },
  sparPlay(fen, pick, cands, verdict, userSan) {
    const S = this.spar; if (!S) return;
    if (this.board.fen() !== fen) this.board.setFen(fen);
    const m = this.board.play(pick.san); if (!m) return;
    const f = Explain.facts(fen, pick.san);
    let name = ''; try { const i = this.treeIdx(this.board.fen()); const n = i != null && Explorer.node(i); if (n && n.name) name = n.name[1]; } catch (e) { }
    const evW = new Chess(fen).turn() === 'w' ? pick.cp : -pick.cp;
    const others = cands.filter(c => c.san !== pick.san);
    this.sparPanel((userSan ? `<p class="small"><b>${esc(userSan)}</b> ${verdict}</p>` : '') +
      `<p>${T('My reply')}: <b class="mvbig">${esc(m.san)}</b> <span class="pill">${esc(T(pick.label))}</span>${pick.theory ? ` <span class="pill ok">${T('theory')}</span>` : ''}</p>` +
      `<p>${esc(f ? f.text : '')}</p>` + (name ? `<p class="small muted">${esc(name)}</p>` : '') +
      `<p class="small muted">Stockfish: ${fmtScore(evW)}, ${esc(Explain.evalWords(evW))}.</p>`);
    // the idea behind the reply, on the board: the move itself plus what its explanation mentions
    const ideas = BoardIdeas.parse(this.board.fen(), f ? f.text : '', { me: this.line.side });
    this.board.setArrows([{ from: m.from, to: m.to, color: 'rgba(225,110,40,.55)', width: 10 }, ...ideas.arrows]);
    if (others.length) $('#oStatus').append(h('div', { class: 'small', style: 'margin-top:6px' }, T('Other good replies — tap one to see it instead') + ': ',
      ...others.slice(0, 4).map(c => h('button', { class: 'btn tiny', style: 'margin:2px', title: T(c.label), onclick: () => { if (this.explaining) return; this.board.undo(); this.sparPlay(fen, c, cands, verdict, userSan); } }, `${c.san} · ${T(c.label)}`))));
  },
  showMove() {
    if (this.mode === 'drill') this.errors++;
    if (this.sideline) { const c = new Chess(this.board.fen()); const m = c.move(this.sideline.reply); this.board.setArrows([{ from: m.from, to: m.to }]); return; }
    this.arrow();
  },
  complete(side) {
    const l = this.line, S = Store.data.openings.srs;
    const ok = this.errors === 0 || this.mode === 'study';
    if (this.inRep(l.id) || l.custom) { if (!S[l.id]) Store.logActivity('newLines'); S[l.id] = SRS.review(S[l.id], ok); }
    Store.logActivity('openingLines'); Store.save();
    Sound.good();
    const c = l.course ? this.courseById(l.course) : null;
    const pl = l.plans || (c && c.plans) || {};
    const ev = (l.evals || [])[l.moves.length - 1];
    $('#oAlts').style.display = '';
    $('#oAlts').innerHTML = '';
    $('#oAlts').append(h('h3', {}, T('Where you end up')),
      ev != null ? h('p', {}, `Stockfish: ${fmtScore(ev)}, ${Explain.evalWords(ev)}.`) : '',
      pl.w ? h('p', { class: 'ideaitem', title: T('Show it on the board'), onclick: e => this.showIdea(l, pl.w, e.currentTarget) }, h('b', {}, '♔ ' + T('White\'s plan') + ': '), pl.w, ' ', h('span', { class: 'eye' }, '👁')) : '', pl.b ? h('p', { class: 'ideaitem', title: T('Show it on the board'), onclick: e => this.showIdea(l, pl.b, e.currentTarget) }, h('b', {}, '♚ ' + T('Black\'s plan') + ': '), pl.b, ' ', h('span', { class: 'eye' }, '👁')) : '',
      l.trap ? h('p', { class: 'warnbox' }, '⚠ ' + l.trap) : '', ...this.afterTheory(l));
    const myPlan = l.side === 'w' ? pl.w : pl.b; if (myPlan) setTimeout(() => { if (this.line === l) this.showIdea(l, myPlan, $$('#oAlts .ideaitem')[l.side === 'w' ? 0 : (pl.w ? 1 : 0)]); }, 600);
    const rep = this.inRep(l.id) || l.custom;
    $('#oStatus').insertAdjacentHTML('beforeend', `<p class="${ok ? 'good' : 'bad'}">${side ? T('Sideline handled!') : ok ? '✓ ' + T('Line complete!') : T('Done, with') + ' ' + this.errors + ' ' + T('mistake(s). It comes back tomorrow.')} ${rep ? T('Next review in') + ' ' + SRS.days(S[l.id]) + ' ' + T('day(s).') : ''}</p>`);
    if (Queue.session && !this.queue.length) $('#oStatus').append(Queue.continueButton());
    $('#oStatus').append(h('button', { class: 'btn tiny', onclick: () => { this.startSpar(this.board.fen(), null, true); } }, '♟ ' + T('Keep playing from here')), ' ');
    if (!rep) $('#oStatus').append(h('button', { class: 'btn tiny primary', onclick: e => { this.addLines([l.id]); e.target.replaceWith(h('span', { class: 'pill ok' }, '✓ ' + T('Added'))); } }, '+ ' + T('Add this line to my repertoire')));
  },
  // what happens after the course line ends: the ideas, what masters play here, and model games
  afterTheory(l) {
    const out = [], M = l.master, pct = (a, n) => Math.round(100 * a / Math.max(1, n));
    if (l.ideas && l.ideas.length) {
      out.push(h('h3', {}, T('After the theory: ideas')));
      out.push(h('ol', { class: 'ideas' }, ...l.ideas.map(([t, d, demo]) => h('li', { class: 'ideaitem', title: T('Show it on the board'), onclick: e => { if (e.target.closest('button')) return; this.showIdea(l, t + '. ' + d, e.currentTarget); } }, h('b', {}, t), ' ', d, ' ', h('span', { class: 'eye' }, '👁'),
        demo && demo.length ? h('div', { class: 'small muted' }, T('For example') + ': ', h('button', { class: 'btn tiny', onclick: () => this.showDemo(l, demo) }, '▶ ' + demo.join(' '))) : ''))));
    }
    if (M && M.n >= 5) {
      out.push(h('h3', {}, T('In master games')));
      out.push(h('p', { class: 'small' }, `${M.n.toLocaleString()} ${T('games reached this position')}: ${T('White wins')} ${pct(M.w, M.n)}%, ${T('draws')} ${pct(M.d, M.n)}%, ${T('Black wins')} ${pct(M.b, M.n)}%.`));
      if (M.moves && M.moves.length) out.push(h('p', { class: 'small' }, T('Most played next') + ': ', ...M.moves.map(([san, n, w, d, b], i) => h('span', {}, (i ? ', ' : ''), h('b', {}, san), ` (${n.toLocaleString()}, ${T('White scores')} ${pct(w + d / 2, n)}%)`))));
      if (M.games && M.games.length) out.push(h('p', { class: 'small' }, T('Model games') + ': ', ...M.games.map(([id, wn, bn, yr, win], i) => h('span', {}, (i ? '; ' : ''), h('a', { href: 'https://lichess.org/' + id, target: '_blank', rel: 'noopener' }, `${wn} – ${bn}`), ` ${yr || ''} ${win === 'white' ? '1-0' : win === 'black' ? '0-1' : '½-½'}`))));
    }
    return out;
  },
  // draw an idea (moves, routes, squares in its text) on the line's final position
  showIdea(l, text, el) {
    const ch = new Chess(); l.moves.forEach(m => ch.move(m)); if (this.board.fen() !== ch.fen()) this.board.setFen(ch.fen());
    const r = BoardIdeas.show(this.board, text, { me: l.side });
    $$('.ideaitem.on').forEach(x => x.classList.remove('on')); if (el) el.classList.add('on');
    if (!r.arrows.length && !Object.keys(r.marks).length) toast(T('This idea is about the whole position: no single move to draw.'));
    const bEl = $('#oBoard'); if (bEl && bEl.getBoundingClientRect().top < 0) bEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  // play an idea's demo moves on the board from the line's end position, then go back
  showDemo(l, demo) {
    const ch = new Chess(); l.moves.forEach(m => ch.move(m)); const start = ch.fen();
    this.board.setFen(start); let i = 0;
    const bEl = $('#oBoard'); if (bEl && bEl.getBoundingClientRect().top < 0) bEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const step = () => { if (i >= demo.length) { setTimeout(() => this.board.setFen(start), 1600); return; } try { this.board.play(demo[i++]); } catch (e) { return; } setTimeout(step, 900); };
    setTimeout(step, 500);
  },
  /* ---------- custom lines ---------- */
  renderAdd(root) {
    let side = 'w';
    root.append(this.tabs('add'), h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'aBoard' })),
      h('div', { class: 'side' }, h('div', { class: 'card' },
        h('h2', {}, T('Add your own line')),
        h('p', { class: 'small muted' }, T('Play both sides\' moves on the board, or paste the moves (e.g. 1.d4 Nf6 2.c4 e6). Each move gets an automatic explanation in Study mode, and Stockfish can tell you what happens after other moves.')),
        h('label', {}, T('I play') + ' ', h('select', { id: 'aSide', onchange: e => { side = e.target.value; this.addBoard.flip(side); } }, h('option', { value: 'w' }, T('White')), h('option', { value: 'b' }, T('Black')))),
        h('input', { id: 'aName', placeholder: T('Line name, e.g. "vs Dutch: Staunton Gambit"') }),
        h('input', { id: 'aChapter', placeholder: T('Chapter (optional)') }),
        h('textarea', { id: 'aPgn', rows: 3, placeholder: T('Moves (optional, replaces board moves)') }),
        h('textarea', { id: 'aNote', rows: 3, placeholder: T('Your notes: the plan, key ideas, traps') }),
        h('div', { class: 'mono small', id: 'aMoves' }),
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => { this.addBoard.undo(); upd(); } }, T('Undo')),
          h('button', { class: 'btn primary', onclick: () => save() }, T('Save line')))))));
    this.addBoard = new Board($('#aBoard'), { onUserMove: mv => { this.addBoard.play(mv); upd(); } });
    const upd = () => $('#aMoves').textContent = this.pgn(this.addBoard.chess.history());
    const save = () => {
      let moves = this.addBoard.chess.history();
      const txt = $('#aPgn').value.trim();
      if (txt) { const c = new Chess(); try { c.loadPgn(txt); moves = c.history(); } catch (e) { return toast(T('Could not read those moves.')); } }
      if (moves.length < 2) return toast(T('Play at least 2 moves.'));
      const id = 'C' + Date.now().toString(36);
      Store.data.openings.custom.push({ id, custom: true, side: $('#aSide').value, chapter: $('#aChapter').value || 'My lines', name: $('#aName').value || 'Custom line', moves, note: $('#aNote').value, plans: $('#aNote').value ? { [$('#aSide').value]: $('#aNote').value } : null });
      Store.save(); toast(T('Line saved')); this.view = 'list'; App.go(this.pg());
    };
  }
};
// the old global name now means "the lines in your repertoire"
Object.defineProperty(window, 'REPERTOIRE', { get: () => Openings.all(), configurable: true });
