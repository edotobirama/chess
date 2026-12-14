# Course builder

Source files for the opening courses, the endgame course and the lesson curriculum, and the scripts that check them.

Needs: Python 3, `pip install python-chess`, and a Stockfish binary at `/usr/games/stockfish` (change the path in the scripts on Windows).

## Opening courses (`courses/*.txt`)
```
@course id | Name | w or b | Group (e.g. White · 1.e4 e5)
@summary one line
@intro a paragraph (repeat for more)
@plans w: White's plans || b: Black's plans
@line Line name
e4 {why this move} e5 {why} Nf3 {why} Nc6 {why} [d6: d4 {if Black plays d6 instead, answer d4, because...}] <Ng5 {why not Ng5}>
@lineplans w: ... || b: ...
```
- `{...}` after a move: why it is played (both sides).
- `[alt: reply {...}]` after an opponent move: what to do if the opponent plays `alt` instead.
- `<move {...}>` after your move: why not that other move (the refutation is added by Stockfish).
- Moves already explained in another line with the same move order are filled in automatically.

Build: `python parse_courses.py && python validate.py && python emit_courses.py`
`validate.py` flags illegal moves, your moves that lose more than 0.45 pawns against Stockfish's best, weak replies to alternatives, and missing explanations. It also adds the engine's top alternative opponent moves with the best reply.

## Endgame course (`eg/*.txt`)
`@chapter`, `@lesson id | title | FEN | win/draw | level`, `@concept`, `@rule` (repeat), `@hint`, then the moves with `{comments}`.
`python eg_check.py` checks every move against the Lichess tablebase (the winning side must keep the win, the defender must keep the draw).

## Lessons (`curriculum.py`)
Concept lessons (opening principles, strategy, calculation) and the tactical-motif lessons from the puzzle set. `python curriculum.py` checks every "your move" question with Stockfish and writes `data/curriculum.js`.
