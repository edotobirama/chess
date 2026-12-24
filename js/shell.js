/* App shell: sidebar, mobile tab bar, page headers, command palette (Ctrl+K), themes. */
'use strict';
const ICON = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  due: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M9 15l2 2 4-4"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M8 21h8M9 17h6"/>',
  road: '<path d="M6 21L10 3M18 21L14 3"/><path d="M12 6v2M12 11v2M12 16v2"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h1V4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3h-1V4z"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  crystal: '<circle cx="12" cy="10" r="6"/><path d="M7 20h10M9 16l-1 4M15 16l1 4"/>',
  king: '<path d="M12 2v4M10 4h4"/><path d="M7 9h10l-1.5 8h-7z"/><path d="M6 21h12M8 17h8"/>',
  play: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7"/>',
  tree: '<circle cx="12" cy="4" r="2"/><circle cx="6" cy="13" r="2"/><circle cx="18" cy="13" r="2"/><circle cx="12" cy="20" r="2"/><path d="M12 6v4M11 9l-4 3M13 9l4 3M7 15l4 4"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  scope: '<circle cx="7" cy="15" r="4"/><circle cx="17" cy="15" r="4"/><path d="M7 11V6h3M17 11V6h-3M10 15h4"/>',
  board: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  coach: '<circle cx="12" cy="7" r="3"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  library: '<path d="M4 4v16M8 4v16M12 4l4 16M17 4l3 16"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 15A8 8 0 1 1 9 4a6 6 0 0 0 11 11z"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  learn: '<path d="M2 8l10-5 10 5-10 5z"/><path d="M6 10v5c3 3 9 3 12 0v-5"/>',
  flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.3L12 17.5 6.5 20.4l1-6.3L3 9.7l6.2-.9z"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="16" cy="10" r="1.3"/><path d="M12 21a3 3 0 0 1 0-6h2"/>',
  swords: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/>',
};
function svgIcon(name, cls) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); if (cls) s.setAttribute('class', cls); s.innerHTML = ICON[name] || ''; return s; }

/* Navigation structure: group → pages. Each page: [key, label, icon, one-line description] */
const NAV = [
  ['Home', 'home', [['dashboard', 'Home', 'home', 'Your plan for today and your progress.'], ['queue', 'Due today', 'due', 'Your reviews plus today\'s new puzzles, lines, lesson and endgame, in one session.']]],
  ['Train', 'target', [['tactics', 'Tactics', 'target', 'Rated puzzles, themes, and the ones you missed.'], ['calc', 'Calculation', 'brain', 'See the whole line before you move.'], ['vision', 'Board vision', 'target', 'Quick games for squares, colours and piece reach.'], ['endgames', 'Endgames', 'king', 'Win or hold key positions against perfect defence.'], ['drills', 'Opening drills', 'list', 'Drill the openings in your repertoire until you know them cold.'],
    ['rush', 'Puzzle Rush', 'bolt', 'Speed rounds, survival and the weekly challenge.'], ['guess', 'Guess the move', 'crystal', 'Play through master games as the master.']]],
  ['Learn', 'learn', [['lessons', 'Lessons', 'play', 'Narrated video-style lessons with quizzes.'], ['books', 'Books', 'book', 'Classic books with live boards and read-aloud.'], ['explorer', 'Opening explorer', 'tree', 'Every named opening, evaluated, with key ideas.'], ['openings', 'Openings', 'list', 'Opening courses that explain every move, and the repertoire you choose.']]],
  ['Games', 'swords', [['player', 'Player report', 'scope', 'Name, ratings, strengths and weaknesses of any chess.com or Lichess player.'], ['review', 'My games', 'chart', 'Import, analyse and learn from your games.'], ['scout', 'Scout', 'scope', 'Opening trees for you or any opponent.'], ['play', 'Play the engine', 'board', 'Play Stockfish from any position.'], ['online', 'Play online', 'swords', 'Play ChessLearner players or your Lichess account, in any variant.'], ['variants', 'Variants', 'crystal', 'Chess960, Crazyhouse, Atomic, King of the Hill and more.']]],
  ['You', 'coach', [['roadmap', 'Roadmap', 'road', 'The stages from beginner to master, and the rules that matter.'], ['achievements', 'Achievements', 'trophy', 'Badges you have earned along the way.'], ['coach', 'Coach', 'coach', 'Share reports with a coach, or run your own class.'], ['library', 'Library', 'library', 'Free and legal books, courses and sites.'], ['settings', 'Settings', 'gear', 'Profile, appearance, language, sync and backup.']]],
];
/* The five looks. mode = its natural light/dark, board = its board colours, sw = preview swatches [bg, nav, line, accent] */
const STYLES = [
  { id: 'hall', name: 'Tournament Hall', desc: 'Slate and brass, sidebar menu. The classic look.', mode: 'dark', board: 'green', sw: ['#152031', '#1d2b40', '#2f4260', '#d4a84a'] },
  { id: 'board', name: 'Board First', desc: 'Your next puzzle fills the home screen. Top tabs.', mode: 'dark', board: 'walnut', sw: ['#1c1512', '#332823', '#4a3a31', '#7fd3b2'] },
  { id: 'sheet', name: 'Scoresheet', desc: 'Light and calm. Today’s work as a scoresheet.', mode: 'light', board: 'ice', sw: ['#eef2f7', '#ffffff', '#c9d3e0', '#c4342a'] },
  { id: 'journey', name: 'Journey', desc: 'A level path, daily quests and streaks.', mode: 'light', board: 'violet', sw: ['#f3f1ff', '#ffffff', '#d3cdf6', '#3b32c8'] },
  { id: 'analyst', name: 'Analyst', desc: 'Dense workstation: queue, engine, stats at once.', mode: 'dark', board: 'steel', sw: ['#0f1115', '#171a21', '#2f3542', '#4c8dff'] },
];
const PAGE = {}; for (const [g, gi, items] of NAV) for (const [k, l, i, d] of items) PAGE[k] = { group: g, label: l, icon: i, desc: d };

