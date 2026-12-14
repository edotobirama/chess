# ChessLearner: Google Play listing and setup

## Store listing (Grow → Store presence → Main store listing)
**App name** (30 max): ChessLearner

**Short description** (80 max):
Learn chess with courses, puzzles and endgames: every move explained.

**Full description:**
ChessLearner is a complete chess training app that explains the why behind every move.

OPENING COURSES THAT EXPLAIN EVERYTHING
• Build your own repertoire with White and Black: Italian Game, Caro-Kann, French Advance, Queen's Gambit, King's Indian, London System and more.
• Every move comes with the idea behind it, what to do if your opponent plays something else, and the plan that follows.
• Study mode, Drill mode and a repertoire tree: recall every branch from memory with spaced repetition.

TACTICS AND DAILY TRAINING
• Rated puzzles from real games, by theme: forks, pins, skewers, mating patterns and more.
• A daily plan built around your rating and the time you have, with streaks to keep you going.

ENDGAMES DONE RIGHT
• A full endgame course, from basic checkmates to rook endings, checked against perfect tablebase play.
• Practise each position against perfect defence until your technique is solid.

STRUCTURED LESSONS
• Narrated lessons on principles, tactics, pawn structures and strategy. Moves mentioned in a lesson are played on the board as you hear them.

READ CHESS BOOKS ON A LIVE BOARD
• Classic books with live diagrams, and you can import your own PDF, EPUB, PGN or scanned pages: every move in the text is played on the board and explained.

PLAY AND REVIEW
• Play the Stockfish engine at any level and review your games.

Free to use. ChessLearner Premium (monthly subscription) unlocks every opening line, full repertoire recall, the complete lesson curriculum and book import.

**Category:** Education (or Games → Board). **Tags:** chess, education.
**Contact email:** support@contacts.angains.com
**Website:** https://edotobirama.github.io/chess/
**Privacy policy URL:** https://edotobirama.github.io/chess/legal/privacy.html

## Graphics (in this folder)
- App icon 512×512: `icon-512.png`
- Feature graphic 1024×500: `feature-graphic.png`
- Phone screenshots 1082×1922: `screen-1-home.png` … `screen-6-books.png`

## Subscription product (Monetize → Products → Subscriptions)
Create it after the first app bundle is uploaded (Play only shows this page then).
- Product ID: **premium_monthly** (must be exactly this; the app and the server use it)
- Name: ChessLearner Premium
- Base plan: auto-renewing, billing period 1 month, price ₹99 (Play converts other countries, or set them yourself)
- Benefits: All opening courses · Repertoire recall · Full lesson curriculum · Book import

## App content answers (Policy → App content)
- **Ads:** No ads.
- **Target audience:** 13 and over (the app has accounts and a subscription).
- **Content rating questionnaire:** category "Reference, News or Educational"; no violence, no user-to-user chat, no gambling. Expected rating: Everyone / 3+.
- **Data safety:**
  - Collected: Email address (account management), App activity: in-app actions (training progress, for app functionality), Purchase history (Premium status).
  - Not shared with third parties for advertising; data is encrypted in transit; users can request deletion at support@contacts.angains.com.
  - Payments are processed by Google Play (in the app) or Razorpay (on the website).
- **Government app / financial features / health:** No.

## Connecting Google Play to the server (needed for Premium to unlock)
1. Google Cloud Console → create a project → enable "Google Play Android Developer API".
2. IAM → Service accounts → create one (e.g. `play-billing`), then Keys → Add key → JSON. A file downloads.
3. Play Console → Users and permissions → Invite new user → the service account's email → grant "View financial data" and "Manage orders and subscriptions" for ChessLearner.
4. Supabase → Edge Functions → Secrets → add **GOOGLE_SERVICE_ACCOUNT_JSON** and paste the whole JSON file's contents.
