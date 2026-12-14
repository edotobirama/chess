# Sharing and monetising Chess Ascent

## 1. Licensing: read this first
| Component | Licence | What it means for you |
|---|---|---|
| Stockfish engine | **GPLv3** | You can charge money, but if you distribute the app you must also make its source code available under the GPL. |
| Piece images (cburnett) | GPLv2+ | Same as above. (Want a closed product? Swap in pieces you own or MIT/Apache-licensed ones.) |
| Puzzles, opening names | CC0 | Free for any use, commercial included. Crediting Lichess is polite. |
| chess.js | BSD-2 | Keep the licence notice. |
| Your code, repertoire notes, plans | Yours | |
| Lichess tablebase / chess.com / Lichess APIs | Free public APIs | Respect rate limits. For heavy commercial traffic, contact them or run your own tablebase server. |

**The simplest honest model:** publish the app as open source (GPLv3) and charge for things the GPL doesn't cover: hosting and convenience, coaching, content, and community. Lichess, the biggest free chess site, is open source too.

Note: I'm not a lawyer. Check the GPL terms yourself (gnu.org/licenses/gpl-faq) before you sell anything.

## 2. Put it online for free (about 10 minutes)
1. Create a GitHub account → new public repository → upload this whole folder.
2. Repository *Settings → Pages* → deploy from the `main` branch.
3. Your app is live at `https://<you>.github.io/<repo>/` and can be installed on phones ("Add to Home screen"; it's a PWA that works offline).
Netlify and Cloudflare Pages work the same way (drag-and-drop the folder).

## 3. Ways to earn
1. **Coaching on top of the tool** (highest value): "I review your games every week with this system" for ₹1,500–5,000 a month per student. The dashboard gives you a ready-made progress report.
2. **Premium content packs**: your own annotated repertoires, endgame courses, model-game collections, sold as data files (`repertoire.js` / `endgames.js` format) on Gumroad or Instamojo. These are your own creative work, so you can license them however you like.
3. **Clubs and schools**: a white-label copy (their logo, their colours) plus setup and teacher training. Chess academies pay for structure.
4. **Sponsorship and donations**: GitHub Sponsors, Buy Me a Coffee, Patreon for supporters who get early features.
5. **YouTube / Instagram**: document your own 1800 → 2200 journey using the app. Your rating graph is the marketing.

## 3b. What's already built for this
- **Coach mode** (More → Coach) plus **cloud sync** (CLOUD.md) give you a working coaching product: students share reports, and you send homework.
- **Hindi** (Settings → Language): a big differentiator in India. Add Tamil, Telugu, Marathi and others the same way (`data/i18n_hi.js` is the template).
- **Video maker** (`tools/make_video.py`): turn lessons into YouTube and Shorts content for free marketing.
- **Weekly challenge + global leaderboards:** reasons for users to come back every week.
- **Android** (ANDROID.md): a Play Store listing for discoverability.

## 4. Features that would make it worth paying for (roadmap ideas)
- Cloud sync and accounts (e.g. Supabase free tier) so progress follows the user across devices
- A coach dashboard that sees students' stats
- "Guess the move" through classic master games (game scores are facts; write your own annotations)
- An opening explorer built on your own game database
- Leaderboards and weekly challenges
