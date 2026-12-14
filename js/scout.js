/* Scout: build an opening tree from any player's games. Use it on yourself (real repertoire, weak spots) or on an opponent (preparation). */
'use strict';
const Scout = {
  data: null, color: 'w', path: [], board: null, loading: false,
  render(root) {
    const P = Store.data.profile;
    root.append(h('div', { class: 'card' },
      h('h2', {}, '🔭 ' + T('Scout & my repertoire')),
      h('p', { class: 'small' }, T('Type a username. The app downloads their recent games and builds their opening tree: what they actually play, how often, and how well they score. Use your own name to find holes in your repertoire, or an opponent\'s name to prepare for a game.')),
      h('div', { class: 'row gap wrap' },
        h('select', { id: 'scSrc' }, h('option', { value: 'cc' }, 'chess.com'), h('option', { value: 'li' }, 'lichess')),
        h('input', { id: 'scUser', placeholder: T('username'), value: this.data ? this.data.user : (P.chesscom || '') }),
        h('select', { id: 'scN' }, ...[[3, T('last 3 months')], [6, T('last 6 months')], [12, T('last 12 months')]].map(([v, l]) => h('option', { value: v, selected: v === 6 }, l))),
        h('button', { class: 'btn primary', onclick: () => this.load() }, T('Build tree')), h('span', { id: 'scProg', class: 'muted small' }))));
    if (this.data) this.renderTree(root);
  },
  async load() {
    if (this.loading) return; this.loading = true;
    const src = $('#scSrc').value, user = $('#scUser').value.trim(), months = +$('#scN').value;
    const prog = t => { const e = $('#scProg'); if (e) e.textContent = t; };
    const games = [];
    try {
      if (src === 'cc') {
        const a = await (await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`)).json();
        for (const url of (a.archives || []).slice(-months)) {
          prog(T('Downloading') + ' ' + url.slice(-7) + '…');
          const j = await (await fetch(url)).json();
          for (const g of j.games || []) {
            if (g.rules !== 'chess' || !g.pgn) continue;
            const color = g.white.username.toLowerCase() === user.toLowerCase() ? 'w' : 'b';
            const me = color === 'w' ? g.white : g.black;
            const res = me.result === 'win' ? 1 : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(me.result) ? 0.5 : 0;
            games.push({ pgn: g.pgn, color, res, tc: g.time_class });
          }
        }
      } else {
        prog(T('Downloading') + '…');
        const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=400&pgnInJson=true&since=${Date.now() - months * 31 * DAY}`, { headers: { Accept: 'application/x-ndjson' } });
        for (const l of (await r.text()).trim().split('\n').filter(Boolean)) {
          const g = JSON.parse(l); if (g.variant !== 'standard') continue;
          const color = g.players.white.user && g.players.white.user.name.toLowerCase() === user.toLowerCase() ? 'w' : 'b';
          games.push({ pgn: g.pgn, color, res: !g.winner ? 0.5 : (g.winner === (color === 'w' ? 'white' : 'black') ? 1 : 0), tc: g.speed });
        }
      }
    } catch (e) { prog(T('Could not download games. Check the username.')); this.loading = false; return; }
    prog(T('Building tree from') + ' ' + games.length + ' ' + T('games') + '…');
    await new Promise(r => setTimeout(r, 30));
    const roots = { w: { n: 0, s: 0, k: {} }, b: { n: 0, s: 0, k: {} } };
    for (const g of games) {
      const sans = this.sans(g.pgn).slice(0, 16);
      let node = roots[g.color]; node.n++; node.s += g.res;
      for (const san of sans) { node = node.k[san] || (node.k[san] = { n: 0, s: 0, k: {} }); node.n++; node.s += g.res; }
    }
    this.data = { user, src, games: games.length, roots }; this.path = []; this.loading = false;
    App.go('scout');
  },
  sans(pgn) { // fast SAN extraction from PGN text
    const body = pgn.replace(/\[[^\]]*\]/g, '').replace(/\{[^}]*\}/g, '').replace(/\([^)]*\)/g, '').replace(/\$\d+/g, '');
    return body.split(/\s+/).filter(t => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).map(t => t.replace(/^\d+\.+/, '')).filter(Boolean);
  },
  node() { let n = this.data.roots[this.color]; for (const s of this.path) n = n.k[s]; return n; },
  renderTree(root) {
    Explorer.init();
    const D = this.data;
    const n = this.node();
    const c = new Chess(); this.path.forEach(s => c.move(s));
    const nm = openingName(c);
    const kids = Object.entries(n.k).sort((a, b) => b[1].n - a[1].n);
    const theirTurn = (this.path.length % 2 === 0) === (this.color === 'w');
    const weak = this.weakSpots(D.roots[this.color], [], []).sort((a, b) => a.pct - b.pct).slice(0, 8);
    const isMe = D.user.toLowerCase() === (Store.data.profile.chesscom || '').toLowerCase() || D.user.toLowerCase() === (Store.data.profile.lichess || '').toLowerCase();
    root.append(h('div', { class: 'train' },
      h('div', { class: 'boardcol' }, h('div', { id: 'scBoard' }),
        h('div', { class: 'row gap', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: () => { this.path = []; App.go('scout'); } }, '⏮'), h('button', { class: 'btn', onclick: () => { this.path.pop(); App.go('scout'); } }, '◀ ' + T('Back')),
          h('button', { class: 'btn', onclick: () => App.go('explorer', { fen: c.fen() }) }, T('Open in Explorer')))),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'row between' }, h('h3', { class: 'notr' }, `${D.user} · ${D.games} ${T('games')}`),
            h('div', { class: 'seg', style: 'margin:0' }, ...['w', 'b'].map(col => h('button', { class: this.color === col ? 'on' : '', onclick: () => { this.color = col; this.path = []; App.go('scout'); } }, col === 'w' ? T('as White') : T('as Black'))))),
          h('div', { class: 'mono small' }, this.path.map((s, i) => ((this.color === 'w' ? i : i) % 2 === 0 ? (i / 2 + 1) + '.' : '') + s).join(' ') || T('Start position')),
          nm ? h('div', { class: 'small muted' }, nm[0] + ' ' + nm[1]) : '',
          h('p', { class: 'small' }, `${n.n} ${T('games reach this position')}, ${T('score')} ${Math.round(100 * n.s / Math.max(1, n.n))}%. ` + (theirTurn ? T('Their choices here:') : T('What their opponents played here:'))),
          h('table', { class: 'tbl mvtbl' }, h('tr', {}, h('th', {}, T('Move')), h('th', {}, T('Games')), h('th', {}, '%'), h('th', {}, T('Score')), h('th', {}, T('Eval'))),
            ...kids.map(([san, k]) => {
              const pct = Math.round(100 * k.s / k.n);
              const cc = new Chess(c.fen()); cc.move(san); const i = Explorer.idx ? Explorer.idx[Explorer.epdOf(cc.fen())] : null; const ev = i != null ? OTREE.nodes[i][2] : null;
              return h('tr', { class: 'click', onclick: () => { this.path.push(san); App.go('scout'); } }, h('td', {}, h('b', {}, san)), h('td', {}, k.n), h('td', {}, Math.round(100 * k.n / n.n) + '%'),
                h('td', { class: pct >= 55 ? 'good' : pct <= 40 ? 'bad' : '' }, pct + '%'), h('td', { class: 'small muted' }, ev != null ? Explorer.fmt(ev) : ''));
            }))),
        h('div', { class: 'card' }, h('h3', {}, isMe ? '🩹 ' + T('Your weak spots (score under 45%, 3+ games)') : '🎯 ' + T('Their weak spots: aim for these lines')),
          weak.length ? h('div', {}, ...weak.map(w => h('div', { class: 'task', onclick: () => { this.path = w.path; App.go('scout'); } }, h('span', { class: 'grow mono small' }, w.path.map((s, i) => (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + s).join(' ')), h('span', { class: 'bad' }, w.pct + '%'), h('span', { class: 'muted small' }, w.n + ' ' + T('games'))))) : h('p', { class: 'muted small' }, T('No clear weak spots found.')),
          isMe ? h('p', { class: 'small muted' }, T('Fix these: open the position in the Explorer, find the best move, then add the line to your repertoire with Repertoire → Add your own line.')) : h('p', { class: 'small muted' }, T('Prep tip: steer the game toward their most-played line with the lowest score, then study the Explorer ideas for it.'))))));
    this.board = new Board($('#scBoard'), { orientation: this.color, onUserMove: mv => { const t = new Chess(c.fen()); const m = t.move(mv); this.path.push(m.san); App.go('scout'); return true; } });
    this.board.setFen(c.fen());
    this.board.setArrows(kids.slice(0, 5).map(([san, k]) => { const t = new Chess(c.fen()); const m = t.move(san); const pct = Math.round(100 * k.s / k.n); return { from: m.from, to: m.to, label: Math.round(100 * k.n / n.n) + '%', color: pct >= 55 ? 'rgba(46,160,67,.85)' : pct <= 40 ? 'rgba(210,70,60,.85)' : 'rgba(212,167,44,.85)', width: 12, onclick: () => { this.path.push(san); App.go('scout'); } }; }));
  },
  weakSpots(node, path, out) {
    for (const [san, k] of Object.entries(node.k)) {
      const p = path.concat(san);
      if (k.n >= 3 && p.length >= 2 && k.s / k.n < 0.45) out.push({ path: p, n: k.n, pct: Math.round(100 * k.s / k.n) });
      if (k.n >= 3 && p.length < 12) this.weakSpots(k, p, out);
    }
    return out;
  }
};
window.Scout = Scout;
