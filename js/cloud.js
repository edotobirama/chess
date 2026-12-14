/* Optional cloud sync via Supabase (free tier): email-link sign-in, progress sync across devices,
   global leaderboards, and online coach reports/homework. Configure in Settings or in data/cloud-config.js. See CLOUD.md. */
'use strict';
const Cloud = {
  user: null, session: null,
  cfg() { const c = window.CLOUD_CONFIG || {}; const s = (Store.data && Store.data.settings) || {}; return { url: (s.cloudUrl || c.url || '').replace(/\/$/, ''), key: s.cloudKey || c.key || '' }; },
  configured() { const c = this.cfg(); return !!(c.url && c.key); },
  loadSession() { try { this.session = JSON.parse(localStorage.getItem('ca.session')) || null; } catch (e) { this.session = null; } },
  saveSession() { try { this.session ? localStorage.setItem('ca.session', JSON.stringify(this.session)) : localStorage.removeItem('ca.session'); } catch (e) { } },
  async init() {
    // magic-link redirect: #access_token=...&refresh_token=...
    if (location.hash.includes('access_token=')) {
      const q = new URLSearchParams(location.hash.slice(1));
      this.session = { access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_at: Date.now() + (+q.get('expires_in') || 3600) * 1000 };
      this.saveSession(); history.replaceState(null, '', location.pathname + '#settings');
    } else this.loadSession();
    if (!this.session || !this.configured()) return;
    try {
      await this.ensureFresh();
      const u = await this.api('/auth/v1/user');
      this.user = { id: u.id, email: u.email };
      await this.pull();
      if (window.Premium) Premium.refresh();
      if (!this._listening) { this._listening = true; Store.listeners.push(() => { clearTimeout(this._push); this._push = setTimeout(() => this.push(), 15000); }); }
      setInterval(() => this.ensureFresh(), 10 * 60e3);
    } catch (e) { console.warn('cloud', e); }
  },
  async api(path, opts = {}) {
    const c = this.cfg();
    const headers = { apikey: c.key, 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (this.session && !opts.noAuth) headers.Authorization = 'Bearer ' + this.session.access_token;
    const r = await fetch(c.url + path, { ...opts, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
    if (!r.ok) throw new Error(r.status + ' ' + (await r.text()).slice(0, 200));
    const t = await r.text(); return t ? JSON.parse(t) : null;
  },
  async ensureFresh() {
    if (!this.session || this.session.expires_at - Date.now() > 120e3) return;
    const j = await this.api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: this.session.refresh_token }, noAuth: true });
    this.session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000 }; this.saveSession();
  },
  async sendLink(email) {
    const redirect = location.origin + location.pathname;
    await this.api('/auth/v1/otp?redirect_to=' + encodeURIComponent(redirect), { method: 'POST', body: { email, create_user: true }, noAuth: true });
    toast(T('Check your email for the sign-in link.'), 5000);
  },
  async signInPassword(email, password) {
    const j = await this.api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password }, noAuth: true });
    this.session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + j.expires_in * 1000 }; this.saveSession();
    toast(T('Signed in')); await this.init(); App.go('settings');
  },
  signOut() { this.session = null; this.user = null; this.saveSession(); toast(T('Signed out')); App.go('settings'); },
  async pull() {
    const rows = await this.api(`/rest/v1/progress?select=data,updated_at&user_id=eq.${this.user.id}`);
    const remote = rows && rows[0] && rows[0].data;
    if (remote && remote.meta && remote.meta.updated > (Store.data.meta.updated || 0) + 5000) {
      Store.data = remote; Store.normalise(); Store.save(true); toast(T('Progress loaded from the cloud ☁')); if (App.page) App.go(App.page);
    } else await this.push();
  },
  async push() {
    if (!this.user) return;
    try {
      await this.api('/rest/v1/progress', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { user_id: this.user.id, data: Store.data, updated_at: new Date().toISOString() } });
      this.lastSync = Date.now();
    } catch (e) { console.warn('push failed', e); }
  },
  async submitScore(mode, score, secs) {
    try { await this.api('/rest/v1/scores', { method: 'POST', body: { user_id: this.user.id, name: Store.data.profile.name || 'Player', mode, score, secs } }); } catch (e) { }
  },
  async showLeaderboard(mode, el) {
    const m = mode === 'weekly' ? 'weekly:' + weekId() : mode;
    try {
      const rows = await this.api(`/rest/v1/scores?select=name,score,secs,created_at&mode=eq.${encodeURIComponent(m)}&order=score.desc,secs.asc&limit=20`);
      el.innerHTML = ''; el.append(h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, '#'), h('th', {}, T('Player')), h('th', {}, T('Score')), h('th', {}, T('Time'))), ...rows.map((r, i) => h('tr', {}, h('td', {}, i + 1), h('td', {}, r.name), h('td', {}, r.score), h('td', {}, r.secs + 's')))));
    } catch (e) { el.textContent = T('Could not load the leaderboard.'); }
  },
  async shareReport(code, report) {
    if (!code) return toast(T('Enter your coach\'s code first'));
    try { await this.api('/rest/v1/reports', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { coach_code: code, student_id: this.user.id, name: report.name, report, updated_at: new Date().toISOString() } }); toast(T('Report sent to your coach ✓')); }
    catch (e) { toast(T('Could not send: ') + e.message); }
  },
  async fetchReports(code) { try { return (await this.api(`/rest/v1/reports?select=report&coach_code=eq.${encodeURIComponent(code)}`)).map(r => r.report); } catch (e) { toast(e.message); return []; } },
  async publishAssignment(code, a) { try { await this.api('/rest/v1/assignments', { method: 'POST', body: { id: a.id, coach_code: code, data: a } }); toast(T('Homework published ✓')); } catch (e) { toast(e.message); } },
  async fetchAssignments(code) { try { return (await this.api(`/rest/v1/assignments?select=data&coach_code=eq.${encodeURIComponent(code)}`)).map(r => r.data); } catch (e) { toast(e.message); return []; } },
  settingsCard() {
    const s = Store.data.settings, c = this.cfg();
    return h('div', { class: 'card' }, h('h3', {}, '☁ ' + T('Cloud sync & accounts')),
      h('p', { class: 'small muted' }, window.CLOUD_CONFIG && window.CLOUD_CONFIG.url ? T('Free account: sync your progress between phone and computer, appear on global leaderboards, share reports with a coach, and get Premium.') : T('Optional. Sign in to sync your progress between phone and computer, appear on global leaderboards, and share reports with a coach. Needs a free Supabase project: see CLOUD.md.')),
      this.user ? h('div', {}, h('p', {}, '✓ ' + T('Signed in as') + ' ', h('b', {}, this.user.email)),
        h('div', { class: 'row gap' }, h('button', { class: 'btn', onclick: async () => { await this.push(); toast(T('Synced ✓')); } }, T('Sync now')), h('button', { class: 'btn', onclick: () => this.signOut() }, T('Sign out'))))
        : h('div', {},
          window.CLOUD_CONFIG && window.CLOUD_CONFIG.url ? '' : h('div', { class: 'form' },
            h('label', {}, 'Supabase URL ', h('input', { value: s.cloudUrl || '', placeholder: 'https://xxxx.supabase.co', onchange: e => { s.cloudUrl = e.target.value.trim(); Store.save(); } })),
            h('label', {}, 'Supabase anon key ', h('input', { value: s.cloudKey || '', placeholder: 'eyJhbGciOi…', onchange: e => { s.cloudKey = e.target.value.trim(); Store.save(); } }))),
          h('div', { class: 'row gap' }, h('input', { id: 'clEmail', type: 'email', placeholder: T('your email') }),
            h('button', { class: 'btn primary', onclick: () => { if (!this.configured()) return toast(T('Enter the Supabase URL and key first')); this.sendLink($('#clEmail').value.trim()).catch(e => toast(e.message)); } }, T('Email me a sign-in link'))),
          h('details', { class: 'small', style: 'margin-top:8px' }, h('summary', {}, T('Have a password? Sign in with it')),
            h('div', { class: 'row gap', style: 'margin-top:6px' }, h('input', { id: 'clEmail2', type: 'email', placeholder: T('your email'), autocomplete: 'username' }), h('input', { id: 'clPass', type: 'password', placeholder: T('password'), autocomplete: 'current-password' }),
              h('button', { class: 'btn', onclick: () => this.signInPassword($('#clEmail2').value.trim(), $('#clPass').value).catch(e => toast(/400/.test(e.message) ? T('Wrong email or password') : e.message)) }, T('Sign in'))))));
  }
};
window.Cloud = Cloud;
