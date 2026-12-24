/* My Games: import from chess.com / Lichess, Stockfish review, mistakes -> personal puzzles, weakness profile */
'use strict';
const Review = {
  fetched: [], cur: null, ply: 0, board: null, running: false,
  render(root, args = {}) {
    if (args.id) { this.cur = Store.data.games.analyzed[args.id]; this.ply = 0; this.autoListen = !!args.listen; }
    if (this.cur) return this.renderGame(root);
    const P = Store.data.profile;
    const A = Object.values(Store.data.games.analyzed).filter(g => !g.spectator).sort((a, b) => b.date - a.date);
    root.append(
      h('div', { class: 'card' },
        h('h2', {}, 'My games: the most important training there is'),
        h('p', {}, 'Your own mistakes are your curriculum. Import your games, let Stockfish find the turning points, and every serious mistake becomes a personal puzzle in Tactics → My games. Before you look at the engine, ALWAYS go over the game yourself first: what was your plan, and where did you go wrong?'),
        h('div', { class: 'row gap wrap' },
          h('input', { id: 'rCC', placeholder: 'chess.com username', value: P.chesscom }),
          h('button', { class: 'btn primary', onclick: () => this.fetchChesscom() }, 'Fetch chess.com games'),
          h('input', { id: 'rLI', placeholder: 'lichess username', value: P.lichess }),
          h('button', { class: 'btn', onclick: () => this.fetchLichess() }, 'Fetch Lichess games')),
        h('details', {}, h('summary', {}, T('Or analyse any game: paste a PGN or open a PGN file (an OTB game, a master game…)')),
          h('textarea', { id: 'rPgn', rows: 5, placeholder: '[Event "..."]\n1. e4 e5 ...' }),
          h('label', { class: 'btn small', style: 'margin:6px 0' }, '📂 ' + T('Open a PGN file'), h('input', { type: 'file', accept: '.pgn,.txt,application/x-chess-pgn,text/plain', style: 'display:none', onchange: async e => { const f = e.target.files[0]; if (!f) return; const t = await f.text(); $('#rPgn').value = this.firstGame(t); $('#rPgn').closest('details').open = true; toast(T('Game loaded: choose your side and press Analyse.')); } })),
          h('div', { class: 'row gap' }, h('label', {}, T('I was') + ' ', h('select', { id: 'rPgnSide' }, h('option', { value: 'w' }, T('White')), h('option', { value: 'b' }, T('Black')), h('option', { value: 'x' }, T('Neither (someone else\'s game)')))),
            h('button', { class: 'btn', onclick: () => this.analysePasted() }, 'Analyse PGN'))),
        h('div', { id: 'rFetched' })),
      window.AutoImport ? AutoImport.card() : '',
      this.profileCard(A),
      h('div', { class: 'card' }, h('h3', {}, `Analysed games (${A.length})`),
        A.length ? h('table', { class: 'tbl games' }, h('tr', {}, ...['Game', 'Result', 'Accuracy', '??', '?', ''].map(x => h('th', {}, x))),
          ...A.map(g => h('tr', {},
            h('td', { class: 'who' }, h('div', {}, g.opp + (g.oppRating ? ` (${g.oppRating})` : '')),
              h('div', { class: 'small muted' }, new Date(g.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + (g.opening ? ' · ' + g.opening : ''))),
            h('td', { class: g.result === 'win' ? 'good' : g.result === 'loss' ? 'bad' : '' }, g.result),
            h('td', {}, g.accuracy + '%'), h('td', {}, g.counts.blunder), h('td', {}, g.counts.mistake),
            h('td', { class: 'act' }, h('button', { class: 'link', onclick: () => App.go('review', { id: g.id }) }, 'open'))))) : h('p', { class: 'muted' }, 'No games analysed yet.')));
    if (this.fetched.length) this.showFetched();
  },
  profileCard(A) {
    if (A.length < 1) return '';
    const n = A.length, sum = k => A.reduce((s, g) => s + (g[k] || 0), 0);
    const ph = { opening: 0, middlegame: 0, endgame: 0 }, tt = { yes: 0, total: 0 };
    A.forEach(g => { for (const k in ph) ph[k] += (g.phaseErrors || {})[k] || 0; tt.yes += g.timeTroubleErrors || 0; tt.total += (g.counts.blunder + g.counts.mistake); });
    const ops = {};
    A.forEach(g => { const k = (g.color === 'w' ? 'White: ' : 'Black: ') + (g.openingFamily || '?'); const o = ops[k] ||= { w: 0, d: 0, l: 0 }; o[g.result === 'win' ? 'w' : g.result === 'loss' ? 'l' : 'd']++; });
    const worstPhase = Object.entries(ph).sort((a, b) => b[1] - a[1])[0];
    const devs = A.filter(g => g.deviation).length;
    const recs = [];
    if (worstPhase[1] > 0) recs.push(`Most of your errors come in the <b>${worstPhase[0]}</b> (${worstPhase[1]} of ${ph.opening + ph.middlegame + ph.endgame}). ` +
      ({ opening: 'Drill your repertoire daily and learn the plans behind the moves.', middlegame: 'Do more tactics, plus CCT (checks, captures, threats) before every move in your games.', endgame: 'Spend more time in the Endgame academy, and play out won positions against the engine.' })[worstPhase[0]]);
    if (tt.total && tt.yes / tt.total > 0.25) recs.push(`<b>${Math.round(100 * tt.yes / tt.total)}%</b> of your mistakes happen when you are short of time. Play longer time controls (15+10 or slower) and spend time on critical moves early instead of easy ones.`);
    if (devs) recs.push(`You left your repertoire early in <b>${devs}</b> game(s). Check those spots and review the lines.`);
    return h('div', { class: 'card' }, h('h3', {}, 'Your weakness profile'),
      h('div', { class: 'stats' },
        stat('Avg accuracy', Math.round(sum('accuracy') / n) + '%'), stat('Blunders / game', (A.reduce((s, g) => s + g.counts.blunder, 0) / n).toFixed(1)),
        stat('Opening errors', ph.opening), stat('Middlegame errors', ph.middlegame), stat('Endgame errors', ph.endgame), stat('In time trouble', tt.yes)),
      h('ul', {}, ...recs.map(r => h('li', { html: r }))),
      h('h3', {}, T('Your leaks (mistake types)')), Patterns.card(6),
      h('details', {}, h('summary', {}, 'Results by opening'), h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Opening'), h('th', {}, 'W'), h('th', {}, 'D'), h('th', {}, 'L')),
        ...Object.entries(ops).sort((a, b) => (b[1].w + b[1].d + b[1].l) - (a[1].w + a[1].d + a[1].l)).map(([k, o]) => h('tr', {}, h('td', {}, k), h('td', {}, o.w), h('td', {}, o.d), h('td', {}, o.l))))));
  },
  // recent games of a chess.com user, newest first
  async gamesCC(u) {
    const r = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/archives`); if (!r.ok) throw new Error(r.status);
    const a = await r.json();
    let games = [];
    for (const m of (a.archives || []).slice(-2).reverse()) { const j = await (await fetch(m)).json(); games = games.concat(j.games || []); }
    games = games.filter(g => g.rules === 'chess' && g.pgn).sort((a, b) => b.end_time - a.end_time).slice(0, 40);
    return games.map(g => {
      const color = g.white.username.toLowerCase() === u.toLowerCase() ? 'w' : 'b';
      const me = color === 'w' ? g.white : g.black, op = color === 'w' ? g.black : g.white;
      const res = me.result === 'win' ? 'win' : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(me.result) ? 'draw' : 'loss';
      return { id: 'cc:' + g.url.split('/').pop(), pgn: g.pgn, color, opp: op.username, oppRating: op.rating, myRating: me.rating, result: res, date: g.end_time * 1000, tc: g.time_class, rated: g.rated !== false, url: g.url };
    });
  },
  async gamesLI(u) {
    const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(u)}?max=40&pgnInJson=true&clocks=true`, { headers: { Accept: 'application/x-ndjson' } }); if (!r.ok) throw new Error(r.status);
    return (await r.text()).trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(g => g.variant === 'standard' && g.pgn && !['aborted', 'noStart'].includes(g.status)).map(g => {
      const color = g.players.white.user && g.players.white.user.name.toLowerCase() === u.toLowerCase() ? 'w' : 'b';
      const me = color === 'w' ? g.players.white : g.players.black, op = color === 'w' ? g.players.black : g.players.white;
      const res = !g.winner ? 'draw' : (g.winner === (color === 'w' ? 'white' : 'black') ? 'win' : 'loss');
      return { id: 'li:' + g.id, pgn: g.pgn, color, opp: op.user ? op.user.name : 'AI', oppRating: op.rating, myRating: me.rating, result: res, date: g.lastMoveAt || g.createdAt, tc: g.speed, rated: g.rated, url: 'https://lichess.org/' + g.id };
    });
  },
  async fetchChesscom() {
    const u = $('#rCC').value.trim().toLowerCase(); if (!u) return;
    Store.data.profile.chesscom = u; Store.save();
    $('#rFetched').innerHTML = '<p class="muted">Fetching…</p>';
    try {
      this.fetched = await this.gamesCC(u);
      const latest = this.fetched.find(g => g.tc === 'rapid') || this.fetched[0];
      if (latest) { Store.data.profile.currentRating = latest.myRating; Store.save(); }
      this.showFetched();
    } catch (e) { $('#rFetched').innerHTML = '<p class="bad">Could not fetch games. Check the username and your internet connection.</p>'; }
  },
  async fetchLichess() {
    const u = $('#rLI').value.trim(); if (!u) return;
    Store.data.profile.lichess = u; Store.save();
    $('#rFetched').innerHTML = '<p class="muted">Fetching…</p>';
    try { this.fetched = await this.gamesLI(u); this.showFetched(); }
    catch (e) { $('#rFetched').innerHTML = '<p class="bad">Could not fetch games.</p>'; }
  },
  showFetched() {
    const el = $('#rFetched'); if (!el) return; el.innerHTML = '';
    const An = Store.data.games.analyzed;
    const pending = this.fetched.filter(g => !An[g.id]);
    el.append(h('div', { class: 'row gap' }, h('button', { class: 'btn primary', disabled: this.running || !pending.length, onclick: () => this.batch(pending.slice(0, 5)) }, `Analyse the 5 most recent new games`), h('span', { id: 'rProg', class: 'muted small' })),
      h('table', { class: 'tbl games' }, ...this.fetched.map(g => h('tr', {},
        h('td', { class: 'who' }, h('div', {}, (g.color === 'w' ? '♔ ' : '♚ ') + 'vs ' + g.opp + (g.oppRating ? ' (' + g.oppRating + ')' : '')),
          h('div', { class: 'small muted' }, new Date(g.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' · ' + (g.tc || ''))),
        h('td', { class: g.result === 'win' ? 'good' : g.result === 'loss' ? 'bad' : '' }, g.result),
        h('td', { class: 'act' }, An[g.id] ? h('button', { class: 'link', onclick: () => App.go('review', { id: g.id }) }, 'open') : h('button', { class: 'link', disabled: this.running, onclick: () => this.batch([g]) }, 'analyse'))))));
  },
  async batch(list) {
    if (this.running) return; this.running = true;
    try {
      for (let i = 0; i < list.length; i++) {
        await this.analyse(list[i], (k, n) => { const p = $('#rProg'); if (p) p.textContent = `Game ${i + 1}/${list.length}: move ${k}/${n}…`; });
      }
    } finally { this.running = false; }
    toast(list.every(g => g.spectator) ? T('Analysis done.') : 'Analysis done. Your mistakes were added to Tactics → My games.');
    if (App.page === 'review' && !this.cur) App.go('review');
  },
  // a PGN file can hold many games: take the first one
  firstGame(t) { const parts = t.replace(/\r/g, '').split(/\n(?=\[Event )/); return (parts.find(p => /\d\./.test(p)) || t).trim(); },
  analysePasted() {
    const txt = this.firstGame($('#rPgn').value.trim()); if (!txt) return;
    const c = new Chess(); try { c.loadPgn(txt); } catch (e) { return toast('Could not read that PGN.'); }
    const hd = c.header ? c.getHeaders ? c.getHeaders() : c.header() : {};
    const pick = $('#rPgnSide').value, spectator = pick === 'x', color = spectator ? 'w' : pick;
    const resTag = hd.Result || '*';
    const result = resTag === '1/2-1/2' ? 'draw' : resTag === '*' ? 'draw' : (resTag === '1-0') === (color === 'w') ? 'win' : 'loss';
    const opp = spectator ? `${hd.White || T('White')} – ${hd.Black || T('Black')}` : (color === 'w' ? hd.Black : hd.White) || 'Opponent';
    const id = 'pgn:' + Date.now().toString(36);
    // when the review is done, open the game so the deep analysis is one tap away
    this.batch([{ id, pgn: txt, color, spectator, opp, result, date: Date.now(), tc: 'pgn' }]).then(() => { if (Store.data.games.analyzed[id] && App.page === 'review') App.go('review', { id }); });
  },
  repertoireCheck(sans, color) {
    // ply where user left repertoire while a line still continued
    const lines = Openings.all().filter(l => l.side === color);
    for (let i = 0; i < sans.length; i++) {
      const cont = lines.filter(l => l.moves.length > i && l.moves.slice(0, i).every((m, k) => m === sans[k]));
      if (!cont.length) return null;
      const userPly = (i % 2 === 0) === (color === 'w');
      if (userPly && !cont.some(l => l.moves[i] === sans[i])) return { ply: i, played: sans[i], expected: [...new Set(cont.map(l => l.moves[i]))].join(' / ') };
    }
    return null;
  },
  async analyse(g, progress) {
    const c = new Chess(); c.loadPgn(g.pgn);
    const hist = c.history({ verbose: true });
    const clocks = [...g.pgn.matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map(m => +m[1] * 3600 + +m[2] * 60 + +m[3]);
    const initClock = clocks.length ? Math.max(clocks[0], clocks[1] || 0) : null;
    const fens = [hist.length ? hist[0].before : c.fen()].concat(hist.map(m => m.after));
    const depth = Store.data.settings.depth || 13;
    const evals = []; // white POV cp
    const bests = [];
    for (let i = 0; i < fens.length; i++) {
      progress && progress(i, fens.length);
      const t = new Chess(fens[i]);
      if (t.isCheckmate()) { evals.push(t.turn() === 'w' ? -10000 : 10000); bests.push(null); continue; }
      if (t.isDraw()) { evals.push(0); bests.push(null); continue; }
      if (g.background && window.AutoImport) await AutoImport.waitTurn();
      const r = await Engine.analyse(fens[i], { depth: g.background ? Math.min(depth, 12) : depth });
      if (!r) throw new Error('engine');
      evals.push(t.turn() === 'w' ? r.score : -r.score); bests.push(r.best);
    }
    const sans = hist.map(m => m.san), tags = [], counts = { inaccuracy: 0, mistake: 0, blunder: 0 }, phaseErrors = { opening: 0, middlegame: 0, endgame: 0 };
    let accSum = 0, accN = 0, tte = 0;
    const label = `vs ${g.opp}, ${new Date(g.date).toLocaleDateString()}`;
    const MP = Store.data.games.myPuzzles;
    for (let i = 0; i < hist.length; i++) {
      const mover = i % 2 === 0 ? 'w' : 'b';
      if (mover !== g.color) { tags.push(''); continue; }
      const sgn = mover === 'w' ? 1 : -1;
      const wb = winPct(sgn * evals[i]), wa = winPct(sgn * evals[i + 1]);
      const drop = Math.max(0, wb - wa);
      const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
      accSum += acc; accN++;
      let tag = drop >= 30 ? 'blunder' : drop >= 20 ? 'mistake' : drop >= 10 ? 'inaccuracy' : '';
      if (tag && hist[i].from + hist[i].to + (hist[i].promotion || '') === bests[i]) tag = '';
      tags.push(tag);
      if (!tag) continue;
      counts[tag]++;
      if (tag !== 'inaccuracy') {
        const moveNo = Math.floor(i / 2) + 1;
        const mat = new Chess(fens[i]).board().flat().filter(Boolean).reduce((s, p) => s + ({ q: 9, r: 5, b: 3, n: 3 }[p.type] || 0), 0);
        const phase = moveNo <= 12 ? 'opening' : mat <= 26 ? 'endgame' : 'middlegame';
        phaseErrors[phase]++;
        if (clocks[i] != null && initClock && (clocks[i] < 30 || clocks[i] < initClock * 0.1)) tte++;
        if (!g.spectator && bests[i] && wb > 12 && !MP.some(p => p.fen === fens[i]))
          MP.push({ id: g.id + ':' + i, fen: fens[i], best: bests[i], bestScore: sgn * evals[i], played: `${moveNo}${mover === 'w' ? '.' : '...'}${sans[i]}`, label, card: null, phase });
      }
    }
    const on = openingName(c);
    const dev = this.repertoireCheck(sans, g.color);
    const summary = {
      id: g.id, date: g.date, opp: g.opp, oppRating: g.oppRating, result: g.result, color: g.color, url: g.url, tc: g.tc, spectator: !!g.spectator,
      opening: on ? on[0] + ' ' + on[1] : '', openingFamily: on ? on[1].split(':')[0] : '?',
      sans, evals, bests, tags, counts, phaseErrors, timeTroubleErrors: tte, accuracy: accN ? Math.round(accSum / accN) : 0, deviation: dev
    };
    Store.data.games.analyzed[g.id] = summary;
    Store.logActivity('gamesAnalysed'); Store.save();
    return summary;
  },
  /* --------- game viewer ---------- */
  renderGame(root) {
    const g = this.cur;
    document.body.classList.add('focus');
    const res = g.spectator ? '' : g.result === 'win' ? '🏆 ' + T('You won') : g.result === 'loss' ? T('You lost') : '½ ' + T('Draw');
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'gBoard' }),
        h('div', { class: 'ctrlbar' },
          h('button', { class: 'btn', 'aria-label': T('Start'), onclick: () => { this.stopListen(); this.goto(0); } }, '⏮'),
          h('button', { class: 'btn', 'aria-label': T('Back'), onclick: () => { this.stopListen(); this.goto(this.ply - 1); } }, '◀'),
          h('button', { class: 'btn', 'aria-label': T('Forward'), onclick: () => { this.stopListen(); this.goto(this.ply + 1); } }, '▶'),
          h('button', { class: 'btn', 'aria-label': T('End'), onclick: () => { this.stopListen(); this.goto(g.sans.length); } }, '⏭'),
          h('span', { class: 'grow' }),
          h('button', { class: 'btn wide', onclick: () => { this.stopListen(); this.nextError(); } }, T('Next mistake'))),
        h('canvas', { id: 'gGraph', width: 600, height: 90 })),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('div', {}, h('h2', { style: 'margin:0' }, `${res ? res + ' · ' : ''}${T('vs')} ${g.opp}`),
            h('div', { class: 'small muted' }, [g.opening, g.accuracy + '% ' + T('accuracy'), `${g.counts.blunder} ?? · ${g.counts.mistake} ? · ${g.counts.inaccuracy} ?!`].filter(Boolean).join(' · '))),
            h('button', { class: 'link', onclick: () => { this.stopListen(); this.cur = null; App.go('review'); } }, '← ' + T('Games'))),
          h('div', { class: 'row gap wrap', style: 'margin:10px 0 4px' },
            h('button', { class: 'btn primary', id: 'gListen', onclick: () => this.listening ? this.stopListen() : this.listen() }, '🔊 ' + T('Listen to the review')),
            h('button', { class: 'btn', onclick: () => { this.stopListen(); App.go('play', { fen: this.board.fen(), orientation: g.color }); } }, T('Play from here')),
            h('button', { class: 'btn', id: 'gDeepBtn', onclick: () => this.showDeep() }, '📖 ' + T('Deep analysis'))),
          h('div', { class: 'caption', id: 'gSay', 'aria-live': 'polite' }),
          g.deviation ? h('p', { class: 'warnbox' }, `${T('Repertoire check')}: ${T('on move')} ${Math.floor(g.deviation.ply / 2) + 1} ${T('you played')} ${g.deviation.played}; ${T('your repertoire says')} ${g.deviation.expected}.`) : '',
          h('div', { id: 'gInfo' }),
          h('div', { class: 'movelist', id: 'gMoves' }),
          g.url ? h('p', { class: 'small' }, h('a', { href: g.url, target: '_blank', rel: 'noopener' }, T('Open the original game'))) : ''))),
      h('div', { id: 'gDeep', class: 'deep' }));
    this.board = new Board($('#gBoard'), { orientation: g.color, interactive: false });
    const ml = $('#gMoves');
    g.sans.forEach((s, i) => {
      if (i % 2 === 0) ml.append(h('span', { class: 'no' }, (i / 2 + 1) + '.'));
      ml.append(h('span', { class: 'mv ' + (g.tags[i] || ''), 'data-i': i + 1, onclick: () => { this.stopListen(); this.goto(i + 1); } }, s + ({ blunder: '??', mistake: '?', inaccuracy: '?!' }[g.tags[i]] || '')));
    });
    const cv = $('#gGraph');
    cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(); this.stopListen(); this.goto(Math.round((e.clientX - r.left) / r.width * g.sans.length)); });
    document.onkeydown = e => { if (App.page !== 'review' || !this.cur) return; if (e.key === 'ArrowRight') this.goto(this.ply + 1); if (e.key === 'ArrowLeft') this.goto(this.ply - 1); };
    this.goto(this.ply);
    if (this.autoListen) { this.autoListen = false; setTimeout(() => this.listen(), 400); }
  },
  /* the review read aloud: the result, then each turning point on the board, then what to train */
  reviewScript() {
    const g = this.cur, mine = i => g.spectator ? true : (i % 2 === 0) === (g.color === 'w');
    const who = i => g.spectator ? (i % 2 === 0 ? T('White') : T('Black')) : mine(i) ? T('you') : T('your opponent');
    const san = (i, uci) => { if (!uci) return ''; try { const c = new Chess(); for (let k = 0; k < i; k++) c.move(g.sans[k]); return c.move(uciToMove(uci)).san; } catch (e) { return ''; } };
    const moveNo = i => Math.floor(i / 2) + 1;
    const steps = [];
    const head = g.spectator ? `${g.opp}. ` : `${g.result === 'win' ? T('You won this game') : g.result === 'loss' ? T('You lost this game') : T('This game was a draw')} ${T('against')} ${g.opp}. `;
    steps.push({ ply: 0, say: head + `${T('Your accuracy was')} ${g.accuracy} ${T('percent')}, ${T('with')} ${g.counts.blunder} ${g.counts.blunder === 1 ? T('blunder') : T('blunders')} ${T('and')} ${g.counts.mistake} ${g.counts.mistake === 1 ? T('mistake') : T('mistakes')}.` + (g.opening ? ' ' + T('The opening was the') + ' ' + g.opening + '.' : '') });
    if (g.deviation) steps.push({ ply: g.deviation.ply, say: `${T('On move')} ${moveNo(g.deviation.ply)} ${T('you left your repertoire: you played')} ${g.deviation.played}, ${T('and your course plays')} ${g.deviation.expected}.` });
    const key = []; g.tags.forEach((t, i) => { if (t === 'blunder' || (t === 'mistake' && mine(i))) key.push(i); });
    for (const i of key.slice(0, 8)) {
      const better = san(i, g.bests[i]);
      const lab = (() => { const L = typeof Patterns !== 'undefined' && Patterns.forGame(g).find(x => x[1] === i); return L && typeof LEAKS !== 'undefined' && LEAKS[L[0]] ? ' ' + T(LEAKS[L[0]].tip) : ''; })();
      if (mine(i)) steps.push({ ply: i, say: `${T('Move')} ${moveNo(i)}. ${g.spectator ? who(i) + ' ' + T('played') : T('Here you played')} ${g.sans[i]}. ${T('That was a')} ${T(g.tags[i])}.${better ? ' ' + T('Better was') + ' ' + better + ', ' + T('the blue arrow') + '.' : ''}${lab}` });
      else {
        const pun = san(i + 1, g.bests[i + 1]), missed = g.sans[i + 1] && pun && g.sans[i + 1] !== pun;
        steps.push({ ply: i + 1, say: `${T('Move')} ${moveNo(i)}. ${T('Your opponent blundered with')} ${g.sans[i]}.${pun ? ' ' + T('The punishment was') + ' ' + pun + (missed ? ', ' + T('but you played') + ' ' + g.sans[i + 1] + '.' : '. ' + T('You found it.')) : ''}` });
      }
    }
    if (!key.length) steps.push({ ply: g.sans.length, say: T('No serious mistakes in this game. Well played.') });
    steps.push({ ply: g.sans.length, say: g.spectator ? T('That is the review.') : T('That is the review. Your mistakes are now puzzles in Tactics, under My games.') });
    return steps;
  },
  listen() {
    const steps = this.reviewScript(); let k = 0; this.listening = true;
    if (!Voice.on) { Store.data.settings.voice = true; Store.save(); }   // asking to listen turns the voice on
    const b = $('#gListen'); if (b) b.textContent = '■ ' + T('Stop');
    const next = () => {
      if (!this.listening || App.page !== 'review' || !this.cur) return this.stopListen();
      if (k >= steps.length) return this.stopListen();
      const st = steps[k++]; this.goto(st.ply);
      const cap = $('#gSay'); if (cap) cap.textContent = st.say;
      Voice.speak(st.say, 1, () => setTimeout(next, 700));
    };
    next();
  },
  stopListen() {
    if (!this.listening) return;
    this.listening = false; Voice.cancel();
    const b = $('#gListen'); if (b) b.textContent = '🔊 ' + T('Listen to the review');
  },
  goto(p) {
    const g = this.cur; p = Math.max(0, Math.min(g.sans.length, p)); this.ply = p;
    const c = new Chess(); let last = null;
    for (let i = 0; i < p; i++) { const m = c.move(g.sans[i]); last = { from: m.from, to: m.to }; }
    this.board.setFen(c.fen(), last);
    const best = g.bests[p];
    this.board.setArrows(best ? [{ ...uciToMove(best), color: 'rgba(0,90,200,.6)' }] : []);
    $$('#gMoves .mv').forEach(e => e.classList.toggle('cur', +e.dataset.i === p));
    const tag = p > 0 ? g.tags[p - 1] : '';
    let bestSan = '';
    if (best) { try { bestSan = new Chess(c.fen()).move(uciToMove(best)).san; } catch (e) { } }
    let prevBest = '';
    if (p > 0 && g.bests[p - 1]) { const pc = new Chess(); for (let i = 0; i < p - 1; i++) pc.move(g.sans[i]); try { prevBest = pc.move(uciToMove(g.bests[p - 1])).san; } catch (e) { } }
    $('#gInfo').innerHTML = `<p>Eval: <b>${fmtScore(g.evals[p])}</b>${bestSan ? ' · engine best here: <b>' + bestSan + '</b> (blue arrow)' : ''}</p>` +
      (tag ? `<p class="${tag === 'inaccuracy' ? '' : 'bad'}">${g.sans[p - 1]} was ${tag === 'inaccuracy' ? 'an' : 'a'} <b>${tag}</b>. Better was <b>${prevBest}</b>. ${(() => { const L = Patterns.forGame(g).find(x => x[1] === p - 1); return L ? '<span class="pill warn">' + esc(T(LEAKS[L[0]].label)) + '</span> ' + esc(T(LEAKS[L[0]].tip)) : 'Ask yourself: what did I miss?'; })()}</p>` : '');
    this.drawGraph();
  },
  async showDeep() {
    const el = $('#gDeep'); if (!el) return;
    if (el.childElementCount) { el.innerHTML = ''; $('#gDeepBtn').textContent = '📖 ' + T('Deep analysis'); return; }
    $('#gDeepBtn').textContent = '📖 ' + T('Hide deep analysis');
    await Deep.render(el, this.cur, p => { this.goto(p); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },
  nextError() { const g = this.cur; for (let i = this.ply; i < g.tags.length; i++) if (g.tags[i] === 'blunder' || g.tags[i] === 'mistake') return this.goto(i + 1); toast('No more mistakes after this point'); },
  drawGraph() {
    const cv = $('#gGraph'); if (!cv) return; const x = cv.getContext('2d'), g = this.cur, W = cv.width, H = cv.height, n = g.evals.length - 1 || 1;
    x.clearRect(0, 0, W, H); x.fillStyle = '#2b2b2b'; x.fillRect(0, 0, W, H);
    x.beginPath(); x.moveTo(0, H);
    g.evals.forEach((e, i) => x.lineTo(i / n * W, H - winPct(e) / 100 * H));
    x.lineTo(W, H); x.closePath(); x.fillStyle = '#e8e6e1'; x.fill();
    x.strokeStyle = '#888'; x.beginPath(); x.moveTo(0, H / 2); x.lineTo(W, H / 2); x.stroke();
    g.tags.forEach((t, i) => { if (t === 'blunder' || t === 'mistake') { x.fillStyle = t === 'blunder' ? '#d33' : '#e90'; x.beginPath(); x.arc((i + 1) / n * W, H - winPct(g.evals[i + 1]) / 100 * H, 4, 0, 7); x.fill(); } });
    x.strokeStyle = '#4a8'; x.lineWidth = 2; x.beginPath(); x.moveTo(this.ply / n * W, 0); x.lineTo(this.ply / n * W, H); x.stroke(); x.lineWidth = 1;
  }
};
function stat(label, val) { return h('div', { class: 'stat' }, h('div', { class: 'v' }, val && val.nodeType ? val : String(val)), h('div', { class: 'l' }, label)); }
