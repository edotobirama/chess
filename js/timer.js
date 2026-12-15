/* Daily time alarm: counts the minutes you actually train (app open, on screen, used in the last 2 minutes)
   and rings when you reach the "minutes per day" you chose. Warns 5 minutes before. Never locks you out. */
'use strict';
const DayTimer = {
  IDLE: 120e3, STEP: 15e3, lastAct: Date.now(), open: false,
  day() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
  cfg() { const s = Store.data.settings; return { on: s.timeAlarm !== false, sound: s.timeAlarmSound !== false, limit: +Store.data.profile.minutes || 60 }; },
  log() { return Store.data.timeLog || (Store.data.timeLog = {}); },
  state() { const t = this.day(); let a = Store.data.timeAlarmDay; if (!a || a.day !== t) a = Store.data.timeAlarmDay = { day: t, warned: false, rang: 0, next: 0, off: false }; return a; },
  used(day) { return Math.floor((this.log()[day || this.day()] || 0) / 60); },
  init() {
    const act = () => { this.lastAct = Date.now(); };
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll']) window.addEventListener(ev, act, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) act(); });
    setInterval(() => this.step(), this.STEP);
  },
  step() {
    if (document.hidden || Date.now() - this.lastAct > this.IDLE || $('#gate')) return;
    const L = this.log(), d = this.day();
    L[d] = (L[d] || 0) + this.STEP / 1000;
    for (const k of Object.keys(L)) if (k < this.daysAgo(60)) delete L[k];
    Store.save();
    this.check();
  },
  daysAgo(n) { const x = new Date(Date.now() - n * DAY); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); },
  check() {
    const c = this.cfg(); if (!c.on || this.open) return;
    const a = this.state(), u = this.used();
    if (a.off) return;
    if (!a.warned && u >= c.limit - 5 && u < c.limit) { a.warned = true; Store.save(); toast('⏱ ' + T('5 minutes left of your daily training time.'), 6000); if (c.sound) this.chime(2); }
    if (u >= c.limit && (!a.rang || (a.next && u >= a.next))) this.ring();
  },
  chime(n = 4) {
    try {
      const ctx = this._ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      for (let i = 0; i < n; i++) for (const [f, t] of [[880, 0], [1175, .16]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
        const s = ctx.currentTime + i * .6 + t; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.18, s + .02); g.gain.exponentialRampToValueAtTime(.001, s + .35);
        o.connect(g); g.connect(ctx.destination); o.start(s); o.stop(s + .4);
      }
    } catch (e) { }
    try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) { }
  },
  ring() {
    const c = this.cfg(), a = this.state(), u = this.used();
    a.rang++; a.next = 0; Store.save();
    if (c.sound) this.chime();
    this.open = true;
    const close = () => { bg.remove(); this.open = false; };
    const bg = h('div', { class: 'appop-bg tm-bg' }, h('div', { class: 'appop tm-pop', role: 'alertdialog', 'aria-label': T('Daily time limit reached') },
      h('div', { class: 'tm-ico', 'aria-hidden': 'true' }, '⏰'),
      h('h2', {}, T('Time\'s up for today')),
      h('p', {}, `${T('You have trained')} ${u} ${T('minutes today. Your daily limit is')} ${c.limit} ${T('minutes')}.`),
      h('p', { class: 'small muted' }, T('Short, regular sessions beat long ones: your progress is saved, and tomorrow\'s plan is ready.')),
      h('div', { class: 'tm-btns' },
        h('button', { class: 'btn primary', onclick: () => { a.off = true; Store.save(); close(); toast(T('Well done today. See you tomorrow!'), 5000); } }, T('Stop for today')),
        h('button', { class: 'btn', onclick: () => { a.next = this.used() + 10; Store.save(); close(); toast(T('OK: I will remind you again in 10 minutes.')); } }, T('10 more minutes')),
        h('button', { class: 'link small', onclick: () => { a.off = true; Store.save(); close(); } }, T('Keep going, no more alarms today')))));
    document.body.append(bg);
  },
  // Settings card
  settings() {
    const s = Store.data.settings, c = this.cfg(), u = this.used();
    const days = [...Array(7)].map((_, i) => this.daysAgo(6 - i));
    const max = Math.max(c.limit, ...days.map(d => this.used(d)), 1);
    return h('div', {},
      h('div', { class: 'tm-today' }, h('b', {}, `${u} / ${c.limit} ${T('min')}`), h('span', { class: 'small muted' }, ' ' + T('trained today')),
        h('div', { class: 'tm-track' }, h('i', { style: `width:${Math.min(100, 100 * u / c.limit)}%`, class: u >= c.limit ? 'over' : '' }))),
      h('div', { class: 'tm-week', 'aria-label': T('Minutes trained, last 7 days') }, ...days.map(d => { const m = this.used(d); return h('div', { class: 'tm-day', title: `${d}: ${m} ${T('min')}` }, h('span', { class: 'tm-col' }, h('i', { class: m >= c.limit ? 'over' : '', style: `height:${100 * m / max}%` }), h('em', { style: `bottom:${100 * c.limit / max}%` })), h('small', {}, new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'narrow' })), h('small', { class: 'muted' }, m)); })),
      h('div', { class: 'form' },
        h('label', {}, h('span', {}, T('Alarm when I reach my daily minutes')), h('input', { type: 'checkbox', checked: c.on, onchange: e => { s.timeAlarm = e.target.checked; if (e.target.checked) { const a = this.state(); a.off = false; } Store.save(); } })),
        h('label', {}, h('span', {}, T('Alarm sound and vibration')), h('input', { type: 'checkbox', checked: c.sound, onchange: e => { s.timeAlarmSound = e.target.checked; Store.save(); } })),
        h('label', {}, h('span', {}, T('Minutes per day')), h('select', { onchange: e => { Store.data.profile.minutes = +e.target.value; const a = this.state(); a.warned = false; a.rang = 0; a.off = false; Store.save(); App.go('settings'); } }, ...[15, 20, 30, 45, 60, 90, 120, 180].map(v => h('option', { value: v, selected: v === c.limit }, String(v)))))),
      h('div', { class: 'row gap wrap' }, h('button', { class: 'btn tiny', onclick: () => this.chime(2) }, '🔔 ' + T('Test the sound'))),
      h('p', { class: 'small muted' }, T('Only time you actually spend in the app counts: it pauses when the app is in the background or you have not touched it for 2 minutes. The alarm never locks the app.')));
  }
};
window.DayTimer = DayTimer;
