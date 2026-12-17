/* Your strengths and weaknesses on Home: the spider from your own Player report (rebuilt every 3 days from
   your chess.com or Lichess games) and a weekly plan aimed at your two weakest areas. */
'use strict';
const Insights = {
  busy: false, failed: false, tc: null,
  FOCUS: {
    open: ['Drill 15 opening lines', 'openingLines', 15, 'openings'],
    middle: ['Solve 100 tactics puzzles', 'puzzles', 100, 'tactics'],
    end: ['Practise 6 endgame positions', 'endgames', 6, 'endgames'],
    time: ['Analyse 3 of your games: where did the clock go?', 'gamesAnalysed', 3, 'review'],
    strong: ['Guess the move through 3 master games', 'guessGames', 3, 'guess'],
    acc: ['Analyse 4 of your games with Stockfish', 'gamesAnalysed', 4, 'review'],
    tactics: ['Play 3 Puzzle Rush rounds', 'rush', 3, 'rush']
  },
  me() { const P = Store.data.profile; return P.chesscom ? ['cc', P.chesscom] : P.lichess ? ['li', P.lichess] : null; },
  report() { const m = this.me(); return m && Player.fix((Store.data.players || {})[m[0] + ':' + m[1].toLowerCase()]); },
  async ensure() {
    const m = this.me(), r = this.report();
    if (!m || this.busy || this.failed || !navigator.onLine || (r && r.v === 4 && Date.now() - r.at < 3 * DAY)) return;
    this.busy = true;
    try { await Player.build(m[0], m[1]); if (App.page === 'dashboard') App.go('dashboard'); }
    catch (e) { console.warn('insights', e); this.failed = true; }
    finally { this.busy = false; }
  },
  // the activity log is keyed by UTC day (today() in core.js), so weeks are counted the same way
  weekId() { const d = new Date(); const day = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10); },
  weekDays() { const mon = Date.parse(this.weekId() + 'T00:00:00Z'); return Array.from({ length: 7 }, (_, i) => new Date(mon + i * 864e5).toISOString().slice(0, 10)); },
  // this week's two focus areas stay fixed for the week, even if the report is rebuilt
  plan(r) {
    const W = this.weekId(); let p = Store.data.weekPlan;
    // v2: plans made before the Clock fix (when Clock could wrongly read 0) are made again
    if (!p || p.week !== W || !p.axes || !p.axes.length || p.v !== 2 || !r.axesBy) {
      const weak = (r.axes || []).filter(a => this.FOCUS[a.k]).slice().sort((a, b) => a.v - b.v).slice(0, 2).map(a => a.k);
      p = Store.data.weekPlan = { week: W, axes: weak, v: r.axesBy ? 2 : 1 }; Store.save();
    }
    const days = this.weekDays();
    return p.axes.map(k => { const [label, key, target, page] = this.FOCUS[k]; const done = days.reduce((s, d) => s + ((Store.data.log[d] || {})[key] || 0), 0); return { k, label, target, done: Math.min(done, target), page }; });
  },
  card() {
    const m = this.me(), r = this.report();
    if (!m) return h('section', { class: 'card ins' }, h('h3', {}, '🕸 ' + T('Your strengths and weaknesses')),
      h('p', { class: 'small muted' }, T('Add your chess.com or Lichess username: the app reads your recent games, draws your strengths and weaknesses, and builds a weekly plan for your weakest areas.')),
      h('div', { class: 'row gap wrap' },
        h('select', { id: 'insSrc' }, h('option', { value: 'cc' }, 'chess.com'), h('option', { value: 'li' }, 'Lichess')),
        h('input', { id: 'insUser', placeholder: T('username'), autocomplete: 'off' }),
        h('button', { class: 'btn primary', onclick: () => { const u = $('#insUser').value.trim(); if (!u) return; const P = Store.data.profile; if ($('#insSrc').value === 'li') P.lichess = u; else P.chesscom = u; Store.save(); this.failed = false; App.go('dashboard'); this.ensure(); } }, T('Show me'))));
    if (!r) { this.ensure(); return h('section', { class: 'card ins' }, h('h3', {}, '🕸 ' + T('Your strengths and weaknesses')), h('p', { class: 'small muted' }, this.failed ? T('Could not read your games. Check the username in Settings.') : T('Reading your recent games… this takes a few seconds.'))); }
    this.ensure();
    const plan = r.axes && r.axes.length >= 3 ? this.plan(r) : [];
    const sel = this.tc && r.axesBy && r.axesBy[this.tc] ? this.tc : null, AX = Player.axesOf(r, sel);
    const s = AX.filter(a => !a.est).sort((a, b) => b.v - a.v);
    return h('section', { class: 'card ins' },
      h('div', { class: 'row between wrap' }, h('h3', { style: 'margin:0' }, '🕸 ' + T('Your strengths and weaknesses')),
        window.Lookalike ? Lookalike.card(r, true) : '',
        h('button', { class: 'link small', onclick: () => { Player.rep = r; Player.tc = null; App.go('player'); } }, T('Full report') + ' →'),
        window.Invite && Cloud.user ? h('button', { class: 'link small', onclick: e => Invite.share(e.currentTarget) }, '👋 ' + T('Invite a friend')) : ''),
      h('div', { class: 'ins-grid' },
        h('div', {}, r.axesBy ? Player.spiderTabs(r, sel, t => { this.tc = t; App.go('dashboard'); }) : h('p', { class: 'small muted', style: 'text-align:center' }, T('Updating: a chart per time control is on the way…')),
          AX.length >= 3 ? Player.spider(AX) : h('p', { class: 'muted small' }, T('Play a few more rated games for the chart.'))),
        h('div', {},
          s.length >= 2 ? h('p', { class: 'small' }, h('b', { class: 'good' }, '▲ ' + T('Strongest') + ': '), T(s[0].label), ' · ', h('b', { class: 'bad' }, '▼ ' + T('Weakest') + ': '), T(s[s.length - 1].label)) : '',
          plan.length ? h('div', {}, h('h4', { style: 'margin:10px 0 6px' }, T('This week\'s focus')),
            ...plan.map(t => h('div', { class: 'task ' + (t.done >= t.target ? 'done' : ''), onclick: () => App.go(t.page) },
              h('span', { class: 'box' }, t.done >= t.target ? '✓' : ''), h('span', { class: 'grow' }, T(t.label)), h('span', { class: 'muted small' }, `${t.done}/${t.target}`))),
            h('p', { class: 'small muted' }, `${T('Chosen from your two weakest areas')} (${plan.map(t => T((r.axes.find(a => a.k === t.k) || {}).label || '')).join(', ')}). ${T('A new plan every Monday.')}`)) : '',
          h('p', { class: 'small muted' }, `${T('From')} ${r.n} ${T('rated games on')} ${r.src === 'li' ? 'Lichess' : 'chess.com'} · ${T('updated')} ${Player.ago(r.at)}`))));
  }
};
window.Insights = Insights;