const Shell = {
  build() {
    this.applyTheme();
    const brand = () => h('a', { class: 'brand', href: '#dashboard', onclick: e => { e.preventDefault(); App.go('dashboard'); } }, h('img', { src: 'img/icons/icon-192.png', alt: '' }), h('b', { class: 'bw' }, BRAND.a, h('span', {}, BRAND.b)));
    const shell = h('div', { class: 'shell' });
    const side = h('aside', { id: 'side', 'aria-label': 'Main navigation' },
      h('a', { class: 'brand', href: '#dashboard', onclick: e => { e.preventDefault(); App.go('dashboard'); } }, h('img', { src: 'img/icons/icon-192.png', alt: '' }), h('b', { class: 'bw' }, BRAND.a, h('span', {}, BRAND.b))),
      h('button', { class: 'searchbtn', onclick: () => Palette.open() }, svgIcon('search'), T('Search'), h('kbd', {}, 'Ctrl K')),
      ...NAV.map(([g, gi, items]) => h('nav', { class: 'navgroup', 'data-g': g }, h('div', { class: 'gl', onclick: e => this.toggleGroup(g, e) }, svgIcon(gi), T(g)), ...items.map(([k, l, i]) => this.navItem(k, l, i)))),
      h('div', { class: 'sidefoot' },
        h('div', { class: 'me', id: 'meChip', onclick: () => App.go('settings') }),
        h('button', { class: 'streakBtn', title: T('Daily streak'), 'aria-label': T('Daily streak'), onclick: e => Streak.open(e.currentTarget) }),
        h('button', { class: 'iconbtn themeBtn', id: 'themeBtn', title: T('Appearance: light/dark, style, board'), 'aria-label': T('Appearance'), onclick: e => Appearance.open(e.currentTarget) })));
    const content = h('div', { class: 'content' },
      h('div', { class: 'mtop' }, h('a', { class: 'brand', href: '#dashboard', onclick: e => { e.preventDefault(); App.go('dashboard'); } }, h('img', { src: 'img/icons/icon-192.png', alt: '' }), h('b', { class: 'bw' }, BRAND.a, h('span', {}, BRAND.b))),
        h('button', { class: 'searchbtn', onclick: () => Palette.open(), 'aria-label': T('Search') }, svgIcon('search')),
        h('button', { class: 'streakBtn', title: T('Daily streak'), 'aria-label': T('Daily streak'), onclick: e => Streak.open(e.currentTarget) }),
        h('button', { class: 'iconbtn themeBtn', title: T('Appearance'), 'aria-label': T('Appearance'), onclick: e => Appearance.open(e.currentTarget) })),
      h('div', { class: 'topnav' },
        h('div', { class: 'tn-row tn-row1' }, brand(),
          h('nav', { class: 'tn-groups', 'aria-label': 'Sections' }, ...NAV.map(([g, gi, items]) => h('a', { href: '#' + items[0][0], 'data-g': g, onclick: e => { e.preventDefault(); App.resetPage(items[0][0]); App.go(items[0][0]); } }, svgIcon(gi), T(g)))),
          h('button', { class: 'searchbtn', onclick: () => Palette.open() }, svgIcon('search'), T('Search'), h('kbd', {}, 'Ctrl K')),
          h('button', { class: 'streakBtn', title: T('Daily streak'), 'aria-label': T('Daily streak'), onclick: e => Streak.open(e.currentTarget) }),
          h('button', { class: 'iconbtn themeBtn', title: T('Appearance'), 'aria-label': T('Appearance'), onclick: e => Appearance.open(e.currentTarget) })),
        h('div', { class: 'tn-row tn-row2' }, h('nav', { class: 'tn-sub', id: 'tnSub', 'aria-label': 'Pages' }))),
      h('div', { class: 'cmdbar' }, h('b', { class: 'nm' }, BRAND.name),
        h('button', { class: 'searchbtn', onclick: () => Palette.open() }, svgIcon('search'), T('Search or jump to anything: Najdorf, Lucena, My games…'), h('kbd', {}, 'Ctrl K')),
        h('div', { class: 'chips', id: 'cmdChips' })),
      h('header', { class: 'pagehead', id: 'pagehead' }),
      h('main', { id: 'main' }));
    const tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Sections' }, ...NAV.map(([g, gi, items]) => h('button', { 'data-g': g, onclick: () => g === 'Home' ? App.go('dashboard') : this.openSheet(g) }, svgIcon(gi), T(g))));
    const sheet = h('div', { class: 'sheet', id: 'sheet' });
    shell.append(side, content);
    document.body.innerHTML = ''; document.body.append(shell, tabbar, sheet);
    if (!this._keys) this._keys = document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); Palette.open(); }
      else if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); Palette.open(); }
    }) || true;
  },
  toggleGroup(g, e) {
    const el = e.currentTarget.parentElement;
    if (Shell.styleId() !== 'journey') return;
    const open = !el.classList.contains('open');
    $$('#side .navgroup').forEach(n => n.classList.remove('open'));
    if (open) el.classList.add('open');
    if (g === 'Home' && open) App.go('dashboard');
  },
  navItem(k, l, i) {
    return h('a', { class: 'navitem', href: '#' + k, 'data-p': k, title: T(l), onclick: e => { e.preventDefault(); this.closeSheet(); App.resetPage(k); App.go(k); } }, svgIcon(i), h('span', {}, T(l)), h('span', { class: 'count', 'data-count': k, style: 'display:none' }));
  },
  openSheet(g) {
    const grp = NAV.find(x => x[0] === g); const s = $('#sheet');
    s.innerHTML = ''; s.append(h('div', { class: 'sectionlabel' }, T(g)), ...grp[2].map(([k, l, i]) => this.navItem(k, l, i)));
    let bg = $('.sheet-bg'); if (!bg) { bg = h('div', { class: 'sheet-bg', onclick: () => this.closeSheet() }); document.body.append(bg); }
    requestAnimationFrame(() => s.classList.add('open')); this.update();
  },
  closeSheet() { const s = $('#sheet'); if (s) s.classList.remove('open'); const bg = $('.sheet-bg'); if (bg) bg.remove(); },
  head(page) {
    const m = PAGE[page] || { label: page, group: '', desc: '' };
    document.body.classList.remove('focus');   // a board view (a game, a lesson) sets it again: then the page title steps aside on phones
    const el = $('#pagehead'); if (!el) return;
    el.innerHTML = '';
    el.append(h('div', {}, page === 'dashboard' ? '' : h('div', { class: 'crumb' }, T(m.group)), h('h1', {}, page === 'dashboard' ? this.greeting() : T(m.label)), h('p', { class: 'desc' }, T(m.desc))), h('div', { class: 'actions', id: 'headActions' }));
    document.title = (page === 'dashboard' ? '' : T(m.label) + ' · ') + BRAND.name;
  },
  greeting() {
    const hr = new Date().getHours(); const n = (Store.data.profile.name || '').split(' ')[0];
    const g = hr < 12 ? T('Good morning') : hr < 17 ? T('Good afternoon') : T('Good evening');
    return n ? `${g}, ${n}` : g;
  },
  update() {
    const p = App.page;
    $$('.navitem').forEach(a => a.classList.toggle('on', a.dataset.p === p));
    $$('.tabbar button').forEach(b => b.classList.toggle('on', PAGE[p] && PAGE[p].group === b.dataset.g));
    let due = 0; try { due = Queue.total(); } catch (e) { }
    const hw = (Store.data.assignments || []).filter(a => a.items.some(i => !i.done)).length;
    const setCount = (k, n) => $$(`[data-count="${k}"]`).forEach(c => { c.textContent = n; c.style.display = n ? '' : 'none'; });
    setCount('queue', due); setCount('coach', hw);
    const tb = $('.tabbar button[data-g="Home"]'); if (tb) { let c = tb.querySelector('.count'); if (due) { if (!c) { c = h('span', { class: 'count' }); tb.append(c); } c.textContent = due; } else if (c) c.remove(); }
    const P = Store.data.profile, me = $('#meChip');
    if (me) { me.innerHTML = ''; me.append(h('b', {}, P.name || T('Set up your profile')), h('small', {}, `${P.currentRating} → ${P.goal} · ${T('puzzles')} ${Math.round(Store.data.tactics.rating)}`)); }
    $$('.themeBtn').forEach(b => { b.innerHTML = ''; b.append(svgIcon('palette')); });
    const grp = PAGE[p] ? PAGE[p].group : 'Home';
    $$('.tn-groups a').forEach(a => a.classList.toggle('on', a.dataset.g === grp));
    const sub = $('#tnSub');
    if (sub && sub.dataset.g !== grp) { sub.dataset.g = grp; sub.innerHTML = ''; sub.append(...NAV.find(x => x[0] === grp)[2].map(([k, l, i]) => this.navItem(k, l, i))); $$('.tn-sub .navitem').forEach(a => a.classList.toggle('on', a.dataset.p === p)); setCount('queue', due); setCount('coach', hw); }
    $$('#side .navgroup').forEach(n => { const cur = n.dataset.g === grp; n.classList.toggle('cur', cur); if (cur && this._lastGrp !== grp) n.classList.add('open'); else if (this._lastGrp !== grp) n.classList.remove('open'); });
    this._lastGrp = grp;
    let sk = 0, skDone = false; try { sk = Streak.current(); skDone = Streak.todayDone(); } catch (e) { }
    $$('.streakBtn').forEach(b => { b.innerHTML = ''; b.style.display = Store.data.streak && Store.data.streak.on === false ? 'none' : ''; b.classList.toggle('dim', !skDone); b.append(svgIcon('flame'), h('b', {}, String(sk))); b.title = `${sk} ${T('day streak')}${skDone ? '' : ' · ' + T('train today to keep it')}`; });
    const ch = $('#cmdChips');
    if (ch) { ch.innerHTML = ''; const c = (l, v) => h('span', { class: 'chip' }, T(l) + ' ', h('b', {}, v)); let lv = 1; try { lv = Store.data.calc.level; } catch (e) { } ch.append(c('Rating', P.currentRating), c('Puzzles', Math.round(Store.data.tactics.rating)), c('Calc level', lv), c('Streak', sk), c('Due', due)); }
  },
  styleId() { const s = Store.data && Store.data.settings.style; return STYLES.some(x => x.id === s) ? s : 'hall'; },
  themeSetting() { return (Store.data && Store.data.settings.theme) || (STYLES.find(x => x.id === this.styleId()) || STYLES[0]).mode; },
  theme() { const t = this.themeSetting(); return t === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t; },
  applyTheme() {
    const s = (Store.data && Store.data.settings) || {};
    const d = document.documentElement;
    d.setAttribute('data-style', this.styleId());
    d.setAttribute('data-theme', this.theme());
    d.setAttribute('data-board', s.board || 'green');
    d.setAttribute('data-booksize', s.bookSize || 'm');
    if (window.Themes) Themes.apply();
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(d).getPropertyValue('--surface').trim() || '#152031';
  },
  /* switch the whole look: colours, fonts, board, menu layout and home screen */
  setStyle(id) {
    const st = STYLES.find(x => x.id === id); if (!st) return;
    const S = Store.data.settings; S.style = id; if (!window.Themes || Themes.id() === 'classic') { S.theme = st.mode; S.board = st.board; } Store.save();
    this._lastGrp = null; this.build(); App.go(App.page === 'dashboard' || App.page === 'settings' ? App.page : App.page);
    toast(T('Style') + ': ' + T(st.name));
  },
  toggleTheme() { Store.data.settings.theme = this.theme() === 'light' ? 'dark' : 'light'; Store.save(); this.applyTheme(); this.update(); }
};
matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if (Store.data && Store.data.settings.theme === 'auto') { Shell.applyTheme(); Shell.update(); } });

