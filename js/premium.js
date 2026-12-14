/* Premium: ₹99/month through Razorpay subscriptions. The app never sees the secret key: a Supabase Edge Function
   creates the subscription, Razorpay Checkout takes the payment, another function checks the signature, and a
   webhook keeps renewals and cancellations up to date. See PAYMENTS.md. */
'use strict';
const Premium = {
  cfg() { return window.PREMIUM_CONFIG || { enabled: false, features: {} }; },
  // Google Play build (Trusted Web Activity): Premium is sold through Google Play Billing there, Razorpay everywhere else
  PLAY: { method: 'https://play.google.com/billing', sku: 'premium_monthly', pkg: 'io.github.edotobirama.chess' },
  isPlay() {
    try { if (document.referrer.startsWith('android-app://' + this.PLAY.pkg)) localStorage.setItem('storeBuild', 'play'); } catch (e) { }
    let flag = false; try { flag = localStorage.getItem('storeBuild') === 'play'; } catch (e) { }
    return flag && 'getDigitalGoodsService' in window;
  },
  async playService() { return this._dg ||= window.getDigitalGoodsService(this.PLAY.method); },
  async playPrice() {
    try { const [d] = await (await this.playService()).getDetails([this.PLAY.sku]); if (d && d.price) { this._playPrice = new Intl.NumberFormat(undefined, { style: 'currency', currency: d.price.currency }).format(+d.price.value); const b = $('#pwBuy'); if (b && !b.disabled) b.textContent = this.buyLabel(); } }
    catch (e) { console.warn('play price', e); }
  },
  // re-send purchases Google Play knows about, so renewals and restores reach the server (at most every 6 hours)
  async playSync(force) {
    if (!this.isPlay() || !Cloud.user) return;
    const last = +(localStorage.getItem('playSync') || 0); if (!force && Date.now() - last < 6 * 36e5) return;
    try {
      const list = await (await this.playService()).listPurchases();
      for (const p of list || []) if (p.itemId === this.PLAY.sku) { const v = await this.fn('play-verify', { purchaseToken: p.purchaseToken, sku: p.itemId }); this.applyState(v); }
      localStorage.setItem('playSync', String(Date.now()));
    } catch (e) { console.warn('play sync', e); }
  },
  applyState(v) { Store.data.premium = { status: v.status, until: v.current_end, provider: v.provider || this.state().provider, checked: Date.now() }; Store.save(); if (window.Shell) Shell.update(); },
  async subscribePlay(btn) {
    const req = new PaymentRequest([{ supportedMethods: this.PLAY.method, data: { sku: this.PLAY.sku } }], { total: { label: 'Total', amount: { currency: 'INR', value: '0' } } });
    let resp;
    try { resp = await req.show(); } catch (e) { if (btn) { btn.disabled = false; btn.textContent = this.buyLabel(); } if (e && e.name !== 'AbortError') toast(e.message, 6000); return; }
    try {
      const v = await this.fn('play-verify', { purchaseToken: resp.details.purchaseToken, sku: this.PLAY.sku });
      await resp.complete('success');
      this.applyState(v); this.close(); toast('⭐ ' + T('Welcome to Premium! Everything is unlocked.'), 5000); App.go(App.page);
    } catch (e) {
      await resp.complete('fail').catch(() => { });
      toast(T('Payment received, but it could not be confirmed yet: ') + e.message + ' ' + T('It will update within a few minutes.'), 8000); setTimeout(() => this.playSync(true), 30000);
    }
  },
  playManageUrl() { return `https://play.google.com/store/account/subscriptions?sku=${this.PLAY.sku}&package=${this.PLAY.pkg}`; },
  // payments are only switched on when configured and cloud accounts exist
  // owner preview: open the site with ?premium-preview=1 to test payments before Premium is switched on for everyone (?premium-preview=0 turns it off)
  preview() {
    try { const q = new URLSearchParams(location.search).get('premium-preview'); if (q !== null) localStorage.setItem('premiumPreview', q === '1' ? '1' : ''); return localStorage.getItem('premiumPreview') === '1'; } catch (e) { return false; }
  },
  on() { return !!((this.cfg().enabled || this.preview()) && Cloud.configured()); },
  state() { return Store.data.premium || {}; },
  active() {
    if (!this.on()) return true;
    const P = this.state();
    return !!(P.until && new Date(P.until) > new Date() && ['active', 'authenticated', 'cancel_scheduled', 'pending'].includes(P.status));
  },
  locked(feature) { return this.on() && !!this.cfg().features[feature] && !this.active(); },
  // returns true when allowed; otherwise shows the subscribe screen
  gate(feature) { if (!this.locked(feature)) return true; this.paywall(feature); return false; },
  lock(feature) { return this.locked(feature) ? ' 🔒' : ''; },
  async refresh() {
    if (!this.on() || !Cloud.user) return;
    try {
      const rows = await Cloud.api(`/rest/v1/subscriptions?select=status,current_end,provider&user_id=eq.${Cloud.user.id}`);
      let r = rows && rows[0];
      // a Play subscription renews on Google's side: when its period has passed, ask the server to re-check it with Google
      if (r && r.provider === 'play' && r.current_end && new Date(r.current_end) < new Date()) { try { r = { ...r, ...(await this.fn('play-verify', { recheck: true })) }; } catch (e) { } }
      Store.data.premium = r ? { status: r.status, until: r.current_end, provider: r.provider, checked: Date.now() } : { status: 'none', checked: Date.now() };
      Store.save(); if (window.Shell) Shell.update();
      this.playSync();
    } catch (e) { console.warn('premium', e); }
  },
  async fn(name, body) {
    const c = Cloud.cfg(); await Cloud.ensureFresh();
    const r = await fetch(`${c.url}/functions/v1/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: c.key, Authorization: 'Bearer ' + Cloud.session.access_token }, body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || ('Error ' + r.status));
    return j;
  },
  checkoutJs() { return this._co ||= new Promise((res, rej) => { if (window.Razorpay) return res(); const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; s.onload = res; s.onerror = () => { this._co = null; rej(new Error(T('Could not reach Razorpay. Check your internet connection.'))); }; document.head.append(s); }); },
  async subscribe() {
    if (!Cloud.user) { this.close(); toast(T('Sign in first (Settings → Cloud sync), then subscribe.'), 5000); App.go('settings'); return; }
    const btn = $('#pwBuy');
    if (this.isPlay()) { if (btn) { btn.disabled = true; btn.textContent = T('Opening Google Play…'); } return this.subscribePlay(btn); }
    if (btn) { btn.disabled = true; btn.textContent = T('Opening Razorpay…'); }
    try {
      const s = await this.fn('razorpay-subscribe');
      if (s.already) { await this.refresh(); this.close(); toast(T('Your Premium is already active ✓')); return; }
      await this.checkoutJs();
      const rz = new Razorpay({
        key: s.key_id, subscription_id: s.subscription_id, name: BRAND.name, description: `Premium · ${this.cfg().price}/${T(this.cfg().period)}`,
        image: new URL('img/icons/icon-192.png', location.href).href,
        prefill: { email: Cloud.user.email || '', name: Store.data.profile.name || '' },
        theme: { color: getComputedStyle(document.documentElement).getPropertyValue('--brass').trim() || '#d4a84a' },
        handler: async resp => {
          try { const v = await this.fn('razorpay-verify', resp); Store.data.premium = { status: v.status, until: v.current_end, checked: Date.now() }; Store.save(); this.close(); Shell.update(); toast('⭐ ' + T('Welcome to Premium! Everything is unlocked.'), 5000); App.go(App.page); }
          catch (e) { toast(T('Payment received, but it could not be confirmed yet: ') + e.message + ' ' + T('It will update within a few minutes.'), 8000); setTimeout(() => this.refresh(), 30000); }
        },
        modal: { ondismiss: () => { if (btn) { btn.disabled = false; btn.textContent = this.buyLabel(); } } }
      });
      rz.on('payment.failed', r => toast(T('Payment failed: ') + ((r.error && r.error.description) || ''), 6000));
      rz.open();
    } catch (e) { toast(e.message, 6000); if (btn) { btn.disabled = false; btn.textContent = this.buyLabel(); } }
  },
  async cancel() {
    if (this.state().provider === 'play') { window.open(this.playManageUrl(), '_blank'); return; }
    if (!confirm(T('Cancel Premium? It stays active until the end of the month you paid for, and you will not be charged again.'))) return;
    try { const r = await this.fn('razorpay-cancel'); Store.data.premium = { ...this.state(), status: 'cancel_scheduled', until: r.current_end || this.state().until }; Store.save(); toast(T('Cancelled. Premium stays on until') + ' ' + new Date(Store.data.premium.until).toLocaleDateString()); App.go('settings'); }
    catch (e) { toast(e.message, 6000); }
  },
  buyLabel() { const c = this.cfg(); return `⭐ ${T('Subscribe')} · ${(this.isPlay() && this._playPrice) || c.price} / ${T(c.period)}`; },
  paywall(feature) {
    this.close();
    const c = this.cfg();
    const bg = h('div', { class: 'appop-bg pwbg', onclick: e => { if (e.target === bg) this.close(); } });
    bg.append(h('div', { class: 'appop paywall', role: 'dialog', 'aria-label': T('Premium') },
      h('div', { class: 'row between', style: 'align-items:center' }, h('b', {}, '⭐ ' + BRAND.name + ' Premium'), h('button', { class: 'iconbtn', 'aria-label': T('Close'), onclick: () => this.close() }, '✕')),
      h('div', { class: 'pwprice' }, h('b', {}, c.price), h('span', {}, ' / ' + T(c.period))),
      feature && c.features[feature] ? h('p', { class: 'small' }, T('This needs Premium') + ': ' + T(c.features[feature]) + '.') : '',
      h('ul', { class: 'pwlist' }, ...Object.entries(c.features).map(([k, v]) => h('li', { class: k === feature ? 'on' : '' }, '✓ ' + T(v)))),
      h('p', { class: 'small muted' }, T('Everything else stays free: tactics, endgame practice, the daily plan and streak, the classic books, game review and the engine.')),
      h('button', { class: 'btn primary pwbuy', id: 'pwBuy', onclick: () => this.subscribe() }, this.buyLabel()),
      h('p', { class: 'small muted', style: 'text-align:center;margin:8px 0 0' }, Cloud.user ? (this.isPlay() ? T('Billed through Google Play. Renews monthly; cancel any time in Google Play → Subscriptions.') : T('Pay with UPI, cards or netbanking through Razorpay. Renews monthly; cancel any time in Settings.')) : T('You need a free account first (Settings → Cloud sync), so Premium follows you to every device.')),
      h('p', { class: 'small muted', style: 'text-align:center;margin:6px 0 0', html: `<a href="legal/terms.html" target="_blank">${T('Terms')}</a> · <a href="legal/refund.html" target="_blank">${T('Refunds and cancellation')}</a> · <a href="legal/privacy.html" target="_blank">${T('Privacy')}</a>` })));
    document.body.append(bg);
    if (this.isPlay()) this.playPrice();
  },
  close() { $$('.pwbg').forEach(e => e.remove()); },
  settingsCard() {
    if (!this.on()) return '';
    const P = this.state(), act = this.active();
    return h('section', { class: 'card' }, h('h3', {}, '⭐ ' + T('Premium')),
      act ? h('p', {}, P.status === 'cancel_scheduled' ? `${T('Active until')} ${new Date(P.until).toLocaleDateString()} (${T('cancelled, no more charges')})` : `${T('Active. Renews on')} ${new Date(P.until).toLocaleDateString()}.`)
        : h('p', {}, `${T('Unlock everything for')} ${this.cfg().price} / ${T(this.cfg().period)}.`),
      h('div', { class: 'row gap wrap' },
        act ? (P.provider === 'play' ? h('a', { class: 'btn', href: this.playManageUrl(), target: '_blank', rel: 'noopener' }, T('Manage in Google Play')) : P.status !== 'cancel_scheduled' ? h('button', { class: 'btn', onclick: () => this.cancel() }, T('Cancel subscription')) : '') : h('button', { class: 'btn primary', onclick: () => this.paywall() }, this.buyLabel()),
        Cloud.user ? h('button', { class: 'btn', onclick: async () => { await this.refresh(); App.go('settings'); } }, T('Refresh status')) : ''));
  }
};
window.Premium = Premium;
