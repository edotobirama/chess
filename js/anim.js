/* Piece animations: how a piece moves, what happens to a captured one, and small extras (a new queen, checkmate).
   Everything is drawn in a layer of its own above the board, so a re-render of the board never cuts an animation short.
   Only transforms and opacity are animated. Settings: moveAnim, capAnim, animSpeed, animExtras (Appearance). */
'use strict';
const MOVE_ANIMS = [
  ['natural', 'Natural', '🐴', 'Pieces slide, knights jump'], ['slide', 'Slide', '➡️', 'A quick, smooth slide'], ['glide', 'Glide', '🕊️', 'Slow and calm'], ['hop', 'Jump', '🦘', 'Every piece jumps to its square'],
  ['spring', 'Spring', '🌀', 'A little too far, and back'], ['trail', 'Trail', '☄️', 'Leaves a shadow behind'], ['slam', 'Slam', '🔨', 'Lifts up and lands hard'], ['spin', 'Spin', '🎡', 'Turns once on the way'], ['blink', 'Teleport', '✨', 'Gone here, back there']
];
const CAP_ANIMS = [
  ['shatter', 'Shatter', '💥', 'Breaks into pieces'], ['burst', 'Burst', '🎆', 'Sparks fly in all directions'], ['knock', 'Knock-out', '🥊', 'Kicked off the board'], ['smoke', 'Smoke', '💨', 'Disappears in a cloud'], ['burn', 'Burn', '🔥', 'Goes up in flames'],
  ['pixel', 'Pixels', '👾', 'Falls apart into blocks'], ['shock', 'Shock wave', '🌊', 'A ring runs over the board'], ['confetti', 'Confetti', '🎉', 'A small party'], ['fade', 'Fade', '🌫️', 'Quiet: it just fades away'], ['random', 'Surprise me', '🎲', 'A different one each time']
];
const PieceFx = {
  set() { const s = (typeof Store !== 'undefined' && Store.data && Store.data.settings) || {}; return { move: s.moveAnim || 'natural', cap: s.capAnim || 'shatter', k: { slow: 1.7, normal: 1, fast: .6 }[s.animSpeed] || 1, extras: s.animExtras !== false }; },
  layer(b) {
    if (!b.fx || !b.fx.isConnected) { b.fx = h('div', { class: 'pfx', 'aria-hidden': 'true' }); b.el.insertBefore(b.fx, b.svg); b.fxHide = new Map(); }
    return b.fx;
  },
  clear(b) { if (b.fx) b.fx.innerHTML = ''; if (b.fxHide) b.fxHide.clear(); b.el.classList.remove('shake'); },
  // column and row of a square as the board stands now, 0-7 from the top left
  at(b, sq) { const [x, y] = b.sqCenter(sq); return [(x - 50) / 100, (y - 50) / 100]; },
  cell(b, sq, src, cls = '') {
    const [x, y] = this.at(b, sq), d = h('div', { class: 'fxc ' + cls, style: `left:${x * 12.5}%;top:${y * 12.5}%` });
    if (src) d.append(h('img', { src, alt: '', draggable: 'false' })); this.layer(b).append(d); return d;
  },
  // hide the real piece on a square while its copy is on the way
  hide(b, sq) { this.layer(b); const key = {}; b.fxHide.set(sq, key); const img = b.grid.querySelector(`[data-sq="${sq}"] .pc`); if (img) img.style.opacity = 0;
    return () => { if (b.fxHide.get(sq) !== key) return; b.fxHide.delete(sq); const i = b.grid.querySelector(`[data-sq="${sq}"] .pc`); if (i) i.style.opacity = ''; }; },
  run(el, frames, o) { try { return el.animate(frames, { fill: 'both', ...o }); } catch (e) { return null; } },
  after(el, a, fn) { const end = () => { el.remove(); if (fn) fn(); }; if (!a) return end(); let done = false; const once = () => { if (done) return; done = true; end(); }; a.onfinish = once; a.oncancel = once; setTimeout(once, ((a.effect && a.effect.getComputedTiming().endTime) || 600) + 250); },
  // a piece travels from one square to another; returns the time until it lands
  travel(b, from, to, src, type, style) {
    const [x1, y1] = this.at(b, from), [x2, y2] = this.at(b, to), dx = (x2 - x1) * 100, dy = (y2 - y1) * 100, dist = Math.hypot(x2 - x1, y2 - y1), k = this.set().k;
    let st = style === 'natural' ? (type === 'n' ? 'hop' : 'slide') : style, D = Math.round(k * Math.min(340, 150 + 42 * dist));
    const show = this.hide(b, to), T0 = (px, py, x = '') => `translate(${px}%, ${py}%) ${x}`;
    const el = this.cell(b, from, src, 'mover'); let fr, o = { duration: D, easing: 'cubic-bezier(.25,.8,.3,1)' }, land = .8;
    if (st === 'glide') { o = { duration: D * 1.9, easing: 'cubic-bezier(.45,.05,.35,1)' }; fr = [{ transform: T0(0, 0) }, { transform: T0(dx, dy) }]; land = .85; }
    else if (st === 'hop') { o = { duration: D * 1.35, easing: 'linear' }; const H = Math.min(75, 38 + dist * 8), P = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, e = t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t), u = 4 * t * (1 - t); P.push({ transform: T0(dx * e, dy * e - H * u, `scale(${(1 + .2 * u).toFixed(3)})`), offset: t * .86 }); }
      P.push({ transform: T0(dx, dy, 'scale(1.09,.9)'), offset: .92 }, { transform: T0(dx, dy), offset: 1 }); fr = P; land = .84; }
    else if (st === 'spring') { o = { duration: D * 1.7, easing: 'linear' }; fr = [[0, 0], [.18, .3], [.42, 1.08], [.62, .97], [.8, 1.015], [1, 1]].map(([t, p]) => ({ transform: T0(dx * p, dy * p), offset: t })); land = .38; }
    else if (st === 'slam') { o = { duration: D * 1.8, easing: 'linear' }; fr = [{ transform: T0(0, 0), offset: 0, easing: 'ease-out' }, { transform: T0(0, -14, 'scale(1.35)'), offset: .28, easing: 'ease-in-out' }, { transform: T0(dx, dy - 14, 'scale(1.42)'), offset: .72, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: T0(dx, dy, 'scale(.94)'), offset: .88 }, { transform: T0(dx, dy), offset: 1 }]; land = .86; }
    else if (st === 'spin') { o = { duration: D * 1.5, easing: 'cubic-bezier(.35,.1,.3,1)' }; const r = dx < 0 ? -360 : 360; fr = [{ transform: T0(0, 0, 'rotate(0deg)') }, { transform: T0(dx / 2, dy / 2, `rotate(${r / 2}deg) scale(1.12)`) }, { transform: T0(dx, dy, `rotate(${r}deg)`) }]; }
    else if (st === 'blink') { o = { duration: D * 1.3, easing: 'ease-in-out' }; fr = [{ transform: T0(0, 0), opacity: 1, offset: 0 }, { transform: T0(0, 0, 'scale(.2,1.5)'), opacity: 0, offset: .45 }, { transform: T0(dx, dy, 'scale(.2,1.5)'), opacity: 0, offset: .5 }, { transform: T0(dx, dy, 'scale(1.12,.95)'), opacity: 1, offset: .85 }, { transform: T0(dx, dy), opacity: 1, offset: 1 }]; land = .6; }
    else fr = [{ transform: T0(0, 0) }, { transform: T0(dx, dy) }];
    if (st === 'trail') [.42, .28, .16].forEach((op, i) => { const g = this.cell(b, from, src, 'mover'); el.before(g); this.after(g, this.run(g, [{ transform: T0(0, 0), opacity: op }, { transform: T0(dx, dy), opacity: op * .8, offset: .85 }, { transform: T0(dx, dy), opacity: 0 }], { duration: D * 1.25, delay: (i + 1) * 38 * k, easing: 'cubic-bezier(.25,.8,.3,1)' })); });
    this.after(el, this.run(el, fr, o), show);
    const at = o.duration * land; if (st === 'slam') setTimeout(() => { this.ring(b, to, 'rgba(120,110,90,.55)', 1.25, 300 * k); b.el.classList.remove('shake'); void b.el.offsetWidth; b.el.classList.add('shake'); setTimeout(() => b.el.classList.remove('shake'), 260); }, at);
    return at;
  },
  ring(b, sq, color, size = 2.6, dur = 460) { const r = this.cell(b, sq, null, 'ring'); r.style.setProperty('--c', color); this.after(r, this.run(r, [{ transform: 'scale(.25)', opacity: 1 }, { transform: `scale(${size})`, opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.15,.7,.3,1)' })); },
  bits(b, sq, n, make) { for (let i = 0; i < n; i++) { const p = this.cell(b, sq, null, 'bitbox'), q = h('i', { class: 'bit' }); p.append(q); const a = make(q, i); this.after(p, this.run(q, a.frames, { duration: a.dur, delay: a.delay || 0, easing: a.easing || 'cubic-bezier(.2,.7,.4,1)' })); } },
  R(a, z) { return a + Math.random() * (z - a); },
  // the captured piece on its square; (vx, vy): the direction it was hit from
  capture(b, sq, src, color, vx, vy, delay, style) {
    const k = this.set().k, R = this.R, pal = color === 'w' ? ['#fffdf4', '#e9e0c8', '#cdbf9c'] : ['#3a3f47', '#20242b', '#59616d'];
    if (style === 'random') { const L = CAP_ANIMS.map(x => x[0]).filter(x => x !== 'random' && x !== this.lastRandom); style = this.lastRandom = L[Math.floor(Math.random() * L.length)]; }
    const el = this.cell(b, sq, src, 'victim'); const go = () => {
      if (!el.isConnected) return; const img = el.firstChild, end = (fr, dur, easing) => this.after(el, this.run(img, fr, { duration: dur * k, easing: easing || 'ease-in' }));
      if (style === 'fade') return end([{ transform: 'none', opacity: 1 }, { transform: 'scale(.6)', opacity: 0 }], 240);
      if (style === 'shatter') { // triangles of the piece fly apart and fall
        img.remove(); const n = 3, s = 100 / n; let last = null;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const half of [0, 1]) {
          const x = c * s, y = r * s, j = () => R(-5, 5), pts = half ? [[x, y], [x + s, y], [x + s, y + s]] : [[x, y], [x + s, y + s], [x, y + s]];
          const g = h('img', { src, alt: '' }); g.style.clipPath = `polygon(${pts.map(p => `${p[0]}% ${p[1]}%`).join(',')})`; const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3; g.style.transformOrigin = `${cx}% ${cy}%`;
          el.append(g); const ox = (cx - 50) * 1.5 + vx * 45 + j() * 3, oy = (cy - 50) * 1.3 + vy * 45 + j() * 3;
          last = this.run(g, [{ transform: 'none', opacity: 1 }, { transform: `translate(${ox}%, ${oy - 18}%) rotate(${R(-90, 90)}deg)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${ox * 1.5}%, ${oy + 75}%) rotate(${R(-240, 240)}deg) scale(.7)`, opacity: 0 }], { duration: R(430, 560) * k, easing: 'cubic-bezier(.1,.7,.4,1)' });
        }
        return this.after(el, last);
      }
      if (style === 'burst') {
        end([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.18)', opacity: 1, offset: .3 }, { transform: 'scale(.1)', opacity: 0 }], 260, 'ease-out');
        const C = [...pal, '#ffd76a', '#ffb02e'];
        return this.bits(b, sq, 18, (q, i) => { const a = i / 18 * 6.283 + R(-.2, .2), d = R(70, 165), z = R(7, 15); q.style.cssText = `width:${z}%;height:${z}%;background:${C[i % C.length]};border-radius:50%`; const X = Math.cos(a) * d / z * 100, Y = Math.sin(a) * d / z * 100; return { dur: R(380, 620) * k, delay: 50 * k, frames: [{ transform: 'translate(0,0) scale(.4)', opacity: 1 }, { transform: `translate(${X}%, ${Y}%) scale(1)`, opacity: 1, offset: .6 }, { transform: `translate(${X * 1.1}%, ${Y * 1.1 + 120}%) scale(.2)`, opacity: 0 }] }; });
      }
      if (style === 'knock') { const s = vx || (Math.random() < .5 ? -1 : 1); return end([{ transform: 'none', opacity: 1, offset: 0, easing: 'cubic-bezier(.1,.6,.4,1)' }, { transform: `translate(${s * 160}%, ${-120 + vy * 60}%) rotate(${s * 260}deg)`, opacity: 1, offset: .45, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: `translate(${s * 330}%, ${160 + vy * 90}%) rotate(${s * 620}deg) scale(.7)`, opacity: 0, offset: 1 }], 720); }
      if (style === 'smoke') {
        end([{ transform: 'none', opacity: 1 }, { transform: 'scale(1.1)', opacity: 0 }], 260);
        return this.bits(b, sq, 11, (q, i) => { const z = R(32, 58); q.style.cssText = `width:${z}%;height:${z}%;border-radius:50%;background:radial-gradient(circle, rgba(235,238,242,.95), rgba(170,178,190,.55) 55%, transparent 72%)`; const X = R(-85, 85), Y = R(-95, 45); return { dur: R(520, 860) * k, frames: [{ transform: 'scale(.3)', opacity: .95 }, { transform: `translate(${X}%, ${Y}%) scale(1.15)`, opacity: .75, offset: .45 }, { transform: `translate(${X * 1.5}%, ${Y * 1.5 - 60}%) scale(1.75)`, opacity: 0 }] }; });
      }
      if (style === 'burn') {
        end([{ filter: 'brightness(1) sepia(0) saturate(1) hue-rotate(0deg)', opacity: 1, transform: 'none' }, { filter: 'brightness(1.7) sepia(1) saturate(7) hue-rotate(-18deg)', opacity: 1, offset: .35, transform: 'scale(1.03)' }, { filter: 'brightness(.15) sepia(1) saturate(1) hue-rotate(0deg)', opacity: 0, transform: 'scale(.92,.8) translateY(14%)' }], 640, 'linear');
        const C = ['#ffe27a', '#ffb02e', '#ff7a1a', '#ff4a12'];
        return this.bits(b, sq, 20, (q, i) => { const z = R(12, 28); q.style.cssText = `width:${z}%;height:${z * 1.35}%;border-radius:50% 50% 50% 50% / 65% 65% 35% 35%;background:${C[i % 4]}`; const X = R(-34, 34) / z * 100, Y = -R(45, 120) / z * 100; return { dur: R(380, 620) * k, delay: R(0, 230) * k, easing: 'ease-out', frames: [{ transform: `translate(${X}%, ${30 / z * 100}%) scale(.4)`, opacity: 0 }, { transform: `translate(${X * 1.05}%, ${Y * .3}%) scale(1)`, opacity: .95, offset: .3 }, { transform: `translate(${X * .7}%, ${Y}%) scale(.15)`, opacity: 0 }] }; });
      }
      if (style === 'pixel') {
        img.remove(); const n = 6; let last = null;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          const g = h('i', { class: 'px' }); g.style.cssText = `left:${c * 100 / n}%;top:${r * 100 / n}%;width:${100 / n + .6}%;height:${100 / n + .6}%;background-image:url("${src}");background-size:${n * 100}% ${n * 100}%;background-position:${c * 100 / (n - 1)}% ${r * 100 / (n - 1)}%`; el.append(g);
          last = this.run(g, [{ transform: 'none', opacity: 1 }, { transform: `translate(${R(-60, 60) + vx * 90}%, ${R(-90, 20)}%)`, opacity: 1, offset: .35 }, { transform: `translate(${R(-190, 190) + vx * 220}%, ${R(260, 520)}%)`, opacity: 0 }], { duration: R(460, 640) * k, delay: (n - r) * 14 * k, easing: 'cubic-bezier(.3,.2,.7,1)' });
        }
        return this.after(el, last);
      }
      if (style === 'shock') { end([{ transform: 'none', opacity: 1, filter: 'brightness(1)' }, { transform: 'scale(1.25)', opacity: .9, filter: 'brightness(3)', offset: .35 }, { transform: 'scale(0)', opacity: 0, filter: 'brightness(3)' }], 300, 'ease-out'); this.ring(b, sq, 'rgba(110,190,255,.95)', 4.6, 620 * k); setTimeout(() => this.ring(b, sq, 'rgba(255,255,255,.9)', 3, 480 * k), 80 * k); return; }
      if (style === 'confetti') {
        end([{ transform: 'none', opacity: 1 }, { transform: 'scale(.2) rotate(120deg)', opacity: 0 }], 240);
        return this.bits(b, sq, 26, (q, i) => { const w = R(6, 11), t = R(10, 18); q.style.cssText = `width:${w}%;height:${t}%;border-radius:15%;background:hsl(${Math.floor(i * 47 % 360)},85%,58%)`; const X = R(-170, 170) / w * 100, Y = -R(60, 190) / t * 100; return { dur: R(700, 1050) * k, frames: [{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${X * .7}%, ${Y}%) rotate(${R(-300, 300)}deg)`, opacity: 1, offset: .4, easing: 'cubic-bezier(.4,0,.8,.7)' }, { transform: `translate(${X}%, ${R(90, 210) / t * 100}%) rotate(${R(-800, 800)}deg)`, opacity: 0 }] }; });
      }
      end([{ opacity: 1 }, { opacity: 0 }], 200);
    };
    delay > 20 ? setTimeout(go, delay) : go();
  },
  // a new queen: light rays and sparks; checkmate: the king falls (style.css .pc.fallen)
  promote(b, sq, delay) {
    setTimeout(() => {
      const R = this.R, k = this.set().k; this.ring(b, sq, 'rgba(255,215,90,.95)', 3.2, 620 * k);
      this.bits(b, sq, 16, (q, i) => { const z = R(9, 17); q.style.cssText = `width:${z}%;height:${z}%;background:#ffd76a;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)`; const a = i / 16 * 6.283, d = R(80, 150) / z * 100; return { dur: R(560, 900) * k, frames: [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}%, ${Math.sin(a) * d}%) scale(1.2) rotate(90deg)`, opacity: 1, offset: .55 }, { transform: `translate(${Math.cos(a) * d * 1.25}%, ${Math.sin(a) * d * 1.25}%) scale(.1) rotate(180deg)`, opacity: 0 }] }; });
    }, delay);
  },
  /* one move on a board. m: from, to, color, piece, captured, flags; dropped: the user let go of the piece on its square */
  move(b, m, dropped, back) {
    const S = this.set(), disp = b.displayChess || b.chess; let p = null; try { p = disp.get(m.to); } catch (e) { }
    if (!p) return; let t = 0;
    const src = pieceSrc(p.color, m.promotion && !back ? 'p' : p.type);
    if (!dropped) t = this.travel(b, m.from, m.to, src, m.promotion ? 'p' : p.type, back ? 'slide' : S.move);
    if (m.flags && (m.flags.includes('k') || m.flags.includes('q'))) {
      const r = (back ? m.from : m.to)[1], king = m.flags.includes('k'), rf = (king ? 'h' : 'a') + r, rt = (king ? 'f' : 'd') + r, a = back ? rt : rf, z = back ? rf : rt; let q = null; try { q = disp.get(z); } catch (e) { }
      if (q && q.type === 'r') this.travel(b, a, z, pieceSrc(q.color, 'r'), 'r', S.move === 'natural' ? 'hop' : S.move);
    }
    if (m.captured && !back) {
      const sq = m.flags && m.flags.includes('e') ? m.to[0] + m.from[1] : m.to, [x1, y1] = this.at(b, m.from), [x2, y2] = this.at(b, m.to), L = Math.hypot(x2 - x1, y2 - y1) || 1, col = m.color === 'w' ? 'b' : 'w';
      this.capture(b, sq, pieceSrc(col, m.captured), col, (x2 - x1) / L, (y2 - y1) / L, Math.max(0, t - 40), S.cap);
    }
    if (m.promotion && !back && S.extras) this.promote(b, m.to, t);
  }
};
