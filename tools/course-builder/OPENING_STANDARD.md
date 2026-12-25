# The opening-course standard

Every opening course is brought up to this standard, one at a time. The **Italian Game** (`courses/w1_italian.txt`) is the finished template: when in doubt, copy what it does.

Status (25 December 2026): all 113 courses are at this standard, all 7 depths, about 40 plies at level 7.

---

## 1. What the owner asked for (keep every point)

Feedback log, in the order it was given (December 2026).

1. **The board shows everything the voice talks about.** Every move named is played on the board (the idea board for plans and side lines). The positions must make sense: no impossible moves, no move that is already on the board, no picture that jumps to a wrong position.
2. **Every lesson is checked sentence by sentence**, not sampled. "Every lesson should be perfect."
3. **One opening is made perfect first, then the same is done for all.** This file is how the same is done.
4. **Depth by rating, switchable on every lesson.** Seven levels, matching the app's rating stages:
   1 Beginner (under 1000), 2 Improver (1000–1400), 3 Club player (1400–1800), 4 Strong club player (1800–2000), 5 Expert (2000–2200), 6 Master (2200–2400), 7 Grandmaster (2400+).
   The default comes from the player's rating; a Depth menu on every lesson changes it (remembered). Three levels were explicitly rejected as too few: "knowledge-wise there is a difference between players of different ratings".
