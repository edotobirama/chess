/* Auto-import: every few hours, fetch your newest chess.com / Lichess games and let Stockfish review them in the background.
   Every serious mistake becomes a personal puzzle (Tactics → My games), exactly as when you analyse a game by hand.
   It pauses while you use the engine yourself (Play, Explorer, Endgames, an open game review). */
'use strict';
const AutoImport = {
  EVERY: 6 * 36e5, busy: false, status: '', ENGINE_PAGES: ['play', 'explorer', 'endgames', 'calc'],
  cfg() { const s = Store.data.settings; return { on: s.autoImport !== false, perRun: s.autoImportN == null ? 3 : +s.autoImportN }; },
  st() { return Store.data.autoImport || (Store.data.autoImport = { last: 0, done: 0, puzzles: 0, lastRun: null }); },
  users() { const P = Store.data.profile; return [P.chesscom && ['cc', P.chesscom], P.lichess && ['li', P.lichess]].filter(Boolean); },
  init() { setTimeout(() => this.run(), 12000); setInterval(() => this.run(), 30 * 60e3); },
  // the engine is shared: wait while you are using it yourself
  async waitTurn() {
    const busyNow = () => this.ENGINE_PAGES.includes(App.page) || (App.page === 'review' && Review.cur) || (App.page === 'tactics' && $('.explain, #tExplain')) || Review.running;
    while (busyNow()) await new Promise(r => setTimeout(r, 4000));
  },
  async run(force) {
    const c = this.cfg(), S = this.st();
    if (this.busy || (!c.on && !force) || !this.users().length || Engine.failed || !navigator.onLine) return;
    if (!force && Date.now() - S.last < this.EVERY) return;
    if ($('#gate')) return;
    this.busy = true; S.last = Date.now(); Store.save();
    const An = Store.data.games.analyzed;
    try {
      this.setStatus(T('Checking for new games…'));
      let fresh = [];
      for (const [src, u] of this.users()) {
        try { fresh = fresh.concat(src === 'cc' ? await Review.gamesCC(u) : await Review.gamesLI(u)); } catch (e) { console.warn('autoimport', src, e); }
      }
      // newest rated games you have not analysed yet; games older than 30 days are left alone
      const todo = fresh.filter(g => !An[g.id] && g.rated !== false && g.tc !== 'bullet' && Date.now() - g.date < 30 * DAY).sort((a, b) => b.date - a.date).slice(0, force ? Math.max(c.perRun, 1) : c.perRun);
      if (fresh.length) { const lr = fresh.filter(g => g.myRating).sort((a, b) => b.date - a.date); const r = lr.find(g => g.tc === 'rapid') || lr[0]; if (r) { Store.data.profile.currentRating = r.myRating; Track.apply(); } }
      if (!todo.length) { this.setStatus(T('No new games to analyse.')); S.lastRun = { at: Date.now(), n: 0, puzzles: 0 }; Store.save(); return; }
      await Lazy.need(['openings']);
      const before = Store.data.games.myPuzzles.length; let n = 0;
      for (const g of todo) {
        if (Review.running) await this.waitTurn();
        this.setStatus(`${T('Analysing')} ${n + 1}/${todo.length}: ${T('vs')} ${g.opp}…`);
        try { await Review.analyse({ ...g, background: true }, (k, m) => this.setStatus(`${T('Analysing')} ${n + 1}/${todo.length}: ${T('vs')} ${g.opp} · ${T('move')} ${Math.ceil(k / 2)}/${Math.ceil(m / 2)}`)); n++; }
        catch (e) { console.warn('autoimport analyse', e); break; }
      }
      const added = Store.data.games.myPuzzles.length - before;
      S.done += n; S.puzzles += added; S.lastRun = { at: Date.now(), n, puzzles: added }; Store.save();
      this.setStatus('');
      if (n) toast(`🔍 ${n} ${T(n === 1 ? 'new game analysed' : 'new games analysed')}${added ? ` · ${added} ${T(added === 1 ? 'mistake became a puzzle' : 'mistakes became puzzles')} (${T('Tactics → My games')})` : ''}`, 7000);
      if (App.page === 'review' && !Review.cur) App.go('review');
    } finally { this.busy = false; }
  },
  setStatus(t) { this.status = t; const e = $('#aiStatus'); if (e) e.textContent = t || this.summary(); },
  summary() {
    const S = this.st(), c = this.cfg();
    if (!this.users().length) return T('Add your chess.com or Lichess username above to turn this on.');
    if (!c.on) return T('Off.');
    const lr = S.lastRun;
    const next = Math.max(0, Math.round((S.last + this.EVERY - Date.now()) / 36e5 * 10) / 10);
    return (lr ? `${T('Last check')}: ${new Date(lr.at).toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' })} · ${lr.n} ${T('games analysed')}, ${lr.puzzles} ${T('new puzzles')}. ` : '') + `${T('Next check in about')} ${next} h.`;
  },
  card() {
    const s = Store.data.settings, c = this.cfg();
    return h('div', { class: 'card' }, h('h3', {}, '🔄 ' + T('Automatic import')),
      h('p', { class: 'small muted' }, T('Every 6 hours the app fetches your newest rated games (not bullet), lets Stockfish review them in the background and turns your mistakes into puzzles. It pauses while you use the engine yourself.')),
      h('div', { class: 'row gap wrap' },
        h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: c.on, onchange: e => { s.autoImport = e.target.checked; Store.save(); this.setStatus(''); } }), ' ' + T('On')),
        h('label', { class: 'small' }, T('Games per check') + ' ', h('select', { onchange: e => { s.autoImportN = +e.target.value; Store.save(); } }, ...[1, 3, 5, 10].map(v => h('option', { value: v, selected: v === c.perRun }, String(v))))),
        h('button', { class: 'btn tiny', disabled: this.busy || !this.users().length, onclick: () => this.run(true) }, T('Check now'))),
      h('p', { class: 'small', id: 'aiStatus', role: 'status' }, this.status || this.summary()));
  }
};
window.AutoImport = AutoImport;
