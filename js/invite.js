/* Invite a friend: a personal link (?ref=CODE). A friend who signs up through it is recorded once by the
   `referral` server function; while Premium is on, both get free Premium days. */
const Invite = {
  KEY: 'refCode',
  init() {
    // keep the code from the link until the friend has signed in (the Google sign-in redirect drops the query)
    try {
      const code = new URLSearchParams(location.search).get('ref');
      if (code && /^[A-Za-z0-9]{4,12}$/.test(code)) { localStorage.setItem(this.KEY, code.toUpperCase()); history.replaceState(null, '', location.pathname + location.hash); }
    } catch (e) { }
  },
  pending() { try { return localStorage.getItem(this.KEY); } catch (e) { return null; } },
  async claim() {
    const code = this.pending(); if (!code || !Cloud.user || this._busy) return;
    this._busy = true;
    try {
      const r = await Premium.fn('referral', { action: 'claim', code });
      try { localStorage.removeItem(this.KEY); } catch (e) { }
      if (Premium.on()) { toast('🎁 ' + T('Welcome! You and your friend each got') + ` ${r.days} ` + T('days of Premium.'), 6000); Premium.refresh(); }
      else toast('👋 ' + T('Welcome! You joined through a friend\'s invite.'), 4000);
    } catch (e) {
      // a link that can never work is dropped; a network error is retried on the next start
      if (!/fetch|network|Failed/i.test(e.message)) { try { localStorage.removeItem(this.KEY); } catch (x) { } }
    } finally { this._busy = false; }
  },
  link(code) { return new URL('?ref=' + code, location.origin + location.pathname).href; },
  async mine() {
    if (this._mine && Date.now() - this._mine.at < 10 * 60e3) return this._mine;
    const r = await Premium.fn('referral', {});
    return this._mine = { ...r, at: Date.now() };
  },
  async share(btn) {
    try {
      if (btn) { btn.disabled = true; }
      const m = await this.mine(), url = this.link(m.code);
      const text = T('I train chess with ChessLearner: puzzles, openings, endgames and a coach that reads your games. Join me:');
      if (navigator.share) { try { await navigator.share({ title: BRAND.name, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      await navigator.clipboard.writeText(text + ' ' + url); toast(T('Invite link copied'));
    } catch (e) { toast(e.message, 5000); } finally { if (btn) btn.disabled = false; }
  },
  card() {
    if (!Cloud.configured()) return '';
    const reward = Premium.on();
    const box = h('section', { class: 'card inv' }, h('h3', {}, '👋 ' + T('Invite a friend')),
      h('p', { class: 'small muted' }, reward ? T('Send your link. When a friend signs up with it, you both get 7 days of Premium free (up to 10 friends).') : T('Chess is better with a friend. Send your link and race each other on the Puzzle Rush leaderboards.')));
    if (!Cloud.user) { box.append(h('p', { class: 'small' }, T('Sign in to get your invite link.'))); return box; }
    const row = h('div', { class: 'row gap wrap' }), info = h('p', { class: 'small muted', style: 'margin:8px 0 0' });
    const share = h('button', { class: 'btn primary', onclick: e => this.share(e.currentTarget) }, '📤 ' + T('Share invite link'));
    const copy = h('button', { class: 'btn', onclick: async () => { try { const m = await this.mine(); await navigator.clipboard.writeText(this.link(m.code)); toast(T('Invite link copied')); } catch (e) { toast(e.message, 5000); } } }, T('Copy link'));
    row.append(share, copy); box.append(row, info);
    this.mine().then(m => { info.textContent = `${T('Your code')}: ${m.code} · ${m.friends} ${T(m.friends === 1 ? 'friend joined' : 'friends joined')}`; }).catch(() => { info.textContent = T('Your link will be ready when you are online.'); });
    return box;
  }
};
window.Invite = Invite;
Invite.init();
