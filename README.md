# Chess Ascent: a free system to go from 1800 to master

## Start it
**Double-click `start.bat`.** It runs a tiny local web server (built into Windows, nothing to install) and opens the app at http://localhost:8765.
Keep the black window open while you train; close it to stop.

> Why not just double-click index.html? Browsers block the Stockfish engine on `file://` pages. Tactics and openings would still work, but game review, play and some endgames wouldn't.

Your progress is saved in your browser. Use **Settings → Export backup** now and then.

## What's inside
| Module | What it does | Why it works |
|---|---|---|
| **Dashboard** | A daily plan sized to your minutes per day, a streak, stage goals, your weakest themes | Consistency + measurable goals |
| **Tactics** | 50,685 hand-filtered Lichess puzzles (rated 1300–2800, popular, well-tested), adaptive rating, 30+ themes, **Repeat** (Woodpecker spaced repetition), **Calculation mode** (opponent's move given only in text) | Pattern volume, visualisation, and repetition of what you miss |
| **Openings** | 47-line repertoire (1.e4 Italian/Alapin/Advance as White; Caro-Kann + QGD as Black), every move checked by Stockfish, learn → drill with spaced repetition, plan notes, add your own lines | Chessable-style learning, for free |
| **Endgames** | 16 essential positions (Lucena, Philidor, Vancura, Réti, Saavedra, B+N mate…) played against **perfect tablebase defence** | You only "pass" if your technique is really correct |
| **My games** | Imports your chess.com / Lichess games or a PGN, Stockfish review, accuracy, blunders by phase and time trouble, repertoire deviations; **every mistake becomes a personal puzzle** | Your own mistakes are your best curriculum |
| **Explorer** | All 3,332 named openings (8,309 positions) on one board. Numbered evaluation arrows (Stockfish depth 15) that you click to play, master-game stats (Lichess masters DB), key ideas for ~100 opening families and variations, live Stockfish, search by name | See every option and its value at a glance |
| **Branch trainer** (Explorer → Train from here) | The app plays EVERY known reply for the other side, branch after branch; you find the good moves until theory ends, then get the evaluation and the plan | Covers a whole opening systematically |
| **Lessons** | Video-style narrated lessons (your browser's voice), animated board, arrows and "your move" quizzes: Endgame Masterclass (17), your repertoire as a course (47), Opening Encyclopedia (~90) | Watch, then do |
| **Books** | Capablanca's *Chess Fundamentals* as an interactive book: 150 diagrams turned into live boards, ~3,000 moves in the text clickable, all 14 annotated master games playable, and **Read aloud**, which narrates while the board plays the moves | Classic books without the "where are the pieces?" problem |
| **Play** | Stockfish at 1400 to max strength, from any position, with multi-line analysis | Play out positions and practise converting them |
| **Roadmap / Library** | Stage plans from 1800 → 2400+, a weekly rhythm, free legal books and courses | |

Internet is needed only for importing games and the endgame tablebase; everything else works offline.

## New in version 4
| Change | Where |
|---|---|
| **Your repertoire is yours:** it starts empty. Pick what you play (1.e4, Queen's Gambit, London; 1...e5 or Caro-Kann; QGD or King's Indian) or add single lines. Lines you had already practised are kept. | Learn → Openings |
| **113 opening courses, about 9,200 lessons:** every move explained for both sides, "what if the opponent plays something else?" with the right answer, "why not this move?", and the plans at the end. Checked with Stockfish 16. Choose them on a board, move by move (1.e4, then 1...e5, then 2.Nf3 …), or search by name. | Openings → All openings |
| **Study and Drill:** Study shows why each move is played and the opponent's other options; play any other move and Stockfish explains what happens. In Drill the opponent sometimes leaves the main line and you must know the answer. | Openings |
| **Lessons as a curriculum:** four levels (Beginner to Master) and 18 units, 389 lessons, in order, with progress and "Next lesson": first steps, basics, opening principles, mating patterns, tactical motifs (real puzzles), traps, calculation, attack, defence, strategy, pawn structures, the endgame course, master class (classic games and studies), games of the champions, grandmaster strategy, calculation for masters, master endgames and how grandmasters work. The opening courses have their own page. Pause any lesson and play your own move: it is explained. | Learn → Lessons |
| **Endgame course:** 53 narrated lessons plus 10 practical endings with the rules to remember, every move checked against the tablebase, then practice vs perfect defence. | Train → Endgames |
| **Add your own book:** PDF (text or scanned), EPUB, TXT, HTML, PGN or photos of pages. OCR runs on your device. Every move becomes clickable, is played on the board and explained; moves the scan does not show clearly are filled in with the most likely legal move and marked as a guess (orange, with a "?"). | Learn → Books |
| **Every move explained** in books: what it does, Stockfish's verdict, what was stronger, and the best answer. Optional: explanations read aloud. | Books → 💡 |
| **Books on phones:** the board stays at the top while the text scrolls; one-row controls. Read-aloud speaks in short pieces so it works on Android and iPhone. | Books |
| **Appearance panel:** light / dark / auto, the five styles, board colours and book text size in one place (palette button at the top, also on phones). | top bar, Settings |

Folders added: `lib/pdfjs` (PDF reading), `lib/tesseract` (OCR), `lib/jszip.min.js` (EPUB), `tools/course-builder` (course sources and the scripts that check them). `data/repertoire.js` is no longer used.

## New in version 3
| Feature | Where |
|---|---|
| **Due today:** one review queue (FSRS spaced repetition) for puzzles, your-game puzzles, opening lines and endgames | Home → Due today |
| **Calculation trainer:** blindfold ladder (pieces vanish) and full-line entry | Train → Calculation |
| **Puzzle Rush** (3 min, 3 strikes), **Survival**, **Weekly challenge** | Train → Puzzle Rush |
| **Guess the move:** 274 master games (260 recent top-level games + Capablanca's 14 annotated games), scored by Stockfish | Train → Guess the move |
| **Mistake patterns ("leaks"):** every mistake in your games classified (missed fork, hung piece, missed mate…) with a matching drill | Dashboard, My games |
| **Scout:** opening tree from anyone's chess.com or Lichess games: your real repertoire and weak spots, or opponent prep | Games → Scout |
| **Endgame academy:** 16 → 50 positions, including 21 practical conversions from real games, all tablebase-verified | Train → Endgames |
| **Pawn structures course:** 16 narrated lessons (IQP, Carlsbad, hanging pawns, chains, KID, Maróczy, Hedgehog, Stonewall, d5 hole) | Learn → Lessons |
| **Books:** threats and ideas mentioned in the text show as orange arrows; read-aloud plays every move it mentions | Learn → Books |
| **Video maker:** export any lesson and turn it into an MP4 (YouTube, or vertical for Shorts/Reels) | Lesson → Video script, then `tools/make_video.py` |
| **Achievements** (24 badges) | Home → Achievements |
| **Hindi** interface and narration | Settings → Language |
| **Coach mode:** student reports, a class overview, homework builder | More → Coach |
| **Cloud sync, accounts, global leaderboards** (optional, Supabase) | Settings, and see CLOUD.md |
| **Android / Play Store** packaging | ANDROID.md |
| Faster start-up (big data loads only when needed) and safer storage (IndexedDB) | automatic |

### Making videos
```
cd tools
pip install pillow imageio-ffmpeg edge-tts
python make_video.py "Lucena_build_a_bridge.json" --voice en-IN-PrabhatNeural
python make_video.py "Lucena_build_a_bridge.json" --vertical        # for Shorts/Reels
```
Hindi voice: `--voice hi-IN-MadhurNeural`.

## Folder map
```
start.bat / serve.ps1   launcher + local server
index.html, style.css   the app
js/                     app code (core, i18n, tactics, openings, explorer, endgames, lessons, book, queue, patterns,
                        calc, guess, scout, rush, coach, cloud, review, play, main)
tools/make_video.py     lesson → MP4 video maker
CLOUD.md, ANDROID.md    accounts/sync setup, Play Store publishing
data/                   puzzles.js, repertoire.js, endgames.js, openings.js (ECO names),
                        tree.js (opening tree + evals + ideas), eglessons.js, book_cf.js
engine/                 Stockfish 19 (WASM, lite single-thread)
lib/chess.js            chess rules
img/pieces/             piece graphics
```

## Extending it
- **More puzzles:** `data/puzzles.js` is `[id, fen, moves, rating, themes]` rows from https://database.lichess.org/#puzzles (CC0).
- **Repertoire lines:** add to `data/repertoire.js`, or use *Openings → Add your own line* in the app.
- **Endgames:** add `{id, level, title, fen, goal:'win'|'draw', concept, hint}` to `data/endgames.js`.

## Voice
Lessons and Read aloud use your browser's built-in text-to-speech (free, offline). On Windows, Edge has the most natural voices ("Microsoft ... Online (Natural)"). Pick one in **Settings → Narration voice**.

## Credits & licences
Puzzles: Lichess puzzle database (CC0). Book: Capablanca, *Chess Fundamentals* (1921), public domain, text from Project Gutenberg #33870; diagrams converted to positions by this project (every diagram followed by moves was verified against them). Master statistics: Lichess masters opening explorer. Opening names: lichess-org/chess-openings (CC0). Engine: Stockfish.js (GPLv3, `engine/STOCKFISH-LICENSE-GPL3.txt`). Tablebase: Lichess tablebase API. Rules: chess.js (BSD-2, `lib/CHESSJS-LICENSE.txt`). Pieces: Colin M.L. Burnett (GPLv2+). Game import: chess.com Published-Data API and the Lichess API.

## Releasing (keep the app fast)

The service worker serves the app from the phone first, so it opens at once even on a slow network. That means
**every change must come with a new version number**, or phones keep the old files:

1. `python3 tools/release.py`: builds `app.min.js` (all the app's scripts in one minified file) and `index.html` from `dev.html`, bumps the version in `sw.js` and lists the files it keeps ready offline. Minifying needs esbuild (`npm i -g esbuild`); without it the scripts are just joined.
2. commit and push.

To add or remove a script, edit `dev.html` (not `index.html`, which is generated). `dev.html` also runs the app straight from the source files, handy while developing.

Phones download the new version in the background and show "A new version of ChessLearner is ready".
If you change `data/puzzles.js`, also run `python3 tools/split_puzzles.py` (the app loads puzzles in rating bands from `data/pz/`).

