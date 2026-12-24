/* Play online: against other ChessLearner players (Supabase: quick match, invite links, server clocks,
   any variant; friendly games, no ratings) and on Lichess (your Lichess account through the Board API: seeks, challenges, Lichess ratings).
   Server side: supabase/sql/online.sql. */
'use strict';

/* a minimal Supabase Realtime client (Phoenix channels over a WebSocket): row updates for one game */
const Live = {
  ws: null, ref: 0, joined: {}, handlers: {}, hb: null,
  url() { const c = Cloud.cfg(); return c.url.replace(/^http/, 'ws') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(c.key) + '&vsn=1.0.0'; },
  send(msg) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ ...msg, ref: String(++this.ref) })); },
  open() {
    if (this.ws && this.ws.readyState <= 1) return;
    try { this.ws = new WebSocket(this.url()); } catch (e) { this.ws = null; return; }
    this.ws.onopen = () => { for (const t of Object.keys(this.handlers)) this._join(t); clearInterval(this.hb); this.hb = setInterval(() => this.send({ topic: 'phoenix', event: 'heartbeat', payload: {} }), 25000); };
    this.ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok' && m.topic) this.joined[m.topic] = true;
      if (m.event === 'postgres_changes' && m.payload && m.payload.data) { const f = this.handlers[m.topic]; if (f) f(m.payload.data.record); }
    };
    this.ws.onclose = () => { this.joined = {}; clearInterval(this.hb); if (Object.keys(this.handlers).length) setTimeout(() => this.open(), 3000); };
  },
  _join(topic) {
    const id = topic.split(':og-')[1];
    this.send({ topic, event: 'phx_join', join_ref: String(this.ref + 1), payload: { config: { broadcast: { self: false }, presence: { key: '' }, postgres_changes: [{ event: 'UPDATE', schema: 'public', table: 'online_games', filter: 'id=eq.' + id }] }, access_token: Cloud.session && Cloud.session.access_token } });
  },
  watch(id, f) { const topic = 'realtime:og-' + id; this.handlers[topic] = f; this.open(); if (this.ws && this.ws.readyState === 1) this._join(topic); },
  unwatch(id) { const topic = 'realtime:og-' + id; if (this.handlers[topic]) { delete this.handlers[topic]; this.send({ topic, event: 'phx_leave', payload: {} }); delete this.joined[topic]; } },
  live(id) { return !!this.joined['realtime:og-' + id]; },
  close() { this.handlers = {}; this.joined = {}; clearInterval(this.hb); if (this.ws) { try { this.ws.close(); } catch (e) { } this.ws = null; } }
};


