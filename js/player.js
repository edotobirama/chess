/* Player report: a profile built from a player's Lichess or chess.com account and recent games.
   Name, photo, ratings, a skill spider, rating history, best and worst openings, how games end and recent form.
   No engine is needed: everything comes from the public APIs and the game records. */
'use strict';
const Player = {
  rep: null, loading: false, tc: null,
  TCS: ['bullet', 'blitz', 'rapid', 'classical', 'daily'],
  render(root, args = {}) {
    const P = Store.data.profile, saved = Store.data.players || {};
    if (!this.rep) { const last = Object.values(saved).sort((a, b) => b.at - a.at)[0]; if (last) this.rep = last; }
    const defSrc = this.rep ? this.rep.src : (P.chesscom ? 'cc' : P.lichess ? 'li' : 'cc');
    const defUser = this.rep ? this.rep.user : (defSrc === 'li' ? P.lichess : P.chesscom) || '';
    const src = h('select', { id: 'plSrc', onchange: e => { const u = $('#plUser'); if (u && !u.dataset.touched) u.value = (e.target.value === 'li' ? P.lichess : P.chesscom) || ''; } },
      h('option', { value: 'cc', selected: defSrc === 'cc' }, 'chess.com'), h('option', { value: 'li', selected: defSrc === 'li' }, 'Lichess'));
    const user = h('input', { id: 'plUser', placeholder: T('username'), value: defUser, autocomplete: 'off', oninput: e => { e.target.dataset.touched = '1'; } });
    user.addEventListener('keydown', e => { if (e.key === 'Enter') this.load(); });
    root.append(h('div', { class: 'card' },
      h('p', { class: 'small muted', style: 'margin-top:0' }, T('Type any chess.com or Lichess username: yours, a friend\'s or your next opponent\'s. The app reads their profile and recent games and builds a report.')),
      h('div', { class: 'row gap wrap' }, src, user,
        h('select', { id: 'plN' }, ...[[1, T('last month')], [3, T('last 3 months')], [6, T('last 6 months')], [12, T('last 12 months')]].map(([v, l]) => h('option', { value: v, selected: v === 3 }, l))),
        h('button', { class: 'btn primary', onclick: () => this.load() }, T('Analyse player'))),
      h('div', { id: 'plProg', class: 'small muted', role: 'status' }),
      Object.keys(saved).length > 1 ? h('div', { class: 'row gap wrap', style: 'margin-top:8px' }, h('span', { class: 'small muted' }, T('Recent') + ':'),
        ...Object.values(saved).sort((a, b) => b.at - a.at).map(r => h('button', { class: 'btn tiny' + (this.rep && r.key === this.rep.key ? ' primary' : ''), onclick: () => { this.rep = r; this.tc = null; App.go('player'); } }, (r.src === 'li' ? 'Lichess · ' : 'chess.com · ') + r.user))) : ''));
    if (this.rep) this.renderReport(root, this.rep);
  },

  /* ---------------- download ---------------- */
  async load() {
    if (this.loading) return;
    const src = $('#plSrc').value, user = $('#plUser').value.trim(), months = +$('#plN').value;
    if (!user) return $('#plUser').focus();
    const prog = t => { const e = $('#plProg'); if (e) e.textContent = t; };
    this.loading = true; prog(T('Reading the profile…'));
    try {
      const raw = src === 'cc' ? await this.fetchCC(user, months, prog) : await this.fetchLI(user, months, prog);
      if (!raw.games.length) prog(T('No rated games found in that period. Try a longer period.'));
      const rep = this.analyse(raw);
      Store.data.players = Store.data.players || {};
      Store.data.players[rep.key] = rep;
      const keys = Object.values(Store.data.players).sort((a, b) => b.at - a.at).map(r => r.key);
      for (const k of keys.slice(6)) delete Store.data.players[k];
      Store.save();
      this.rep = rep; this.tc = null;
      App.go('player');
    } catch (e) {
      console.warn('player', e);
      prog(/404|not found/i.test(e.message) ? T('That username does not exist on this site.') : T('Could not download the data. Check the username and your internet connection.'));
    } finally { this.loading = false; }
  },
  // a report saved by an older version: rebuild it once in the background, then redraw
  async refresh(r) {
    if (this._upd || !navigator.onLine || this.loading) return;
    this._upd = r.key;
    try { const rep = await this.build(r.src, r.user); if (this.rep && this.rep.key === rep.key) { this.rep = rep; if (App.page === 'player') App.go('player'); } }
    catch (e) { console.warn('player refresh', e); }
    finally { this._upd = null; }
  },
  // build and save a report without touching the page (used for your own report on Home)
  async build(src, user, months = 3) {
    await Lazy.need(['openings']);
    const raw = src === 'cc' ? await this.fetchCC(user, months, () => { }) : await this.fetchLI(user, months, () => { });
    const rep = this.analyse(raw);
    Store.data.players = Store.data.players || {}; Store.data.players[rep.key] = rep;
    const keys = Object.values(Store.data.players).sort((a, b) => b.at - a.at).map(r => r.key);
    for (const k of keys.slice(6)) if (k !== rep.key) delete Store.data.players[k];
    Store.save(); return rep;
  },
  async getJSON(url, opts) { const r = await fetch(url, opts); if (!r.ok) throw new Error(r.status + ' ' + url); return r.json(); },
  async fetchCC(user, months, prog) {
    const u = encodeURIComponent(user.toLowerCase());
    const [p, st, arc] = await Promise.all([this.getJSON(`https://api.chess.com/pub/player/${u}`), this.getJSON(`https://api.chess.com/pub/player/${u}/stats`).catch(() => ({})), this.getJSON(`https://api.chess.com/pub/player/${u}/games/archives`)]);
    const games = [];
    for (const url of (arc.archives || []).slice(-months).reverse()) {
      prog(T('Downloading games') + ' ' + url.slice(-7) + '…');
      const j = await this.getJSON(url);
      for (const g of j.games || []) {
        if (g.rules !== 'chess') continue;
        const color = g.white.username.toLowerCase() === user.toLowerCase() ? 'w' : 'b';
        const me = color === 'w' ? g.white : g.black, op = color === 'w' ? g.black : g.white;
        const res = me.result === 'win' ? 1 : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(me.result) ? 0.5 : 0;
        const how = res === 1 ? op.result : res === 0 ? me.result : me.result;
        const sans = Scout.sans(g.pgn || ''), plies = sans.length;
        const eco = (g.eco || '').split('/openings/')[1] || '';
        games.push({ t: (g.end_time || 0) * 1000, tc: g.time_class, rated: g.rated !== false, color, res, how: this.howCC(how, res), plies, sans: sans.slice(0, 12), first: sans[0], reply: sans[1], sf: Lookalike.feat(sans, color),
          my: me.rating, opp: op.rating, acc: g.accuracies ? g.accuracies[color === 'w' ? 'white' : 'black'] : null,
          opening: this.nameFromMoves(sans) || (eco ? decodeURIComponent(eco).replace(/-/g, ' ').replace(/\s+\d+\..*$/, '').trim() : null) });
      }
      if (games.length >= 600) break;
    }
    const ratings = [];
    for (const tc of ['bullet', 'blitz', 'rapid', 'daily']) {
      const s = st['chess_' + tc]; if (!s || !s.last) continue;
      const r = s.record || {};
      ratings.push({ tc, now: s.last.rating, best: s.best ? s.best.rating : null, games: (r.win || 0) + (r.loss || 0) + (r.draw || 0), w: r.win || 0, l: r.loss || 0, d: r.draw || 0 });
    }
    const cc = (p.country || '').split('/').pop();
    return { src: 'cc', user: p.username || user, name: p.name || '', avatar: p.avatar || '', title: p.title || '', country: cc && cc.length === 2 ? cc : '',
      url: p.url || `https://www.chess.com/member/${u}`, joined: (p.joined || 0) * 1000, seen: (p.last_online || 0) * 1000, followers: p.followers,
      ratings, puzzle: st.tactics && st.tactics.highest ? st.tactics.highest.rating : null, puzzleLabel: T('Puzzles (best)'), games };
  },
  async fetchLI(user, months, prog) {
    const u = encodeURIComponent(user);
    const p = await this.getJSON(`https://lichess.org/api/user/${u}`);
    prog(T('Downloading games') + '…');
    const r = await fetch(`https://lichess.org/api/games/user/${u}?max=500&rated=true&opening=true&accuracy=true&since=${Date.now() - months * 31 * DAY}`, { headers: { Accept: 'application/x-ndjson' } });
    if (!r.ok) throw new Error(r.status + ' games');
    const games = [];
    for (const line of (await r.text()).trim().split('\n').filter(Boolean)) {
      const g = JSON.parse(line); if (g.variant !== 'standard' || ['aborted', 'noStart', 'created', 'started'].includes(g.status)) continue;
      const color = g.players.white.user && g.players.white.user.name.toLowerCase() === user.toLowerCase() ? 'w' : 'b';
      const me = g.players[color === 'w' ? 'white' : 'black'], op = g.players[color === 'w' ? 'black' : 'white'];
      const res = !g.winner ? 0.5 : g.winner === (color === 'w' ? 'white' : 'black') ? 1 : 0;
      const sans = (g.moves || '').split(' ').filter(Boolean);
      games.push({ t: g.lastMoveAt || g.createdAt, tc: g.speed === 'correspondence' ? 'daily' : g.speed, rated: g.rated, color, res, how: this.howLI(g.status, res), plies: sans.length, sans: sans.slice(0, 12), first: sans[0], reply: sans[1], sf: Lookalike.feat(sans, color),
        my: me.rating, opp: op.rating, acc: me.analysis && me.analysis.accuracy != null ? me.analysis.accuracy : null, opening: this.nameFromMoves(sans) || (g.opening ? g.opening.name : null) });
    }
    const ratings = [];
    for (const tc of ['bullet', 'blitz', 'rapid', 'classical', 'correspondence']) {
      const s = (p.perfs || {})[tc]; if (!s || !s.games) continue;
      ratings.push({ tc: tc === 'correspondence' ? 'daily' : tc, now: s.rating, best: null, games: s.games, prov: !!s.prov });
    }
    const pr = p.profile || {};
    return { src: 'li', user: p.username || user, name: [pr.firstName, pr.lastName].filter(Boolean).join(' ') || pr.realName || '', avatar: '', title: p.title || '',
      country: (pr.flag || pr.country || '').length === 2 ? (pr.flag || pr.country) : '', url: p.url || `https://lichess.org/@/${u}`, joined: p.createdAt, seen: p.seenAt,
      total: p.count, ratings, puzzle: p.perfs && p.perfs.puzzle && p.perfs.puzzle.games ? p.perfs.puzzle.rating : null, puzzleLabel: T('Puzzle rating'), games };
  },
  // the most specific named opening reached in the first 24 moves, from the app's opening database
  nameFromMoves(sans) {
    if (!window.OPENINGS) return null;
    const c = new Chess(); let n = null;
    for (const m of sans.slice(0, 24)) { try { if (!c.move(m)) break; } catch (e) { break; } const x = OPENINGS[c.fen().split(' ').slice(0, 4).join(' ')]; if (x) n = x[1]; }
    return n;
  },
  howCC(r, res) { if (res === 0.5) return 'draw'; return r === 'checkmated' ? 'mate' : r === 'resigned' ? 'resign' : r === 'timeout' ? 'time' : r === 'abandoned' ? 'abandon' : 'other'; },
  howLI(s, res) { if (res === 0.5) return 'draw'; return s === 'mate' ? 'mate' : s === 'resign' ? 'resign' : s === 'outoftime' ? 'time' : s === 'timeout' ? 'abandon' : 'other'; },

  /* ---------------- analysis ---------------- */
  analyse(raw) {
    const G = raw.games.filter(g => g.rated).sort((a, b) => a.t - b.t);
    const sc = arr => arr.length ? Math.round(100 * arr.reduce((s, g) => s + g.res, 0) / arr.length) : null;
    const wdl = arr => ({ n: arr.length, w: arr.filter(g => g.res === 1).length, d: arr.filter(g => g.res === 0.5).length, l: arr.filter(g => g.res === 0).length, s: sc(arr) });
    const byTC = {}; for (const g of G) (byTC[g.tc] ||= []).push(g);
    const tcs = Object.keys(byTC).sort((a, b) => byTC[b].length - byTC[a].length);
    const ends = { win: {}, loss: {} };
    for (const g of G) if (g.res !== 0.5) { const k = g.res === 1 ? 'win' : 'loss'; ends[k][g.how] = (ends[k][g.how] || 0) + 1; }
    // openings, grouped by family ("Sicilian Defense: Najdorf" -> "Sicilian Defense")
    // "Sicilian Defense: Najdorf" -> "Sicilian Defense"; "Queen's Pawn Game: London System" -> "London System"
    const fam = n => n ? (Openings.famOf(['', n]) || n.split(':')[0].split(',')[0].trim()) : '';
    const ops = { w: {}, b: {} };
    for (const g of G) { const f = fam(g.opening); if (!f) continue; const o = ops[g.color][f] ||= { name: f, n: 0, p: 0 }; o.n++; o.p += g.res; }
    const opList = c => Object.values(ops[c]).map(o => ({ name: o.name, n: o.n, s: Math.round(100 * o.p / o.n) })).sort((a, b) => b.n - a.n);
    const fm = g => Math.ceil(g.plies / 2);
    const series = {}; for (const tc of tcs) series[tc] = byTC[tc].filter(g => g.my).map(g => [g.t, g.my]);
    const accG = G.filter(g => g.acc != null);
    const report = {
      key: raw.src + ':' + raw.user.toLowerCase(), at: Date.now(), src: raw.src, user: raw.user, name: raw.name, avatar: raw.avatar, title: raw.title, country: raw.country, url: raw.url,
      joined: raw.joined, seen: raw.seen, ratings: raw.ratings, puzzle: raw.puzzle, puzzleLabel: raw.puzzleLabel, total: raw.total,
      n: G.length, from: G.length ? G[0].t : null, to: G.length ? G[G.length - 1].t : null,
      all: wdl(G), white: wdl(G.filter(g => g.color === 'w')), black: wdl(G.filter(g => g.color === 'b')),
      tcs, byTC: Object.fromEntries(tcs.map(tc => [tc, wdl(byTC[tc])])), series, ends,
      openings: { w: opList('w').slice(0, 10), b: opList('b').slice(0, 10) },
      avgMoves: G.length ? Math.round(G.reduce((s, g) => s + fm(g), 0) / G.length) : null,
      vsStronger: wdl(G.filter(g => g.my && g.opp && g.opp >= g.my + 50)), vsWeaker: wdl(G.filter(g => g.my && g.opp && g.opp <= g.my - 50)),
      phases: { short: wdl(G.filter(g => fm(g) <= 25)), middle: wdl(G.filter(g => fm(g) > 25 && fm(g) <= 50)), long: wdl(G.filter(g => fm(g) > 50)) },
      acc: accG.length ? Math.round(accG.reduce((s, g) => s + g.acc, 0) / accG.length) : null, accN: accG.length,
      form: G.slice(-20).map(g => g.res === 1 ? 'W' : g.res === 0 ? 'L' : 'D'),
      timeLosses: G.filter(g => g.res === 0 && g.how === 'time').length
    };
    // what the spider needs, for any set of games (all of them, or one time control)
    const part = S => {
      const o = {};
      for (const g of S) { const f = fam(g.opening); if (!f) continue; const x = o[g.color + f] ||= { k: g.color + f, n: 0 }; x.n++; }
      const topSet = new Set(Object.values(o).sort((a, b) => b.n - a.n).slice(0, 5).map(x => x.k));
      const aG = S.filter(g => g.acc != null);
      return {
        n: S.length, puzzle: raw.puzzle,
        topOpen: wdl(S.filter(g => topSet.has(g.color + fam(g.opening)))),
        phases: { middle: wdl(S.filter(g => fm(g) > 25 && fm(g) <= 50)), long: wdl(S.filter(g => fm(g) > 50)) },
        vsStronger: wdl(S.filter(g => g.my && g.opp && g.opp >= g.my + 50)),
        acc: aG.length ? Math.round(aG.reduce((s, g) => s + g.acc, 0) / aG.length) : null, accN: aG.length,
        timeWins: S.filter(g => g.res === 1 && g.how === 'time').length, timeLosses: S.filter(g => g.res === 0 && g.how === 'time').length
      };
    };
    const P = part(G);
    report.topOpen = P.topOpen; report.timeWins = P.timeWins;
    report.axes = this.axes(P);
    // one spider per time control with enough games
    report.v = 4; report.axesBy = {};
    report.style = Lookalike.measure(G.filter(g => g.tc !== 'bullet').length >= 20 ? G.filter(g => g.tc !== 'bullet') : G);
    // every area stays on every chart: one this time control has too few games for keeps the all-games value, marked est
    for (const tc of tcs) if (byTC[tc].length >= 15) {
      const own = this.axes(part(byTC[tc]), 0.6);
      if (own.length < 3) continue;
      report.axesBy[tc] = report.axes.map(a => own.find(x => x.k === a.k) || { ...a, est: true });
    }
    report.trees = { w: this.tree(G.filter(g => g.color === 'w')), b: this.tree(G.filter(g => g.color === 'b')) };
    return report;
  },
  // their opening tree: {n games, p points (theirs), k: {san: node}}, only moves seen 2+ times, 12 plies deep
  tree(games) {
    const root = { n: 0, p: 0, k: {} };
    for (const g of games) { let nd = root; nd.n++; nd.p += g.res; for (const m of (g.sans || []).slice(0, 12)) { nd = nd.k[m] ||= { n: 0, p: 0, k: {} }; nd.n++; nd.p += g.res; } }
    const prune = nd => { for (const [m, c] of Object.entries(nd.k)) { if (c.n < 2) delete nd.k[m]; else prune(c); } return nd; };
    return prune(root);
  },
  // the spider: each axis 0-100, 50 = even results. An axis without enough games is left out.
  axes(r, scale = 1) {
    const A = [];
    const push = (k, label, v, n, help, min = 8) => { if (v != null && n >= Math.ceil(min * scale)) A.push({ k, label, v: Math.max(0, Math.min(100, Math.round(v))), n, help }); };
    push('open', 'Openings', r.topOpen.s, r.topOpen.n, 'Score in the five openings played most');
    push('middle', 'Middlegame', r.phases.middle.s, r.phases.middle.n, 'Score in games that ended between moves 26 and 50');
    push('end', 'Endgame', r.phases.long.s, r.phases.long.n, 'Score in games that went past move 50');
    // games decided by the clock: 50 = you flag opponents as often as you get flagged (2 even games added, so a few games cannot give 0 or 100)
    const tw = r.timeWins || 0, tl = r.timeLosses || 0;
    push('time', 'Clock', 100 * (tw + 2) / (tw + tl + 4), tw + tl, 'Games won on time against games lost on time: 50 = even', 5);
    push('strong', 'Vs stronger', r.vsStronger.s != null ? r.vsStronger.s * 1.6 : null, r.vsStronger.n, 'Score against opponents rated 50+ higher (×1.6, so 31% = 50)');
    push('acc', 'Accuracy', r.acc != null ? (r.acc - 50) * 2 : null, r.accN, 'Average accuracy in reviewed games, 50% = 0 and 100% = 100', 5);
    push('tactics', 'Tactics', r.puzzle != null ? (r.puzzle - 800) / 20 : null, r.puzzle != null ? 99 : 0, 'Puzzle rating: 800 = 0, 1800 = 50, 2800 = 100');
    return A;
  },

  /* ---------------- report ---------------- */
  tcName(tc) { return T({ bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', classical: 'Classical', daily: 'Daily' }[tc] || tc); },
  flag(cc) { try { return cc ? String.fromCodePoint(...cc.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0))) : ''; } catch (e) { return ''; } },
  date(t) { return t ? new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '–'; },
  ago(t) { if (!t) return ''; const d = Math.round((Date.now() - t) / DAY); return d <= 0 ? T('today') : d === 1 ? T('yesterday') : d < 60 ? d + ' ' + T('days ago') : this.date(t); },
  // "All" plus one button per time control that has its own spider
  spiderTabs(r, sel, pick) {
    const by = r.axesBy || {}, keys = (r.tcs || []).filter(t => by[t]);
    if (!keys.length) return '';
    return h('div', { class: 'row gap wrap pl-sptabs', role: 'tablist' },
      ...[null, ...keys].map(t => h('button', { class: 'btn tiny' + ((sel || null) === t ? ' primary' : ''), role: 'tab', 'aria-selected': String((sel || null) === t), onclick: () => pick(t) }, t ? this.tcName(t) : T('All games'))));
  },
  axesOf(r, sel) { this.fix(r); return (sel && r.axesBy && r.axesBy[sel]) || r.axes; },
  // reports saved before the Clock fix: recompute the spider from what the report kept (time wins are in ends.win.time)
  fix(r) {
    if (!r || r.axesBy || r.fixed2) return r;
    try { r.timeWins = (r.ends && r.ends.win && r.ends.win.time) || 0; if (r.topOpen && r.phases && r.vsStronger) r.axes = this.axes(r); r.fixed2 = true; } catch (e) { }
    return r;
  },
  renderReport(root, r) {
    this.fix(r);
    const tc = this.tc && r.series[this.tc] ? this.tc : r.tcs[0];
    const mainR = (r.ratings.find(x => x.tc === tc) || r.ratings[0] || {});
    const av = r.avatar ? h('img', { class: 'pl-av', src: r.avatar, alt: '', referrerpolicy: 'no-referrer', onerror: e => { e.target.replaceWith(h('div', { class: 'pl-av pl-avl' }, r.user[0].toUpperCase())); } }) : h('div', { class: 'pl-av pl-avl' }, r.user[0].toUpperCase());
    root.append(h('section', { class: 'card pl-head' }, av,
      h('div', { class: 'pl-id' },
        h('h2', { class: 'notr' }, r.title ? h('span', { class: 'pl-title' }, r.title) : '', ' ', r.name || r.user, ' ', h('span', { class: 'pl-flag', title: r.country }, this.flag(r.country))),
        h('div', { class: 'muted small' }, h('a', { href: r.url, target: '_blank', rel: 'noopener' }, '@' + r.user + ' · ' + (r.src === 'li' ? 'Lichess' : 'chess.com')),
          r.joined ? ' · ' + T('joined') + ' ' + this.date(r.joined) : '', r.seen ? ' · ' + T('last online') + ' ' + this.ago(r.seen) : ''),
        h('div', { class: 'small muted' }, `${T('Report from')} ${r.n} ${T('rated games')} (${this.date(r.from)} – ${this.date(r.to)}) · ${T('made')} ${this.ago(r.at)}`)),
      h('div', { class: 'pl-big' }, h('div', { class: 'pl-bign' }, mainR.now || '–'), h('div', { class: 'small muted' }, this.tcName(mainR.tc || tc) + ' ' + T('rating')))));
    // ratings
    root.append(h('div', { class: 'pl-tiles' }, ...r.ratings.map(x => h('button', { class: 'pl-tile' + (x.tc === tc ? ' on' : ''), disabled: !r.series[x.tc], title: r.series[x.tc] ? T('Show this rating history') : T('No games in this period'), onclick: () => { this.tc = x.tc; App.go('player'); } },
      h('small', {}, this.tcName(x.tc)), h('b', {}, x.now + (x.prov ? '?' : '')), h('small', {}, x.best ? T('best') + ' ' + x.best : x.games + ' ' + T('games')))),
      r.puzzle ? h('div', { class: 'pl-tile' }, h('small', {}, r.puzzleLabel), h('b', {}, r.puzzle), h('small', {}, T('tactics'))) : ''));
    if (!r.n) return root.append(h('div', { class: 'card muted' }, T('No rated games in this period, so there is nothing to analyse yet. Choose a longer period.')));
    root.append(this.prepCard(r));
    // spider + its table
    // the rating tiles and the chart buttons choose the same time control
    const sel = this.tc && r.axesBy && r.axesBy[this.tc] ? this.tc : null, AX = this.axesOf(r, sel);
    if (r.v !== 4) this.refresh(r);
    root.append(h('div', { class: 'grid2 pl-row' },
      h('section', { class: 'card' }, h('h3', {}, T('Strengths and weaknesses')),
        r.axesBy ? this.spiderTabs(r, sel, t => { this.tc = t; App.go('player'); }) : h('p', { class: 'small muted', style: 'text-align:center' }, this._upd === r.key ? T('Updating the report for a chart per time control…') : ''),
        AX.length >= 3 ? this.spider(AX) : h('p', { class: 'muted small' }, T('Not enough games for the chart yet.')),
        h('p', { class: 'small muted' }, T('50 on every axis means even results. Estimated from game results, without an engine.'))),
      h('section', { class: 'card' }, h('h3', {}, T('What the chart is made of')),
        h('table', { class: 'tbl pl-axtbl' }, h('tr', {}, h('th', {}, T('Area')), h('th', {}, T('Score')), h('th', {}, T('Games'))),
          ...AX.map(a => h('tr', { title: T(a.help) }, h('td', {}, h('b', {}, T(a.label)), h('div', { class: 'small muted' }, a.est ? T('Too few games in this time control: value from all games') : T(a.help))), h('td', {}, h('b', {}, a.v + (a.est ? '*' : ''))), h('td', { class: 'muted' }, a.k === 'tactics' ? '–' : a.est ? T('all') : a.n)))),
        this.advice({ axes: AX.filter(a => !a.est) }))));
    root.append(Lookalike.card(r));
    // rating history + results
    root.append(h('div', { class: 'grid2 pl-row' },
      h('section', { class: 'card' }, h('h3', {}, `${this.tcName(tc)} ${T('rating history')}`), this.lineChart(r.series[tc] || [])),
      h('section', { class: 'card' }, h('h3', {}, T('Results')),
        this.wdlRow(T('All games'), r.all), this.wdlRow('♔ ' + T('With White'), r.white), this.wdlRow('♚ ' + T('With Black'), r.black),
        ...r.tcs.map(t => this.wdlRow(this.tcName(t), r.byTC[t])),
        this.wdlRow(T('Vs stronger (50+ higher)'), r.vsStronger), this.wdlRow(T('Vs weaker (50+ lower)'), r.vsWeaker),
        h('div', { class: 'pl-form', 'aria-label': T('Last 20 games, oldest first') }, h('small', { class: 'muted' }, T('Last 20') + ': '), ...r.form.map(x => h('span', { class: 'pl-f pl-f' + x, title: x === 'W' ? T('Win') : x === 'L' ? T('Loss') : T('Draw') }, x))))));
    // openings
    root.append(h('div', { class: 'grid2 pl-row' }, this.openCard('♔ ' + T('Openings with White'), r.openings.w), this.openCard('♚ ' + T('Openings with Black'), r.openings.b)));
    // how games end
    const W = r.ends.win, L = r.ends.loss, nw = r.all.w, nl = r.all.l;
    const er = (lab, k, o, n) => o[k] ? h('div', { class: 'pl-er' }, h('span', {}, T(lab)), this.bar(100 * o[k] / n), h('b', {}, `${o[k]} (${Math.round(100 * o[k] / n)}%)`)) : '';
    root.append(h('div', { class: 'grid2 pl-row' },
      h('section', { class: 'card' }, h('h3', {}, T('How the wins came')), nw ? [er('Checkmate', 'mate', W, nw), er('Opponent resigned', 'resign', W, nw), er('Opponent ran out of time', 'time', W, nw), er('Opponent left the game', 'abandon', W, nw), er('Other', 'other', W, nw)] : h('p', { class: 'muted small' }, T('No wins in this period.'))),
      h('section', { class: 'card' }, h('h3', {}, T('How the losses came')), nl ? [er('Got checkmated', 'mate', L, nl), er('Resigned', 'resign', L, nl), er('Ran out of time', 'time', L, nl), er('Left the game', 'abandon', L, nl), er('Other', 'other', L, nl)] : h('p', { class: 'muted small' }, T('No losses in this period.')),
        h('p', { class: 'small muted' }, `${T('Average game')}: ${r.avgMoves} ${T('moves')}. ${T('Short games (25 moves or less)')}: ${r.phases.short.n}, ${T('score')} ${r.phases.short.s ?? '–'}%.`))));
    const mine = [Store.data.profile.chesscom, Store.data.profile.lichess].filter(Boolean).map(x => x.toLowerCase()).includes(r.user.toLowerCase());
    root.append(h('div', { class: 'card row gap wrap' },
      h('button', { class: 'btn', onclick: () => { Scout.data = null; App.go('scout'); setTimeout(() => { const s = $('#scSrc'), u = $('#scUser'); if (s && u) { s.value = r.src; u.value = r.user; Scout.load(); } }, 50); } }, '🔭 ' + T('Opening tree of this player')),
      mine ? h('button', { class: 'btn', onclick: () => App.go('review') }, '🔍 ' + T('Analyse my games with Stockfish')) : '',
      !mine ? h('button', { class: 'btn', onclick: () => { const P = Store.data.profile; if (r.src === 'li') P.lichess = r.user; else P.chesscom = r.user; Store.save(); toast(T('Saved as your username')); App.go('player'); } }, T('This is me')) : ''));
  },
  /* ---------------- opponent prep sheet ---------------- */
  prepSide: 'w',
  prepCard(r) {
    const card = h('section', { class: 'card pl-prep printme', id: 'plPrep' });
    const side = this.prepSide;
    card.append(h('div', { class: 'row between wrap' },
      h('h3', { style: 'margin:0' }, '🎯 ' + T('Prepare for a game against') + ' ' + r.user),
      h('div', { class: 'row gap wrap noprint' },
        h('div', { class: 'seg', style: 'margin:0' }, ...[['w', '♔ ' + T('I play White')], ['b', '♚ ' + T('I play Black')]].map(([k, l]) => h('button', { class: side === k ? 'on' : '', onclick: () => { this.prepSide = k; const old = $('#plPrep'); old.replaceWith(this.prepCard(r)); } }, l))),
        h('button', { class: 'btn tiny', onclick: () => { document.body.classList.add('printing-prep'); window.print(); setTimeout(() => document.body.classList.remove('printing-prep'), 500); } }, '🖨 ' + T('Print')))));
    if (!r.trees) { card.append(h('p', { class: 'muted small' }, T('Analyse this player again to get the prep sheet.'))); return card; }
    const them = side === 'w' ? 'b' : 'w', root = r.trees[them];
    if (!root || root.n < 3) { card.append(h('p', { class: 'muted small' }, `${r.user} ${T('has played too few games as')} ${T(them === 'w' ? 'White' : 'Black')} ${T('in this period. Try a longer period.')}`)); return card; }
    const lines = this.prepLines(root, side);
    card.append(h('p', { class: 'small muted' }, `${T('From')} ${root.n} ${T('of their games as')} ${T(them === 'w' ? 'White' : 'Black')}. ${T('Most likely lines first: at their moves the line follows what they play most; at your moves it follows your repertoire.')}`));
    lines.forEach((L, i) => card.append(this.prepLine(L, i, side)));
    if (!lines.length) card.append(h('p', { class: 'muted small' }, T('No line repeats often enough to predict yet.')));
    // where to steer, what to avoid
    const ops = (r.openings[them] || []).filter(o => o.n >= 4);
    const weak = ops.filter(o => o.s < 50).sort((a, b) => a.s - b.s).slice(0, 3), strong = ops.filter(o => o.s >= 65).sort((a, b) => b.s - a.s).slice(0, 3);
    card.append(h('div', { class: 'grid2' },
      h('div', {}, h('h4', {}, '▼ ' + T('Their weakest openings (steer here)')), weak.length ? h('ul', { class: 'small' }, ...weak.map(o => h('li', {}, `${o.name}: ${o.s}% ${T('in')} ${o.n} ${T('games')}`))) : h('p', { class: 'small muted' }, T('No clear weak spot.'))),
      h('div', {}, h('h4', {}, '▲ ' + T('Their best openings (careful)')), strong.length ? h('ul', { class: 'small' }, ...strong.map(o => h('li', {}, `${o.name}: ${o.s}% ${T('in')} ${o.n} ${T('games')}`))) : h('p', { class: 'small muted' }, T('Nothing stands out.')))));
    card.append(h('h4', {}, T('How to play against them')), h('ul', { class: 'small' }, ...this.styleTips(r).map(t => h('li', {}, t))));
    return card;
  },
  // likely lines: their most played move at their turns, your repertoire (or the most common move) at yours
  prepLines(root, side) {
    const mine = Openings.all().filter(l => l.side === side);
    const myMove = (path) => { const c = mine.filter(l => l.moves.length > path.length && path.every((m, i) => l.moves[i] === m)); return c.length ? c[0].moves[path.length] : null; };
    const theirTurn = d => (d % 2 === 0) === (side === 'b');
    // at their moves: their most played move, if they choose it 30%+ of the time from there; at yours: your repertoire move,
    // or the most common reply. A line ends when fewer than 4% of their games are still in it.
    const keep = n => n >= 3 && n >= root.n * 0.04;
    const walk = (node, path, pct = []) => {
      pct = pct.slice();
      while (path.length < 12) {
        const kids = Object.entries(node.k).sort((a, b) => b[1].n - a[1].n); if (!kids.length) break;
        let pick = null; const theirs = theirTurn(path.length);
        if (theirs) pick = kids[0][1].n >= node.n * 0.3 ? kids[0] : null;
        else { const mm = myMove(path); pick = mm ? (node.k[mm] ? [mm, node.k[mm]] : null) : kids[0]; }
        if (!pick || !keep(pick[1].n)) break;
        pct[path.length] = theirs ? Math.round(100 * pick[1].n / node.n) : null;
        path.push(pick[0]); node = pick[1];
      }
      return { moves: path.slice(), node, pct };
    };
    const out = [];
    const main = walk(root, []); if (main.moves.length) out.push(main);
    // branches: their other common choices (20%+ from that position) in the first moves
    let node = root; const path = [];
    for (let d = 0; d < Math.min(8, main.moves.length) && out.length < 5; d++) {
      if (theirTurn(d)) {
        const kids = Object.entries(node.k).sort((a, b) => b[1].n - a[1].n);
        for (const [m, c] of kids) if (m !== main.moves[d] && c.n >= node.n * 0.12 && keep(c.n) && out.length < 5) { const pc = main.pct.slice(0, d); pc[d] = Math.round(100 * c.n / node.n); out.push(walk(c, path.concat([m]), pc)); }
      }
      node = node.k[main.moves[d]]; path.push(main.moves[d]); if (!node) break;
    }
    return out.map(L => ({ ...L, share: Math.round(100 * L.node.n / root.n), score: Math.round(100 * L.node.p / L.node.n), cover: this.coverage(L.moves, side, mine) }));
  },
  coverage(moves, side, mine) {
    const common = l => { let i = 0; while (i < moves.length && i < l.moves.length && l.moves[i] === moves[i]) i++; return i; };
    let best = null, k = 0; for (const l of mine) { const c = common(l); if (c > k) { k = c; best = l; } }
    if (best && (k >= moves.length || k >= best.moves.length)) return { kind: 'full', line: best, k };
    let sug = null, ks = 0;
    for (const c of Openings.courses().filter(c => c.side === side)) for (const l of c.lines) { const n = common(l); if (n > ks) { ks = n; sug = Openings.shape(c, l); } }
    return { kind: best && k >= 2 ? 'part' : 'none', line: best, k, sug: ks >= Math.min(4, moves.length) && (!best || ks > k) ? sug : null, ks };
  },
  prepLine(L, i, side) {
    const c = new Chess(); let nm = null; for (const m of L.moves) { try { c.move(m); } catch (e) { break; } const x = window.OPENINGS && OPENINGS[c.fen().split(' ').slice(0, 4).join(' ')]; if (x) nm = x[1]; }
    const cv = L.cover, theirScore = L.score;
    // their moves carry how often they choose them from that position: 1.e4 (46%)
    const pgn = L.moves.map((m, k) => (k % 2 === 0 ? (k / 2 + 1) + '.' : (k === 0 ? '1...' : '')) + m + (L.pct && L.pct[k] != null ? ` (${L.pct[k]}%)` : '')).join(' ');
    const covTxt = cv.kind === 'full' ? h('p', { class: 'small good' }, '✓ ' + T('Your repertoire covers this') + ': ', h('b', {}, cv.line.name))
      : cv.kind === 'part' ? h('p', { class: 'small warn' }, `⚠ ${T('Your repertoire covers it until move')} ${Math.floor(cv.k / 2) + 1} (${cv.line.name}), ${T('then they leave it.')}`)
      : h('p', { class: 'small bad' }, '✗ ' + T('Not in your repertoire.'));
    return h('div', { class: 'pl-line-prep' },
      h('div', { class: 'row between wrap' }, h('b', {}, `${i + 1}. ${nm || T('Line')} `), h('span', { class: 'small muted' }, `${L.share}% ${T('of their games reach the end of this line')} · ${T('they score')} ${theirScore}%`)),
      h('div', { class: 'mono small' }, pgn), covTxt,
      h('div', { class: 'row gap wrap noprint' },
        cv.line && cv.kind !== 'none' ? h('button', { class: 'btn tiny primary', onclick: () => Openings.startQueue([cv.line], 'drill') }, '🎯 ' + T('Drill my line')) : '',
        cv.sug ? h('button', { class: 'btn tiny', onclick: () => Openings.startQueue([cv.sug], 'study') }, '📖 ' + T('Study') + ': ' + cv.sug.name) : '',
        h('button', { class: 'btn tiny', onclick: () => App.go('explorer', { fen: c.fen() }) }, T('Open in Explorer'))));
  },
  styleTips(r) {
    const t = [], pct = (a, b) => b ? Math.round(100 * a / b) : 0;
    const tl = pct(r.timeLosses, r.n); if (tl >= 8) t.push(`${T('They lose')} ${tl}% ${T('of their games on time: keep the position complicated and the clock running.')}`);
    if (r.phases.long.n >= 5 && r.phases.long.s < 45) t.push(`${T('They score only')} ${r.phases.long.s}% ${T('in long games: trade pieces and head for an endgame.')}`);
    if (r.phases.long.n >= 5 && r.phases.long.s >= 60) t.push(`${T('They are strong in long games')} (${r.phases.long.s}%): ${T('look for chances in the middlegame instead of simplifying.')}`);
    if (r.phases.short.n >= 5 && r.phases.short.s >= 65) t.push(`${T('Many quick wins')} (${r.phases.short.s}% ${T('in games of 25 moves or less')}): ${T('watch for early tactics and king safety.')}`);
    if (r.vsStronger.n >= 5 && r.vsStronger.s < 30) t.push(T('They struggle against stronger players: play actively and set problems.'));
    const L = r.ends.loss || {}; const nl = r.all.l || 0;
    if (nl >= 5 && pct(L.resign || 0, nl) >= 70) t.push(T('They resign quickly once worse: a clear advantage is usually enough.'));
    if (r.acc != null && r.accN >= 5) t.push(`${T('Their average accuracy is')} ${r.acc}%.`);
    if (!t.length) t.push(T('No clear pattern: play your normal game and stay solid.'));
    return t;
  },
  bar(pct) { return h('span', { class: 'pl-bar' }, h('i', { style: `width:${Math.max(2, Math.min(100, pct))}%` })); },
  wdlRow(label, o) {
    if (!o || !o.n) return '';
    const pc = x => 100 * x / o.n;
    return h('div', { class: 'pl-wdl', title: `${o.w} ${T('wins')}, ${o.d} ${T('draws')}, ${o.l} ${T('losses')}` },
      h('span', { class: 'pl-wl' }, label), h('span', { class: 'pl-st' }, h('i', { class: 'w', style: `width:${pc(o.w)}%` }), h('i', { class: 'd', style: `width:${pc(o.d)}%` }), h('i', { class: 'l', style: `width:${pc(o.l)}%` })),
      h('b', {}, o.s + '%'), h('small', { class: 'muted' }, `${o.w}/${o.d}/${o.l}`));
  },
  openCard(title, list) {
    const best = list.filter(o => o.n >= 5).sort((a, b) => b.s - a.s)[0], worst = list.filter(o => o.n >= 5).sort((a, b) => a.s - b.s)[0];
    return h('section', { class: 'card' }, h('h3', {}, title),
      list.length ? h('table', { class: 'tbl pl-op' }, h('tr', {}, h('th', {}, T('Opening')), h('th', {}, T('Games')), h('th', {}, T('Score'))),
        ...list.map(o => h('tr', {}, h('td', {}, o.name, o === best && best !== worst ? h('span', { class: 'pill ok' }, '▲ ' + T('best')) : o === worst && best !== worst ? h('span', { class: 'pill warn' }, '▼ ' + T('weakest')) : ''), h('td', {}, o.n), h('td', { class: 'pl-sc' }, this.bar(o.s), h('b', {}, o.s + '%'))))) : h('p', { class: 'muted small' }, T('No opening names in these games.')),
      h('p', { class: 'small muted' }, T('Score = points per game: a win is 1, a draw ½. ▲/▼ only for openings played 5+ times.')));
  },
  advice(r) {
    const tips = { open: ['Study and drill the opening courses', 'openings'], middle: ['Tactics and calculation every day', 'tactics'], end: ['Practise the endgame positions', 'endgames'],
      time: ['Play longer time controls and move faster in easy positions', 'play'], strong: ['Guess the move through master games', 'guess'], acc: ['Review your games with Stockfish', 'review'], tactics: ['Rated puzzles and Puzzle Rush', 'tactics'] };
    const s = r.axes.slice().sort((a, b) => a.v - b.v);
    if (s.length < 2) return '';
    const weak = s.slice(0, 2), strong = s.slice(-1);
    return h('div', { class: 'pl-adv' },
      h('p', { class: 'small' }, h('b', { class: 'good' }, '▲ ' + T('Strongest') + ': '), strong.map(a => T(a.label)).join(', ')),
      h('p', { class: 'small' }, h('b', { class: 'bad' }, '▼ ' + T('Work on') + ': '), weak.map(a => T(a.label)).join(', ')),
      h('div', { class: 'row gap wrap' }, ...weak.map(a => h('button', { class: 'btn tiny primary', onclick: () => App.go(tips[a.k][1]) }, T(tips[a.k][0]) + ' →'))));
  },

  /* ---------------- charts (inline SVG, app colours) ---------------- */
  spider(axes) {
    const N = axes.length, S = 320, c = S / 2, R = 112;
    const pt = (i, v) => { const a = -Math.PI / 2 + 2 * Math.PI * i / N; return [c + R * v / 100 * Math.cos(a), c + R * v / 100 * Math.sin(a)]; };
    const ns = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
    const svg = el('svg', { viewBox: `-40 -6 ${S + 80} ${S + 12}`, class: 'pl-spider', role: 'img', 'aria-label': axes.map(a => `${a.label} ${a.v}`).join(', ') });
    for (const lv of [25, 50, 75, 100]) svg.append(el('polygon', { points: axes.map((_, i) => pt(i, lv).join(',')).join(' '), class: lv === 50 ? 'g50' : 'g' }));
    axes.forEach((_, i) => { const [x, y] = pt(i, 100); svg.append(el('line', { x1: c, y1: c, x2: x, y2: y, class: 'g' })); });
    svg.append(el('polygon', { points: axes.map((a, i) => pt(i, a.v).join(',')).join(' '), class: 'area' }));
    axes.forEach((a, i) => {
      const [x, y] = pt(i, a.v); const d = el('circle', { cx: x, cy: y, r: 5, class: 'dot' + (a.est ? ' est' : ''), tabindex: 0 }); const tt = el('title', {}); tt.textContent = `${T(a.label)}: ${a.v}${a.est ? ' *' : ''} (${a.est ? T('too few games in this time control, so this is the value from all games') : T(a.help)})`; d.append(tt); svg.append(d);
      const [lx, ly] = pt(i, 122); const t = el('text', { x: lx, y: ly, class: 'lab', 'text-anchor': Math.abs(lx - c) < 8 ? 'middle' : lx > c ? 'start' : 'end', 'dominant-baseline': 'middle' });
      t.textContent = `${T(a.label)} ${a.v}${a.est ? '*' : ''}`; svg.append(t);
    });
    if (axes.some(a => a.est)) return h('div', { class: 'pl-spwrap' }, svg, h('p', { class: 'small muted', style: 'text-align:center;margin:2px 0 0' }, '* ' + T('Too few games in this time control for that area, so it shows the value from all games.')));
    const t50 = el('text', { x: c + 3, y: c - R / 2 - 3, class: 'tick' }); t50.textContent = '50'; svg.append(t50);
    return h('div', { class: 'pl-spwrap' }, svg);
  },
  lineChart(pts) {
    if (pts.length < 2) return h('p', { class: 'muted small' }, T('Not enough games in this time control.'));
    const W = 560, H = 220, L = 42, Rr = 10, Tp = 12, B = 26;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    let y0 = Math.min(...ys), y1 = Math.max(...ys); const pad = Math.max(20, (y1 - y0) * 0.12); y0 = Math.floor((y0 - pad) / 50) * 50; y1 = Math.ceil((y1 + pad) / 50) * 50;
    const x0 = xs[0], x1 = xs[xs.length - 1] || x0 + 1;
    const X = t => L + (W - L - Rr) * (t - x0) / Math.max(1, x1 - x0), Y = v => Tp + (H - Tp - B) * (1 - (v - y0) / Math.max(1, y1 - y0));
    const ns = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'pl-line', role: 'img', 'aria-label': `${T('Rating from')} ${ys[0]} ${T('to')} ${ys[ys.length - 1]}` });
    const step = (y1 - y0) / 4; for (let k = 0; k <= 4; k++) { const v = Math.round(y0 + k * step), y = Y(v); svg.append(el('line', { x1: L, x2: W - Rr, y1: y, y2: y, class: 'g' })); const t = el('text', { x: L - 6, y, class: 'tick', 'text-anchor': 'end', 'dominant-baseline': 'middle' }); t.textContent = v; svg.append(t); }
    for (const t of [x0, x1]) { const tx = el('text', { x: X(t), y: H - 6, class: 'tick', 'text-anchor': t === x0 ? 'start' : 'end' }); tx.textContent = new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); svg.append(tx); }
    svg.append(el('polyline', { points: pts.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' '), class: 'ln' }));
    const last = pts[pts.length - 1]; svg.append(el('circle', { cx: X(last[0]), cy: Y(last[1]), r: 4.5, class: 'dot' }));
    const lt = el('text', { x: X(last[0]) - 6, y: Y(last[1]) - 10, class: 'lab', 'text-anchor': 'end' }); lt.textContent = last[1]; svg.append(lt);
    // hover: crosshair and value
    const cross = el('line', { y1: Tp, y2: H - B, class: 'cross', visibility: 'hidden' }), hd = el('circle', { r: 4.5, class: 'dot', visibility: 'hidden' });
    svg.append(cross, hd);
    const tip = h('div', { class: 'pl-tip', hidden: true }), wrap = h('div', { class: 'pl-linewrap' }, svg, tip);
    const move = e => {
      const b = svg.getBoundingClientRect(); const x = (e.touches ? e.touches[0].clientX : e.clientX) - b.left; const tx = x0 + (x / b.width * W - L) / (W - L - Rr) * (x1 - x0);
      let best = pts[0]; for (const p of pts) if (Math.abs(p[0] - tx) < Math.abs(best[0] - tx)) best = p;
      const px = X(best[0]), py = Y(best[1]);
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible'); hd.setAttribute('cx', px); hd.setAttribute('cy', py); hd.setAttribute('visibility', 'visible');
      tip.hidden = false; tip.textContent = `${best[1]} · ${new Date(best[0]).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
      tip.style.left = Math.min(b.width - 110, Math.max(0, px / W * b.width - 50)) + 'px'; tip.style.top = Math.max(0, py / H * b.height - 34) + 'px';
    };
    const out = () => { cross.setAttribute('visibility', 'hidden'); hd.setAttribute('visibility', 'hidden'); tip.hidden = true; };
    svg.addEventListener('mousemove', move); svg.addEventListener('touchmove', move, { passive: true }); svg.addEventListener('mouseleave', out); svg.addEventListener('touchend', out);
    const chg = ys[ys.length - 1] - ys[0];
    return h('div', {}, wrap, h('p', { class: 'small muted' }, `${pts.length} ${T('games')} · ${T('from')} ${ys[0]} ${T('to')} ${ys[ys.length - 1]} (${chg >= 0 ? '+' : ''}${chg}) · ${T('peak')} ${Math.max(...ys)}`));
  }
};
window.Player = Player;