/* ---------- Appearance: one panel for light/dark, the whole look, board colours and text size ---------- */
const BOARDS = [['green', 'Tournament green', '#ebe6d3', '#7a9a62'], ['walnut', 'Walnut', '#ecd3a8', '#a87650'], ['ice', 'Ice blue', '#e3ebf2', '#7d9bb8'], ['slate', 'Slate', '#d9dde3', '#6b7a8f'], ['violet', 'Violet', '#ece9fb', '#8a7fd6'], ['steel', 'Steel', '#dee3e6', '#8ca2ad'], ...THEME_BOARDS.map(b => b.slice(0, 4))];
const Appearance = {
  panel() {
    const S = Store.data.settings;
    const seg = (cur, opts, on) => h('div', { class: 'seg apseg', role: 'radiogroup' }, ...opts.map(([v, label, icon]) => h('button', { class: cur === v ? 'on' : '', role: 'radio', 'aria-checked': String(cur === v), onclick: () => on(v) }, icon ? svgIcon(icon) : '', T(label))));
    const box = h('div', { class: 'appearance' });
    const draw = () => {
      box.innerHTML = '';
      const mode = Shell.themeSetting();
      box.append(
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('Mode')),
          seg(mode, [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['auto', 'Auto']], v => { S.theme = v; Store.save(); Shell.applyTheme(); Shell.update(); draw(); })),
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('Theme'), h('small', { class: 'muted' }, ' · ' + T('colours, board and background'))),
          h('div', { class: 'apthemes' }, ...THEMES.map(t => {
            const on = t.id === Themes.id(); const v = t.dark ? (Shell.theme() === 'light' ? t.light : t.dark) : null;
            const bd = THEME_BOARDS.find(b => b[0] === t.board);
            return h('button', { class: 'aptheme' + (on ? ' on' : ''), title: T(t.desc), 'aria-pressed': String(on), onclick: () => { Themes.set(t.id); draw(); } },
              h('span', { class: 'tsw', style: v ? `background:linear-gradient(135deg, ${v[0]} 0 45%, ${v[2]} 45% 70%, ${v[8]} 70%)` : 'background:linear-gradient(135deg, var(--bg) 0 45%, var(--raised) 45% 70%, var(--brass) 70%)' },
                h('span', { class: 'ticon' }, t.icon), bd ? h('i', { class: 'tbd', style: `background:conic-gradient(${bd[3]} 0 25%, ${bd[2]} 0 50%, ${bd[3]} 0 75%, ${bd[2]} 0) 0 0/50% 50%` }) : ''),
              h('span', { class: 'nm' }, T(t.name)), on ? h('span', { class: 'tick' }, '✓') : '');
          })),
          Themes.id() !== 'classic' && Themes.cur().fx ? h('div', { class: 'row gap', style: 'align-items:center;margin-top:8px' }, h('small', { class: 'muted' }, T('Animated background')),
            seg(Themes.fxOn() ? 'on' : 'off', [['on', 'On'], ['off', 'Off']], v => { S.fx = v === 'on'; Store.save(); Themes.apply(); draw(); })) : ''),
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('Style'), h('small', { class: 'muted' }, ' · ' + T('colours, fonts, menu layout and home screen'))),
          h('div', { class: 'apstyles' }, ...STYLES.map(st => {
            const [bg, nav, line, acc] = st.sw; const on = st.id === Shell.styleId();
            return h('button', { class: 'apstyle' + (on ? ' on' : ''), title: T(st.desc), 'aria-pressed': String(on), onclick: e => { const inPop = !!e.currentTarget.closest('.appop'); Shell.setStyle(st.id); if (inPop) setTimeout(() => this.reopen(), 60); } },
              h('span', { class: 'sw', style: `background:${bg}` }, h('i', { style: `background:${nav}` }), h('i', { style: `background:${line}` }), h('i', { style: `background:${acc}` })),
              h('span', { class: 'nm' }, T(st.name)), on ? h('span', { class: 'tick' }, '✓') : '');
          }))),
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('Board')),
          h('div', { class: 'apboards' }, ...BOARDS.map(([id, name, l, d]) => {
            const on = (S.board || 'green') === id;
            return h('button', { class: 'apboard' + (on ? ' on' : ''), title: T(name), 'aria-label': T(name), 'aria-pressed': String(on), onclick: () => { S.board = id; Store.save(); Shell.applyTheme(); draw(); } },
              h('span', { class: 'mb4', style: `background:conic-gradient(${d} 0 25%, ${l} 0 50%, ${d} 0 75%, ${l} 0) 0 0/50% 50%` }), h('small', {}, T(name)));
          }))),
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('Pieces')),
          h('div', { class: 'appieces' }, ...PIECE_SETS.map(([id, name, credit]) => {
            const on = (S.pieces || 'cburnett') === id, dir = 'img/pieces/' + (id === 'cburnett' ? '' : id + '/');
            return h('button', { class: 'appiece' + (on ? ' on' : ''), title: T(name) + ' · ' + credit, 'aria-label': T(name), 'aria-pressed': String(on), onclick: () => { Themes.setPieces(id); draw(); } },
              h('span', { class: 'pp' }, h('img', { src: dir + 'wN.svg', alt: '' }), h('img', { src: dir + 'bQ.svg', alt: '' })), h('small', {}, T(name)));
          }))),
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('Move sounds')),
          seg(S.sound === false ? 'off' : (S.soundStyle || 'wood'), [['wood', 'Wood'], ['soft', 'Soft'], ['retro', 'Retro'], ['off', 'Off']], v => { if (v === 'off') S.sound = false; else { S.sound = true; S.soundStyle = v; } Store.save(); draw(); if (v !== 'off') { Sound.play('move'); setTimeout(() => Sound.play('capture'), 380); setTimeout(() => Sound.play('check'), 800); } })),
        this.animSection(S, seg, draw),
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('When a pawn reaches the last rank')),
          seg(S.autoQueen ? 'queen' : 'ask', [['ask', 'Let me choose'], ['queen', 'Always a queen']], v => { S.autoQueen = v === 'queen'; Store.save(); draw(); })),
        h('div', { class: 'apsec' }, h('div', { class: 'aplabel' }, T('Book text size')),
          seg(S.bookSize || 'm', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Extra large']], v => { S.bookSize = v; Store.save(); Shell.applyTheme(); draw(); })));
    };
    draw(); return box;
  },
  /* how pieces move and what happens to a captured one, with a small board that shows the choice at once */
  animSection(S, seg, draw) {
    const off = S.animate === false, cur = PieceFx.set();
    const DEMO = [['6k1/8/8/3n4/8/8/8/3Q2K1 w - - 0 1', 'Qxd5'], ['6k1/8/2r5/8/3N4/8/8/6K1 w - - 0 1', 'Nxc6'], ['6k1/1b6/8/8/8/5R2/8/6K1 b - - 0 1', 'Bxf3'], ['6k1/8/8/8/2n5/8/3B4/2R3K1 w - - 0 1', 'Rxc4']];
    const holder = h('div', { class: 'animdemo' });
    let bd = null;
    const show = () => {
      if (off) return; const [fen, san] = DEMO[this._demo = ((this._demo || 0) + 1) % DEMO.length]; clearTimeout(this._dt);
      if (!bd) bd = new Board(holder, { interactive: false, movable: 'none', fen });
      bd.setFen(fen); this._dt = setTimeout(() => { if (holder.isConnected) bd.play(san); }, 420);
    };
    const pick = (list, key, on) => h('div', { class: 'animpick' }, ...list.map(([id, name, icon, desc]) => h('button', { class: on === id ? 'on' : '', title: T(desc), 'aria-pressed': String(on === id), onclick: () => { S[key] = id; S.animate = true; Store.save(); draw(); } }, h('span', {}, icon), T(name))));
    const box = h('details', { class: 'apsec animsec' }, h('summary', { class: 'aplabel' }, T('Piece animations'), h('small', { class: 'muted' }, ' · ' + (off ? T('Off') : T((MOVE_ANIMS.find(x => x[0] === cur.move) || [])[1]) + ' + ' + T((CAP_ANIMS.find(x => x[0] === cur.cap) || [])[1])))),
      h('div', { class: 'animgrid' },
        h('div', {}, holder, off ? '' : h('button', { class: 'btn tiny', style: 'margin-top:6px;width:100%', onclick: show }, '▶ ' + T('Show again'))),
        h('div', {},
          h('small', { class: 'muted' }, T('How a piece moves')), pick(MOVE_ANIMS, 'moveAnim', off ? '' : cur.move),
          h('small', { class: 'muted' }, T('When a piece is captured')), pick(CAP_ANIMS, 'capAnim', off ? '' : cur.cap))),
      h('div', { class: 'row gap wrap', style: 'align-items:center' },
        seg(off ? 'off' : (S.animSpeed || 'normal'), [['slow', 'Slow'], ['normal', 'Normal'], ['fast', 'Fast'], ['off', 'Off']], v => { S.animate = v !== 'off'; if (v !== 'off') S.animSpeed = v; Store.save(); draw(); }),
        h('label', { class: 'chk', style: 'margin:0' }, h('input', { type: 'checkbox', checked: S.animExtras !== false, onchange: e => { S.animExtras = e.target.checked; Store.save(); } }), ' ' + T('Extras: a sparkle for a new queen, and the king falls at checkmate'))));
    box.open = !!this._animOpen;
    box.addEventListener('toggle', () => { this._animOpen = box.open; if (box.open) show(); });
    if (off) holder.append(h('p', { class: 'small muted', style: 'padding:14px 8px;text-align:center' }, T('Animations are off. Choose one to turn them on.')));
    return box;
  },
  open(anchor) {
    this.close();
    this._anchor = anchor && anchor.classList ? [...document.querySelectorAll('.themeBtn')].indexOf(anchor) : 0;
    const bg = h('div', { class: 'appop-bg', onclick: e => { if (e.target === bg) this.close(); } });
    const pop = h('div', { class: 'appop', role: 'dialog', 'aria-label': T('Appearance') },
      h('div', { class: 'row between', style: 'align-items:center' }, h('b', {}, T('Appearance')), h('button', { class: 'iconbtn', 'aria-label': T('Close'), onclick: () => this.close() }, '✕')),
      this.panel());
    bg.append(pop); document.body.append(bg);
    if (anchor && innerWidth > 980) {
      const r = anchor.getBoundingClientRect(); pop.style.position = 'fixed'; pop.style.left = Math.max(8, Math.min(innerWidth - 390, r.left)) + 'px';
      const ph = Math.min(pop.offsetHeight, innerHeight - 16);
      pop.style.top = (r.bottom + 8 + ph <= innerHeight - 8 ? r.bottom + 8 : Math.max(8, Math.min(r.top - ph - 8, innerHeight - ph - 8))) + 'px';
    }
    this._key = e => { if (e.key === 'Escape') this.close(); }; document.addEventListener('keydown', this._key);
    const first = pop.querySelector('.seg button.on'); if (first) first.focus();
  },
  reopen() { const b = document.querySelectorAll('.themeBtn')[this._anchor || 0]; const vis = [...document.querySelectorAll('.themeBtn')].find(x => x.offsetParent); this.open(vis || b); },
  close() { const b = document.querySelector('.appop-bg'); if (b) b.remove(); if (this._key) document.removeEventListener('keydown', this._key); }
};
window.Appearance = Appearance;