/* the end of an online game: a clear result on the board, a step-through bar, and the review read aloud */
const GameEnd = {
  // a big result card over the board; a tap hides it
  show(boardEl, title, reason, cls) {
    if (!boardEl) return;
    const old = boardEl.querySelector('.gameover'); if (old) old.remove();
    const ov = h('div', { class: 'gameover ' + (cls || ''), role: 'status', onclick: () => ov.remove() },
      h('div', { class: 'go-t' }, title), reason ? h('div', { class: 'go-r' }, reason) : '', h('div', { class: 'go-h' }, T('Tap to see the board')));
    if (cls === 'win') for (let i = 0; i < 28; i++) ov.append(h('i', { class: 'conf', style: `left:${Math.random() * 100}%;animation-delay:${(Math.random() * .6).toFixed(2)}s;background:hsl(${Math.floor(Math.random() * 360)},85%,60%);transform:rotate(${Math.floor(Math.random() * 360)}deg)` }));
    boardEl.append(ov);
    Sound.play('end'); try { navigator.vibrate && navigator.vibrate([120, 60, 160]); } catch (e) { }
  },
  // ⏮ ◀ ▶ ⏭ under the board: walk through a finished game (show(k) puts the position after k moves on the board)
  nav(n, show) {
    let k = n;
    const go = x => { k = Math.max(0, Math.min(n, x)); show(k); };
    return h('div', { class: 'ctrlbar' },
      h('button', { class: 'btn', 'aria-label': T('Start'), onclick: () => go(0) }, '⏮'),
      h('button', { class: 'btn', 'aria-label': T('Back'), onclick: () => go(k - 1) }, '◀'),
      h('button', { class: 'btn', 'aria-label': T('Forward'), onclick: () => go(k + 1) }, '▶'),
      h('button', { class: 'btn', 'aria-label': T('End'), onclick: () => go(n) }, '⏭'));
  },
  // analyse the game with Stockfish and open the spoken review
  async review(g, statusEl) {
    if (Review.running) return toast(T('An analysis is already running.'));
    const say = t => { if (statusEl) statusEl.innerHTML = `<p class="muted">${esc(t)}</p>`; };
    say(T('Analysing your game…'));
    try {
      Review.running = true;
      await Review.analyse(g, (k, n) => say(`${T('Analysing your game…')} ${k}/${n}`));
      const D = Store.data.games; if (D.engineQueue) D.engineQueue = D.engineQueue.filter(x => x.id !== g.id);   // already done: not again in the background
    } catch (e) { toast(T('Could not analyse the game.')); return; }
    finally { Review.running = false; }
    App.go('review', { id: g.id, listen: true });
  },
  pgn(sans, tags) {
    const head = Object.entries(tags).map(([k, v]) => `[${k} "${String(v).replace(/"/g, '')}"]`).join('\n');
    return head + '\n\n' + sans.map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m).join(' ') + ' ' + (tags.Result || '*');
  }
};
/* Lichess: OAuth (PKCE, no app registration needed) and the Board API */
const Lichess = {
  HOST: 'https://lichess.org', CLIENT: 'chesslearner',
  VAR: { standard: 'standard', chess960: 'chess960', crazyhouse: 'crazyhouse', antichess: 'antichess', atomic: 'atomic', horde: 'horde', kingofthehill: 'kingOfTheHill', racingkings: 'racingKings', threecheck: 'threeCheck' },
  token() { try { return localStorage.getItem('lichess.token'); } catch (e) { return null; } },
  redirect() { return location.origin + location.pathname; },
  b64url(buf) { return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  async connect() {
    const verifier = this.b64url(crypto.getRandomValues(new Uint8Array(32))), state = this.b64url(crypto.getRandomValues(new Uint8Array(12)));
    const challenge = this.b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    localStorage.setItem('lichess.pkce', JSON.stringify({ verifier, state }));
    const q = new URLSearchParams({ response_type: 'code', client_id: this.CLIENT, redirect_uri: this.redirect(), code_challenge_method: 'S256', code_challenge: challenge, scope: 'board:play challenge:read challenge:write', state });
    location.href = this.HOST + '/oauth?' + q;
  },
  // called once at start-up: finish the sign-in when Lichess sends the user back with ?code=…&state=…
  async finish() {
    const q = new URLSearchParams(location.search), code = q.get('code'), state = q.get('state');
    let p = null; try { p = JSON.parse(localStorage.getItem('lichess.pkce')); } catch (e) { }
    if (!code || !p || state !== p.state) { if (q.get('error') && p) { localStorage.removeItem('lichess.pkce'); history.replaceState(null, '', location.pathname + '#online'); setTimeout(() => toast(T('Lichess sign-in cancelled.')), 800); } return false; }
    localStorage.removeItem('lichess.pkce');
    history.replaceState(null, '', location.pathname + '#online');
    try {
      const r = await fetch(this.HOST + '/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: p.verifier, redirect_uri: this.redirect(), client_id: this.CLIENT }) });
      const j = await r.json(); if (!j.access_token) throw new Error(j.error_description || j.error || r.status);
      localStorage.setItem('lichess.token', j.access_token);
      Online.tab = 'lichess'; setTimeout(() => toast(T('Lichess account connected.')), 800);
      return true;
    } catch (e) { setTimeout(() => toast(T('Could not connect Lichess: ') + e.message, 6000), 800); return false; }
  },
  async disconnect() {
    const t = this.token(); localStorage.removeItem('lichess.token'); this.account = null; this.stopEvents();
    if (t) fetch(this.HOST + '/api/token', { method: 'DELETE', headers: { Authorization: 'Bearer ' + t } }).catch(() => { });
  },
  async api(path, opts = {}) {
    const r = await fetch(this.HOST + path, { ...opts, headers: { Authorization: 'Bearer ' + this.token(), ...(opts.form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(opts.headers || {}) }, body: opts.form ? new URLSearchParams(opts.form) : opts.body });
    if (r.status === 401) { localStorage.removeItem('lichess.token'); throw new Error(T('Your Lichess connection expired. Connect again.')); }
    if (!r.ok) { let m = r.status + ''; try { const j = await r.json(); m = j.error || JSON.stringify(j); } catch (e) { } throw new Error(m); }
    return r.headers.get('content-type') && r.headers.get('content-type').includes('json') ? r.json() : r.text();
  },
  // read a newline-delimited JSON stream until it ends or is aborted
  async stream(path, onLine, ctrl, opts = {}) {
    const r = await fetch(this.HOST + path, { method: opts.method || 'GET', signal: ctrl.signal, headers: { Authorization: 'Bearer ' + this.token(), ...(opts.form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }, body: opts.form ? new URLSearchParams(opts.form) : undefined });
    if (!r.ok) { let m = r.status + ''; try { const j = await r.json(); m = j.error || JSON.stringify(j); } catch (e) { } throw new Error(m); }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (; ;) {
      const { done, value } = await rd.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line) { try { onLine(JSON.parse(line)); } catch (e) { console.warn('lichess line', e); } } }
    }
  },
  events: null, challenges: [],
  startEvents() {
    if (this.events || !this.token()) return;
    this.events = new AbortController();
    this.stream('/api/stream/event', ev => {
      if (ev.type === 'gameStart') { Online.seeking = null; if (Online.seekCtrl) { Online.seekCtrl.abort(); Online.seekCtrl = null; } Online.openLichess(ev.game.gameId || ev.game.id); }
      else if (ev.type === 'challenge') { const c = ev.challenge; if (c.destUser && this.account && c.destUser.id === this.account.id) { this.challenges = this.challenges.filter(x => x.id !== c.id).concat(c); if (App.page === 'online') Online.refreshLobby(); toast('♞ ' + (c.challenger ? c.challenger.name : '') + ' ' + T('challenges you on Lichess'), 5000); } }
      else if (ev.type === 'challengeCanceled' || ev.type === 'challengeDeclined') { this.challenges = this.challenges.filter(x => x.id !== ev.challenge.id); if (ev.type === 'challengeDeclined' && Online.outChallenge === ev.challenge.id) { Online.outChallenge = null; toast(T('Your challenge was declined.')); } if (App.page === 'online') Online.refreshLobby(); }
    }, this.events).catch(e => { if (e.name !== 'AbortError') console.warn('lichess events', e); }).finally(() => { this.events = null; });
  },
  stopEvents() { if (this.events) { this.events.abort(); this.events = null; } }
};

const Online = {
  tab: 'cl', variant: 'standard', tc: '5+3', rated: true, ltc: '10+5', lvariant: 'standard', game: null, view: 'lobby',
  TCS: ['1+0', '3+0', '3+2', '5+0', '5+3', '10+0', '10+5', '15+10', '30+0'],
  LTCS_SEEK: ['10+0', '10+5', '15+10', '30+0', '30+20'], LTCS_CHAL: ['3+2', '5+0', '5+3', '10+0', '10+5', '15+10', '30+0'],
  // the name other players see: the profile name, or "Player" and a number. Never any part of the email address.
  name() {
    const n = String(Store.data.profile.name || '').trim();
    if (n && !n.includes('@')) return n.slice(0, 40);
    let x = 7; for (const c of (Cloud.user && Cloud.user.id) || '') x = (x * 31 + c.charCodeAt(0)) % 9000;
    return 'Player ' + (1000 + x);
  },
  rpc(fn, body) { return Cloud.ensureFresh().then(() => Cloud.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} })); },
  inviteLink(id) { return location.origin + location.pathname + '#online&join=' + id; },
  render(root, args = {}) {
    if (args.variant && VChess.VARIANTS[args.variant]) { this.variant = args.variant; if (Lichess.VAR[args.variant]) this.lvariant = args.variant; }
    if (args.tab) this.tab = args.tab;
    const join = this.pendingJoin(); if (join) { this.joinInvite(join); }
    if (this.view === 'game' && this.game) return this.renderGame(root);
    if (this.view === 'lgame' && this.lg) return this.renderLichessGame(root);
    root.append(h('div', { class: 'card' },
      h('h2', {}, T('Play online')),
      h('div', { class: 'seg' },
        h('button', { class: this.tab === 'cl' ? 'on' : '', onclick: () => { this.tab = 'cl'; App.go('online'); } }, T('ChessLearner players')),
        h('button', { class: this.tab === 'lichess' ? 'on' : '', onclick: () => { this.tab = 'lichess'; App.go('online'); } }, 'Lichess')),
      h('div', { id: 'olBody' })));
    this.refreshLobby();
  },
  refreshLobby() { const b = $('#olBody'); if (!b) return; b.replaceChildren(this.tab === 'lichess' ? this.lichessLobby() : this.clLobby()); },
  pendingJoin() {
    const m = location.hash.match(/[#&]join=([0-9a-f-]{36})/); if (m) { localStorage.setItem('online.join', m[1]); }
    return Cloud.user ? localStorage.getItem('online.join') : null;
  },
  async joinInvite(id) {
    localStorage.removeItem('online.join');
    try { const g = await this.rpc('og_join', { p_id: id, p_name: this.name() }); this.openGame(g); }
    catch (e) { toast(T('Could not join the game: ') + e.message, 6000); }
  },
  /* ---------- ChessLearner lobby ---------- */
  clLobby() {
    if (Cloud.configured() && Cloud.session && !Cloud.user) { clearTimeout(this._wait); this._wait = setTimeout(() => this.refreshLobby(), 700); return h('p', { class: 'muted' }, T('Loading…')); } // still signing in
    if (!Cloud.configured() || !Cloud.user) return h('p', {}, T('Sign in (Settings → Cloud sync) to play other ChessLearner players.'));
    const seg = (val, opts, set) => h('div', { class: 'seg' }, ...opts.map(([k, l]) => h('button', { class: val === k ? 'on' : '', onclick: () => { set(k); this.refreshLobby(); } }, l)));
    const box = h('div', {},
      h('div', { class: 'small muted' }, T('Variant')),
      h('select', { onchange: e => { this.variant = e.target.value; } }, ...Object.entries(VChess.VARIANTS).filter(([, v]) => !v.local).map(([k, v]) => h('option', { value: k, selected: k === this.variant }, T(v.name)))),
      h('div', { class: 'small muted', style: 'margin-top:10px' }, T('Time (minutes + seconds per move)')),
      seg(this.tc, this.TCS.map(t => [t, t]), k => this.tc = k),
      h('p', { class: 'small muted' }, T('Friendly games: no rating is won or lost.')),
      this.seeking ? h('div', { class: 'note' }, h('p', {}, '⏳ ' + T('Looking for an opponent…') + ` (${T(VChess.VARIANTS[this.seeking.variant].name)}, ${this.seeking.tc})`), h('button', { class: 'btn', onclick: () => this.cancelSeek() }, T('Cancel')))
        : h('div', { class: 'row gap wrap', style: 'margin-top:10px' },
          h('button', { class: 'btn primary', onclick: () => this.quick() }, T('Quick match')),
          h('button', { class: 'btn', onclick: () => this.invite() }, T('Invite a friend (link)'))),
      h('h3', { style: 'margin-top:18px' }, T('Your games')), h('div', { id: 'olMine', class: 'small muted' }, T('Loading…')), h('div', { id: 'olBlocks' }));
    this.loadMine(); this.loadBlocks();
    return box;
  },
  async loadMine() {
    let list = [];
    try { list = await this.rpc('og_mine'); } catch (e) { const el = $('#olMine'); if (el) el.textContent = /og_mine|404|PGRST/.test(e.message) ? T('Online play is not set up on the server yet (run supabase/sql/online.sql).') : e.message; return; }
    const el = $('#olMine'); if (!el) return;
    const me = Cloud.user.id;
    el.replaceChildren(list.length ? h('div', { class: 'olist' }, ...list.map(g => {
      const opp = g.white === me ? g.black_name : g.white_name;
      const label = `${T(VChess.VARIANTS[g.variant] ? VChess.VARIANTS[g.variant].name : g.variant)} · ${g.clock_initial / 60}+${g.clock_increment}`;
      return h('div', { class: 'row gap wrap', style: 'align-items:center;margin:4px 0' },
        h('span', {}, g.status === 'invite' ? '✉️ ' + T('Invite') : g.status === 'waiting' ? '⏳' : g.status === 'active' ? '🟢 ' + T('vs') + ' ' + (opp || '?') : (g.result || '') + ' ' + T('vs') + ' ' + (opp || '?')),
        h('span', { class: 'muted' }, label),
        g.status === 'invite' ? h('button', { class: 'btn tiny', onclick: () => this.share(g.id) }, T('Copy link')) : '',
        g.status === 'invite' || g.status === 'waiting' ? h('button', { class: 'btn tiny', onclick: async () => { await this.rpc('og_cancel', { p_id: g.id }); this.loadMine(); } }, T('Cancel')) : '',
        g.status === 'active' || g.status === 'finished' ? h('button', { class: 'btn tiny', onclick: () => this.openGame(g) }, g.status === 'active' ? T('Play') : T('View')) : '');
    })) : T('No games yet.'));
  },
  clock() { const [m, s] = this.tc.split('+').map(Number); return { initial: Math.round(m * 60), inc: s }; },
  startFen(variant) { return variant === 'chess960' ? VChess.chess960Fen().fen : variant === 'elemental' ? VChess.elementalFen() : null; },
  async quick() {
    const { initial, inc } = this.clock();
    if (initial < 60) return toast(T('Choose at least 1 minute.'));
    this.seeking = { variant: this.variant, tc: this.tc }; this.refreshLobby();
    try {
      const g = await this.rpc('og_quick', { p_variant: this.variant, p_initial: initial, p_increment: inc, p_name: this.name(), p_fen: this.startFen(this.variant), p_rated: false });
      if (g.status === 'active') { this.seeking = null; return this.openGame(g); }
      this.seeking.id = g.id;
      // wait for someone to take the seek: live update, with polling as a fallback
      Live.watch(g.id, row => { if (row && row.status === 'active') this.seekFound(row.id); });
      const poll = async () => { if (!this.seeking || this.seeking.id !== g.id) return; try { const x = await this.rpc('og_get', { p_id: g.id }); if (x.status === 'active') return this.seekFound(g.id); if (x.status !== 'waiting') { this.seeking = null; this.refreshLobby(); return; } } catch (e) { } this.seekTimer = setTimeout(poll, 2500); };
      this.seekTimer = setTimeout(poll, 2500);
    } catch (e) { this.seeking = null; this.refreshLobby(); toast(e.message, 6000); }
  },
  async seekFound(id) { if (!this.seeking) return; this.seeking = null; clearTimeout(this.seekTimer); Live.unwatch(id); Sound.move(); const g = await this.rpc('og_get', { p_id: id }); this.openGame(g); },
  async cancelSeek() { const s = this.seeking; this.seeking = null; clearTimeout(this.seekTimer); if (s && s.id) { Live.unwatch(s.id); try { await this.rpc('og_cancel', { p_id: s.id }); } catch (e) { } } this.refreshLobby(); },
  async invite() {
    const { initial, inc } = this.clock();
    try {
      const g = await this.rpc('og_invite', { p_variant: this.variant, p_initial: initial, p_increment: inc, p_color: null, p_name: this.name(), p_fen: this.startFen(this.variant), p_rated: false });
      this.share(g.id); this.loadMine();
      // open the game as soon as the friend joins
      this.waitForFriend(g.id);
    } catch (e) { toast(e.message, 6000); }
  },
  // live update when the friend joins, with a check every few seconds in case the live connection is down (for an hour at most)
  waitForFriend(id) {
    const until = Date.now() + 3600000; let timer = null, done = false;
    const start = async () => { if (done || this.view === 'game') return; done = true; clearTimeout(timer); Live.unwatch(id); Sound.move(); this.openGame(await this.rpc('og_get', { p_id: id })); };
    Live.watch(id, row => { if (row && row.status === 'active') start().catch(() => { done = false; }); });
    const poll = async () => {
      if (done || Date.now() > until) return;
      if (this.view !== 'game' && !document.hidden) {
        try { const x = await this.rpc('og_get', { p_id: id }); if (x.status === 'active') return await start(); if (x.status !== 'invite') { done = true; Live.unwatch(id); return; } }
        catch (e) { done = false; if (/game not found/.test(e.message)) { done = true; Live.unwatch(id); return; } }
      }
      timer = setTimeout(poll, 4000);
    };
    timer = setTimeout(poll, 4000);
  },
  share(id) {
    const link = this.inviteLink(id), text = T('Play me at chess on ChessLearner:') + ' ' + link;
    if (navigator.share) navigator.share({ title: 'ChessLearner', text, url: link }).catch(() => { });
    else if (navigator.clipboard) { navigator.clipboard.writeText(link); toast(T('Link copied. Send it to your friend; the game starts when they open it.'), 5000); }
    else prompt(T('Send this link to your friend'), link);
  },
  /* ---------- a ChessLearner online game ---------- */
  openGame(g) {
    if (this.game && this.game.id !== g.id) Live.unwatch(this.game.id);
    this.game = g; this.view = 'game'; this.offset = g.server_now ? new Date(g.server_now).getTime() - Date.now() : 0;
    if (App.page === 'online') App.go('online'); else App.go('online');
  },
  myColor() { const me = Cloud.user && Cloud.user.id; return this.game.white === me ? 'w' : this.game.black === me ? 'b' : null; },
  renderGame(root) {
    const g = this.game, me = this.myColor(), v = VChess.VARIANTS[g.variant] || VChess.VARIANTS.standard;
    document.body.classList.add('focus');
    this.vg = new VChess(g.variant, g.initial_fen || null);
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'oTop' }), h('div', { id: 'oBoard' }), h('div', { id: 'oBottom' }), h('div', { id: 'oNav' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('h2', {}, (v.icon ? v.icon + ' ' : '') + T(v.name) + ` · ${g.clock_initial / 60}+${g.clock_increment}`),
          h('div', { id: 'oStatus' }), h('div', { class: 'mono small movelist', id: 'oMoves' }),
          h('details', { class: 'small' }, h('summary', {}, T('Rules')), h('ul', {}, ...v.rules.map(r => h('li', {}, T(r)))))),
        h('div', { class: 'row gap wrap', id: 'oBtns' }), h('div', { id: 'oSafe' }))));
    this.board = new VBoard($('#oBoard'), { game: this.vg, orientation: me || 'w', movable: me || 'none', viewer: v.fog ? (me || 'w') : null, onUserMove: mv => this.userMove(mv) });
    this.sync(g, true);
    Live.watch(g.id, row => { if (row && row.id === this.game.id) this.sync(row); });
    clearInterval(this.tick); this.tick = setInterval(() => this.drawClocks(), 200);
    clearTimeout(this.pollT); const poll = async () => { if (this.view !== 'game' || !this.game || App.page !== 'online') return; if (this.game.status === 'active' && (!Live.live(this.game.id) || Date.now() - (this.lastSync || 0) > 5000) && !this.sending) { const n = this.sent; try { const r = await this.rpc('og_get', { p_id: this.game.id }); if (!this.sending && n === this.sent && this.game) this.sync(r); } catch (e) { } } this.pollT = setTimeout(poll, Live.live(this.game.id) ? 4000 : 2000); }; this.pollT = setTimeout(poll, 2000);
  },
  // bring the board in line with the server's copy of the game
  sync(row, first) {
    if (!row || !this.board) return;
    if (row.server_now) this.offset = new Date(row.server_now).getTime() - Date.now();
    this.lastSync = Date.now();
    const prevStatus = this.game.status;
    this.game = { ...this.game, ...row };
    const want = (row.moves || '').split(' ').filter(Boolean), have = this.vg.history({ verbose: true }).map(m => m.uci);
    let same = have.length <= want.length && have.every((m, i) => m === want[i]);
    if (!same) { this.vg = new VChess(this.game.variant, this.game.initial_fen || null); this.board.setGame(this.vg); }
    const done = same ? have.length : 0;
    for (const u of want.slice(done)) { if (!this.board.play(u)) { console.warn('illegal move from server', u); toast(T('The opponent sent a move that is not legal here.'), 5000); break; } }
    if (!first && want.length > have.length && same) Sound.move();
    if (prevStatus === 'active' && this.game.status !== 'active') Sound.move();
    this.updGame();
  },
  async userMove(mv) {
    const g = this.game, me = this.myColor();
    if (!me || g.status !== 'active' || this.vg.turn() !== me || this.sending) return false;
    const ply = this.vg.history().length;
    if (this.vg.R.drunk && window.Variants) { const d = Variants.stumble(this.vg, mv); if (d.stumbled) { mv = d.mv; toast('🍺 ' + d.text, 3500); } }
    const m = this.board.play(mv); if (!m) return false;
    this.updGame();
    const st = this.vg.status();
    this.sending = true; this.sent = (this.sent || 0) + 1; // a check that started before this move must not undo it on the board
    try { const row = await this.rpc('og_move', { p_id: g.id, p_ply: ply, p_uci: m.uci, p_result: st.over ? st.result : null, p_reason: st.over ? st.reason : null }); this.sending = false; this.sync(row); }
    catch (e) { this.sending = false; toast(T('Move not sent: ') + e.message, 5000); try { this.sync(await this.rpc('og_get', { p_id: g.id })); } catch (x) { } }
    return true;
  },
  left(c) {
    const g = this.game; if (g.white_ms == null) return g.clock_initial * 1000;
    let ms = c === 'w' ? +g.white_ms : +g.black_ms;
    const toMove = g.ply % 2 === 0 ? 'w' : 'b';
    if (g.status === 'active' && c === toMove && g.ply >= 2 && g.last_move_at) ms -= (Date.now() + this.offset) - new Date(g.last_move_at).getTime();
    return Math.max(0, ms);
  },
  fmt(ms) { const s = Math.ceil(ms / 1000), m = Math.floor(s / 60); return m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0') : m + ':' + String(s % 60).padStart(2, '0') + (ms < 10000 ? '.' + Math.floor(ms % 1000 / 100) : ''); },
  drawClocks() {
    if (App.page !== 'online' || this.view !== 'game' || !this.game) { clearInterval(this.tick); return; }
    for (const c of ['w', 'b']) { const el = $('#oClk' + c); if (el) { const ms = this.left(c); el.textContent = this.fmt(ms); el.classList.toggle('low', ms < 20000); } }
    // the opponent's flag fell: ask the server to end the game
    const g = this.game, toMove = g.ply % 2 === 0 ? 'w' : 'b';
    if (g.status === 'active' && this.left(toMove) <= 0 && !this.flagAsked) { this.flagAsked = true; this.rpc('og_get', { p_id: g.id }).then(r => { this.flagAsked = false; this.sync(r); }).catch(() => { this.flagAsked = false; }); }
  },
  updGame() {
    const g = this.game, me = this.myColor(), vg = this.vg;
    const bottomC = this.board.orientation, topC = bottomC === 'w' ? 'b' : 'w';
    const line = c => h('div', { class: 'vside' }, h('span', { class: 'tag ' + c }, (c === 'w' ? g.white_name : g.black_name) || '…'),
      h('span', { class: 'muted small' }, (g.rated && (c === 'w' ? g.white_rating : g.black_rating)) || ''),
      h('span', { class: 'oclk' + (g.status === 'active' && (g.ply % 2 === 0 ? 'w' : 'b') === c ? ' run' : ''), id: 'oClk' + c }, this.fmt(this.left(c))),
      vg.R.checks ? h('span', { class: 'pill' }, `${'✚'.repeat(vg.checksGiven[c])} ${T('checks')}`) : '',
      pocketBar(this.board, c, g.status === 'active' && c === me));
    $('#oTop').replaceChildren(line(topC)); $('#oBottom').replaceChildren(line(bottomC));
    const hist = vg.history();
    $('#oMoves').textContent = vg.R.fog && g.status === 'active' ? T('Moves are hidden in the fog until the game ends.') : hist.map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m).join(' ');
    let msg;
    if (g.status === 'finished' || g.status === 'aborted') {
      this.board.movable = 'none'; this.board.reveal = true; this.board.render();
      const won = me && g.result === (me === 'w' ? '1-0' : '0-1'), lost = me && g.result && g.result !== '1/2-1/2' && !won;
      const res = g.status === 'aborted' ? T('Game aborted') : g.result === '1/2-1/2' ? '½ ' + T('Draw') : !me ? (g.result === '1-0' ? T('White wins') : T('Black wins')) : won ? '🏆 ' + T('You won!') : T('You lost');
      msg = `<div class="result ${won ? 'win' : lost ? 'loss' : 'draw'}"><b>${esc(res)}</b>${g.reason ? '<span>' + esc(T(g.reason)) + '</span>' : ''}</div>`;
      if (this.endShown !== g.id) { this.endShown = g.id; GameEnd.show(this.board.el, res, g.reason ? T(g.reason) : '', won ? 'win' : lost ? 'loss' : 'draw'); }
    } else if (g.status === 'active') {
      const toMove = vg.turn();
      msg = `<p class="${toMove === me ? '' : 'muted'}">${toMove === me ? T('Your move') : T('Waiting for your opponent…')}${vg.inCheck() ? ' · ' + T('check!') : ''}</p>`;
      if (g.draw_offer && g.draw_offer !== me) msg += `<p class="note">${T('Your opponent offers a draw.')}</p>`;
      if (g.draw_offer === me) msg += `<p class="small muted">${T('Draw offered.')}</p>`;
      // the move that ended the game on this board, if the server did not record it yet (both apps judge it)
      const st = vg.status(); if (st.over) msg += `<p><b>${st.winner ? (st.winner === 'w' ? T('White wins') : T('Black wins')) : T('Draw')}</b> · ${esc(T(st.reason))}</p>`;
    } else msg = `<p class="muted">${T('Waiting for your friend to open the link…')}</p>`;
    $('#oStatus').innerHTML = msg;
    const B = $('#oBtns'); if (!B) return;
    const btn = (l, f, cls) => h('button', { class: 'btn' + (cls ? ' ' + cls : ''), onclick: f }, T(l));
    const active = g.status === 'active' && me;
    B.replaceChildren(...[
      active ? btn(g.ply < 2 ? 'Abort' : 'Resign', async () => { if (g.ply >= 2 && !confirm(T('Resign this game?'))) return; this.sync(await this.rpc('og_resign', { p_id: g.id })); }) : null,
      active && g.ply >= 2 ? btn(g.draw_offer && g.draw_offer !== me ? 'Accept draw' : 'Offer draw', async () => this.sync(await this.rpc('og_draw', { p_id: g.id })), g.draw_offer && g.draw_offer !== me ? 'primary' : '') : null,
      active && g.draw_offer && g.draw_offer !== me ? btn('Decline', async () => this.sync(await this.rpc('og_decline_draw', { p_id: g.id }))) : null,
      g.status === 'invite' ? btn('Copy invite link', () => this.share(g.id)) : null,
      btn('Flip board', () => { this.board.flip(); this.updGame(); }),
      !active ? btn('Back to lobby', () => this.leave()) : null,
      g.status === 'finished' && g.variant === 'standard' && me && hist.length >= 4 ? btn('🔊 Review with voice', () => GameEnd.review({ id: 'cl:' + g.id, pgn: GameEnd.pgn(hist, { White: g.white_name || 'White', Black: g.black_name || 'Black', Result: g.result || '*' }), color: me,
        opp: (me === 'w' ? g.black_name : g.white_name) || T('Opponent'), oppRating: g.rated ? (me === 'w' ? g.black_rating : g.white_rating) : null, rated: !!g.rated, result: g.result === '1/2-1/2' ? 'draw' : g.result === (me === 'w' ? '1-0' : '0-1') ? 'win' : 'loss', date: Date.now(), tc: `${g.clock_initial / 60}+${g.clock_increment}` }, $('#oStatus')), 'primary') : null,
      g.status === 'finished' ? btn('⚔ New game', () => { this.leave(); this.quick(); }) : null,
      g.status === 'finished' ? btn('Copy PGN', () => { navigator.clipboard && navigator.clipboard.writeText(vg.pgn({ White: g.white_name, Black: g.black_name, Result: g.result || '*' })); toast(T('PGN copied')); }) : null
    ].filter(Boolean));
    this.safety(g, me);
    const nav = $('#oNav');
    if (nav && (g.status === 'finished' || g.status === 'aborted') && !nav.childElementCount && !vg.R.fog) {
      const hv = vg.history({ verbose: true });
      nav.replaceChildren(GameEnd.nav(hv.length, k => {
        const t = new VChess(g.variant, g.initial_fen || null); for (let i = 0; i < k; i++) { try { t.move(hv[i].uci); } catch (e) { break; } }
        const lm = hv[k - 1]; this.board.lastMove = lm && lm.from !== '@' ? { from: lm.from, to: lm.to } : null;
        this.board.setGame(k === hv.length ? vg : t);
      }));
    }
  },
  // report or block the other player (drawn once per game)
  safety(g, me) {
    const box = $('#oSafe'); if (!box || box.childElementCount || !me || !(me === 'w' ? g.black : g.white)) return;
    const name = (me === 'w' ? g.black_name : g.white_name) || T('Opponent');
    const done = h('p', { class: 'small', role: 'status' });
    const send = (reason, label) => h('button', { class: 'btn tiny', onclick: async () => {
      try { await this.rpc('og_report', { p_id: g.id, p_reason: reason }); done.textContent = '✓ ' + T('Report sent. We will look at it. Thank you.'); } catch (e) { toast(T('Could not send: ') + e.message, 5000); }
    } }, T(label));
    box.append(h('details', { class: 'small', style: 'margin-top:12px' }, h('summary', {}, '⚑ ' + T('Report or block')),
      h('p', { class: 'muted' }, T('What is wrong with') + ' ' + name + '?'),
      h('div', { class: 'row gap wrap' }, send('name', 'Bad name'), send('cheating', 'Cheating'), send('behaviour', 'Bad behaviour'),
        h('button', { class: 'btn tiny danger', onclick: async () => {
          if (!confirm(T('Block this player? You will not be matched with each other again.'))) return;
          try { await this.rpc('og_block', { p_id: g.id }); done.textContent = '✓ ' + T('Blocked. You can undo this on the Play online page.'); } catch (e) { toast(T('Could not block: ') + e.message, 5000); }
        } }, T('Block'))), done));
  },
  async loadBlocks() {
    const draw = list => {
      const el = $('#olBlocks'); if (!el) return;
      el.replaceChildren(list && list.length ? h('details', { class: 'small', style: 'margin-top:12px' }, h('summary', {}, `${T('Blocked players')} (${list.length})`),
        ...list.map(b => h('div', { class: 'row gap', style: 'align-items:center;margin:4px 0' }, h('span', {}, b.name || T('Player')),
          h('button', { class: 'btn tiny', onclick: async () => { try { draw(await this.rpc('og_unblock', { p_user: b.id })); } catch (e) { toast(e.message, 5000); } } }, T('Unblock'))))) : '');
    };
    try { draw(await this.rpc('og_blocks')); } catch (e) { }
  },
  // signed out: forget the open game and any search
  stop() { clearInterval(this.tick); clearTimeout(this.pollT); clearTimeout(this.seekTimer); this.game = null; this.seeking = null; this.view = 'lobby'; },
  leave() { if (this.game) Live.unwatch(this.game.id); clearInterval(this.tick); clearTimeout(this.pollT); this.game = null; this.view = 'lobby'; App.go('online'); },

  /* ---------- Lichess ---------- */
  lichessLobby() {
    if (!Lichess.token()) return h('div', {},
      h('p', {}, T('Connect your Lichess account to play millions of players there, from inside ChessLearner. Games count for your Lichess rating.')),
      h('p', {}, h('button', { class: 'btn primary', onclick: () => Lichess.connect() }, T('Connect Lichess'))),
      h('p', { class: 'small muted' }, T('You sign in on lichess.org; ChessLearner never sees your password. You can disconnect any time.')));
    Lichess.startEvents();
    const box = h('div', {}, h('p', { id: 'liAcct', class: 'small muted' }, T('Loading your Lichess account…')));
    const seg = (val, opts, set) => h('div', { class: 'seg' }, ...opts.map(t => h('button', { class: val === t ? 'on' : '', onclick: () => { set(t); this.refreshLobby(); } }, t)));
    const varSel = h('select', { onchange: e => this.lvariant = e.target.value }, ...Object.keys(Lichess.VAR).map(k => h('option', { value: k, selected: k === this.lvariant }, T(VChess.VARIANTS[k].name))));
    box.append(
      h('h3', {}, T('Find an opponent')),
      h('div', { class: 'small muted' }, T('Variant')), varSel,
      h('div', { class: 'small muted', style: 'margin-top:8px' }, T('Time (Lichess allows rapid and classical for public seeks)')),
      seg(this.ltc, this.LTCS_SEEK, t => this.ltc = t),
      h('label', { class: 'small' }, h('input', { type: 'checkbox', checked: this.rated, onchange: e => this.rated = e.target.checked }), ' ' + T('Rated')),
      this.seeking && this.seeking.lichess ? h('div', { class: 'note' }, h('p', {}, '⏳ ' + T('Looking for an opponent on Lichess…')), h('button', { class: 'btn', onclick: () => { if (this.seekCtrl) this.seekCtrl.abort(); this.seekCtrl = null; this.seeking = null; this.refreshLobby(); } }, T('Cancel')))
        : h('p', {}, h('button', { class: 'btn primary', onclick: () => this.lichessSeek() }, T('Find opponent'))),
      h('h3', {}, T('Challenge a Lichess player')),
      h('div', { class: 'row gap wrap' }, h('input', { id: 'liUser', placeholder: T('Lichess username') }),
        h('select', { id: 'liChTc' }, ...this.LTCS_CHAL.map(t => h('option', { value: t, selected: t === '5+3' }, t))),
        h('button', { class: 'btn', onclick: () => this.lichessChallenge() }, T('Send challenge'))),
      Lichess.challenges.length ? h('div', {}, h('h3', {}, T('Challenges for you')), ...Lichess.challenges.map(c => h('div', { class: 'row gap wrap', style: 'align-items:center' },
        h('span', {}, `${c.challenger ? c.challenger.name + ' (' + (c.challenger.rating || '?') + ')' : '?'} · ${c.variant ? c.variant.name : ''} · ${c.timeControl && c.timeControl.show || ''}`),
        h('button', { class: 'btn tiny primary', onclick: () => Lichess.api(`/api/challenge/${c.id}/accept`, { method: 'POST' }).catch(e => toast(e.message)) }, T('Accept')),
        h('button', { class: 'btn tiny', onclick: () => { Lichess.api(`/api/challenge/${c.id}/decline`, { method: 'POST' }).catch(() => { }); Lichess.challenges = Lichess.challenges.filter(x => x !== c); this.refreshLobby(); } }, T('Decline'))))) : '',
      h('h3', {}, T('Your Lichess games in progress')), h('div', { id: 'liPlaying', class: 'small muted' }, T('Loading…')),
      h('p', { class: 'small muted' }, T('Fair play: Lichess forbids engine help during games, so ChessLearner switches its analysis off while you play there.')),
      h('p', {}, h('button', { class: 'btn tiny', onclick: async () => { await Lichess.disconnect(); this.refreshLobby(); } }, T('Disconnect Lichess'))));
    this.loadLichess();
    return box;
  },
  async loadLichess() {
    try {
      const a = Lichess.account || (Lichess.account = await Lichess.api('/api/account'));
      const el = $('#liAcct'); if (el) { const p = a.perfs || {}; el.textContent = `${T('Connected as')} ${a.username} · ${['blitz', 'rapid', 'classical'].filter(k => p[k]).map(k => k + ' ' + p[k].rating).join(' · ')}`; }
      const pl = await Lichess.api('/api/account/playing');
      const box = $('#liPlaying'); if (!box) return;
      const now = (pl.nowPlaying || []);
      box.replaceChildren(now.length ? h('div', {}, ...now.map(x => h('div', { class: 'row gap', style: 'align-items:center;margin:3px 0' }, h('span', {}, `${T('vs')} ${x.opponent ? x.opponent.username : '?'} · ${x.variant ? x.variant.name : ''}${x.isMyTurn ? ' · ' + T('your move') : ''}`), h('button', { class: 'btn tiny', onclick: () => this.openLichess(x.gameId) }, T('Play'))))) : T('None.'));
    } catch (e) { const el = $('#liAcct'); if (el) el.textContent = e.message; }
  },
  async lichessSeek() {
    const [m, s] = this.ltc.split('+').map(Number);
    Lichess.startEvents();
    this.seeking = { lichess: true }; this.refreshLobby();
    this.seekCtrl = new AbortController();
    try { await Lichess.stream('/api/board/seek', () => { }, this.seekCtrl, { method: 'POST', form: { rated: this.rated, time: m, increment: s, variant: Lichess.VAR[this.lvariant] } }); }
    catch (e) { if (e.name !== 'AbortError') toast(T('Lichess: ') + e.message, 6000); }
    if (this.seeking && this.seeking.lichess && this.view !== 'lgame') { this.seeking = null; this.refreshLobby(); }
  },
  async lichessChallenge() {
    const user = ($('#liUser').value || '').trim(); if (!/^[\w-]{2,30}$/.test(user)) return toast(T('Enter a Lichess username'));
    const [m, s] = $('#liChTc').value.split('+').map(Number);
    Lichess.startEvents();
    try { const r = await Lichess.api('/api/challenge/' + encodeURIComponent(user), { method: 'POST', form: { rated: this.rated, 'clock.limit': m * 60, 'clock.increment': s, variant: Lichess.VAR[this.lvariant], color: 'random' } }); this.outChallenge = r.id || (r.challenge && r.challenge.id); toast(T('Challenge sent. The game opens here when they accept.'), 5000); }
    catch (e) { toast(T('Lichess: ') + e.message, 6000); }
  },
  openLichess(id) {
    if (this.lg && this.lg.ctrl) this.lg.ctrl.abort();
    this.lg = { id, ctrl: new AbortController(), full: null, state: null };
    this.view = 'lgame'; App.go('online');
  },
  renderLichessGame(root) {
    const L = this.lg;
    document.body.classList.add('focus');
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'oTop' }), h('div', { id: 'oBoard' }), h('div', { id: 'oBottom' }), h('div', { id: 'oNav' })),
      h('div', { class: 'side' },
        h('div', { class: 'card' }, h('div', { id: 'oStatus' }, T('Connecting…')),
          h('div', { class: 'row gap wrap', id: 'oBtns', style: 'margin:10px 0' }),
          h('div', { class: 'mono small movelist', id: 'oMoves' }),
          h('p', { class: 'small' }, h('a', { href: `${Lichess.HOST}/${L.id}`, target: '_blank', rel: 'noopener' }, T('Open on lichess.org')))))));
    if (L.board) { $('#oBoard').replaceWith(L.board.el); this.lichessUpd(); }
    if (!L.started) {
      L.started = true;
      const fail = e => { if (e.name !== 'AbortError') { const s = $('#oStatus'); if (s) s.textContent = 'Lichess: ' + e.message; } };
      (Lichess.account ? Promise.resolve(Lichess.account) : Lichess.api('/api/account').then(a => Lichess.account = a))
        .then(() => Lichess.stream(`/api/board/game/stream/${L.id}`, ev => this.lichessEvent(ev), L.ctrl)).catch(fail);
    }
    clearInterval(this.ltick); this.ltick = setInterval(() => this.lichessClocks(), 200);
  },
  lichessEvent(ev) {
    const L = this.lg; if (!L) return;
    if (ev.type === 'gameFull') {
      L.full = ev; L.state = ev.state;
      const key = Object.keys(Lichess.VAR).find(k => Lichess.VAR[k] === (ev.variant && ev.variant.key)) || 'standard';
      L.variant = key; L.fen = ev.initialFen && ev.initialFen !== 'startpos' ? ev.initialFen : null;
      const myId = Lichess.account && Lichess.account.id;
      L.me = ev.white && ev.white.id === myId ? 'w' : ev.black && ev.black.id === myId ? 'b' : 'w';
      L.vg = new VChess(key, L.fen);
      if ($('#oBoard')) L.board = new VBoard($('#oBoard'), { game: L.vg, orientation: L.me, movable: L.me, viewer: null, onUserMove: mv => this.lichessMove(mv) });
      this.lichessApply(ev.state.moves);
    } else if (ev.type === 'gameState') { L.state = ev; this.lichessApply(ev.moves); }
    else if (ev.type === 'opponentGone') { L.gone = ev; this.lichessUpd(); }
    L.at = Date.now(); this.lichessUpd();
  },
  lichessApply(moves) {
    const L = this.lg; if (!L.board) return;
    const want = (moves || '').split(' ').filter(Boolean), have = L.vg.history({ verbose: true }).map(m => m.uci);
    if (!(have.length <= want.length && have.every((m, i) => m === want[i]))) { L.vg = new VChess(L.variant, L.fen); L.board.setGame(L.vg); }
    const start = L.vg.history().length;
    for (const u of want.slice(start)) if (!L.board.play(u)) { console.warn('lichess move', u); break; }
    if (want.length > start) Sound.move();
  },
  async lichessMove(mv) {
    const L = this.lg, st = L.state || {};
    if (st.status && st.status !== 'started' || L.vg.turn() !== L.me) return false;
    const m = L.board.play(mv); if (!m) return false;
    const uci = m.uci; // castling: e1g1 in standard chess, king onto rook in Chess960 (as Lichess expects)
    this.lichessUpd();
    try { await Lichess.api(`/api/board/game/${L.id}/move/${uci}`, { method: 'POST' }); }
    catch (e) { toast('Lichess: ' + e.message, 5000); L.board.undo(); this.lichessUpd(); }
    return true;
  },
  lichessClocks() {
    const L = this.lg; if (App.page !== 'online' || this.view !== 'lgame' || !L) { clearInterval(this.ltick); return; }
    if (!L.state || !L.vg) return;
    for (const c of ['w', 'b']) {
      const el = $('#oClk' + c); if (!el) continue;
      let ms = c === 'w' ? L.state.wtime : L.state.btime;
      if (L.state.status === 'started' && L.vg.turn() === c && L.vg.history().length >= 2) ms -= Date.now() - L.at;
      ms = Math.max(0, ms || 0); el.textContent = this.fmt(ms); el.classList.toggle('low', ms < 20000);
    }
  },
  lichessUpd() {
    const L = this.lg; if (!L || !L.full || !L.board || !$('#oTop')) return;
    const st = L.state || {}, F = L.full, bottomC = L.board.orientation, topC = bottomC === 'w' ? 'b' : 'w';
    const pl = c => { const p = c === 'w' ? F.white : F.black; return p ? (p.name || p.id || (p.aiLevel ? 'Stockfish ' + p.aiLevel : '?')) + (p.rating ? ' (' + p.rating + (p.provisional ? '?' : '') + ')' : '') : '?'; };
    const line = c => h('div', { class: 'vside' }, h('span', { class: 'tag ' + c }, pl(c)), h('span', { class: 'oclk' + (st.status === 'started' && L.vg.turn() === c ? ' run' : ''), id: 'oClk' + c }, ''), pocketBar(L.board, c, st.status === 'started' && c === L.me));
    $('#oTop').replaceChildren(line(topC)); $('#oBottom').replaceChildren(line(bottomC));
    $('#oMoves').textContent = L.vg.history().map((m, i) => (i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + m).join(' ');
    const over = st.status && st.status !== 'started' && st.status !== 'created';
    const myCol = L.me === 'w' ? 'white' : 'black', won = st.winner === myCol, lost = st.winner && !won;
    const R = { mate: T('by checkmate'), resign: won ? T('your opponent resigned') : T('you resigned'), outoftime: won ? T('your opponent ran out of time') : T('you ran out of time'),
      timeout: won ? T('your opponent left the game') : T('you left the game'), draw: T('by agreement'), stalemate: T('stalemate'), aborted: '', noStart: T('the game did not start'),
      variantEnd: T('by the variant rule'), cheat: T('cheat detected'), insufficientMaterial: T('not enough material') };
    const resTitle = st.status === 'aborted' || st.status === 'noStart' ? T('Game aborted') : won ? '🏆 ' + T('You won!') : lost ? T('You lost') : '½ ' + T('Draw');
    const resReason = R[st.status] != null ? R[st.status] : (st.status || '');
    let msg = over ? `<div class="result ${won ? 'win' : lost ? 'loss' : 'draw'}"><b>${esc(resTitle)}</b>${resReason ? '<span>' + esc(resReason) + '</span>' : ''}</div>` : `<p class="turn ${L.vg.turn() === L.me ? 'me' : ''}">${L.vg.turn() === L.me ? T('Your move') : T('Waiting for your opponent…')}</p>`;
    if (over && !L.endShown) { L.endShown = true; GameEnd.show(L.board.el, resTitle, resReason, won ? 'win' : lost ? 'loss' : 'draw'); }
    const oppDraw = L.me === 'w' ? st.bdraw : st.wdraw;
    if (!over && oppDraw) msg += `<p class="note">${T('Your opponent offers a draw.')}</p>`;
    if (!over && L.gone && L.gone.gone) msg += `<p class="small muted">${T('Your opponent left the game.')}${L.gone.claimWinInSeconds ? ' ' + T('You can claim the win in') + ' ' + L.gone.claimWinInSeconds + 's.' : ''}</p>`;
    $('#oStatus').innerHTML = msg;
    if (over) L.board.movable = 'none';
    const btn = (l, f, cls) => h('button', { class: 'btn' + (cls ? ' ' + cls : ''), onclick: f }, T(l));
    const post = p => Lichess.api(`/api/board/game/${L.id}/${p}`, { method: 'POST' }).catch(e => toast('Lichess: ' + e.message, 5000));
    $('#oBtns').replaceChildren(...[
      !over ? btn(L.vg.history().length < 2 ? 'Abort' : 'Resign', () => { if (L.vg.history().length >= 2 && !confirm(T('Resign this game?'))) return; post(L.vg.history().length < 2 ? 'abort' : 'resign'); }) : null,
      !over && L.vg.history().length >= 2 ? btn(oppDraw ? 'Accept draw' : 'Offer draw', () => post('draw/yes'), oppDraw ? 'primary' : '') : null,
      !over && oppDraw ? btn('Decline', () => post('draw/no')) : null,
      !over && L.gone && L.gone.gone && L.gone.claimWinInSeconds === 0 ? btn('Claim victory', () => post('claim-victory'), 'primary') : null,
      over && L.variant === 'standard' && L.vg.history().length >= 4 ? btn('🔊 Review with voice', () => this.lichessReview(), 'primary') : null,
      over ? btn('⟳ Rematch', () => this.lichessRematch()) : null,
      over ? btn('⚔ New opponent', () => this.lichessAgain()) : null,
      !over ? btn('Flip board', () => { L.board.flip(); this.lichessUpd(); }) : null,
      over ? btn('Lobby', () => this.lichessLeave()) : null
    ].filter(Boolean));
    const nav = $('#oNav');
    if (nav && over && !nav.childElementCount) {
      const hist = L.vg.history({ verbose: true });
      nav.replaceChildren(GameEnd.nav(hist.length, k => {
        const t = new VChess(L.variant, L.fen); for (let i = 0; i < k; i++) { try { t.move(hist[i].uci); } catch (e) { break; } }
        const lm = hist[k - 1]; L.board.lastMove = lm && lm.from !== '@' ? { from: lm.from, to: lm.to } : null;
        L.board.setGame(k === hist.length ? L.vg : t);
      }));
    }
  },
  lichessLeave() { const L = this.lg; if (L) L.ctrl.abort(); this.lg = null; this.view = 'lobby'; this.tab = 'lichess'; App.go('online'); },
  opp() { const L = this.lg, F = L.full; return L.me === 'w' ? F.black : F.white; },
  // the same opponent, the same clock, colours swapped
  async lichessRematch() {
    const L = this.lg, F = L.full, o = this.opp(), ck = F.clock || {};
    const form = { rated: !!F.rated, variant: Lichess.VAR[L.variant] || 'standard', color: L.me === 'w' ? 'black' : 'white' };
    if (ck.initial != null) { form['clock.limit'] = Math.round(ck.initial / 1000); form['clock.increment'] = Math.round((ck.increment || 0) / 1000); } else if (F.daysPerTurn) form.days = F.daysPerTurn;
    Lichess.startEvents();
    try {
      if (o && o.aiLevel) { const g = await Lichess.api('/api/challenge/ai', { method: 'POST', form: { ...form, level: o.aiLevel } }); if (g && g.id) this.openLichess(g.id); return; }
      if (!o || !o.id) return toast(T('No opponent to challenge.'));
      await Lichess.api('/api/challenge/' + encodeURIComponent(o.id), { method: 'POST', form });
      toast('⟳ ' + T('Rematch offer sent. The game opens here when they accept.'), 5000);
    } catch (e) { toast(T('Lichess: ') + e.message, 6000); }
  },
  // a new opponent with the same clock
  lichessAgain() {
    const L = this.lg, F = L.full, ck = F.clock;
    if (ck && ck.initial != null) this.ltc = `${Math.round(ck.initial / 60000) || 1}+${Math.round((ck.increment || 0) / 1000)}`;
    this.lvariant = L.variant; this.rated = !!F.rated;
    this.lichessLeave(); this.lichessSeek();
  },
  lichessReview() {
    const L = this.lg, F = L.full, st = L.state || {}, o = this.opp() || {};
    const sans = L.vg.history(), name = p => p ? (p.name || p.id || (p.aiLevel ? 'Stockfish ' + p.aiLevel : '?')) : '?';
    const resTag = st.winner === 'white' ? '1-0' : st.winner === 'black' ? '0-1' : '1/2-1/2';
    const g = { id: 'li:' + L.id, pgn: GameEnd.pgn(sans, { Event: 'Lichess', Site: Lichess.HOST + '/' + L.id, White: name(F.white), Black: name(F.black), Result: resTag }),
      color: L.me, opp: name(o), oppRating: o.rating, result: !st.winner ? 'draw' : (st.winner === (L.me === 'w' ? 'white' : 'black') ? 'win' : 'loss'),
      date: Date.now(), tc: F.speed || '', rated: !!F.rated, url: Lichess.HOST + '/' + L.id };
    GameEnd.review(g, $('#oStatus'));
  }
};
window.Online = Online; window.Lichess = Lichess; window.Live = Live; window.GameEnd = GameEnd;
// finish a Lichess sign-in when the page opens with ?code=…
if (/[?&]code=/.test(location.search) && /[?&]state=/.test(location.search)) Lichess.finish().then(ok => { if (ok) setTimeout(() => App.go('online'), 300); });
