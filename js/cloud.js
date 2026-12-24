/* Optional cloud sync via Supabase (free tier): email-link sign-in, progress sync across devices,
   global leaderboards, and online coach reports/homework. Configure in Settings or in data/cloud-config.js. See CLOUD.md. */
'use strict';
/* Three-way merge of the training data. base = what this device last agreed with the server; local = this device
   now; remote = the server now. A field changed on one side only takes that side's value. A field changed on both:
   counters add both changes (puzzles solved on the phone + on the computer), records keep the best, spaced-repetition
   cards keep the most recent review, lists and maps are combined, and settings keep this device's choice. */
const Sync = {
  obj: v => v !== null && typeof v === 'object' && !Array.isArray(v),
  str(v) { return JSON.stringify(v); },
  eq(a, b) { return a === b || (typeof a === 'object' && typeof b === 'object' && this.str(a) === this.str(b)); },
  // equal apart from the bookkeeping in meta
  same(a, b) { if (!a || !b) return a === b; const x = { ...a, meta: null }, y = { ...b, meta: null }; return this.str(x) === this.str(y); },
  ATOMIC: [/(^|\.)srs\.[^.]+$/, /(^|\.)card$/, /^games\.analyzed\.[^.]+$/],
  ADD: [/^log\./, /^tactics\.(games|rating)$/, /^tactics\.themes\./, /^variants\.[^.]+\.[wdl]$/],
  LOCAL: /^(settings|profile)(\.|$)/,
  stamp(c) { return c && typeof c === 'object' ? (c.last || c.date || c.t || c.updated || c.reviewed || 0) : 0; },
  merge(base, local, remote) {
    this.first = !base; // first sync on this device: the account's own profile and settings win
    const out = this.m(base, local, remote, '');
    out.meta = { ...(local.meta || {}), updated: Math.max((local.meta || {}).updated || 0, (remote.meta || {}).updated || 0) };
    return out;
  },
  m(b, l, r, path) {
    if (l === undefined) return r; if (r === undefined) return l;
    if (this.eq(l, r)) return l;
    if (b !== undefined && b !== null) { if (this.eq(l, b)) return r; if (this.eq(r, b)) return l; }
    // both sides changed this field
    if (this.ATOMIC.some(x => x.test(path)) && this.obj(l) && this.obj(r)) return this.stamp(r) > this.stamp(l) ? r : l;
    if (this.obj(l) && this.obj(r)) {
      const B = this.obj(b) ? b : {}, out = {};
      for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const p = path ? path + '.' + k : k, inB = k in B;
        if (!(k in l) && inB && this.eq(r[k], B[k])) continue; // deleted here, untouched there
        if (!(k in r) && inB && this.eq(l[k], B[k])) continue; // deleted there, untouched here
        const v = this.m(B[k], l[k], r[k], p); if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (Array.isArray(l) && Array.isArray(r)) return this.arr(Array.isArray(b) ? b : null, l, r, path);
    if (this.LOCAL.test(path) && this.first && r !== '' && r != null) return r;
    if (typeof l === 'number' && typeof r === 'number') {
      if (this.LOCAL.test(path)) return l;
      if (this.ADD.some(x => x.test(path)) && typeof b === 'number') return b + (l - b) + (r - b);
      return Math.max(l, r);
    }
    if (typeof l === 'boolean' && typeof r === 'boolean' && !this.LOCAL.test(path)) return l || r;
    return l;
  },
  arr(b, l, r, path) {
    const key = x => x && typeof x === 'object' && !Array.isArray(x) ? (x.id != null ? 'id:' + x.id : x.key != null ? 'k:' + x.key : null) : (typeof x === 'object' ? null : 'v:' + this.str(x));
    // history-like lists of [time, value]: everything from both sides, in time order
    if ([...l, ...r].every(x => Array.isArray(x) && typeof x[0] === 'number')) {
      const seen = new Set(), all = [];
      for (const x of [...l, ...r]) { const k = this.str(x); if (!seen.has(k)) { seen.add(k); all.push(x); } }
      all.sort((p, q) => p[0] - q[0]);
      return all.slice(-Math.max(l.length, r.length, 3000));
    }
    if (![...l, ...r].every(x => key(x) !== null)) return l;
    const B = new Map((b || []).map(x => [key(x), x])), L = new Map(l.map(x => [key(x), x])), R = new Map(r.map(x => [key(x), x]));
    const out = [];
    for (const [k, x] of L) {
      if (!R.has(k) && B.has(k) && this.eq(x, B.get(k))) continue; // removed on the other device
      out.push(R.has(k) ? this.m(B.get(k), x, R.get(k), path + '[]') : x);
    }
    for (const [k, x] of R) if (!L.has(k) && !(B.has(k) && this.eq(x, B.get(k)))) out.push(x); // added on the other device
    return out;
  }
};
window.Sync = Sync;
const Cloud = {
  user: null, session: null,
  cfg() { const c = window.CLOUD_CONFIG || {}; const s = (Store.data && Store.data.settings) || {}; return { url: (s.cloudUrl || c.url || '').replace(/\/$/, ''), key: s.cloudKey || c.key || '' }; },
  configured() { const c = this.cfg(); return !!(c.url && c.key); },
  // sign-in is required when the hosted config sets a project (turn off with requireLogin: false in data/cloud-config.js)
  required() { const c = window.CLOUD_CONFIG || {}; return !!(c.url && c.key) && c.requireLogin !== false; },
  loadSession() { try { this.session = JSON.parse(localStorage.getItem('ca.session')) || null; } catch (e) { this.session = null; } },
  saveSession() { try { this.session ? localStorage.setItem('ca.session', JSON.stringify(this.session)) : localStorage.removeItem('ca.session'); } catch (e) { } },
  async init() {
    // magic-link redirect: #access_token=...&refresh_token=...
    if (location.hash.includes('access_token=')) {
      const q = new URLSearchParams(location.hash.slice(1));
      this.session = { access_token: q.get('access_token'), refresh_token: q.get('refresh_token'), expires_at: Date.now() + (+q.get('expires_in') || 3600) * 1000 };
      this.saveSession(); history.replaceState(null, '', location.pathname + location.search + (this.required() ? '#dashboard' : '#settings'));
    } else {
      if (location.hash.includes('error_description=')) { const q = new URLSearchParams(location.hash.slice(1)); setTimeout(() => toast(T('Sign-in failed: ') + q.get('error_description'), 7000), 500); history.replaceState(null, '', location.pathname + location.search); }
      this.loadSession();
    }
    if (!this.session || !this.configured()) return;
    try {
      await this.ensureFresh();
      const u = await this.api('/auth/v1/user');
      this.user = { id: u.id, email: u.email };
      await this.sync('open');
      if (window.Premium) Premium.refresh();
      if (window.Invite) Invite.claim();
      if (!this._listening) {
        this._listening = true;
        // every change is sent a few seconds later; the other device's changes come in when the app is opened or shown again, and every 90 seconds
        Store.listeners.push(() => { if (this._applying) return; clearTimeout(this._push); this._push = setTimeout(() => this.sync('change'), 4000); });
        document.addEventListener('visibilitychange', () => { if (!this.user) return; if (document.hidden) { clearTimeout(this._push); this.sync('hide'); } else if (Date.now() - (this.lastSync || 0) > 15000) this.sync('show'); });
        setInterval(() => { if (this.user && !document.hidden) this.sync('poll'); }, 90e3);
      }
      setInterval(() => this.ensureFresh(), 10 * 60e3);
    } catch (e) {
      console.warn('cloud', e);
      // the server rejected the saved sign-in (expired or the account was deleted): sign in again. Offline errors keep the session.
      if (/^(400|401|403) /.test(e.message || '')) { this.session = null; this.user = null; this.saveSession(); if (this.required()) Gate.show(); }
    }
  },
  setSession(j) { this.session = { access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 }; this.saveSession(); },
  async signedIn() { toast(T('Signed in')); Gate.hide(); await this.init(); App.go(App.page && App.page !== 'settings' ? App.page : 'dashboard'); },
  // 6-digit code by email (the same email also carries a sign-in link)
  async sendCode(email) {
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error(T('Enter a valid email address'));
    const redirect = location.origin + location.pathname;
    await this.api('/auth/v1/otp?redirect_to=' + encodeURIComponent(redirect), { method: 'POST', body: { email, create_user: true }, noAuth: true });
  },
  async verifyCode(email, token) {
    const j = await this.api('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: token.replace(/\s/g, '') }, noAuth: true });
    this.setSession(j); await this.signedIn();
  },
  googleEnabled() { return !!(window.CLOUD_CONFIG || {}).google; },
  google() { const c = this.cfg(); location.href = `${c.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`; },
  async deleteAccount() {
    const word = T('DELETE');
    const typed = prompt(T('This permanently deletes your account, your synced progress, your leaderboard scores and any Premium subscription (renewals stop at once; the rest of the paid month is not refunded). Type') + ' ' + word + ' ' + T('to confirm.'));
    if (!typed || typed.trim().toUpperCase() !== word.toUpperCase()) return toast(T('Not deleted'));
    try {
      await this.ensureFresh();
      await this.api('/functions/v1/delete-account', { method: 'POST', body: {} });
    } catch (e) { return toast(T('Could not delete the account: ') + e.message + ' ' + T('Email us from Settings → About → Contact and we will delete it within 7 days.'), 9000); }
    try { localStorage.removeItem(Store.KEY); } catch (e) { }
    Store.data = null; Store.normalise(); Store.save(true);
    this.forgetConnections(); this.session = null; this.user = null; this.saveSession();
    toast(T('Your account has been deleted.'), 6000);
    if (this.required()) Gate.show(); else App.go('dashboard');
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
    this.setSession(j); await this.signedIn();
  },
  // end the sign-in on the server too, so a copied token stops working (refreshed first if it is about to run out)
  async endSession(s) {
    if (!s || !this.configured()) return;
    const c = this.cfg(), head = { apikey: c.key, 'Content-Type': 'application/json' };
    try {
      let at = s.access_token;
      if ((s.expires_at || 0) - Date.now() < 30e3) { const r = await fetch(c.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: head, body: JSON.stringify({ refresh_token: s.refresh_token }), keepalive: true }); if (!r.ok) return; at = (await r.json()).access_token; }
      await fetch(c.url + '/auth/v1/logout?scope=local', { method: 'POST', headers: { ...head, Authorization: 'Bearer ' + at }, keepalive: true });
    } catch (e) { } // offline: this device has forgotten the sign-in anyway
  },
  // nothing of the account stays usable on this device: the Lichess connection and the live game connection end too
  forgetConnections() {
    try { if (Lichess.token()) Lichess.disconnect(); } catch (e) { }
    try { localStorage.removeItem('lichess.pkce'); localStorage.removeItem('online.join'); Online.stop(); Live.close(); } catch (e) { }
  },
  signOut() { this.endSession(this.session); this.forgetConnections(); this.session = null; this.user = null; this.saveSession(); if ((Store.data.premium || {}).provider === 'owner') { delete Store.data.premium; Store.save(); } toast(T('Signed out')); if (this.required()) Gate.show(); else App.go('settings'); },
  /* Sync without losing anything: the app keeps a copy of what it last agreed with the server (the "base").
     Changes made on this device since then and changes made on the other device are merged field by field
     (see Sync.merge), then written back with a check that nobody wrote in between. */
  async sync(reason) {
    if (!this.user) return;
    if (this._syncing) { this._again = true; return this._syncing; }
    this._syncing = (async () => {
      const uid = this.user.id, BK = 'syncBase:' + uid;
      try {
        await this.ensureFresh();
        for (let attempt = 0; attempt < 4; attempt++) {
          const head = await this.api(`/rest/v1/progress?select=updated_at&user_id=eq.${uid}`);
          const remoteAt = head && head[0] ? head[0].updated_at : null;
          const base = await IDB.get(BK);
          const mine = !Store.data.meta.uid || Store.data.meta.uid === uid; // data left by another account is not mixed in
          let merged = mine ? Store.data : null, remote = null;
          if (remoteAt && !(base && base.at === remoteAt && mine)) {
            const rows = await this.api(`/rest/v1/progress?select=data,updated_at&user_id=eq.${uid}`);
            remote = rows && rows[0] ? rows[0].data : null;
            if (remote) merged = mine ? Sync.merge(base && base.at ? base.data : null, Store.data, remote) : remote;
          }
          if (!merged) { merged = Store.defaults(); }
          merged.meta = { ...(merged.meta || {}), uid };
          const fromOther = remote && !Sync.same(merged, Store.data);
          if (fromOther) this.apply(merged);
          const dirty = !remoteAt || !base || !Sync.same(merged, base.data) || base.at !== remoteAt;
          let at = remoteAt;
          if (dirty && !(remoteAt && remote && Sync.same(merged, remote))) {
            const body = { user_id: uid, data: Store.data, updated_at: new Date().toISOString() };
            const res = remoteAt
              ? await this.api(`/rest/v1/progress?user_id=eq.${uid}&updated_at=eq.${encodeURIComponent(remoteAt)}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body })
              : await this.api('/rest/v1/progress', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body });
            if (!res || !res.length) continue; // the other device wrote first: merge again
            at = res[0].updated_at;
          }
          await IDB.set(BK, { at, data: JSON.parse(JSON.stringify(Store.data)) });
          this.lastSync = Date.now(); this.syncError = null;
          if (fromOther && reason !== 'hide') { toast(T('Progress from your other device is here ☁')); this.refreshPage(); }
          break;
        }
      } catch (e) { this.syncError = e.message; console.warn('sync failed', e); }
      finally { this._syncing = null; if (this._again) { this._again = false; setTimeout(() => this.sync('again'), 500); } }
    })();
    return this._syncing;
  },
  apply(d) { this._applying = true; Store.data = d; Store.normalise(); Store.save(true); setTimeout(() => { this._applying = false; }, 600); if (window.Tactics) Tactics.byId = Tactics.byId; if (window.Shell) Shell.update(); },
  // redraw the page with the merged data, but never in the middle of a puzzle, game or lesson
  refreshPage() {
    const busy = ['tactics', 'play', 'variants', 'calc', 'rush', 'vision', 'guess', 'online', 'drills'].includes(App.page) || (App.page === 'lessons' && $('#lBoard')) || (App.page === 'openings' && Openings.view === 'train');
    if (!busy && App.page) App.go(App.page);
  },
  push() { return this.sync('manual'); },
  pull() { return this.sync('manual'); },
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
  // a coach code belongs to the first coach who uses it; only that coach can read reports sent to it
  newCoachCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(8)); return 'C-' + [...b].map(x => A[x % A.length]).join(''); },
  async claimCode(code) {
    if (!code || code.length < 6) { toast(T('A coach code needs at least 6 characters.')); return false; }
    try { await this.api('/rest/v1/coach_codes', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: { code } }); } catch (e) { }
    try { const mine = await this.api(`/rest/v1/coach_codes?select=code&code=eq.${encodeURIComponent(code)}`); if (mine && mine.length) return true; } catch (e) { }
    toast(T('That coach code is already used by another coach. Pick a different one.')); return false;
  },
  async fetchReports(code) { if (!(await this.claimCode(code))) return []; try { return (await this.api(`/rest/v1/reports?select=report&coach_code=eq.${encodeURIComponent(code)}`)).map(r => r.report); } catch (e) { toast(e.message); return []; } },
  async publishAssignment(code, a) { if (!(await this.claimCode(code))) return; try { await this.api('/rest/v1/assignments', { method: 'POST', body: { id: a.id, coach_code: code, data: a } }); toast(T('Homework published ✓')); } catch (e) { toast(e.message); } },
  async fetchAssignments(code) { try { return (await this.api(`/rest/v1/assignments?select=data&coach_code=eq.${encodeURIComponent(code)}`)).map(r => r.data); } catch (e) { toast(e.message); return []; } },
  settingsCard() {
    const s = Store.data.settings, c = this.cfg();
    return h('div', { class: 'card' }, h('h3', {}, '☁ ' + T('Cloud sync & accounts')),
      h('p', { class: 'small muted' }, window.CLOUD_CONFIG && window.CLOUD_CONFIG.url ? T('Free account: sync your progress between phone and computer, appear on global leaderboards, share reports with a coach, and get Premium.') : T('Optional. Sign in to sync your progress between phone and computer, appear on global leaderboards, and share reports with a coach. Needs a free Supabase project: see CLOUD.md.')),
      this.user ? h('div', {}, h('p', {}, '✓ ' + T('Signed in as') + ' ', h('b', {}, this.user.email)),
        h('p', { class: 'small muted' }, this.syncError ? '⚠ ' + T('Last sync failed') + ': ' + this.syncError : this.lastSync ? T('Synced') + ' ' + new Date(this.lastSync).toLocaleTimeString() + '. ' + T('Use the same email on your phone and computer: progress from both is combined.') : ''),
        h('div', { class: 'row gap' }, h('button', { class: 'btn', onclick: async () => { await this.sync('manual'); toast(this.syncError ? T('Sync failed') + ': ' + this.syncError : T('Synced ✓')); if (App.page === 'settings') App.go('settings'); } }, T('Sync now')), h('button', { class: 'btn', onclick: () => this.signOut() }, T('Sign out'))),
        h('details', { class: 'small', style: 'margin-top:10px' }, h('summary', {}, T('Delete my account')),
          h('p', { class: 'small muted' }, T('Deletes your account and everything stored with it on our server. This cannot be undone.')),
          h('button', { class: 'btn danger', onclick: () => this.deleteAccount() }, T('Delete my account'))))
        : h('div', {},
          window.CLOUD_CONFIG && window.CLOUD_CONFIG.url ? '' : h('div', { class: 'form' },
            h('label', {}, 'Supabase URL ', h('input', { value: s.cloudUrl || '', placeholder: 'https://xxxx.supabase.co', onchange: e => { s.cloudUrl = e.target.value.trim(); Store.save(); } })),
            h('label', {}, 'Supabase anon key ', h('input', { value: s.cloudKey || '', placeholder: 'eyJhbGciOi…', onchange: e => { s.cloudKey = e.target.value.trim(); Store.save(); } }))),
          h('div', { class: 'row gap wrap' }, h('input', { id: 'clEmail', type: 'email', placeholder: T('your email') }),
            h('button', { class: 'btn primary', onclick: () => { if (!this.configured()) return toast(T('Enter the Supabase URL and key first')); this.sendLink($('#clEmail').value.trim()).catch(e => toast(e.message)); } }, T('Email me a sign-in link'))),
          h('details', { class: 'small', style: 'margin-top:8px' }, h('summary', {}, T('Have a password? Sign in with it')),
            h('div', { class: 'row gap wrap', style: 'margin-top:6px' }, h('input', { id: 'clEmail2', type: 'email', placeholder: T('your email'), autocomplete: 'username' }), h('input', { id: 'clPass', type: 'password', placeholder: T('password'), autocomplete: 'current-password' }),
              h('button', { class: 'btn', onclick: () => this.signInPassword($('#clEmail2').value.trim(), $('#clPass').value).catch(e => toast(/400/.test(e.message) ? T('Wrong email or password') : e.message)) }, T('Sign in'))))));
  }
};
window.Cloud = Cloud;

/* Sign-in screen: when an account is required, nothing else opens until the user signs in.
   A guest may try a few puzzles first. Once signed in, the saved session keeps the app working offline. */
const Gate = {
  guest: false, tries: 0, GUEST_PUZZLES: 3,
  needed(page) { return Cloud.required() && !Cloud.session && !(this.guest && page === 'tactics'); },
  hide() { const g = $('#gate'); if (g) g.remove(); document.body.classList.remove('gated'); },
  show(msg) {
    this.hide(); document.body.classList.add('gated');
    let email = '';
    const status = h('p', { class: 'small gate-msg', role: 'status' }, msg ? T(msg) : '');
    const busy = (btn, on, label) => { btn.disabled = on; if (label) btn.textContent = label; };
    const fail = (e, sending) => { status.className = 'small gate-msg bad'; const m = e.message || ''; status.textContent = /429/.test(m) ? T('Too many tries. Wait a minute and try again.') : sending ? (/^\d{3} /.test(m) ? T('Could not send the code. Check the email address and try again.') : /fetch|network/i.test(m) ? T('No internet connection. Connect and try again.') : m) : /^40[0-3] /.test(m) ? T('That code is wrong or has expired. Check it, or send a new one.') : /fetch|network/i.test(m) ? T('No internet connection. Connect and try again.') : m; };
    const emailIn = h('input', { type: 'email', id: 'gEmail', placeholder: T('your email'), autocomplete: 'email', inputmode: 'email' });
    const codeIn = h('input', { id: 'gCode', placeholder: '123456', autocomplete: 'one-time-code', inputmode: 'numeric', maxlength: '10' });
    const sendBtn = h('button', { class: 'btn primary wide', onclick: async () => {
      email = emailIn.value.trim(); busy(sendBtn, true, T('Sending…'));
      try { await Cloud.sendCode(email); step1.hidden = true; step2.hidden = false; status.className = 'small gate-msg'; status.textContent = T('We sent a code to') + ' ' + email + '. ' + T('Type it below, or tap the link in the email on this device.'); setTimeout(() => codeIn.focus(), 50); }
      catch (e) { fail(e, true); } finally { busy(sendBtn, false, T('Email me a sign-in code')); }
    } }, T('Email me a sign-in code'));
    const verifyBtn = h('button', { class: 'btn primary wide', onclick: async () => {
      if (!codeIn.value.trim()) return codeIn.focus();
      busy(verifyBtn, true, T('Checking…'));
      try { await Cloud.verifyCode(email, codeIn.value); } catch (e) { fail(e); busy(verifyBtn, false, T('Sign in')); }
    } }, T('Sign in'));
    emailIn.addEventListener('keydown', e => { if (e.key === 'Enter') sendBtn.click(); });
    codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') verifyBtn.click(); });
    const step1 = h('div', { class: 'gate-step' }, emailIn, sendBtn);
    const step2 = h('div', { class: 'gate-step', hidden: true }, codeIn, verifyBtn,
      h('button', { class: 'link small', onclick: () => { step2.hidden = true; step1.hidden = false; status.textContent = ''; } }, T('Use a different email')));
    const passBox = h('details', { class: 'small gate-pass' }, h('summary', {}, T('Sign in with a password')),
      h('div', { class: 'gate-step' }, h('input', { type: 'email', id: 'gEmail2', placeholder: T('your email'), autocomplete: 'username' }),
        h('input', { type: 'password', id: 'gPass', placeholder: T('password'), autocomplete: 'current-password' }),
        h('button', { class: 'btn wide', onclick: () => Cloud.signInPassword($('#gEmail2').value.trim(), $('#gPass').value).catch(e => fail(/400/.test(e.message) ? new Error(T('Wrong email or password')) : e)) }, T('Sign in'))));
    // accounts are for ages 13 and up (COPPA): ask once, remember on this device
    let ageOk = (() => { try { return localStorage.getItem('chessAscent.age13') === '1'; } catch (e) { return false; } })();
    const ageBox = h('label', { class: 'small gate-age' }, h('input', { type: 'checkbox', id: 'gAge', checked: ageOk, onchange: e => { ageOk = e.target.checked; try { localStorage.setItem('chessAscent.age13', ageOk ? '1' : '0'); } catch (er) { } if (ageOk) status.textContent = ''; } }), ' ' + T('I am 13 or older'));
    const guestLeft = this.GUEST_PUZZLES - this.tries;
    document.body.append(h('div', { id: 'gate', class: 'gate', role: 'dialog', 'aria-modal': 'true', 'aria-label': T('Sign in') },
      h('div', { class: 'gate-card card' },
        h('img', { src: 'img/icons/icon-192.png', alt: '', class: 'gate-logo', width: 64, height: 64 }),
        h('h1', {}, (window.BRAND && BRAND.name) || 'ChessLearner'),
        h('p', { class: 'muted' }, T('Sign in to start training. Your plan, streak and progress are saved to your account and follow you to every device.')),
        ageBox,
        Cloud.googleEnabled() ? h('button', { class: 'btn wide gate-google', onclick: () => Cloud.google() }, h('b', { 'aria-hidden': 'true' }, 'G'), ' ' + T('Continue with Google')) : '',
        Cloud.googleEnabled() ? h('div', { class: 'gate-or small muted' }, T('or')) : '',
        step1, step2, status, passBox,
        guestLeft > 0 ? h('button', { class: 'link small gate-guest', onclick: () => { this.guest = true; this.hide(); Tactics.mode = 'rated'; App.go('tactics'); } }, T('Not now: try a few puzzles first')) : '',
        h('p', { class: 'small muted gate-legal', html: `${T('By continuing you agree to the')} <a href="legal/terms.html" target="_blank">${T('Terms')}</a> ${T('and')} <a href="legal/privacy.html" target="_blank">${T('Privacy policy')}</a>.` }))));
    // no account (Google, email code or password) until the age box is ticked; guest puzzles and links still work
    $('#gate .gate-card').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || ageOk || b.classList.contains('gate-guest') || b.classList.contains('link')) return;
      e.preventDefault(); e.stopImmediatePropagation(); status.textContent = T('Please confirm you are 13 or older to create an account.'); $('#gAge').focus();
    }, true);
    emailIn.addEventListener('keydown', e => { if (e.key === 'Enter' && !ageOk) { e.stopImmediatePropagation(); status.textContent = T('Please confirm you are 13 or older to create an account.'); } }, true);
    setTimeout(() => (Cloud.googleEnabled() ? null : emailIn.focus()), 80);
  },
  // called for every puzzle a guest opens
  guestPuzzle() { if (!this.guest || Cloud.session) return; if (++this.tries > this.GUEST_PUZZLES) { this.guest = false; this.show('Nice! Create a free account to keep going. It takes ten seconds.'); } }
};
window.Gate = Gate;
