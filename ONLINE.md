# Online play and variants

## Variants (works offline, nothing to set up)
Games → Variants: Chess960, Crazyhouse, Atomic, Antichess, King of the Hill, Three-check, Five-check, Racing Kings, Horde, Extinction, Fog of War, Torpedo, Pawn Race, Peasants' Revolt and No Castling.
- Rules: `js/vchess.js` (our own engine, no libraries). `node tools/vchess-perft.js js/vchess.js <perft-folder>` checks it against the published perft counts of python-chess (standard, Chess960, Crazyhouse, Atomic, Antichess, Horde, Racing Kings, Three-check: 485 checks pass). `node tools/vchess-test.js js/vchess.js js/vbot.js` runs the rule and computer tests.
- Computer: `js/vbot.js` in a Web Worker (`js/vbot-worker.js`); Chess960 uses Stockfish.

## Play ChessLearner players (needs Supabase, see CLOUD.md)
Run **`supabase/sql/online.sql`** once in Supabase → SQL Editor. It creates `online_games` and `online_ratings`, the functions the app calls (quick match, invite links, moves, clocks, draws, resignations, Elo ratings) and adds the table to Realtime for instant moves.
Without it, Play online shows "Online play is not set up on the server yet".
Both players' apps check every move with the variant rules; the server checks whose turn it is and runs the clocks.

## Play on Lichess (nothing to set up)
Users press **Connect Lichess** and sign in on lichess.org (OAuth with PKCE, no app registration). The token stays on the device.
Lichess rules for the Board API: public seeks must be rapid or classical (10+0 and slower); challenges to a friend can be blitz. Engine help is forbidden in Lichess games, so the app shows no analysis there.
