"""Builds the policy pages (legal/*.html) from business.json. Run: python3 tools/policies/build.py"""
import json, os, html
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.dirname(os.path.dirname(here))
B = json.load(open(os.path.join(here, 'business.json'), encoding='utf-8'))
brand = open(os.path.join(root, 'data/brand.js'), encoding='utf-8').read()
import re
a, b = re.search(r"a: '([^']*)', b: '([^']*)'", brand).groups(); APP = f'{a} {b}'
E = lambda s: html.escape(s)
CSS = """body{font:16px/1.65 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0;background:#f6f4ef;color:#1d2433}
main{max-width:760px;margin:0 auto;padding:28px 20px 60px}a{color:#b5651d}h1{font-size:1.9rem;margin:.2em 0 .1em}
h2{font-size:1.15rem;margin:1.8em 0 .4em}.top{display:flex;gap:14px;flex-wrap:wrap;font-size:.92rem;padding:14px 20px;background:#152031}
.top a{color:#f1e7d0;text-decoration:none}.top a.home{font-weight:700;margin-right:auto}.muted{color:#5b6475;font-size:.92rem}
.card{background:#fff;border:1px solid #e3ded3;border-radius:12px;padding:18px 20px;margin:14px 0}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #e3ded3;padding:8px;text-align:left;vertical-align:top}
@media (prefers-color-scheme:dark){body{background:#10161f;color:#e6e9ef}.card{background:#18202c;border-color:#2a3444}td,th{border-color:#2a3444}.muted{color:#9aa4b5}}"""
NAV = [('index.html','Pricing'),('terms.html','Terms'),('privacy.html','Privacy'),('refund.html','Refunds & cancellation'),('shipping.html','Delivery'),('contact.html','Contact')]
def page(fn, title, body):
    nav = ''.join(f'<a href="{h}">{t}</a>' for h, t in NAV)
    doc = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)} · {E(APP)}</title><link rel="icon" href="../img/icons/icon-192.png"><style>{CSS}</style></head><body>