/* ---------- Command palette: jump to anything ---------- */
const Palette = {
  items: [], sel: 0,
  async open() {
    if ($('.palette-bg')) return;
    const bg = h('div', { class: 'palette-bg', onclick: e => { if (e.target === bg) this.close(); } });
    const input = h('input', { placeholder: T('Search pages, openings, endgames, lessons, book chapters…'), 'aria-label': T('Search') });
    const res = h('div', { class: 'results', role: 'listbox' });
    bg.append(h('div', { class: 'palette', role: 'dialog' }, input, res, h('div', { class: 'hint' }, T('↑↓ to move · Enter to open · Esc to close'))));
    document.body.append(bg); input.focus();
    input.addEventListener('input', () => { this.sel = 0; this.render(input.value, res); });
    input.addEventListener('keydown', e => {
      if (e.key === 'Escape') this.close();
      else if (e.key === 'ArrowDown') { e.preventDefault(); this.sel = Math.min(this.sel + 1, this.shown.length - 1); this.render(input.value, res, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); this.sel = Math.max(this.sel - 1, 0); this.render(input.value, res, true); }
      else if (e.key === 'Enter' && this.shown[this.sel]) { this.shown[this.sel].go(); this.close(); }
    });
    this.index(); this.render('', res);
    Lazy.need(['tree', 'courses']).then(() => { this.items = null; this.index(); this.render(input.value, res); });
  },
  close() { const b = $('.palette-bg'); if (b) b.remove(); },
  index() {
    const it = [];
    for (const [k, m] of Object.entries(PAGE)) it.push({ t: T(m.label), k: T(m.group), icon: m.icon, w: 3, go: () => { App.resetPage(k); App.go(k); } });
    it.push({ t: T('Switch light / dark'), k: T('Settings'), icon: 'sun', w: 2, go: () => Shell.toggleTheme() });
    it.push({ t: T('Appearance: mode, style, board, text size'), k: T('Settings'), icon: 'palette', w: 2, go: () => setTimeout(() => Appearance.open(), 50) });
    for (const st of STYLES) it.push({ t: T('Style') + ': ' + T(st.name), k: T('Appearance'), icon: 'palette', w: 2, go: () => Shell.setStyle(st.id) });
    it.push({ t: T('Start review session'), k: T('Due today'), icon: 'due', w: 2, go: () => { Queue.session = true; Queue.next(); } });
    for (const b of Books.list) it.push({ t: b.title, k: T('Book') + ' · ' + b.author, icon: 'book', w: 2, go: () => Books.open(b.id) });
    for (const e of ENDGAMES) it.push({ t: T(e.title), k: T('Endgame'), icon: 'king', w: 1, go: () => App.go('endgames', { id: e.id }) });
    for (const l of REPERTOIRE) it.push({ t: l.name, k: T('My repertoire'), icon: 'list', w: 1, go: () => Openings.startQueue([l], Openings.card(l.id) ? 'drill' : 'study') });
    for (const c of Openings.courses()) it.push({ t: c.name, k: T('Opening course'), icon: 'learn', w: 2, go: () => App.go('openings', { course: c.id }) });
    for (const ch of (window.EGCOURSE || [])) for (const l of ch.lessons) it.push({ t: T(l.title), k: T('Endgame lesson'), icon: 'play', w: 1, go: () => Lessons.ready(() => { Lessons.open(LessonLib.endgame(l)); Lessons.lesson.key = 'eg-' + l.id; Lessons.playing = true; App.go('lessons', { view: 'player' }); }) });
    for (const l of ((window.CURRICULUM || {}).concept || [])) it.push({ t: T(l.title), k: T('Lesson'), icon: 'play', w: 1, go: () => Lessons.ready(() => { Lessons.open(LessonLib.concept(l)); Lessons.lesson.key = 'c-' + l.id; Lessons.playing = true; App.go('lessons', { view: 'player' }); }) });
    for (const s of (window.STRUCTURES || [])) it.push({ t: s.title, k: T('Lessons'), icon: 'play', w: 1, go: () => Lessons.ready(() => { Lessons.open(LessonLib.structure(s)); Lessons.playing = true; App.go('lessons', { view: 'player' }); }) });
    if (window.OTREE) { const seen = new Set(); OTREE.nodes.forEach((n, i) => { if (n[1] < 0) return; const nm = OTREE.names[n[1]].split('|')[1]; if (seen.has(nm)) return; seen.add(nm); it.push({ t: nm, k: T('Opening'), icon: 'tree', w: 0, go: () => { App.go('explorer'); setTimeout(() => Explorer.go(i), 50); } }); }); }
    this.items = it;
  },
  render(q, res, keep) {
    q = q.trim().toLowerCase();
    let list = this.items;
    if (q) {
      const words = q.split(/\s+/);
      list = list.map(x => { const t = x.t.toLowerCase(); if (!words.every(w => t.includes(w) || x.k.toLowerCase().includes(w))) return null; return [x, (t.startsWith(q) ? 10 : 0) + x.w * 2 - t.length / 40]; }).filter(Boolean).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    } else list = list.filter(x => x.w >= 2);
    this.shown = list.slice(0, 40);
    res.innerHTML = '';
    if (!this.shown.length) { res.append(h('div', { class: 'ri muted' }, T('Nothing found. Try an opening name like "Najdorf", or a page like "Tactics".'))); return; }
    this.shown.forEach((x, i) => res.append(h('div', { class: 'ri' + (i === this.sel ? ' on' : ''), role: 'option', onclick: () => { x.go(); this.close(); }, onmousemove: () => { if (this.sel !== i) { this.sel = i; this.render(q, res, true); } } }, svgIcon(x.icon), h('span', {}, x.t), h('span', { class: 'k' }, x.k))));
    const on = res.querySelector('.on'); if (on && keep) on.scrollIntoView({ block: 'nearest' });
  }
};
window.STYLES = STYLES; window.Shell = Shell; window.Palette = Palette;
