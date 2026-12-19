# ChessLearner: Google Play listing and setup

## Store listing (Grow → Store presence → Main store listing)
**App name** (30 max): ChessLearner

**Short description** (80 max):
Learn chess with courses, puzzles and endgames: every move explained.

**Full description:**
ChessLearner is a complete chess training app that explains the why behind every move.

OPENING COURSES THAT EXPLAIN EVERYTHING
• Build your own repertoire with White and Black: 36 courses and 143 lines, including the Italian, Ruy Lopez, Scotch, Catalan, Queen's Gambit with the Semi-Slav, London, the Rossolimo, Moscow and Open Sicilian, a fianchetto system against the Indian defences, the Najdorf with every 6th move and the anti-Sicilians, Caro-Kann, French, Slav, Nimzo-Indian, Queen's Indian, King's Indian, Scandinavian, Vienna, English, Petrov, Grünfeld, Dutch and Benko.
• Every line goes to the end of master theory, then gives the ideas to play from there, with real master statistics and model games.
• Every move comes with the idea behind it, what to do if your opponent plays something else, and the plan that follows.
• Study mode, Drill mode and a repertoire tree: recall every branch from memory with spaced repetition.

KNOW YOUR GAME
• Connect your chess.com or Lichess username: the app reads your recent games and draws your strengths and weaknesses (openings, middlegame, endgame, clock, accuracy, tactics).
• A weekly plan aimed at your two weakest areas, right on the home screen.
• New games are imported and analysed by Stockfish automatically.
• Opponent prep sheet: see what any player plays, the lines they follow and how to meet them.
• Who do you play like? Your style is matched against 13 world champions and legends, from Tal and Morphy to Carlsen and Capablanca.

NEW TO CHESS? START HERE
• A beginner track from your first moves: checks, piece values, hanging pieces, castling, special moves and basic mates.
• 7,000+ easy puzzles and a gentle engine to play against.
• Board vision trainer: learn the squares until you can see the board with your eyes closed.

TACTICS AND DAILY TRAINING
• Rated puzzles from real games, by theme: forks, pins, skewers, mating patterns and more.
• A daily plan built around your rating and the time you have, with streaks to keep you going.

ENDGAMES DONE RIGHT
• A full endgame course, from basic checkmates to rook endings, checked against perfect tablebase play.
• Practise each position against perfect defence until your technique is solid.

STRUCTURED LESSONS
• Narrated lessons on principles, tactics, pawn structures and strategy, plus checkmate patterns and attacking the king. Moves mentioned in a lesson are played on the board as you hear them.
• Opening traps: ten famous traps (Légal's mate, the Elephant trap, the Lasker trap and more). Spring them yourself, then learn how to avoid them.

HEALTHY HABITS
• Set a daily time limit: a gentle alarm tells you when you have played as long as you meant to.

READ CHESS BOOKS ON A LIVE BOARD
• Classic books with live diagrams, and you can import your own PDF, EPUB, PGN or scanned pages: every move in the text is played on the board and explained.

PLAY ONLINE AND 15 VARIANTS
• Quick matches against other ChessLearner players, invite links for friends, or play on Lichess with your own account.
• Chess960, Crazyhouse, Atomic, Antichess, King of the Hill, Three-check, Racing Kings, Horde, Fog of War and more, against the computer or a friend.

PLAY AND REVIEW
• Play a human-like engine at any level. Your games are saved and their mistakes feed your daily plan.
• Deep analysis of any game or PGN file: the plans, the pawn structure, each side's intentions, the turning points and the lessons to take away.

Free to use, with no ads. ChessLearner Premium (₹60 a month or ₹500 a year) unlocks every opening line, full repertoire recall, the complete lesson curriculum, book import and puzzles made from your own mistakes. (During the closed test Premium is off in the app; set `app: true` in data/premium-config.js at the public launch.)

**Category:** Education (or Games → Board). **Tags:** chess, education.
**Contact email:** ganeshmaharaj444@gmail.com
**Website:** https://edotobirama.github.io/chess/
**Privacy policy URL:** https://edotobirama.github.io/chess/legal/privacy.html

## Graphics (in this folder)
- App icon 512×512: `icon-512.png`
- Feature graphic 1024×500: `feature-graphic.png`
- Phone screenshots 1082×1922: `screen-1-home.png` … `screen-6-books.png`

## Subscription products (Monetize with Play → Products → Subscriptions)
Create them after the first app bundle is uploaded (Play only shows this page then). The product IDs must be exactly these; the app and the server use them.

| Product ID | Name | Base plan |
|---|---|---|
| **premium_monthly** | ChessLearner Premium (monthly) | auto-renewing, every 1 month, ₹60 |
| **premium_yearly** | ChessLearner Premium (yearly) | auto-renewing, every 1 year, ₹500 |

Benefits (both): All opening courses · Repertoire recall · Full lesson curriculum · Book import · Puzzles from your mistakes.
Play converts the price for other countries; you can set them yourself.

## App content answers (Policy → App content)
- **Ads:** No ads.
- **Target audience:** 13 and over (the app has accounts and a subscription).
- **Content rating questionnaire:** category "Reference, News or Educational"; no violence, no user-to-user chat, no gambling. Expected rating: Everyone / 3+.
- **Data safety:**
  - Collected: Email address (account management), App activity: in-app actions (training progress, for app functionality), Purchase history (Premium status).
  - Not shared with third parties for advertising; data is encrypted in transit.
  - Account deletion: in the app (Settings → Delete your account), and the web page **https://edotobirama.github.io/chess/legal/delete-account.html** (Play asks for this URL).
  - Payments are processed by Google Play (in the app) or Razorpay (on the website).
- **Government app / financial features / health:** No.

## Connecting Google Play to the server (needed for Premium to unlock)
Status (Dec 19, 2026): steps 1 and 3 are done (project `second-core-517817-d2`, account `play-billing@second-core-517817-d2.iam.gserviceaccount.com`,
ChessLearner access with View financial data + Manage orders and subscriptions), and `play-verify` is deployed with both products.
Left: step 2's key (Keys → Add key → JSON) and step 4 (paste it into the secret).
1. Google Cloud Console → create a project → enable "Google Play Android Developer API".
2. IAM → Service accounts → create one (e.g. `play-billing`), then Keys → Add key → JSON. A file downloads.
3. Play Console → Users and permissions → Invite new user → the service account's email → grant "View financial data" and "Manage orders and subscriptions" for ChessLearner.
4. Supabase → Edge Functions → Secrets → add **GOOGLE_SERVICE_ACCOUNT_JSON** and paste the whole JSON file's contents.