<nav class="top"><a class="home" href="../index.html">♞ {E(APP)}</a>{nav}</nav><main><h1>{E(title)}</h1>
<p class="muted">Last updated {E(B['updated'])}. {E(APP)} is operated by {E(B['legal_name'])}.</p>{body}
<p class="muted" style="margin-top:3em">{E(B['legal_name'])} · {E(B['city_state'])} · <a href="mailto:{B['email']}">{E(B['email'])}</a> · {E(B['phone'])}</p></main></body></html>"""
    open(os.path.join(root, 'legal', fn), 'w', encoding='utf-8').write(doc)
os.makedirs(os.path.join(root, 'legal'), exist_ok=True)
N, BN, P, PER, EM, PH = APP, B['legal_name'], B['price'], B['period'], B['email'], B['phone']
page('index.html', 'Pricing', f"""
<p>{N} is a chess training app that runs in your web browser. Most of it is free. Premium is an optional monthly subscription.</p>
<div class="card"><table><tr><th>Plan</th><th>Price</th><th>What you get</th></tr>
<tr><td><b>Free</b></td><td>₹0</td><td>Tactics puzzles with spaced repetition, daily plan and streaks, the first line of every opening course, the Principles and Tactics lesson units plus the first lesson of every other unit, endgame practice against the tablebase, built-in books, play and review against Stockfish.</td></tr>
<tr><td><b>Premium</b></td><td>{P} per {PER} (inclusive of applicable taxes)</td><td>Every line of every opening course, repertoire tree recall, the full lesson curriculum (strategy, pawn structures, the endgame course, calculation), and importing your own books, including scanned books read with OCR.</td></tr></table></div>
<p>Premium is billed automatically every {PER} through Razorpay until you cancel. You can cancel at any time in the app under <b>Settings → Premium</b>; you keep Premium until the end of the period you have paid for. See <a href="refund.html">Refunds &amp; cancellation</a>.</p>
<p>Premium is a digital service. Nothing is shipped; access starts as soon as the payment is confirmed (see <a href="shipping.html">Delivery</a>).</p>""")
page('terms.html', 'Terms of Service', f"""
<p>These terms apply to your use of {N} (the "app"), provided by {BN} ("we", "us"). By using the app you agree to them.</p>
<h2>1. The service</h2><p>The app provides chess training: puzzles, opening courses, lessons, endgame practice, a book reader and engine analysis. Most features work without an account and store your progress only in your browser. Creating an account (by email sign-in link) lets you sync progress and buy Premium.</p>
<h2>2. Accounts</h2><p>You must give a valid email address you control. You are responsible for activity under your account. You must be at least 13 years old, or have a parent or guardian's permission, to create an account; a purchase must be made by an adult or with their consent.</p>
<h2>3. Premium subscription</h2><ul><li>Premium costs {P} per {PER}, charged through Razorpay to the card, UPI mandate or other method you choose.</li>
<li>The subscription renews automatically each {PER} until you cancel. Cancel any time in Settings → Premium; it stops future charges and Premium stays active until the end of the paid period.</li>
<li>We may change the price with at least 30 days' notice by email or in the app. A new price applies only from your next renewal after the notice, and you can cancel before then.</li>
<li>Refunds are covered by our <a href="refund.html">Refund &amp; Cancellation Policy</a>.</li></ul>
<h2>4. Acceptable use</h2><p>Do not misuse the service: no attempts to break, overload or get around its security or payment checks, no automated scraping of paid content, and no resale or sharing of Premium access. Books you import must be ones you have the right to use; they stay on your device and are not shared by us.</p>
<h2>5. Content and third-party software</h2><p>The app's courses and lessons are ours or used under licence. It includes open-source software (such as Stockfish, chess.js, pdf.js, Tesseract.js and JSZip) under their own licences, listed in the app under Settings → Credits. Engine evaluations and automatic explanations are computer-generated and can be wrong; text read from scanned books is marked when it is a guess.</p>
<h2>6. Availability</h2><p>We aim to keep the app available but do not guarantee it will be uninterrupted or error-free. We may change or remove features; if we discontinue Premium, we will refund the unused part of your current period.</p>
<h2>7. Ending your use</h2><p>You may stop using the app and delete your account at any time by writing to <a href="mailto:{EM}">{EM}</a>. We may suspend accounts that break these terms.</p>
<h2>8. Liability</h2><p>The app is provided "as is". To the extent the law allows, our total liability for any claim is limited to the amount you paid us in the three months before the claim. Nothing here limits rights you have under consumer protection law.</p>
<h2>9. Law and disputes</h2><p>These terms are governed by the laws of {B['jurisdiction']}. Please contact us first so we can try to resolve any problem; otherwise disputes go to the competent courts of {B['jurisdiction']}.</p>
<h2>10. Contact</h2><p>{BN} · <a href="mailto:{EM}">{EM}</a> · {PH}</p>""")
page('privacy.html', 'Privacy Policy', f"""
<p>This policy explains what {BN} collects when you use {N} and what we do with it.</p>
<h2>Without an account</h2><p>Your training progress, settings and imported books are stored only in your own browser (local storage and IndexedDB). We do not receive them. Engine analysis and OCR run on your device.</p>
<h2>With an account</h2><ul><li><b>Email address</b>: to sign you in (by email link) and to contact you about your account or subscription.</li>
<li><b>Training progress</b>: a copy of your progress, so it syncs between your devices.</li>
<li><b>Leaderboard scores</b> and the display name you choose, if you take part in leaderboards.</li>
<li><b>Coach reports</b>: only if you enter a coach code, your report is shared with whoever uses that code.</li></ul>
<h2>Payments</h2><p>Payments are handled by Razorpay. We never see or store your card number, UPI PIN or bank details. We store your Razorpay subscription ID, its status and its renewal date so we can switch Premium on and off. Razorpay's own privacy policy applies to the data you give them.</p>
<h2>Where data is kept</h2><p>Account data is stored with Supabase (our database provider). Lookups some features make (the Lichess tablebase and opening explorer, game import) send only chess positions or the usernames you type to those services.</p>
<h2>What we don't do</h2><p>We do not sell your data, show ads, or use tracking or advertising cookies.</p>
<h2>Your choices</h2><p>You can export your progress at any time (Settings → Export backup). To see, correct or delete your account data, write to <a href="mailto:{EM}">{EM}</a>; we reply within 30 days. Payment records may be kept as long as tax law requires.</p>
<h2>Changes</h2><p>If we change this policy in a significant way we will say so in the app before it takes effect.</p>""")
page('refund.html', 'Refund & Cancellation Policy', f"""
<h2>Cancelling</h2><p>You can cancel Premium at any time in the app under <b>Settings → Premium → Cancel</b>, or by writing to <a href="mailto:{EM}">{EM}</a>. Cancelling stops all future charges. Premium stays active until the end of the period you have already paid for, and is then switched off. There is no cancellation fee.</p>
<h2>Refunds</h2><ul><li><b>Charged by mistake:</b> if you were charged twice, charged after cancelling, or charged when Premium did not unlock, we refund the wrong charge in full. Please write within 30 days of the charge.</li>
<li><b>Everything else:</b> payments are otherwise final and we do not refund part-used months, but you can cancel at any time to stop the next charge.</li></ul>
<h2>How refunds are paid</h2><p>Approved refunds go back to the original payment method through Razorpay. We start the refund within 2 working days of approving it; your bank or card issuer usually credits it within 5–7 working days.</p>
<h2>How to ask</h2><p>Email <a href="mailto:{EM}">{EM}</a> from your account's email address with the date and amount of the payment (or the Razorpay payment ID from your receipt).</p>""")
page('shipping.html', 'Delivery Policy', f"""
<p>{N} Premium is a digital subscription. <b>No physical goods are shipped.</b></p>
<p>Premium features unlock in the app on the account you are signed in with as soon as Razorpay confirms your payment, usually within a minute. If Premium has not unlocked within 30 minutes, reload the app; if it still hasn't, email <a href="mailto:{EM}">{EM}</a> and we will fix it or refund the charge.</p>
<p>The service is delivered worldwide through the web; there are no delivery charges.</p>""")
page('contact.html', 'Contact us', f"""
<div class="card"><p><b>{BN}</b><br>{E(B['city_state'])}</p>
<p>Email: <a href="mailto:{EM}">{EM}</a><br>Phone: {PH} (Monday to Saturday, 10 am – 6 pm IST)</p></div>
<p>We answer emails within 2 working days. For a payment problem, include the Razorpay payment ID from your receipt.</p>""")
print('built', APP, BN)