5. **Never dismiss a line with "it needs a lot of theory".** It is the app's job to teach. Sharp alternatives get their own lessons at the levels where they matter (Italian: 4.Ng5 main line, the Fried Liver, the Traxler, 5.d4).
6. **Openings are browsed move by move**, level by level: 1.e4 (King's Pawn) → 1...e5 (Open Game) → 2.Nf3 → 2...Nc6 → 3.Bc4 (Italian), with names and the lessons at every step.
7. **Squares the narration names are highlighted** (ringed) on the board, with a line from the piece that aims at them ("it points at f7").
8. **Practice after the lesson: "Your move" is said once**, then only shown on screen with a counter. Repeating it is irritating.
9. **The practice also quizzes the side lines taught in the lesson** (the opponent plays the alternative, you find the answer).
10. **Every move the opening teaches in that position counts as right** (against 3...Nf6 both 4.d3 and 4.Ng5), with "X is also good, the lesson continues with Y".
11. **No waiting for the voice in the side-line quiz.** You can move while the question is read; the explanation is shown, not read again.
12. **The repertoire choice is right there** at the end of the lesson: "Add to my repertoire" and "Drill it now" buttons, not a sentence telling you to go elsewhere.
13. **Arrows and drawings appear in time with the voice**, when it names their square, file or rank, not all at once.
14. **Every claim must be true in the position on the board.** Example of a mistake that was caught: "your rook on e1 and bishop on c4 point straight at Black's king" when only the bishop did. Check every "attacks / eyes / points at / protects / a second time / with tempo / controls" against the actual position.

15. **The practice never drops into the engine's general comments.** After the lesson, the board must never stand at the starting position without a question (the "your turn" and "side lines" announcements are spoken with the first question). Answering a question always continues the lesson, even if it was paused (a locked phone screen pauses it), and a move made between questions resumes it. The engine's "what does this move do" comments belong only to free exploration after pausing the lesson itself, never to the practice.
16. **A side-line explanation stays readable**: the next question comes at once, and the last answer's explanation stays under it ("↩ 2...Nf6 3.Nxe5: ...").

17. **Courses are split by the first three moves of each side.** A course is one position after 3 moves each (Italian = 1.e4 e5 2.Nf3 Nc6 3.Bc4). Everything deeper lives inside it as side lines. Earlier deviations get their own course (Petrov 2...Nf6 3.Nxe5, Philidor 2...d6 3.d4).
18. **Lessons form a hierarchy.** The main line comes first; every side-line lesson sits under the lesson it branches from, labelled with the move where it leaves it (↳ 3...Nf6). Lessons for deeper levels are folded away behind one tap.
19. **Side lines are complete for every level, measured, not guessed.** At each depth, every reply that players of that rating actually play (Lichess games in the matching rating band; the masters database for depths 6-7) must be answered, and each side line goes as deep as that level's main line. `tools/review/coverage.py` lists every gap; a course is done when it reports 0 gaps at every depth.
20. **Revision mode.** "Revise all lines" plays every variation of the course depth-first (one line to its end, back to the last branch point, the next one), automatically at a chosen speed or step by step, with the notes on screen.
21. **Rarity tags.** Every lesson and every side line shows how often it comes up at the player's depth (Very common 15%+, Common 5%+, Occasional 1%+, Rare 0.2%+, Very rare below). Shown on the course page, under the lesson title and in the side line's caption and transcript; never read aloud. A lesson's rate is taken where it parts from every other lesson (its own sub-lessons aside); a side line's is how often the opponent plays it there. Computed by `tools/review/rarity.py`.

---

## 2. Writing rules for a course

### Accuracy (rule 14 in practice)
- For every sentence that says a piece attacks, eyes, aims at, protects, controls or pins something: check it in the position where the sentence is spoken (`tools/review/claims.js` lists, for every such square, which pieces really attack it).
- Count defenders and attackers before writing "a second time", "twice", "a third time".
- "With tempo" only when the move really attacks something that must react.
- A retreat square must be safe (Bb5 is not a retreat when ...a6 has been played).
- A blocked piece does not "aim at" anything yet: say what has to happen first ("once the centre opens").
- A file is "open" only when no pawn stands on it.
- Plans and ideas must fit the position where they are shown: nothing already played, nothing impossible.
- Facts about practice (most played move, draw rates, model games) come from the Lichess masters database (`tools/review/res.py`, `walk.py`), never from memory.
- Every move and every reply is engine-checked (`validate.py`, Stockfish). The only accepted exceptions are deliberate practical choices that the lesson explains (Italian: 5.Bxf7+ against the Traxler instead of the sharper 5.Nxf7).

### Depth (rule 4)
What each level gets, as a guide:

| Level | Main line | Side moves | Notes and ideas |
|---|---|---|---|
| 1 | the set-up only (about 6 moves each) | the traps and the most natural beginner moves | opening principles in plain words, 1–2 simple ideas |
| 2 | about 9 moves each | the common replies, with simple answers | one simple plan per side |
| 3 | the full set-up | every authored alternative, "why not" moves | plans and ideas with demos |
| 4 | a few more moves into the middlegame | move-order points, rarer replies | pawn-structure ideas, the sharp lines start (own lessons) |
| 5 | deeper theory | what masters play most (from the database) | modern main lines, transpositions |
| 6 | critical lines | sidelines of the sharp lines | concrete manoeuvres |
| 7 | as deep as top-level practice, and at least 20 moves (40 plies) in every lesson: where the masters' games run out, the line goes on with Stockfish's best moves (`tools/review/deepen.py`), ending on your move, with a level-7 plan and idea for the new end position | top-level move orders, and every reply the deeper line needs (the coverage limit follows the longer main line) | model games, draw/score statistics |

Higher levels include everything of the lower ones. A whole line can start at a level (`@level N`).

### Markup (see `parse_courses.py` for the full list)
```
@levels                          the course is written for levels
@line [explicit-id] Name         new lines get an explicit id so the ids of existing lines (and users' review data) never shift
@level N                         the line starts at level N
^N                               among the moves: the moves from here on need level N
{text}                           note for every level
{N+: text} {-N: text} {N-M: text}   note for those levels
[N+ alt: reply {why}]            opponent's alternative, for those levels (attach it to the move it replaces)
<N+ move {why}>                  "why not" our alternative, for those levels
@lineplans N-M w: ... || b: ...   plans at the point where that level's line ends
@idea N-M Title | text | demo    idea for those levels; the demo starts where the line ends at level N
@intro N+ text                   course introduction for those levels
```

### Narration (what the board can show)
- Name moves in notation (`...Nf5`, `Re1`), not in words, so they can be shown.
- Write Black's moves with `...`.
- Name squares the plain way ("f7", "the d5-square", "the e5-pawn"): they get ringed.
- Avoid notation for moves that cannot happen in the position being shown; say what must happen first.
- A move said as a future plan of the side that just moved needs a word like next / later / then / follows / after ("Castle; ...c5 follows").
- "See the X line" references are fine; the move named in them is shown as the start of that line.

---

## 3. Process for one course

0. **Data** (once): stream recent Lichess monthly dumps into `/home/claude/data` with `tools/review/extract.py` (see its header; three months gave 7.4 million games). `tools/review/bandtree.py "<first moves>" w` builds the move statistics per rating band:
   depth 1: opponent < 1200 Lichess, 2: 1200-1600, 3: 1600-2000, 4: 2000-2200, 5: 2200-2400, 6: 2400+ plus masters, 7: masters.
1. **Coverage**: `python3 tools/review/coverage.py <course> 1-7` lists MISSING replies and side lines that END EARLY, with their share and how often they happen. Thresholds (share of the position / share of all the course's games): depth 1: 10% / 3%, 2: 6% / 1.5%, 3: 5% / 0.8%, 4: 4% / 0.5%, 5: 3% / 0.3%, 6: 2% / 0.2%, 7: 1.5% / 0.1%. Transpositions into a taught position count as covered. Where the course teaches two moves for you (4.c3, 4.Ng5 and the Evans 4.b4), each one is checked as if you always played it: a player who picks the Evans meets every Evans reply, however few others pick it. Where too few games reach a position at a level (fewer than 60/60/50/40/30/25/25 for depths 1-7), the check widens to the neighbouring rating bands, one step at a time, until there are enough: a rare position is still judged, as close to the player's level as the data allows. (Without this, 4...Qe7 5.d4 exd4 was missed: only 24 club games reached it, and two thirds of them took on d4.)
   `tools/review/explore.py` (band shares + masters + Stockfish for a position) and `tools/review/pick.py` (masters and Stockfish for your move) help choose the answers.
   Small gaps become side lines ([N+ alt: reply {why}]); anything that needs more than one reply becomes its own lesson with an explicit id, placed right after the lesson it branches from.
   For the deep levels, `tools/review/grow.py <course> 6-7` drafts everything a round still needs: below each gap, your answer (the masters' choice within 35 cp of Stockfish's best, preferring a move that transposes back into the course) and the opponent's frequent replies, down to the depth's main-line length. `tools/review/skel.py <course>` turns that draft into line skeletons in the course markup, in the move order of the lesson they branch from, with {?} where the notes go. Write the notes by hand, check them, and run coverage again until it reports 0 at every depth. A transposition into a lesson's last position counts as covered, and the walk goes on from there.
2. **Research**: walk the main line and each candidate side line with `tools/review/walk.py` (masters DB move counts and scores) and `res.py` (Stockfish multi-PV plus top games). Decide the lines, the cut points (`^N`) and the alternatives per level.
2. **Write** the course file with the markup above.
3. **Build**: `python3 parse_courses.py`, then `ONLY=<course id> python3 validate.py` (Stockfish), then `python3 ../review/merge_partial.py`, then `python3 ../review/rarity.py <course id>` (the rarity tags, kept in `rarity.json`), then `python3 emit_courses.py`.
4. **Bundle**: `export PATH=/tmp/esb/node_modules/.bin:$PATH && python3 tools/release.py` (from the repo root), and serve the repo on port 8811 (`python3 -m http.server 8811`).
5. **Review every narrated sentence at all 7 levels**:
   - `python3 tools/review/dumplv.py rep-<course>` → `/tmp/rv/inputs_it.json` and `/tmp/rv/base_it.txt` (what each sentence shows).
   - `INP=/tmp/rv/inputs_it.json node tools/review/sq.js /tmp/rv/sq_it.txt` → the rings and lines.
   - `INP=/tmp/rv/inputs_it.json node tools/review/claims.js` → every "attacks / protects / eyes" claim with the real attackers.
   - Read every unique sentence and its picture. Fix the text (or the parser) until each picture is right.
6. **Parser changes** must not break other courses: `node tools/review/redump.js "" /tmp/rv/newN.txt` and `python3 tools/review/dd.py old new 200` (diff over all lessons), plus `node tools/review/robust.js` and `node tools/review/harness.js`.
7. **Play-through**: `python3 tools/review/play_all_levels.py` (every lesson at every level, every question answered) and `sideline_quiz_test.py`.
7b. **Deeper prep (level 7)**: `python3 tools/review/deepen.py <course> 40` continues every shorter line with Stockfish (depth 18, a new search every two plies: the end of one long PV is played at a low depth and can hold real mistakes) and notes it with autonote (`^7` on the new tail; old plans and auto ideas become levels up to 6). Then coverage (`lowerlv.py`, `grow.py` rounds 50+), `validate.py` in incremental mode (the old part copied, the new tail evaluated at `TAILDEPTH`, and every sudden drop checked again at depth 18: `TAILLOSS`, repaired by `tools/review/tailfix.py`), `tools/review/gate.py` before publishing (the play-through only proves that lessons run, not that the moves are good), retail/merge, rarity, claims and the play-through, as for any change.
8. **Release**: `tools/release.py`, commit, push, then pull in the owner's local folder.

---

## 4. Status per course

| Course | Status |
|---|---|
| Italian Game (`italian`) | done: 0 coverage gaps at all 7 depths, with the widened check for rare positions; each of your systems (4.c3, 4.Ng5, 4.b4 Evans Gambit) checked in full |
| Petrov (`petrov_w`, 30 lessons incl. the Stafford Gambit) and Philidor (`philidor_w`, 45 lessons incl. 3...Bg4 and the Hanham) as White | done: 0 coverage gaps at all 7 depths |
| Elephant Gambit (`elephant_w`) as White | done: 0 coverage gaps at all 7 depths; the Italian's 2...d5 side line points to it |
| Latvian Gambit (`latvian_w`), Damiano Defence (`damiano_w`) as White | done: 0 coverage gaps at all 7 depths; the Italian's 2...f5 and 2...f6 side lines point to them |
| Scotch (`scotch`, 57 lessons) and Vienna (`vienna`, 50 lessons) as White | done: 0 coverage gaps at all 7 depths; main lines given level marks and extended for the top levels |
| Ruy Lopez (`ruy`, 167 lessons) as White | done: 0 coverage gaps at all 7 depths; Berlin answered with the Anti-Berlin (d3) and 7...O-O with the Anti-Marshall (a4), so each position has one move of yours |
| Italian Game as Black (`italian_b`, 78 lessons: 3...Bc5 against 4.c3, 4.d3, 4.O-O, 4.Nc3, the Evans and 5.d4) | done: 0 coverage gaps at all 7 depths. The Italian, Evans and 4.c3/5.d4 lessons moved here from `e5_b` and `e5_gambits` with their lesson ids kept |
| Black against 1.e4 e5 lines: Closed Ruy (`ruy_b`, 75 lessons), Berlin (`berlin_b`, 106), Scotch (`scotch_b`, 62), Four Knights (`fourknights_b`, 59), Vienna (`vienna_b`, 65), King's Gambit (`kg_b`, 17), gambits and sidelines (`e5_gambits`, 68) | done: 0 coverage gaps at all 7 depths, engine-validated, rarity tags, claims checked, every lesson played through at every level |
| Petrov as Black (`petrov`, 132 lessons) | done: 0 coverage gaps at all 7 depths; 3.Nc3 is answered with 3...Bb4, so the old 3.Nc3 side lesson was dropped |
| White against other 1.e4 defences: French Advance (`french_adv`, 64), Caro-Kann Advance (`caro_adv_w`, 75), Scandinavian (`scandi_w`, 75), Alekhine (`alekhine_w`, 46) | done: 0 coverage gaps at all 7 depths; split out of the old `w3_e4_others` file, one course each |
| Scotch, Vienna and Ruy Lopez as White | the missing `@levels` line was added, so the level marks now apply |
| White against the Sicilian and the rest of 1.e4: Alapin (`alapin`, 109), 2.Nf3 Sicilian (`sicilian_w`, 179), Pirc 150 Attack (`pirc_w`, 58), Modern 150 Attack (`modern_w`, 83) | done: 0 coverage gaps at all 7 depths, engine-checked, rarity tags, claims checked, every lesson played through at every level |
| Black against 1.e4: Najdorf (`najdorf`, 129; `najdorf2`, 72), anti-Sicilians (`antisic_b`, 102), Accelerated Dragon (`accel`, 135), French (`french_b`, 154), Caro-Kann (`caro`, 148), Scandinavian (`scandi_b`, 67) | done: the same checks. Lines where a move lost 46 cp or more follow Stockfish now; lessons that branched off a replaced move were removed |
| White 1.d4 / 1.c4: Queen's Gambit (`qg_w`, 196), Catalan (`catalan`, 87), fianchetto against the Indians (`indian_w`, 117), English (`english`, 160), Trompowsky (`tromp`, 78) | done: the same checks. A course's own system moves (`@prefer`) are kept when Stockfish's choice is less than 60 cp better |
| Benko Gambit as Black (`benko`, 80) | done: the same checks; ends that are up to 1 pawn worse by the engine are the gambit's nature |
| White: 1.d4 sidelines (`d4_rest`, 48), London (`london_w`, 104) | done: the same checks |
| Black against 1.d4 / 1.c4 / the rest: QGD (`qgd`, 103), Slav (`slav`, 106), Nimzo-Indian (`nimzo`, 104; `nimzo2`, 139), King's Indian (`kid`, 66; `kid2`, 89), Grünfeld (`grunfeld`, 113), Leningrad Dutch (`dutch`, 86), against the English and Réti (`english_b`, 62), against 1.f4, 1.b3, 1.b4 (`flank_b`, 39) | done: the same checks. The Slav now covers 2...c6 only (`@exclude +c6`); 2...e6 is the QGD course's job |
| every course | done: a final sweep found 0 coverage gaps in all 51 courses (French Advance needed 4 more lines after the French as Black changed) |
| 1.e4: the rare replies (`e4_rest_w`, 36 lessons: 1...Nc6, 1...b6, 1...a6, 1...g5 and the others) as White | done: new course, 0 coverage gaps at all 7 depths, main line 20 moves deep; `@prefer` keeps your d4/Nf3/Nc3 set-up |
| 1...Nf6 against the London, Torre, Trompowsky and other systems (`d4sys_b`, 49 lessons) as Black | done: new course, the King's Indian set-up (`@prefer` g6, Bg7, O-O, d6, c5/e5); 0 coverage gaps at all 7 depths |
| Against 1.f4, 1.b3, 1.b4 and the other first moves (`flank_b`, 60 lessons) | done: now also 1.Nc3, 1.e3, 1.d3, 1.g4, 1.a3, 1.h3, 1.c3, 1.Na3, 1.Nh3, 1.f3, 1.h4 and 1.a4 |
| Deeper prep: every course | done: about 40 plies at level 7 in all 53 courses; about 290 side lessons added during this work end earlier, most at 20-36 plies, and lines that reach a position taught elsewhere stop there (deepen → coverage → validate → gate → play-through → claims). A sharp Black line may end up to 1.3 pawns behind by the engine (Dutch and Benko 1.5); a White line up to 1 |

## New courses and what happens at the end (December 2026)

- **A new course** starts from a spec in the same markup (`@course`, `@root`, `@prefer`, a few `@line`s with notes): `tools/review/newcourse.py <spec> <course file>`. After that the loops do the work: `tools/review/pipeline/autoloop.py` (side lines until no reply is missing at any depth), `deepen.py` (20 moves), `validate.py` (Stockfish) and `pipeline/valloop.py` (repairs, checks again, merges).
- **`emit_courses.py` finishes the published copy** and never changes the sources:
  1. `tools/review/norepeat.py`: moves that go round in circles are cut out, or the line stops and says it is a draw.
  2. `tools/review/names.py`: every lesson has its own name, with the known name of the variation (`eco.json`, public domain list of lichess-org/chess-openings).
  3. `tools/review/enrich.py`: plain notes get their reason ("Develop the bishop and prepare to castle"), checked on the board. Notes written by hand are left alone.
  4. `tools/practice/models.py`: three model games per course, chosen by `models_pick.py` (find, classics, screen, deep) and stored in `tools/practice/models.json`.
- **Files:** `data/courses.js` is the list; `data/courses/<id>.js` holds the explanations and model games of one course and is loaded when the course is opened.
- **Checks before a release:** `tools/review/play_fast.py <ids>` (every lesson at every depth: legal moves, questions, texts), `tools/practice/play_all.py` (all other lessons), then the claims check (`dumplv.py` + `claims.js`).
