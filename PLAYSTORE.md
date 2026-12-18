# Putting ChessLearner on Google Play: step by step

The app bundle is ready and signed: **`signing/ChessLearner-1.1.0.aab`** (version 1.1.0, code 2), signed with your upload key
(SHA-256 `AF:C8:17:…:98:52`, the same one already published in `assetlinks.json`, so the app opens full screen with no browser bar).
Keep the `signing` folder private and backed up: without `upload.keystore` and its password you cannot ship updates.

Texts, graphics and answers for every form are in **`android/store/LISTING.md`**.

## The 14-day rule (read first)
A **personal** developer account made after November 2023 must run a **closed test with at least 12 testers, opted in for 14 days in a row**,
before it can apply for production. Plan about 3 weeks from now to launch.
An **organization** account skips this rule, but needs a free D-U-N-S number for your company (it can take up to 30 days to get one).
For a solo developer, the personal account plus the closed test is usually faster.

## 1. Developer account (day 1, about 30 minutes, $25 once)
1. Go to https://play.google.com/console/signup and sign in with the Google account you want to own the app.
2. Choose **Yourself** (personal), pay the $25 fee and verify your identity (ID document and, later, a phone number).
3. Verify that you can access an Android phone: install the **Play Console** app on your phone and sign in (Play asks for this).

## 2. Create the app
Play Console → **Create app**: name *ChessLearner*, language English (India) or English (US), **App**, **Free**, accept the declarations.

## 3. Fill in "Set up your app" (Dashboard)
Use `android/store/LISTING.md` for each item:
- Privacy policy URL, App access (*All functionality is available without special access*, or give a test sign-in if Play asks:
  sign-in is by an emailed code, so add a note that reviewers can use **"Try 3 puzzles first"** or Google sign-in),
- Ads: No · Content rating · Target audience: 13+ · Data safety · Government apps: No · Financial features: None · Health: No,
- **Delete account URL**: https://edotobirama.github.io/chess/legal/delete-account.html
- Store listing: texts, `icon-512.png`, `feature-graphic.png`, and at least 2 phone screenshots from `android/store/`.

## 4. Closed test (starts the 14 days)
1. **Test and release → Testing → Closed testing → Create track** (or use "Alpha").
2. **Testers**: create an email list with at least **12 people** (friends, family, chess club). Use the Gmail address each uses on their phone.
3. **Create release** → upload `signing/ChessLearner-1.1.0.aab`. The first time, Play asks about **Play App Signing**: accept (Google keeps the app signing key; yours is the upload key).
4. Release notes: "First test version." → **Review release → Start rollout**.
5. Send the testers the **opt-in link** from the Testers tab. Each one must open it, tap *Become a tester* and install the app from Play.
   They must stay opted in for 14 days; ask them to open the app a few times (Google looks for real use).
   Tip: the in-app **Invite a friend** link (Settings) is a good way to bring them in after they join.

## 5. After the first upload: Play's app signing key
Play Console → **Test and release → App integrity → App signing**: copy the **SHA-256 of the app signing key**.
Send it to me (or add it yourself): it goes into `.well-known/assetlinks.json` next to the upload key, so the Play-installed app also opens without a browser bar.

## 6. Subscriptions (can be set up during the test)
1. **Monetize with Play → Payments profile**: create it (bank account for payouts; Indian merchants also add GST details if registered).
2. **Products → Subscriptions**: create `premium_monthly` (₹60 / month) and `premium_yearly` (₹500 / year), exactly as in LISTING.md, and **Activate** each base plan.
3. Connect Play to the server so purchases unlock Premium: the four steps at the end of LISTING.md (service account → `GOOGLE_SERVICE_ACCOUNT_JSON` secret in Supabase).
4. Deploy the updated `play-verify` function (Supabase → Edge Functions → play-verify → paste `supabase/single/play-verify.ts`). It accepts both products.
5. Add your own Gmail under **Settings → License testing**, so your test purchases are free.

## 7. Apply for production (day 15 or later)
Dashboard → **Apply for production**. Play asks a few questions about the test (how many testers, what you changed). Review takes up to about 7 days.
Then **Production → Create release** → add the same bundle (or a newer one) → roll out, ideally to 20% first, then 100%.

## 8. Switch Premium on at launch (the same day production goes live)
1. Razorpay (for the website): create the yearly plan (Subscriptions → Plans → **Yearly**, every 1 year, ₹500), add the secret **RAZORPAY_PLAN_ID_YEARLY**, and paste the new `supabase/single/razorpay-subscribe.ts` into that function.
2. Supabase SQL Editor: run `supabase/sql/referrals.sql`, and create the function **referral** from `supabase/single/referral.ts` (Verify JWT off).
3. In `data/premium-config.js` set `enabled: true`, then push. The web app and the Android app both update on their own (no new bundle needed).

## Updating the app later
Web changes reach the Android app by themselves. Only a change in `android/` (icon, name, version) needs a new bundle:
raise `versionCode` in `android/app/build.gradle` and `twa-manifest.json`, build, sign the same way, and upload a new release.
