# Premium with Razorpay (₹59 / month or ₹499 / year)

Premium is **off** until you set it up. While `enabled: false` in `data/premium-config.js`, every feature is free and nothing shows a lock.

How it works:
1. The user signs in (Cloud sync, see CLOUD.md) and presses **Subscribe**.
2. The Supabase function `razorpay-subscribe` creates a Razorpay subscription on the plan the user picked (₹59 monthly or ₹499 yearly; the paywall shows yearly first). The secret key stays on the server.
3. Razorpay Checkout opens in the app (UPI, cards, netbanking, wallets) and the user pays.
4. `razorpay-verify` checks Razorpay's signature and switches Premium on until the end of the paid month.
5. Every month Razorpay charges again and calls `razorpay-webhook`, which extends Premium (or marks it halted or cancelled).
6. **Settings → Premium → Cancel subscription** stops renewals; Premium stays on until the paid month ends.

## Already have a Razorpay account (used for another site)?
Use the same account. Do NOT generate new API keys if your other site uses the current ones (that would break its payments); reuse the existing Key ID and Secret. Add this app's URL under Account & Settings → Business website detail → Additional website (manual review). Add a second webhook for this app; it only reacts to subscriptions tagged `app: chess-ascent`, so your other site is not affected.

## 1. Razorpay
1. Sign up at https://razorpay.com and complete KYC (needed before live payments; test mode works at once).
2. **Subscriptions → Plans → Create plan**: billing frequency **Monthly**, every **1** month, amount **₹59**, name "ChessLearner Premium". Copy the **plan id** (`plan_...`).
   Create a second plan: **Yearly**, every **1** year, amount **₹499**, name "ChessLearner Premium (yearly)". Copy its plan id too.
3. **Account & Settings → API keys → Generate key**: copy the **Key ID** (`rzp_test_...` or `rzp_live_...`) and the **Key Secret**.
4. Start in **Test mode** and switch to Live mode (new keys and a new plan in Live) when it all works.

## 2. Supabase (you need CLOUD.md done first)
1. **SQL Editor**: run `supabase/sql/subscriptions.sql`, then `supabase/sql/referrals.sql` (invite-a-friend tables, and the plan/provider columns).
   Deploy the `referral` function too (CLI: `supabase functions deploy referral`, or paste `supabase/single/referral.ts` in the dashboard with Verify JWT off).
   Invites give the new user and the inviter 7 free Premium days each (inviters up to 10 friends; change with the secrets REFERRAL_DAYS and REFERRAL_MAX).
2. Install the Supabase CLI (https://supabase.com/docs/guides/cli), then in this folder:
   ```
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase secrets set RAZORPAY_KEY_ID=rzp_test_xxx RAZORPAY_KEY_SECRET=xxx RAZORPAY_PLAN_ID=plan_xxx RAZORPAY_PLAN_ID_YEARLY=plan_yyy RAZORPAY_WEBHOOK_SECRET=<any long random text>
   supabase functions deploy razorpay-subscribe
   supabase functions deploy razorpay-verify
   supabase functions deploy razorpay-cancel
   supabase functions deploy razorpay-webhook --no-verify-jwt
   ```
   (`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically.)

## 3. Webhook
Razorpay → **Account & Settings → Webhooks → Add new webhook**:
- URL: `https://<your-project-ref>.supabase.co/functions/v1/razorpay-webhook`
- Secret: the same text as `RAZORPAY_WEBHOOK_SECRET`
- Events: `subscription.activated`, `subscription.charged`, `subscription.authenticated`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.paused`, `subscription.resumed`

## 4. Turn it on
In `data/premium-config.js` set `enabled: true`. Change the list of `features` to decide what is Premium; remove a key to make that feature free. Test with Razorpay's test UPI ID `success@razorpay` or a test card, then switch to live keys.

## Good to know
- The price shown in the app comes from `premium-config.js`; the amount actually charged comes from the Razorpay plan. Keep them the same.
- **The lock is in the app, not on a server.** Chess Ascent is a static web app, so the course data is public files and a technical user could unlock features by editing the code. That is normal for open-source apps (and the Stockfish licence, GPLv3, means the source is open anyway). People pay for convenience and support, not because it is impossible to bypass. To protect paid content properly, serve it from Supabase Storage with access rules instead of from `data/`.
- Razorpay charges a fee per transaction (about 2%, plus GST). Read their current pricing.
- You need a privacy policy, terms and a refund/cancellation policy on your site for Razorpay approval.
- I'm not a lawyer or accountant: check GST registration and invoicing rules for your turnover.
