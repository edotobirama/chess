/* Lessons: a structured curriculum of narrated, animated lessons (text-to-speech), with "your move" quizzes.
   Units: opening principles, tactical motifs, strategy, pawn structures, endgames, opening courses, calculation.
   While a lesson is paused you can play any move on the board and the app explains what it does. */
'use strict';
const PIECE_WORDS = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight' };
function sanWords(san) {
  if (!san) return '';
  if (I18N.pack && I18N.pack.pieces) return sanWordsLocal(san, I18N.pack);
  if (san.startsWith('O-O-O')) return 'castles queenside';
  if (san.startsWith('O-O')) return 'castles kingside';
  const check = san.endsWith('#') ? ', checkmate' : san.endsWith('+') ? ', check' : '';
  let s = san.replace(/[+#!?]/g, '');
  let promo = ''; const pm = s.match(/=([QRBN])/); if (pm) { promo = ', promotes to ' + PIECE_WORDS[pm[1]]; s = s.replace(/=[QRBN]/, ''); }
  const piece = PIECE_WORDS[s[0]] || '';
  if (piece) s = s.slice(1);
  const cap = s.includes('x'); s = s.replace('x', '');
  const to = s.slice(-2), from = s.slice(0, -2);
  return (piece ? piece + ' ' : (cap ? from + ' ' : '')) + (piece && from ? from + ' ' : '') + (cap ? 'takes ' : '') + to + promo + check;
}
function sanWordsLocal(san, P) {
  const W = P.words || {};
  if (san.startsWith('O-O-O')) return W['castles queenside'] || 'O-O-O';
  if (san.startsWith('O-O')) return W['castles kingside'] || 'O-O';
  const check = san.endsWith('#') ? ', ' + W.checkmate : san.endsWith('+') ? ', ' + W.check : '';
  let s = san.replace(/[+#!?]/g, ''); let promo = '';
  const pm = s.match(/=([QRBN])/); if (pm) { promo = ', ' + P.pieces[pm[1]] + ' ' + W['promotes to']; s = s.replace(/=[QRBN]/, ''); }
  const piece = P.pieces[s[0]] || ''; if (piece) s = s.slice(1);
  const cap = s.includes('x'); s = s.replace('x', ''); const to = s.slice(-2);
  return (piece || '') + ' ' + to + (cap ? ' ' + W.takes : '') + promo + check;
}
/* Text-to-speech that also works on phones: speaks in short sentence chunks (Chrome stops long utterances,
   Android often gives no word-boundary events), does not wait for the voice list (iOS/Android fill it late),
   and leaves a short gap after cancel() (Android drops a speak() that follows it at once). */
const Voice = {
  get on() { return Store.data.settings.voice !== false; },
  supported: 'speechSynthesis' in window,
  gen: 0,
  pick() {
    if (!this.supported) return null;
    const vs = speechSynthesis.getVoices(); if (!vs.length) return null;
    const want = Store.data.settings.voiceName;
    const L = I18N.lang !== 'en' ? I18N.voiceLang() : null;
    if (L) { const lv = vs.find(v => v.name === want && v.lang.startsWith(L.slice(0, 2))) || vs.find(v => v.lang.replace('_', '-').startsWith(L)) || vs.find(v => v.lang.startsWith(L.slice(0, 2))); if (lv) return lv; }
    return vs.find(v => v.name === want) || vs.find(v => /en[-_]IN/i.test(v.lang) && /natural|online|google/i.test(v.name)) || vs.find(v => /en[-_](GB|US)/i.test(v.lang) && /natural|online|google|samantha|daniel/i.test(v.name)) || vs.find(v => /en[-_]IN/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang) && v.localService) || vs.find(v => /^en/i.test(v.lang)) || null;
  },
  chunks(text) {
    const out = []; const parts = text.replace(/\s+/g, ' ').match(/[^.!?;:]+[.!?;:]*\s*/g) || [text];
    let cur = '', start = 0, pos = 0;
    for (const p of parts) {
      if ((cur + p).length > 170 && cur) { out.push({ t: cur.trim(), at: start }); start = pos; cur = ''; }
      cur += p; pos += p.length;
    }
    if (cur.trim()) out.push({ t: cur.trim(), at: start });
    return out.flatMap(c => c.t.length <= 220 ? [c] : c.t.match(/.{1,200}(\s|$)/g).map((x, i, a) => ({ t: x.trim(), at: c.at + a.slice(0, i).join('').length })));
  },
  /* speak(text, rate, onend, onboundary(charIndex), onchunk(charIndex)) */
  speak(text, rate = 1, onend, onboundary, onchunk) {
    this.cancel();
    const g = ++this.gen;
    if (text && !onboundary && !onchunk) text = T(text);
    if (!text) { this._t = setTimeout(() => g === this.gen && onend && onend(), 350); return; }
    const est = t => Math.max(700, t.split(/\s+/).length / (2.6 * rate) * 1000);
    if (!this.on || !this.supported) { if (onchunk) onchunk(0, text.length, est(text) / Math.max(1, text.length)); this._t = setTimeout(() => g === this.gen && onend && onend(), est(text)); return; }
    const parts = this.chunks(text);
    let i = 0;
    const next = () => {
      if (g !== this.gen) return;
      if (i >= parts.length) { onend && onend(); return; }
      const p = parts[i++];
      // the drawings for this part start when the voice really starts (engines can take a second), and run at the speed this voice has shown so far
      let started = false, t0 = 0;
      const start = () => { if (started || g !== this.gen) return; started = true; t0 = performance.now(); if (onchunk) onchunk(p.at, p.at + p.t.length, this.msPerChar(rate)); };
      const ws = setTimeout(start, 1500);
      const u = new SpeechSynthesisUtterance(p.t);
      u.onstart = () => { clearTimeout(ws); start(); };
      const v = this.pick(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = (I18N.lang !== 'en' && I18N.voiceLang && I18N.voiceLang()) || 'en-GB';
      u.rate = rate;
      let done = false; const fin = ev => { if (done) return; done = true; clearTimeout(this._t); clearTimeout(ws);
        if (started && !(ev && ev.error)) { const dt = performance.now() - t0; if (dt > 500 && p.t.length > 25) this.learn(dt * rate / p.t.length); }
        if (g === this.gen) setTimeout(next, 40); };
      this._t = setTimeout(fin, est(p.t) * 2 + 3000); // watchdog: some voices never fire onend
      u.onend = fin;
      // a voice that fails (no audio device, voice not installed) should not race through the text: fall back to a timer
      u.onerror = ev => { if (!ev || ev.error === 'interrupted' || ev.error === 'canceled') return fin(); if (!this._warned) { this._warned = true; try { toast(T('The voice could not play here. Text will advance on a timer; you can pick another voice in Settings.'), 5000); } catch (e) { } } clearTimeout(this._t); this._t = setTimeout(fin, est(p.t)); };
      if (onboundary) u.onboundary = ev => { if (g !== this.gen) return; start(); onboundary(p.at + (ev.charIndex || 0), ev.name); };
      this.u = u;
      try { speechSynthesis.resume(); } catch (e) { }
      speechSynthesis.speak(u);
    };
    // Android Chrome drops a speak() that comes right after cancel()
    this._t0 = setTimeout(next, this._justCancelled ? 120 : 0);
  },
  // milliseconds per character at this rate: a guess at first, then what this voice really took
  msPerChar(rate = 1) { return (this._mpc || 1000 / (2.6 * 5.6)) / rate; },
  learn(mpc1) { if (mpc1 > 20 && mpc1 < 200) this._mpc = this._mpc ? this._mpc * 0.6 + mpc1 * 0.4 : mpc1; },
  cancel() {
    this.gen++; clearTimeout(this._t); clearTimeout(this._t0);
    if (this.supported) { const u = this.u; if (u) { u.onend = null; u.onerror = null; u.onboundary = null; } if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); this._justCancelled = true; setTimeout(() => this._justCancelled = false, 150); } }
  },
  // call once from a tap so iOS unlocks audio for later, automatic speech
  unlock() { if (this._unlocked || !this.supported) return; this._unlocked = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { } }
};
if (Voice.supported) { speechSynthesis.onvoiceschanged = () => { }; document.addEventListener('pointerdown', () => Voice.unlock(), { once: true, capture: true }); }

/* ---------- lesson builders ---------- */
const LessonLib = {
  egLesson(id) { for (const ch of (window.EGCOURSE || [])) { const l = ch.lessons.find(x => x.id === id); if (l) return { ...l, chapter: ch.title }; } return null; },
  endgame(e, level) {
    const n = level || Depth.get();
    const L = this.egLesson(e.id) || { ...e, line: ((window.EGLESSONS || {})[e.id] || []), rules: [] };
    const hero = L.fen.split(' ')[1];
    const steps = [{ fen: L.fen, say: `${T(L.title)}. ${T(L.concept)}` }];
    if (L.rules && L.rules.length) steps.push({ say: T('Remember') + ': ' + L.rules.map(T).join(' '), rules: L.rules });
    (L.deep || []).forEach(d => { if (n >= d[0] && n <= d[1]) steps.push({ say: T(d[2]) }); });
    steps.push({ say: L.goal === 'win' ? T('Now watch the technique. Every move here was checked against the tablebase.') : T('Now watch how the defence holds.') });
    let turn = hero;
    const cb = new Chess(L.fen);
    (L.line || []).forEach(([san, c, vars]) => {
      // "what if": another move instead of this one, played out from the same position, then back to the main line
      if (vars && vars.length) {
        const before = cb.fen();
        for (const v of vars) {
          if (!v.length) continue;
          let fm = null; try { fm = new Chess(before).move(v[0][0]); } catch (e) { continue; }
          // the question plays the other move at once (no arrow-only step)
          steps.push({ fen: before, san: v[0][0], say: v[0][1] ? T(v[0][1]) : `${T('What if')} ${sanWords(v[0][0])}?`, noLead: true, detour: true });
          v.forEach(([s2, c2], k) => { if (k) steps.push(c2 ? { san: s2, say: T(c2), detour: true } : { san: s2, words: true, detour: true }); });
          steps.push({ fen: before, say: T('Coming back.'), detour: true });
        }
      }
      steps.push(c ? { san, say: T(c) } : { san, words: true, auto: turn === hero }); turn = turn === 'w' ? 'b' : 'w';
      try { cb.move(san); } catch (e) { }
    });
    // practice starts from the lesson's first position, and the hint's moves are meant from there
    steps.push({ fen: L.fen, say: `${T('Your turn. Press Practice and play this position against perfect defence. Remember:')} ${T(L.hint || '')}`, practice: { page: 'endgames', args: { id: e.id } } });
    return this.withPractice({ id: 'eg-' + e.id, title: L.title, course: L.chapter || 'Endgame course', steps, orientation: hero }, 'eg-' + e.id, n, 5);
  },
  // what a course line holds at depth n: its moves (cut for the level), its notes, and the opponent's side lines with your answers
  lineAt(c, l, level) {
    const n = Math.max(level || Depth.get(), l.level || 1), tagged = !!c.levels, inR = lv => !lv || (n >= lv[0] && n <= lv[1]);
    let end = l.moves.length; for (const [ply, lv] of (l.depth || [])) if (n < lv) end = Math.min(end, ply);
    const why = i => [(l.why || [])[i] || '', ...(((l.whyx || {})[i]) || []).filter(x => inR(x)).map(x => x[2])].filter(Boolean).join(' ');
    const side = c.side, alts = {};
    for (let i = 1; i < end; i++) {
      if ((i % 2 === 0) === (side === 'w')) continue; // only the opponent's moves have side lines
      let a = ((l.alts || {})[i] || []).filter(x => !tagged || inR(((l.altlv || {})[i] || {})[x[0]])).map(x => ({ alt: x[0], reply: x[1], why: x[2] || '', ev: x[3] }));
      if (!tagged && !a.length && i >= 2 && n >= 4) { const x = ((l.auto || {})[i] || [])[0]; if (x) a.push({ alt: x[0], reply: x[1], why: '', ev: x[2] }); }
      if (!tagged) a = a.slice(0, n <= 2 ? 1 : n === 3 ? 2 : 3);
      if (a.length) alts[i] = a;
    }
    return { n, end, full: end === l.moves.length, moves: l.moves.slice(0, end), why, alts, show: n >= (l.level || 1) && (!l.level || (level || Depth.get()) >= l.level) };
  },
  courseLine(c, l, level) {
    const side = c.side, me = side === 'w' ? 'White' : 'Black', them = side === 'w' ? 'Black' : 'White';
    // depth: the player's level (from the rating, or chosen on the lesson); a line written for a higher level is shown at its own level
    const n = Math.max(level || Depth.get(), l.level || 1), tagged = !!c.levels, inR = lv => !lv || (n >= lv[0] && n <= lv[1]);
    let end = l.moves.length; for (const [ply, lv] of (l.depth || [])) if (n < lv) end = Math.min(end, ply);
    const full = end === l.moves.length;
    const moves = l.moves.slice(0, end);
    const why = i => [(l.why || [])[i] || '', ...(((l.whyx || {})[i]) || []).filter(x => inR(x)).map(x => x[2])].filter(Boolean).join(' ');
    const steps = [], quiz = [];
    const isFirst = c.lines[0] === l;
    // the moves this opening teaches for you in a position, in any of its lines: all of them count as right answers
    const taught = new Map(), key4 = f => f.split(' ').slice(0, 4).join(' ');
    for (const ln of c.lines) { const ch = new Chess(); for (const mv of ln.moves) { const k = key4(ch.fen()), mine = ch.turn() === side; let r; try { r = ch.move(mv); } catch (e) { break; } if (!r) break; if (mine) { if (!taught.has(k)) taught.set(k, new Set()); taught.get(k).add(r.san); } } }
    const acceptAt = (fen, san) => { const t = taught.get(key4(fen)); const a = t ? [...t] : []; if (!a.includes(san)) a.unshift(san); return a.length > 1 ? a : undefined; };
    const intro = [`${c.name}: ${l.name}. ${T('You play')} ${T(me)}.`];
    const ix = (c.introx || []).find(x => inR(x));
    if (isFirst && (ix || c.intro[0])) intro.push(ix ? ix[2] : c.intro[0]);
    steps.push({ fen: new Chess().fen(), say: intro.join(' '), intro: true });
    const fenAt = i => { const ch = new Chess(); l.moves.slice(0, i).forEach(m => ch.move(m)); return ch.fen(); };
    moves.forEach((san, i) => {
      const mine = (i % 2 === 0) === (side === 'w');
      const w = why(i);
      steps.push(w ? { san, say: w, arrowFirst: mine, ideas: true, ply: i } : { san, words: true, auto: true, arrowFirst: mine, ply: i });
      // why not another move for us? (beginners get the main line without these detours)
      const wns = ((l.whynot || {})[i] || []).filter(wn => tagged ? inR(((l.wnlv || {})[i] || {})[wn[0]]) : n >= 3);
      for (const wn of wns) {
        const before = fenAt(i), ch = new Chess(before); let m; try { m = ch.move(wn[0]); } catch (e) { continue; }
        steps.push({ fen: before, san: wn[0], say: `${T('Why not')} ${sanWords(wn[0])}? ${wn[1]}`, noLead: true, detour: true });
        (wn[2] || []).slice(0, 3).forEach(s => steps.push({ san: s, words: true, detour: true }));
        steps.push({ fen: fenAt(i + 1), say: T('Coming back.'), detour: true });
      }
      // the opponent's other options here: fewer for beginners, the engine's extra ones only for strong players
      if (!mine && i >= 1) {
        let alts = ((l.alts || {})[i] || []).filter(a => !tagged || inR(((l.altlv || {})[i] || {})[a[0]])).map(a => ({ alt: a[0], reply: a[1], why: a[2], ev: a[3] }));
        if (!tagged && !alts.length && i >= 2 && n >= 4) { const a = ((l.auto || {})[i] || [])[0]; if (a) alts.push({ alt: a[0], reply: a[1], why: '', ev: a[2] }); }
        if (!tagged) alts = alts.slice(0, n <= 2 ? 1 : n === 3 ? 2 : 3); // a course written for levels shows every side line of the level
        alts.forEach((a, k) => {
          const before = fenAt(i), ch = new Chess(before); let m; try { m = ch.move(a.alt); } catch (e) { return; }
          try { if (ch.move(a.reply)) quiz.push({ before, alt: a.alt, reply: a.reply, why: a.why }); } catch (e) { }
          steps.push({ fen: before, san: a.alt, say: `${k ? T('Or') + ', ' + T('what if') : T('What if')} ${T(them)} ${a.alt.startsWith('O-O') ? '' : T('plays') + ' '}${sanWords(a.alt)} ${T('instead')}?`, noLead: true, detour: true, tag: Rarity.at(((l.altfreq || {})[i] || {})[a.alt], n) });
          steps.push(a.why ? { san: a.reply, say: a.why, detour: true, arrowFirst: true, ideas: true } : { san: a.reply, words: true, auto: true, detour: true, arrowFirst: true });
          steps.push({ fen: fenAt(i + 1), say: T('Coming back.'), detour: true });
        });
      }
    });
    // the plans: written for this level (a shorter line ends in another position), else the line's own when it is shown in full
    const px = (l.plansx || []).find(x => inR(x));
    const pl = px ? px[2] : full ? (l.plans && (l.plans.w || l.plans.b) ? l.plans : c.plans) : null;
    if (pl && (pl.w || pl.b)) { steps.push({ fen: fenAt(end), say: `${T('The plans from here.')} ${T('White')}: ${pl.w || ''}`, ideas: true }); steps.push({ fen: fenAt(end), say: `${T('Black')}: ${pl.b || ''}`, ideas: true }); }
    if (l.trap && full) steps.push({ say: l.trap });
    // after the theory: each idea, with its demo moves played as a detour from the final position (only when the whole line was shown)
    const ideas = (l.ideas || []).filter((d, k) => { const lv = (l.idealv || [])[k]; return lv ? inR(lv) : full && (tagged || n >= 2 || k < 2); }); // an idea written for a level starts from where the line ends at that level
    if (ideas.length) {
      const fin = fenAt(end);
      steps.push({ fen: fin, say: full ? T('This is where the main theory ends. Here are the ideas to play from here.') : T('Here are the ideas to play from here.') });
      ideas.forEach(([t, d, demo], k) => {
        steps.push({ fen: fin, say: `${k + 1}. ${t}. ${d}`, detour: !!(demo && demo.length), ideas: true });
        (demo || []).forEach(s => steps.push({ san: s, words: true, detour: true }));
        if (demo && demo.length) steps.push({ fen: fin, say: T('Back to the final position.'), detour: true });
      });
    }
    if (!full) steps.push({ fen: fenAt(end), say: T('The theory goes deeper from here. When you are ready for more, choose a higher depth for this lesson.') });
    if (n >= 3 && l.master && l.master.games && l.master.games.length) { const g = l.master.games[0]; steps.push({ say: `${T('A model game to study')}: ${g[1]} – ${g[2]}${g[3] ? ', ' + g[3] : ''}.` }); }
    // the practice: said once, with the first question (so the board never stands at the start without a question), then only shown on the screen, with a counter
    const practiceAt = steps.length;
    const mineN = moves.filter((_, i) => (i % 2 === 0) === (side === 'w')).length; let k0 = 0;
    moves.forEach((san, i) => {
      const st = (i % 2 === 0) === (side === 'w') ? { san, ask: true, quiet: true, accept: acceptAt(fenAt(i), san), prompt: `${T('Your move')} (${++k0}/${mineN})` } : { san };
      if (i === 0) st.fen = new Chess().fen();
      if (st.ask && k0 === 1) st.voice = `${T('Now it is your turn: play the')} ${T(me)} ${T('moves yourself.')}`;
      steps.push(st);
    });
    // then the side lines this lesson showed: the opponent plays something else, and you find the answer
    if (quiz.length) {
      const qs = quiz; // every side line of the lesson is asked
      qs.forEach((q, k) => {
        const f = q.before.split(' '), num = f[5] + (f[1] === 'b' ? '...' : '.'), rnum = f[1] === 'b' ? (+f[5] + 1) + '.' : f[5] + '...';
        let afterAlt = q.before; try { const ch = new Chess(q.before); ch.move(q.alt); afterAlt = ch.fen(); } catch (e) { }
        steps.push({ fen: q.before, san: q.alt, quick: true });
        steps.push({ san: q.reply, ask: true, quiet: true, voice: `${k ? '' : T('Now the side lines from this lesson.') + ' '}${T('Side line')} ${k + 1} ${T('of')} ${qs.length}. ${T('What if')} ${T(them)} ${q.alt.startsWith('O-O') ? '' : T('plays') + ' '}${sanWords(q.alt)}?`,
          then: q.why || '', quietThen: true, lastLabel: `${num}${q.alt} ${rnum}`, accept: acceptAt(afterAlt, q.reply), prompt: `${T('Side line')} ${k + 1}/${qs.length}: ${T('your answer to')} ${num}${q.alt}?` });
      });
    }
    steps.push({ say: Openings.inRep(l.id) ? T('Well done! This line is in your spaced-repetition review.') : T('Well done! You can add this line to your repertoire right here, or drill it now.'), srs: Openings.inRep(l.id) ? l.id : null, rep: l.id });
    return { id: 'rep-' + l.id, title: l.name, course: c.name, steps, orientation: side, depth: n, deeper: !full || (l.depth || []).length > 0 || tagged, practiceAt, freq: Rarity.at(l.freq, n), main: isFirst };
  },
  ideasText(name) {
    const ids = Explorer.ideasFor(name) || []; const out = [];
    for (const [k, v] of ids.slice(0, 1)) { out.push(v[0]); if (v[1]) out.push('White\'s plan: ' + v[1]); if (v[2]) out.push('Black\'s plan: ' + v[2]); if (v[3]) out.push('Watch out: ' + v[3]); }
    return out;
  },
  nameForMoves(moves) { const c = new Chess(); moves.forEach(m => c.move(m)); return openingName(c); },
  explorerPath(path) {
    const sans = []; for (let k = 1; k < path.length; k++) { const p = Explorer.node(path[k - 1]); sans.push(p.kids.find(x => x[1] === path[k])[0]); }
    const c = new Chess(); sans.forEach(s => c.move(s)); const nm = openingName(c);
    const steps = [{ fen: new Chess().fen(), say: nm ? `The ${nm[1]}.` : 'Opening lesson.' }];
    sans.forEach((san, k) => {
      steps.push({ san, words: true, auto: true });
      // the other good moves in this position, from the opening tree (Stockfish depth 15)
      const n = Explorer.node(path[k]); const ks = Explorer.kids(n).filter(x => x.san !== san).slice(0, 2);
      const played = Explorer.node(path[k + 1]);
      const good = ks.filter(x => Math.abs((x.ev || 0) - (played.ev || 0)) <= 40);
      if (k >= 2 && good.length) steps.push({ say: `${T('Also possible here')}: ${good.map(x => sanWords(x.san) + ' (' + Explorer.fmt(x.ev) + ')').join(', ')}.`, arrows: good.map(x => { const cc = new Chess(n.fen); const m = cc.move(x.san); return { from: m.from, to: m.to, color: 'rgba(230,140,30,.85)' }; }) });
    });
    const it = this.ideasText(nm); it.forEach(t => steps.push({ say: t }));
    const n = Explorer.node(path[path.length - 1]); const ks = Explorer.kids(n).slice(0, 3);
    if (ks.length) steps.push({ say: T('The main continuations from here are') + ' ' + ks.map(k => sanWords(k.san) + ' (' + Explorer.fmt(k.ev) + ')').join(', ') + '. ' + T('Pause the lesson and try any move on the board: the app explains what happens.'), arrows: ks.map(k => { const cc = new Chess(n.fen); const m = cc.move(k.san); return { from: m.from, to: m.to }; }) });
    return { id: 'x-' + path.join('.'), title: nm ? nm[1] : 'Opening', course: 'Opening Encyclopedia', steps, orientation: 'w' };
  },
  structure(st, level) {
    const n = level || Depth.get();
    const steps = [{ fen: new Chess().fen(), say: st.title + '.' }];
    st.moves.forEach(san => steps.push({ san }));
    st.paras.forEach((p, i) => steps.push(i === 1 ? { say: p, arrows: st.arrows } : { say: p }));
    (st.deep || []).forEach(d => { if (n >= d[0] && n <= d[1]) steps.push({ say: d[2] }); });
    steps.push({ say: T('Pause here and try the typical plans on the board yourself: the app explains every move you play. Or press Play from here.') });
    return this.withPractice({ id: 'st-' + st.id, title: st.title, course: 'Pawn structures', steps, orientation: st.orientation }, 'st-' + st.id, n);
  },
  /* A lesson outside the openings has the same seven depths: steps can carry lv: [from, to], and the practice at the end
     holds positions of the player's level (window.PRACTICE, made by tools/practice). */
  concept(L, level) {
    const n = level || Depth.get(), key = 'c-' + L.id;
    const steps = L.steps.filter(s => !s.lv || (n >= s.lv[0] && n <= s.lv[1])).map(s => s.ask && s.asklv && n < s.asklv ? { ...s, ask: false, say: s.then || '', words: !s.then, asklv: 0 } : s)
      .flatMap(s => s.ex ? this.examples(key, n).flatMap((it, k, a) => this.exampleSteps(it, k, a.length)) : [s]);
    return this.withPractice({ id: key, unit: L.unit, title: L.title, course: (CURRICULUM_UNITS.find(u => u.id === L.unit) || {}).title || '', steps, orientation: L.orientation }, key, n);
  },
  // a model game of an opening course: questions at the key moves, then three positions from the same opening
  modelGame(c, g, level) {
    const n = level || Depth.get();
    const steps = g.steps.filter(s => !s.lv || (n >= s.lv[0] && n <= s.lv[1])).map(s => s.ask && s.asklv && n < s.asklv ? { ...s, ask: false, say: s.then || '', words: !s.then, asklv: 0 } : s);
    const L = this.withPractice({ id: 'g-' + g.id, title: g.title, course: `${T('Model game')} · ${c.name}`, steps, orientation: c.side }, 'o-' + c.id, n, 3);
    L.depth = n; return L;
  },
  // tactics that came up in real games with an opening, for the side the course is written for
  openingTactics(c, level) {
    const n = level || Depth.get(), key = 'o-' + c.id, l = c.lines[0];
    const steps = [{ fen: Openings.fenAfter(l.moves.slice(0, Math.min(8, l.moves.length))), say: `${T('Tactics from this opening')}: ${c.name}. ${T('These positions come from real games with this opening. You play')} ${T(c.side === 'w' ? 'White' : 'Black')}.` }];
    return this.withPractice({ id: key, title: c.name, course: T('Tactics from this opening'), steps, orientation: c.side }, key, n, 8);
  },
  // the practice of a lesson at a depth: a fresh set each time the lesson is opened, until all have been shown
  practiceLv(key, n) {
    const P = (window.PRACTICE || {})[key]; if (!P) return 0;
    return [n, n - 1, n + 1, n - 2, n + 2, n - 3, n + 3, n - 4, n + 4, n - 5, n + 5, n - 6, n + 6].find(k => P[k] && P[k].length) || 0;
  },
  // the last one or two of a depth's positions are the lesson's worked examples, the others are the practice
  exN(all, key) { return String(key).startsWith('o-') ? 0 : all.length >= 11 ? 2 : all.length >= 7 ? 1 : 0; },
  examples(key, n) { const lv = this.practiceLv(key, n); if (!lv) return []; const all = window.PRACTICE[key][lv]; return all.slice(all.length - this.exN(all, key)); },
  // a line that ends in mate is played to the mate, whatever is won on the way
  endsInMate(it) { const c = new Chess(it[0]); for (const u of it[1].split(' ')) c.move(uciToMove(u)); return c.isCheckmate(); },
  exampleSteps(it, k, total, theme) {
    const name = total > 1 ? `${T('Example')} ${k + 1}.` : T('An example.');
    if (typeof it[2] === 'string') {
      const st = this.practiceSteps(it, k, total, name);
      st[st.length - 1].prompt = `${name.replace(/\.$/, '')}: ${T('find the best move')}`;
      return st;
    }
    const mv = it[1].split(' '), c = new Chess(it[0]), first = c.move(uciToMove(mv[0]));
    const steps = [{ fen: it[0], say: `${name} ${T('The opponent has just played')} ${sanWords(first.san)}.` }, { san: first.san, words: false }];
    // play the solution only until it has done its job: mate, or material won (counted after the reply)
    const me = c.turn(), V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    const bal = () => c.board().flat().reduce((t, q) => t + (q ? (q.color === me ? 1 : -1) * V[q.type] : 0), 0);
    const start = bal(), rest = mv.slice(1), mates = this.endsInMate(it); let cut = false;
    for (let j = 0; j < rest.length; j++) {
      const m2 = c.move(uciToMove(rest[j]));
      if (j % 2 === 0) steps.push({ san: m2.san, ask: true, then: '', auto: true, solution: true, theme });
      else steps.push({ san: m2.san, words: true });
      if (c.isCheckmate()) break;
      if (!mates && (j % 2 === 1 || j === rest.length - 1) && bal() - start >= 2 && j < rest.length - 1) { cut = true; break; }
    }
    if (cut) steps.push({ say: `${me === 'w' ? T('White') : T('Black')} ${T('has won material and the rest is simple technique, so we stop here.')}` });
    return steps;
  },
  practiceSet(key, n, size) {
    const lv = this.practiceLv(key, n); if (!lv) return [];
    const every = window.PRACTICE[key][lv], all = every.slice(0, every.length - this.exN(every, key)), at = ((Store.data.practice || {})[key + '/' + lv] || 0) % all.length, k = Math.min(size, all.length);
    return Array.from({ length: k }, (_, i) => all[(at + i) % all.length]);
  },
  withPractice(L, key, n, size = 6) {
    const set = this.practiceSet(key, n, size);
    L.depth = (window.PRACTICE || {})[key] || L.steps.some(s => s.lv || s.asklv) ? n : undefined;
    if (!set.length) return L;
    const d = LESSON_DEPTHS[n - 1];
    L.steps = L.steps.slice(); L.practiceAt = L.steps.length; L.practiceKey = [key + '/' + this.practiceLv(key, n), set.length];
    set.forEach((it, k) => this.practiceSteps(it, k, set.length, k ? '' : `${T('Now find it yourself.')} ${set.length} ${T('positions at your depth')}: ${T(d.title)}.`).forEach(st => L.steps.push(st)));
    L.steps.push({ say: T('Well done! Open this lesson again for new positions, or choose another depth.'), more: true });
    return L;
  },
  /* one practice position: [fen, 'uci uci ...', rating, id] is a Lichess puzzle (its first move is the opponent's);
     [fen, san, text, source, accept] comes from a master's game: one move to find, and why */
  practiceSteps(it, k, total, lead) {
    const no = `${T('Position')} ${k + 1}/${total}`, steps = [];
    if (typeof it[2] === 'string') {
      const me = it[0].split(' ')[1] === 'w' ? T('White') : T('Black');
      steps.push({ fen: it[0], say: `${lead ? lead + ' ' : ''}${me} ${T('to move. What would you play?')}`, pos: k });
      steps.push({ san: it[1], ask: true, quiet: true, accept: it[4] || [it[1]], then: T(it[2]), prompt: `${no}: ${T('find the best move')}`, source: it[3] || '' });
      return steps;
    }
    const mv = it[1].split(' '), c = new Chess(it[0]), first = c.move(uciToMove(mv[0]));
    steps.push({ fen: it[0], san: first.san, say: `${lead ? lead + ' ' : ''}${T('The opponent has just played this move. Your turn.')}`, pos: k });
    const me = c.turn(), V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
    const bal = () => c.board().flat().reduce((t, q) => t + (q ? (q.color === me ? 1 : -1) * V[q.type] : 0), 0);
    const start = bal(), rest = mv.slice(1), mates = this.endsInMate(it); let cut = false, best = start;
    for (let j = 0; j < rest.length; j++) {
      const m = c.move(uciToMove(rest[j]));
      if (j % 2 === 0) steps.push({ san: m.san, ask: true, then: '', auto: true, solution: true, quiet: true, prompt: `${no}: ${j ? T('and now?') : T('find the best move')}` });
      else steps.push({ san: m.san, words: true });
      if (c.isCheckmate()) break;
      const v = bal(); best = Math.max(best, v);
      if (!mates && j % 2 === 1 && v - start >= 3 && j < rest.length - 1 && rest.length - j > 3) { cut = true; break; }
    }
    if (cut) steps.push({ say: `${me === 'w' ? T('White') : T('Black')} ${T('has won material and the rest is simple technique, so we stop here.')}` });
    return steps;
  },
  motif(m, level) {
    const n = level || Depth.get(), key = 'm-' + m.theme, P = (window.PRACTICE || {})[key];
    // the first depths see the motif in two easy examples; higher depths get examples of their own level
    const own = n >= 3 ? this.examples(key, n) : [], ex = own.length === 2 ? own : m.puzzles.slice(0, P ? 2 : m.puzzles.length).map(p => [p[1], p[2], 0, p[0]]);
    const steps = [{ fen: (ex[0] || [new Chess().fen()])[0], say: `${T(m.title)}. ${T(m.desc)}` }];
    if (m.deep) m.deep.forEach(d => { if (n >= d[0] && n <= d[1]) steps.push({ say: T(d[2]) }); });
    ex.forEach((it, k) => steps.push(...this.exampleSteps(it, k, ex.length, m.theme)));
    const L = this.withPractice({ id: key, title: m.title, course: 'Tactical motifs', steps, orientation: new Chess(ex[0][0]).turn() === 'w' ? 'b' : 'w' }, key, n);
    if (!m.noTrainer) L.steps.push({ say: T('Practise this motif with rated puzzles.'), practice: { page: 'tactics', args: { theme: m.theme } } });
    return L;
  },
  familyLessons() {
    const best = {};
    OTREE.nodes.forEach((n, i) => { if (n[1] < 0) return; const nm = OTREE.names[n[1]].split('|')[1]; const fam = nm.split(':')[0]; if (!OIDEAS[fam] && !OIDEAS[nm]) return; const key = OIDEAS[nm] ? nm : fam; if (!(key in best) || OTREE.nodes[best[key]][0].length > n[0].length) best[key] = i; });
    return Object.entries(best).sort((a, b) => a[0].localeCompare(b[0]));
  }
};

/* ---------- moves inside narration: find them, tie them to a position, speak them as words ---------- */
const LessonMoves = {
  RE: /(?<![\w.])(\d{1,3})(\.\s*\.\s*\.|\.{1,3}|…)\s*|(\.\.\.|…)(?=[KQRBNOa-h])|(?<![\w-])([KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:-[a-h][1-8])*(?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:-[a-h][1-8])*(?:=[QRBN])?[+#]?|O-O(?:-O)?[+#]?)(?![\w])[!?]*/g,
  /* Every move the text names is shown on the board as the voice reaches it:
     - moves that can be played from the position (or follow each other: "after ...exd4 Nxd4") are played;
     - plan moves that need time ("...Nc5 and ...Bd7", "Nd2-f1-g3", "the e4 break") are placed on a copy of the
       position, one after another, so you see how the board will look, with an arrow for each;
     - key squares ("the d5-square") are ringed.
     opts.plans false: only real moves (used before a "find the move" question, so the answer is not given away). */
  // moves told in words: "the knight heads for e6", "the c6-knight goes back to b8", "the king walks to h6", "the knight takes on e4"
  PROSE: /\b(the|your|white's|black's|its|his|her|my|a|one|this)\s+(?:(?:light|dark)-squared\s+)?([a-h][1-8]-)?(king|queen|rook|bishop|knight|pawn|[a-h]-pawn)(?:\s+on\s+([a-h][1-8]))?\s+(?:(?:can|will|could|must|should|then|now|soon|later|finally|first|also|simply|even)\s+)?(?:wants\s+to\s+|is\s+heading\s+|is\s+going\s+|tries\s+to\s+|has\s+to\s+|is\s+ready\s+to\s+)?(go(?:es)?|head(?:s|ing)?|jump(?:s)?|come(?:s)?|swing(?:s)?|walk(?:s)?|run(?:s)?|land(?:s)?|return(?:s)?|retreat(?:s)?|move(?:s)?|step(?:s)?|travel(?:s)?|reach(?:es)?|arrive(?:s)?|settle(?:s)?|march(?:es)?|take(?:s)?|capture(?:s)?|recapture(?:s)?|drop(?:s)?|slide(?:s)?)\s+(?:back\s+|over\s+|across\s+|up\s+|down\s+|forward\s+|out\s+)?(?:to|for|into|onto|on|at|via|in)?\s*(?:the\s+)?([a-h][1-8])(?![-\w])((?:\s*(?:,\s*then|and\s+then|,|and|then)\s*(?:on\s+)?(?:to\s+)?[a-h][1-8](?![-\w]))*)/gi,
  proseTokens(text, me, mover) {
    const L = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N' };
    // "castle", "White castles long", "castling queenside", "prepares long castling"
    text = text.replace(/\b(?:(white|black|you)\s+(?:can\s+|will\s+|must\s+|should\s+)?)?(?:(long|short|queenside|kingside)\s+)?(castles?|castling)(\s+(?:long|queenside|on the queenside|short|kingside|on the kingside))?\b(?![-\w])/gi, (all, who, pre, w, side, at, whole) => {
      const back = whole.slice(Math.max(0, at - 30), at);
      if (!who && /\b(your|the|a|its|his|her|it|he|king|they|good|safe|opposite|opposite-side|same-side)\s+$/i.test(back.slice(-14))) return all; // a noun: "your castle", "opposite castling"
      if ((/\b(cannot|can't|can no longer|no longer|not|never|don't|do not|from|stops?|prevents?)\s+(?:\w+\s+)?$/i.test(back) || /\b(?:los(?:e|es|t|ing)|without)\s+(?:the|his|its|their|your)?\s*(?:right|chance|option)s?\s+to\s+$/i.test(back)) && !/\b(?:if|when|once)\b/i.test(back)) return all; // "Black cannot castle", "do not castle", "stops your king from castling"
      if (!side && !pre && /^\s+(early|soon|before|in time|when|if|rights?)\b/i.test(whole.slice(at + all.length, at + all.length + 12))) return all; // advice ("castle early"), not a move here
      if (/^\s+rights?\b/i.test(whole.slice(at + all.length, at + all.length + 10))) return all;
      let ww = (who || '').toLowerCase();
      if (!ww) { // whose castling, when the words do not say: the side named earlier in the sentence ("White prepares long castling", "White: Castle, Nc3"), else the side that just moved, else yours
        const sent = whole.slice(0, at), cs = Math.max(sent.lastIndexOf('. '), sent.lastIndexOf('! '), sent.lastIndexOf('? ')) + 1;
        const cs2 = Math.max(cs, sent.lastIndexOf('; ') + 1), named = [...sent.slice(cs2).matchAll(/\b(white|black|you|your)\b/gi)].pop();
        ww = named ? named[1].toLowerCase() : '';
      }
      const col = ww === 'white' ? 'w' : ww === 'black' ? 'b' : (ww === 'you' || ww === 'your') && me ? me : (mover || me || '');
      const open = col === 'w' ? '\u2061' : col === 'b' ? '\u2062' : '\u2063';
      return all + open + (/long|queen/i.test((pre || '') + (side || '')) ? 'O-O-O' : 'O-O') + '\u2063';
    });
    // moves already written out in words ("Queen takes f7", "Knight to e5", "Bishop b5")
    text = text.replace(/\b(King|Queen|Rook|Bishop|Knight)\s+(?:([a-h])\s+)?(takes\s+|to\s+)?([a-h][1-8])\b(?![-\w])/g, (all, pc, f, v, to) => all + '\u2063' + L[pc.toLowerCase()] + (f || '') + (/takes/.test(v || '') ? 'x' : '') + to + '\u2063');
    text = text.replace(/\b(?:put|puts|putting|place|places|placing|bring|brings|bringing|develop|develops|developing|move|moves|moving|send|sends|plant|plants|planting|post|posts)\s+(the|your|a|his|her|its)\s+(?:([a-h][1-8])-)?(king|queen|rook|bishop|knight)\s+(?:back\s+)?(?:to|on|onto|into)\s+(?:the\s+)?([a-h][1-8])\b(?![-\w])/gi, (all, who, from, piece, to, at, whole) => { let mine = who.toLowerCase() === 'your' || (/^(put|place|bring|develop|move|send|plant|post)\s/i.test(all) && /(^|[.;:,!?(]\s*|\band\s+|\bthen\s+)$/i.test(whole.slice(Math.max(0, at - 8), at))) ? me : null;
      if (mine && who.toLowerCase() !== 'your') { const sb = whole.slice(0, at), cs = Math.max(sb.lastIndexOf('. '), sb.lastIndexOf('! '), sb.lastIndexOf('? ')) + 1, lab = /\b(white|black)\b[^.;:]*:[^:]*$/i.exec(sb.slice(cs)); if (lab) mine = lab[1][0].toLowerCase(); } // "Black plays patiently: ..., put a knight on c5"
      return all + (mine === 'w' ? '\u2061' : mine === 'b' ? '\u2062' : '\u2063') + L[piece.toLowerCase()] + (from ? from + '-' : '') + to + '\u2063'; });
    return text.replace(this.PROSE, (all, who, fromA, piece, fromB, verb, to, more, at, whole) => {
      if (/^\s*(?:(?:,|and|or)\s*[a-h][1-8]\s*)*away\b/i.test(whole.slice(at + all.length, at + all.length + 30))) return all; // "the pawn takes d6 and f6 away": squares, not a capture
      const altWord = /\b(or|if|after|when|instead)\W*$/i.test(whole.slice(Math.max(0, at - 14), at));
      const w = who.toLowerCase(), col = w === "white's" ? 'w' : w === "black's" ? 'b' : (w === 'your' || w === 'my') && me ? me : '';
      const open = col === 'w' ? '\u2061' : col === 'b' ? '\u2062' : '\u2063';
      const p = piece.toLowerCase(), from = (fromA ? fromA.slice(0, 2) : '') || fromB || '';
      const cap = /^(take|capture|recapture)/i.test(verb) ? 'x' : '';
      const rest = (more || '').match(/[a-h][1-8]/g) || []; // "the king heads for d3 and c4": one route
      let tok;
      if (p.endsWith('pawn')) tok = (p.length === 6 && cap ? p[0] + 'x' : '') + to;
      else tok = L[p] + (from && !cap ? from + '-' + to : (from ? from[0] : '') + cap + to);
      if (rest.length && !cap) tok += '-' + rest.join('-');
      return all + open + tok + (altWord ? '\u2064' : '\u2063');
    });
  },
  parse(text, bases, opts = {}) {
    try { const g = new Chess(bases[0]); if (g.isGameOver()) { opts = { ...opts, plans: false, over: true }; bases = []; } } catch (e) { }
    if (!bases.length) bases = [null];
    text = this.proseTokens(text, opts.me, opts.skip ? opts.skip.fen.split(' ')[1] : null);
    const marks = []; let out = '', last = 0, chain = null, lastEnd = -99, black = null, numbered = false, num = 0, numEnd = -1; let m;
    let planFen = bases[0], lastColor = null, chainHist = false;
    const hist = opts.history || []; let skipped = 0, lastFrom = null, lastSq = -99, lastPrevented = false;
    // after a move was played, the story goes on from there ("...ready for ...Bg7, ...O-O and ...Nd4")
    // names in quotes ("1.d4: the Dutch, Budapest, ...") are course titles, not moves
    const quoted = []; { const qr = /"[^"]{2,120}"|“[^”]{2,120}”/g; let q; while ((q = qr.exec(text))) quoted.push([q.index, q.index + q[0].length]); }
    // "Vienna Game: Vienna Gambit: 2...Nf6 3.f4 d5. You play White.": the course and line title, not moves
    { const yp = /\bYou play (?:White|Black)\.\s*/.exec(text); if (yp && yp.index < 260 && /:/.test(text.slice(0, yp.index))) quoted.push([0, yp.index]); }
    // "See the 4...Bc5 line", "see the main 1...e5 course": a reference to another lesson
    { const sr = /\b(?:[Ss]ee|covered in) the [^.;]{0,70}?\b(?:line|lines|course)\b/g; /* a reference with a move in it ("See the 2...Nc6 line") still shows that move: it is how the other line starts */ let q; while ((q = sr.exec(text))) quoted.push([q.index, q.index + q[0].length]); }
    const detour = /^\s*Why not\b/i.test(text), mover = opts.skip ? opts.skip.fen.split(' ')[1] : null;
    let lastPrevCol = null, sentReset = -1, lastPtokEnd = -99, forceNew = false, branchCol = null;
    if (opts.skip && bases[0] && bases[1]) { chain = bases[0]; lastFrom = opts.skip.fen; lastColor = opts.skip.fen.split(' ')[1]; }
    const re = new RegExp(this.RE.source, 'g');
    const skip = opts.skip; // the move that was just played on the main board: do not repeat it, continue after it
    while ((m = re.exec(text))) {
      if (m[1]) {
        // "1. Hanging pawns", "3. c5 against ...", "2. ...Bb3": a list item, not a move number (moves are written "3.Nxe5", "3...d6")
        const rest = text.slice(m.index + m[1].length);
        if (/^\.\s+/.test(rest)) {
          const it = /^\.\s+(\.\.\.|…)/.exec(rest), keep = m.index + m[1].length + 1;
          if (it) { black = true; numbered = true; num = 0; numEnd = m.index + m[1].length + it[0].length; out += text.slice(last, keep); last = numEnd; re.lastIndex = numEnd; continue; }
          black = null; numbered = false; num = 0; numEnd = -1; re.lastIndex = keep; continue;
        }
        black = /\.\s*\.|…/.test(m[2]) && m[2].length > 1; numbered = true; num = +m[1]; numEnd = re.lastIndex; out += text.slice(last, m.index); last = re.lastIndex; continue; }
      if (m[3]) { black = true; numbered = true; num = 0; numEnd = re.lastIndex; out += text.slice(last, m.index); last = re.lastIndex; continue; }
      if (m.index !== numEnd) { black = null; numbered = false; num = 0; } // "1891. ... e4": a number far away is not this move's number
      if (quoted.some(([a, b]) => m.index >= a && m.index < b)) { black = null; numbered = false; numEnd = -1; continue; }
      if (/[\u2061-\u2064]/.test(text[re.lastIndex] || '') && !/[\u2061-\u2063]/.test(text[m.index - 1] || '')) { black = null; numbered = false; lastSq = re.lastIndex; continue; } // the square that ends a move told in words ("Bishop e7"): the move itself follows as a hidden token
      let tok = m[4].replace(/[!?]+$/, ''); let hidden = /[\u2061\u2062\u2063]/.test(text[m.index - 1] || ''), forced = text[m.index - 1] === '\u2061' ? 'w' : text[m.index - 1] === '\u2062' ? 'b' : null; const bare = /^[a-h][1-8]$/.test(tok) && !hidden; let ptok = false;
      if (hidden) { out += text.slice(last, m.index - 1); last = re.lastIndex + 1; } // a move told in words: nothing extra is spoken
      let skipIt = false;
      if (opts.skip && hidden && tok.replace(/[+#]/g, '') === opts.skip.san.replace(/[+#]/g, '')) skipIt = true;
      else if (opts.skip && !hidden && tok.replace(/[+#]/g, '') === opts.skip.san.replace(/[+#]/g, '')) {
        // the move just played, said again: not when the words make it the other side's move of the same name ("after cxd4 Nge7", "Bxd4 Bxd4 Qa5")
        const sc = mover, pre0 = text.slice(Math.max(0, m.index - 16), m.index).toLowerCase().replace(/(\d{1,3}\.)?\s*(\.\.\.|…)?\s*$/, '');
        const asReply = /\b(after|if|when|against|answer\w*|meet\w*|then)\W*$/.test(pre0);
        if (black === true) skipIt = sc === 'b';
        else if (black === false) skipIt = sc === 'w';
        else skipIt = sc === 'w' ? !(lastEnd > 0 && text[lastEnd - 1] !== '?' && /^\s{0,2}$/.test(text.slice(lastEnd, m.index)) && lastColor === 'w') : (!skipped && !asReply);
      }
      if (skipIt) { if (hidden) { out += text.slice(last, m.index - 1); last = re.lastIndex + 1; } skipped++; lastPrevented = false; if (!chain) { try { const c = new Chess(opts.skip.fen); c.move(opts.skip.san); chain = c.fen(); lastFrom = opts.skip.fen; lastColor = opts.skip.fen.split(' ')[1]; } catch (e) { } } if (!/^[a-h][1-8]$/.test(tok)) { out += text.slice(last, m.index) + sanWords(tok); last = re.lastIndex; } lastEnd = re.lastIndex; black = null; numbered = false; continue; }
      const say = () => { if (!hidden && !/^[a-h][1-8]$/.test(tok)) { out += text.slice(last, m.index) + sanWords(tok); last = re.lastIndex; } }; // read a move as words even when it cannot be shown
      // a square the words talk about ("points at f7", "controls d5", "the e5-pawn"): ring it, and when the piece that just moved aims at it, draw that line too
      const ring = (sq) => {
        out += text.slice(last, m.index); const at = out.length; out += text.slice(m.index, re.lastIndex); last = re.lastIndex;
        if (marks.some(x => x.square === sq)) return;
        const mk = { at, square: sq };
        const clause0 = text.slice(Math.max(0, text.lastIndexOf('. ', m.index) + 1, text.lastIndexOf('; ', m.index) + 1), m.index);
        if (/\b(points?|pointing|aims?|aiming|eyes|eyeing|hits?|hitting|attacks?|attacking|targets?|targeting|pressures?|pressing|bites?|biting|x-rays?|looks?|watch(?:es)?)\b(?:\s+(?:at|on|against|towards?|the|its|your|black's|white's|weak|pawn|square|point))*\s*$/i.test(clause0) && opts.skip && bases[0]) {
          try { const mv0 = new Chess(opts.skip.fen).move(opts.skip.san); const c0 = new Chess(bases[0]); if (mv0 && c0.attackers(sq, mv0.color).includes(mv0.to)) mk.from = mv0.to; } catch (e) { }
        }
        marks.push(mk);
      };
      if (hidden && tok.startsWith('O-O') && ((opts.skip && /^O-O/.test(opts.skip.san)) || marks.some(x => x.san && x.san.startsWith(tok)))) { lastEnd = re.lastIndex; continue; } // "Castle." said about the castling just played
      if (hidden && opts.skip) { // "the g1-knight goes to f2 via h3" said right after Ng1-h3: the knight stands on h3 now
        const fm = /^([KQRBN])([a-h][1-8])-/.exec(tok); if (fm) { try { const mv0 = new Chess(opts.skip.fen).move(opts.skip.san); if (mv0 && mv0.from === fm[2]) tok = fm[1] + mv0.to + tok.slice(3); } catch (e) { } } }
      if (hidden && !tok.startsWith('O-O') && !tok.includes('x')) { // "The knight jumps to f4" after ...Nh5-f4 was shown: the same move again
        const t = (tok.match(/[a-h][1-8]/g) || []).pop(), ty = /^[KQRBN]/.test(tok) ? tok[0].toLowerCase() : 'p';
        const there = f => { if (!f || !t) return false; const pc = new Chess(f).get(t); return !!(pc && pc.type === ty && (!forced || pc.color === forced)); };
        if (there(bases[0]) || there(chain) || there(planFen)) { lastEnd = re.lastIndex; continue; } }
      const near = m.index - lastEnd <= 4;
      const before = text.slice(Math.max(0, m.index - 16), m.index).toLowerCase(), after = text.slice(re.lastIndex, re.lastIndex + 14);
      // a square named as a square: ring it
      if (opts.plans !== false && /^(-|\s)(square|hole|outpost|point)/.test(after) && /^[a-h][1-8]$/.test(tok.slice(0, 2))) {
        ring(tok.slice(0, 2)); black = null; numbered = false; continue;
      }
      if (/^-(pawn|file|rank|knight|bishop|rook|queen|king|diagonal)/.test(after)) {
        const pm = /^-(pawn|knight|bishop|rook|queen|king)/.exec(after), sq = tok.slice(0, 2);
        if (pm && opts.plans !== false && /^[a-h][1-8]$/.test(sq) && bases[0]) { const pc = new Chess(bases[0]).get(sq); if (pc && pc.type === { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' }[pm[1]]) ring(sq); }
        black = null; numbered = false; continue; }
      // a lone square is a pawn move only when the words say so ("prepare d4", "the e4 break"), or right after another move ("...Nc5 and a4")
      const moveWords = /(prepar\w*|play\w*|push\w*|break|meet\w*|threat\w*|wants?|aim[s]? for|go for|plans?:?|with|then|answer\w*|after|by|comes?|follow\w* by|continue\w*|start\w*|begin\w*|need\w*|try|tries|consider)\s*$/.test(before) || /^\s*(break|push|advance|thrust|lever|comes|next|first|later|at once|immediately|follows)/.test(after) || (m.index - lastEnd <= 7 && /(and|or|then|,)\s*$/.test(before));
      // a lone square: a pawn move, unless the words make it a square ("controls d5", "the squares d4 and e4", "on e5", "d5 is weak")
      if (bare && !numbered && !near) {
        const sent = text.slice(Math.max(0, m.index - 60), m.index).split(/[.!?;]\s/).pop().toLowerCase();
        const sqWord = /\b(on|to|at|from|the|only|white's|black's|your|my|his|their|wins?|winning|hangs?|hanging|loses?|losing|drops?|dropping|clears?|frees?|vacates?|empty|supports?|supporting|holds?|holding|fight for|fights for|fighting for|undermines?|undermining|challenges?|challenging|strengthens?|overprotects?|overprotecting|fix|fixes|fixing|weakens?|weakening|isolates?|pressures?|pressuring|controls?|controlling|hits?|hitting|attacks?|attacking|covers?|covering|guards?|guarding|eyes?|eyeing|watch(es|ing)?|over|of|via|against|takes?|protects?|protecting|defends?|defending|towards?|for|in|into|onto|blockades?|through|behind|near|around|reach(es)?|occupy|occupies|occupying|at|targets?|targeting|weak|strong|dark|light|both|between|pressure on|pressing|press|squares?|lands? on|past|leaves?|leaving|left|back|keeps?|keeping|kept|weakened|grabs?|grabbing|gets?|have|away|reserve|use|uses|using|pins?|pinning)\s*$/.test(before);
        const sqAfter = /^\s+(is|was|are|were|becomes?|stays?|remains?|falls?|hangs?|square|and [a-h][1-8] (are|squares))\b/.test(text.slice(re.lastIndex, re.lastIndex + 24));
        const sqList = /(\band|\bor|,)\s*$/.test(before) && m.index - lastSq <= 9;
        const sqSentence = /\bsquares?\b/.test(sent) && !moveWords;
        const breakAfter = /^\s*(break|push|advance|thrust|lever)/.test(text.slice(re.lastIndex, re.lastIndex + 12));
        if (!breakAfter && (sqWord || (sqAfter && !/\b(then|play\w*)\s*$/.test(before)) || sqList || sqSentence)) { lastSq = re.lastIndex; black = null; if (opts.plans !== false) ring(tok.slice(0, 2)); continue; }
        if (bases[0]) { const q0 = new Chess(bases[0]).get(tok); if (q0 && q0.type === 'p' && q0.color === (black === true ? 'b' : 'w')) { black = null; continue; } } // the pawn is there already ("With h3 played, g4 ...")
        // a square in a sentence about a piece ("the knight's journey: d2, then f1, then g3", "the bishop can go to f5 or g4"): that piece goes there
        if (opts.plans !== false && !/(push\w*|break|play\w*|prepar\w*|advanc\w*|with|by|after|before|stops?|prevents?|against|avoids?|not|without|allows?|allowing)\s*$/.test(before) && !breakAfter) {
          const cs0 = Math.max(text.lastIndexOf('. ', m.index), text.lastIndexOf('; ', m.index), text.lastIndexOf('? ', m.index), text.lastIndexOf('! ', m.index), text.lastIndexOf('(', m.index)) + 1;
          const clause = text.slice(cs0, m.index), pn = [...clause.matchAll(/\b(?:(your|white's|black's)\s+(?:[a-h][1-8]-)?)?(knight|bishop|rook|queen|king)s?\b/gi)].pop();
          const objOf = pn && /\b(hit\w*|attack\w*|chas\w*|kick\w*|pin\w*|trad\w*|tak\w*|eye\w*|captur\w*|win\w*|block\w*|of|for|on|against|than|with|swap\w*|exchang\w*)\s+(?:the\s+|a\s+|your\s+|white's\s+|black's\s+|his\s+|its\s+)?(?:[a-h][1-8]-)?$/i.test(clause.slice(0, pn.index));
          if (pn && !objOf) { const btw = clause.slice(pn.index + pn[0].length), lc = btw.lastIndexOf(','), inList = m.index - lastPtokEnd <= 14;
            if (!/^\s+(attacks?|hits?|opens?|gives?|wins?|blocks?|kicks?|chases?|gains?|grabs?|undermines?|breaks?|threatens?|comes?|follows?|frees?|cramps?|closes?|creates?|forces?|fixes|stops?|is|was|would|can|will)\b/.test(after) && !/\bpawns?\b|-pawn\b|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|\.\.\.|…|O-O|[\u2061-\u2064]/.test(btw) && (!/[a-h][1-8]/.test(btw) || inList) && (lc < 0 || (inList && /^,\s*(then|and then|and|or)?\s*$/i.test(btw.slice(lc))))) {
              const w0 = (pn[1] || '').toLowerCase(); tok = { king: 'K', queen: 'Q', rook: 'R', bishop: 'B', knight: 'N' }[pn[2].toLowerCase()] + tok; hidden = true; ptok = true;
              forced = w0 === "white's" ? 'w' : w0 === "black's" ? 'b' : w0 === 'your' ? (opts.me || null) : null;
              const t = tok.slice(1), there = f => { if (!f) return false; const pc = new Chess(f).get(t); return !!(pc && pc.type === tok[0].toLowerCase() && (!forced || pc.color === forced)); };
              lastPtokEnd = re.lastIndex;
              let from0 = null; if (opts.skip) { try { from0 = new Chess(opts.skip.fen).move(opts.skip.san).from; } catch (e) { } }
              if (there(bases[0]) || there(chain) || there(planFen) || (t === from0 && there(bases[1])) || marks.some(x => x.plan && (x.from === t || x.to === t) && new Chess(x.fen).get(x.from) && new Chess(x.fen).get(x.from).type === tok[0].toLowerCase())) { lastEnd = re.lastIndex; lastSq = re.lastIndex; continue; }
              out += text.slice(last, m.index); last = m.index; } } }
      }
      // whose piece, for a move told in words: the one that gets there sooner, else the side whose moves are being told
      if (hidden && !forced && !tok.startsWith('O-O')) {
        const pos = planFen !== bases[0] ? planFen : (chain || bases[0]);
        const sent = text.slice(Math.max(text.lastIndexOf('. ', m.index), text.lastIndexOf('; ', m.index)) + 1, m.index), named = [...sent.matchAll(/\b(white|black)\b/gi)].pop();
        // "The opponent has just played Knight f6": the side to move in the position shown; "Black plays patiently: ... put a knight on c5": Black
        const pref = /\bjust played\b/i.test(sent) ? bases[0] && bases[0].split(' ')[1] : named ? named[1][0].toLowerCase() : (lastColor || mover || opts.me || pos.split(' ')[1]);
        // "[after ...Ne7] The knight heads for f5": the piece of the kind that just moved belongs to the side that moved it
        let sameKind = false; if (opts.skip && !named && !/\bjust played\b/i.test(sent)) { try { const mv0 = new Chess(opts.skip.fen).move(opts.skip.san); sameKind = !!mv0 && mv0.piece === (/^[KQRBN]/.test(tok) ? tok[0].toLowerCase() : 'p') && !'pk'.includes(mv0.piece); } catch (e) { } }
        let best = null; for (const cc of sameKind ? [mover] : [pref, pref === 'w' ? 'b' : 'w']) { const sg = BoardIdeas.resolve(pos, tok, cc, { walk: true }); if (sg && sg.length && (!best || sg.length < best.n)) best = { n: sg.length, cc }; }
        forced = best ? best.cc : sameKind ? mover : forced;
      }
      if (hidden && forced) black = forced === 'b';
      if (hidden && !ptok) lastPtokEnd = re.lastIndex; // a list may go on after a move told in words ("your knight goes to c5 or e5")
      const route = tok.includes('-') && !tok.startsWith('O'), tcol0 = black === true ? 'b' : 'w';
      const pre = before.replace(/(\d{1,3}\.)?\s*(\.\.\.|…)?\s*$/, '');
      // "after X", "if X", "or X": a new line that starts again from the lesson position
      let branch = /\b(after|if|when|against|instead of|answers?|answering|meets?|than|unlike)\W*$/.test(pre);
      // "If the bishop were missing, ...Kg8 ...": the first move of an if-clause starts again from the lesson position
      { const cs = Math.max(text.lastIndexOf('. ', m.index), text.lastIndexOf('; ', m.index), text.lastIndexOf('? ', m.index), text.lastIndexOf('! ', m.index)) + 1;
        if (lastEnd < cs && /^\s*(if|after|when|instead|without|had)\b/i.test(text.slice(cs, m.index))) branch = true; }
      // "A or B", "A, B or C": alternatives to the previous move, from the same position
      let alt = /\bor\W*$/.test(pre);
      // ", or ..." / "; or ...": a separate plan, drawn from the lesson position
      if (alt && lastEnd > 0 && /[,;]\s*or\W*$/.test(text.slice(lastEnd, m.index))) { alt = false; branch = true; planFen = bases[0]; chain = null; }
      // the story goes on from the picture being built ("...Nc5 and ...Bd7", "After 1.e4 e5 2.Nf3 Nc6 3.Bc4 ... c3 and d3"),
      // unless the words between say it is another option ("or", "but", "instead", "rather")
      const between = lastEnd > 0 ? text.slice(lastEnd, m.index).toLowerCase() : '';
      if (!alt && !branch && !(hidden && !marks.some(x => x.branch)) && lastColor && /;/.test(between) && !/;\s*then\b/.test(between) && (black === true ? 'b' : 'w') === lastColor) { branch = true; planFen = bases[0]; chain = opts.skip && bases[1] ? bases[0] : null; }
      if (!alt && lastColor && /\b(or|but|instead|rather|otherwise|alternatively|either|whereas)\b[^:]{0,30}$/.test(between) && !/[:.]\s/.test(between.slice(-30))) { const col0 = black === true ? 'b' : black === false ? 'w' : 'w'; if (col0 === lastColor) alt = true; }
      // "White's plan: ... Black's plan: ...", "White: ... Black: ...": the other side's plan is its own picture
      if (lastColor && /\b(white|black)(?:'s)?\s*(?:plan|plans|idea|ideas|counterplay|wants|aims?)?\s*:|\bfor (white|black)\b/i.test(between)) {
        const sw = (between.match(/\b(white|black)(?:'s)?\s*(?:plan|plans|idea|ideas|counterplay|wants|aims?)?\s*:|\bfor (white|black)\b/gi) || []).pop().toLowerCase();
        const who = sw.includes('white') ? 'w' : 'b'; if (who !== lastColor) { branch = true; planFen = bases[0]; chain = null; }
      }
      // "c4 attacks it; after ...d4 ...": an answer to the plan move just shown goes on from that picture;
      // "..., and after ...dxc4 Bxc4": another answer to the same move, from the picture before the first answer
      if (branch && !alt && !num && chain && planFen === bases[0] && !/[,;]\s*or\W*$/.test(between)) { // real moves: another answer to the move before the last one
        const lm = [...marks].reverse().find(x => !x.square && !x.threat), k0 = lm ? marks.indexOf(lm) : -1, pm = k0 > 0 ? [...marks.slice(0, k0)].reverse().find(x => !x.square && !x.threat) : null;
        if (lm && !lm.plan && pm && !pm.plan && lm.fen.split(' ')[1] === tcol0 && pm.fen.split(' ')[1] !== tcol0 && branchCol !== tcol0 && BookImport.match(lm.fen, tok, false)) { chain = lm.fen; lastFrom = pm.fen; branch = false; }
      }
      if (branch && !alt && !num && opts.plans !== false && planFen !== bases[0] && window.BoardIdeas && !/[,;]\s*or\W*$/.test(between)) {
        const lm = [...marks].reverse().find(x => !x.square && !x.threat);
        if (lm && lm.plan) {
          const ok = (pic, col) => { const sg = BoardIdeas.resolve(pic, tok, col, {}); if (!sg || sg.length !== 1) return false; const c0 = new Chess(pic), pc = c0.get(sg[0].from), tg = c0.get(sg[0].to);
            return !!(pc && pc.color === col && !(tg && tg.color === col) && (tok.includes('x') ? (!!tg || (pc.type === 'p' && BoardIdeas.epVictim(c0, sg[0].from, sg[0].to, col))) : !(pc.type === 'p' && sg[0].from[0] !== sg[0].to[0])) && !('brq'.includes(pc.type) && !BoardIdeas.pathClear(c0, sg[0].from, sg[0].to))); };
          const k0 = marks.indexOf(lm), pm = [...marks.slice(0, k0)].reverse().find(x => !x.square && !x.threat), reply = pm && pm.plan && pm.color !== lm.color;
          if (branchCol === tcol0) { } // "After ...Bh5 ..., and after ...Bxf3 ...": two answers to the lesson position
          else if ((lm.color !== tcol0 || lastColor !== tcol0) && ok(planFen, tcol0)) branch = false;
          else if (reply && pm.color === tcol0 && ok(pm.fen, tcol0)) { planFen = pm.fen; branch = false; } // "after ...Bxf3 Nxf3 ...; after ...Bh5 ...": another answer to the same move
          else if (reply && ok(lm.fen, tcol0)) { planFen = lm.fen; branch = false; } // "after ...cxb5 ...; after bxc6 bxc6", "after ...d4 ..., and after ...dxc4"
        }
      }
      // after a line that loses ("after ...Rxe4 Nxe4 Nxe4 Qxe4 the rook is lost."), the next sentence starts again from the lesson position
      { const cs1 = text.lastIndexOf('. ', m.index) + 1;
        if (sentReset >= 0 && cs1 > sentReset && marks.length) { planFen = bases[0]; chain = opts.skip && bases[1] ? bases[0] : null; lastColor = mover; branch = true; forceNew = true; }
        sentReset = -1;
        const sentence = text.slice(cs1, (text.indexOf('. ', m.index) + 1 || text.length));
        if (/\b(after|if)\b/i.test(text.slice(cs1, m.index)) && /\b(is lost|loses|is mate|is checkmate|wins (?:a|the|your)|is trapped)\b/i.test(sentence)) sentReset = cs1; }
      const story = !!chain || planFen !== bases[0];
      // "stops Bg5", "prevents ...Nh5", "Bh2 against ...Nh5", "before ...e6 shuts it in": a move that will NOT be played; shown as a threat arrow
      const pv = text.slice(Math.max(0, m.index - 60), m.index).toLowerCase().replace(/\d{1,3}\.\s*$/, '');
      const pvW = /\b(not|never|don't|do not|safe from|safer from|out of reach of|stays? out of|in case of|stops?|stopping|prevents?|preventing|avoids?|avoiding|rules? out|takes? away|no longer|cannot|can't|without|without allowing|against|instead of|before|discourages?|forbids?|deny|denies|denying|slows?|slows down|there is no|no)\s+((the|a|any|black's|white's|his|your|their|an)\s+)?(\.\.\.|…)?$/.exec(pv)
        || /\b(before|without allowing|without letting|stops?|stopping|prevents?|preventing|avoids?|avoiding|instead of|do not|don't|never|not)\s+(?:(?:you|white|black|the opponent|your opponent|him|them|it)\s+)?(?:(?:can|could|will|from)\s+)?(?:play(?:s|ing)?|push(?:es|ing)?|get(?:s|ting)?)\s+(\.\.\.|…)?$/.exec(pv);
      // "it goes out before e3": the side's own later move, not a prevented one
      const sameSideBefore = pvW && /^before\b/.test(pvW[0]) && tcol0 === (mover || opts.me);
      const prevented = !hidden && (lastPrevented && m.index - lastEnd <= 8 && tcol0 === lastPrevCol && /^\s*(,|and|or)\s*(\.\.\.|…)?$/.test(text.slice(lastEnd, m.index)) || (!!pvW && !sameSideBefore) || /^\s+(?:(?:is|was|would be)\s+(?:not possible|impossible|not playable|no longer possible|never possible)|can(?:not|\s+never)\s+be\s+played)/.test(text.slice(re.lastIndex, re.lastIndex + 30)));
      if (hidden && text[re.lastIndex] === '\u2064') alt = true; // "...or the rook goes to c7"
      // "Qd1 or Qe2" inside a plan: the other option replaces the previous one on the same picture
      const lastMk = [...marks].reverse().find(x => !x.square && !x.threat) || null;
      let altPlan = false, altK = -1;
      if (alt && lastMk && lastMk.plan && !hidden) { let k = marks.length - 1; while (k > 0 && (!marks[k].label || marks[k].threat || marks[k].square)) k--; planFen = marks[k].fen; marks[k].alted = true; altK = k; altPlan = true; alt = false; }
      // "...Bxe5 was necessary", "the best defence was ...h6", "instead": another move instead of the one just played
      let otherMove = !!bases[1] && (/^\s*(was|is|would have been|had to be|were)\s+(necessary|needed|better|best|correct|stronger|required|forced|also|the\s+(right|best|only|main|correct))/.test(text.slice(re.lastIndex, re.lastIndex + 40)) || /\b((best|better|stronger|right|correct|only|main|other)\s+(try|move|defence|defense|reply|answer|option|choice|way)\s+(was|is)|instead|rather than|better was|stronger was|should have played|should have)\W*$/.test(text.slice(Math.max(0, m.index - 44), m.index).toLowerCase().replace(/(\d{1,3}\.)?\s*(\.\.\.|…)?\s*$/, '')));
      if (!otherMove && opts.skip && bases[1] && !hidden && !num) { // "Qa4+ is the older move", in a "Why not" line: "...e5 is the most popular answer", "Nf3 first keeps more options"
        const aft = text.slice(re.lastIndex, re.lastIndex + 40);
        const ph = /^\s*(?:is|are)\s+(?:the\s+(?:older|other|old)\s+(?:main\s+)?(?:move|line)|also\s+(?:played|good|possible|fine|main|common|popular))/i.test(aft)
          || (detour && /^\s*(?:first\b|is\s+(?:calmer|simpler|safer|stronger|better|the\s+(?:main|usual|most|modern)\b|more\s+\w+|most\s+\w+)|keeps\b|avoids\b|starts\b|gains\b)/i.test(aft));
        if (ph && tcol0 === mover && BookImport.match(bases[1], tok, false)) otherMove = true;
      }
      if (otherMove) branch = true;
      if (alt) branch = true;
      if (branch && !alt && /\b(after|if|when)\b/i.test(text.slice(Math.max(0, m.index - 30), m.index)) && bases[0] && (() => { try { return !!BookImport.match(bases[0], tok, false); } catch (e) { return false; } })()) branchCol = tcol0; else if (!marks.length) branchCol = null; // a line that starts from the lesson position
      let hit = null, plan = false, picTried = false, forceCol = null;
      if (altPlan) { plan = true; forceCol = black === true ? 'b' : black === false ? 'w' : lastColor; }
      if (!route && (!hidden || chain) && !altPlan) {
        const tries = []; const add = f => { if (f && !tries.includes(f)) tries.push(f); };
        // "3.Nxe5", "19...Bd4": the position with that move number, from the line being described or from the lesson so far
        if (num) { const side = black ? 'b' : 'w'; const fits = f => f && +f.split(' ')[5] === num && f.split(' ')[1] === side;
          if (fits(chain)) add(chain); for (let k = hist.length - 1; k >= 0; k--) if (fits(hist[k])) add(hist[k]); bases.filter(fits).forEach(add);
          // "Sicilian Alapin (2.c3)" said at the start: no position with that move number yet, so do not draw it from the wrong one
          if (!tries.length) { say(); numbered = false; num = 0; black = null; continue; } }
        if (otherMove && !hidden) { add(bases[1]); add(bases[0]); }
        // "Castle; ...c5 follows", "next ...a6", "after ...g6 it will come to g7": the side that just moved, later on; not a move instead of the one played
        const cl0 = Math.max(0, text.lastIndexOf('. ', m.index) + 1, text.lastIndexOf('; ', m.index) + 1), aft0 = text.slice(re.lastIndex, re.lastIndex + 40).split(/[.;]\s/)[0];
        const later = !!opts.skip && !!bases[1] && !otherMove && !detour && !num && !hidden && tcol0 === mover && (/\b(next|later)\b/i.test(text.slice(cl0, m.index)) || /^.{0,30}?\b(next|follows?|later|will)\b/i.test(aft0) || (/\bafter\s+(?:\.\.\.|…)?$/i.test(text.slice(Math.max(0, m.index - 12), m.index)) && !/\b(now|instead|rather|was|were|had)\b/i.test(text.slice(cl0, m.index))));
        if (hidden) add(chain); // a move told in words that continues the line being shown ("...Nf6 loses to Queen takes f7")
        else if (alt) { add(lastFrom); bases.forEach(add); add(chain); } else if (branch) { bases.forEach(add); if (!(lastFrom === (opts.skip && opts.skip.fen) && black === (mover === 'b') && black != null)) add(lastFrom); add(chain); } /* "[after ...Ne7] after ...Bg6": a later move, not one instead of ...Ne7 */ else { add(chain); bases.forEach(add); }
        if (later) { const k = tries.indexOf(bases[1]); if (k >= 0) tries.splice(k, 1); }
        if (black == null) tries.sort((x, y) => (y === chain && !branch) - (x === chain && !branch) || (x.split(' ')[1] === 'b') - (y.split(' ')[1] === 'b')); // the line being told comes first
        for (const f of tries) {
          // not a reply in the line being told: put it on the picture being built ("Nf3 and Bd3", "...c3 and d3 hold the centre"),
          // and only start again from the real position when the picture cannot take it
          if (f !== chain && story && !branch && !num && !picTried && window.BoardIdeas) {
            picTried = true;
            const pic = planFen !== bases[0] ? planFen : chain, col = black === true ? 'b' : black === false ? 'w' : (chain && lastColor && chain.split(' ')[1] !== lastColor ? lastColor : (lastColor === 'w' && lastEnd > 0 && /^\s{0,2}$/.test(text.slice(lastEnd, m.index)) && planFen !== bases[0] ? 'b' : 'w'));
            const sg = pic && BoardIdeas.resolve(pic, tok, col, { walk: route });
            if (sg && sg.length) { const c0 = new Chess(pic), pc = c0.get(sg[0].from), tg = c0.get(sg[0].to);
              if (pc && pc.color === col && !(tg && tg.color === col) && (tok.includes('x') ? (!!tg || (pc.type === 'p' && BoardIdeas.epVictim(c0, sg[0].from, sg[0].to, col))) : !(pc.type === 'p' && sg[0].from[0] !== sg[0].to[0])) && !('brq'.includes(pc.type) && !BoardIdeas.pathClear(c0, sg[0].from, sg[0].to))) { planFen = pic; plan = true; forceCol = col; break; } }
          }
          if (black != null && (f.split(' ')[1] === 'b') !== black) continue;
          // by the texts' convention a move without "..." is White's; a black reading is only taken when it continues the line being told ("Bxh7+ Kxh7")
          if (black == null && f.split(' ')[1] === 'b' && f !== chain && !(alt && f === lastFrom)) continue;
          if (black == null && f === chain && f.split(' ')[1] === 'b' && (lastEnd < 0 || between.replace(/\d{1,3}\.\s*/g, '').trim() !== '') && !(alt && f === lastFrom)) continue;
          // "b3 and Ba3": a list of White's moves; only a reply written right after the move ("Bxh7+ Kxh7", "exd5 exd5") is Black's
          if (black == null && f === chain && f.split(' ')[1] === 'b' && lastColor === 'w' && between.length <= 12 && /\b(and|then|or)\b|,/.test(between)) continue;
          const r = BookImport.match(f, tok, false); if (r && !r.guess && tok.includes('x') === !!r.mv.captured) { hit = { f, mv: r.mv }; break; }
        }
        // a move that was played earlier in the lesson ("here ...dxe5 opened the d-file")
        const nextStop = text.indexOf('. ', re.lastIndex), clause = text.slice(Math.max(0, text.lastIndexOf('. ', m.index) + 1, text.lastIndexOf('; ', m.index) + 1), Math.min(re.lastIndex + 40, nextStop < 0 ? text.length : nextStop)).toLowerCase();
        const cpos = m.index - Math.max(0, text.lastIndexOf('. ', m.index) + 1, text.lastIndexOf('; ', m.index) + 1);
        const weakBack = /\b(after|answer\w*)\b/.test(clause.slice(0, cpos)) && !(opts.plans !== false && planFen && (() => { try { const sg = BoardIdeas.resolve(planFen, tok, black === true ? 'b' : 'w', {}); return !!(sg && sg.length); } catch (e) { return false; } })()); // "after ...Bg6" that can still happen is a plan, not the past
        const lookingBack = weakBack || /\b(played|plays|opened|took|was|were|had|just|earlier|already|came|went|answered|instead of|here)\b/.test(clause.slice(0, cpos)) || /\b(played|opened|took|was|were|had|came|went)\b/.test(clause.slice(cpos));
        if (!hit && !plan && !hidden && lookingBack) for (let k = hist.length - 2; k >= 0; k--) {
          if ((hist[k].split(' ')[1] === 'b') !== (black === true)) continue; // by the texts' convention a move without "..." is White's
          const r = BookImport.match(hist[k], tok, false); if (!r || r.guess) continue; const c = new Chess(hist[k]); try { c.move(r.mv.san); } catch (e) { continue; }
          if (c.fen().split(' ')[0] === hist[k + 1].split(' ')[0]) { hit = { f: hist[k], mv: r.mv, hist: true }; break; }
        }
      }
      const color = black === true ? 'b' : 'w', tokBlack = black;
      numbered = false; black = null;
      // the move just played: continue after it, do not show it again
      if (hit && skip && hit.f === skip.fen && !marks.length && hit.mv.san.replace(/[+#]/g, '') === skip.san.replace(/[+#]/g, '')) {
        say(); const c = new Chess(hit.f); c.move(hit.mv.san); chain = c.fen(); lastEnd = re.lastIndex; lastColor = hit.f.split(' ')[1]; skipped++; lastPrevented = false; continue;
      }
      const lastBr = marks.reduce((a, x, i) => x.branch ? i : a, 0);
      // said again ("2. Castle. O-O brings ...", "If Black breaks with ...d5, push e5"): shown once, and the story goes on from there
      const dupMk = hit && (() => { const mv0 = new Chess(hit.f).move(hit.mv.san); return mv0 && marks.find((x, i) => (!branch || i >= lastBr) && x.plan && !x.alted && x.from === mv0.from && x.to === mv0.to); })();
      if (hit && !branch && planFen !== bases[0] && marks.some(x => x.fen === hit.f && x.san === hit.mv.san)) { say(); skipped++; lastEnd = re.lastIndex; lastColor = hit.f.split(' ')[1]; numbered = false; black = null; continue; } // said twice while a plan is shown: the plan stays
      if (dupMk) { say(); lastEnd = re.lastIndex; lastColor = dupMk.color; if (branch) { planFen = dupMk.after; chain = null; } numbered = false; black = null; continue; }
      const isBranch = !!(hit && ((chain ? hit.f !== chain : marks.some(x => !x.square && !x.threat)) || (forceNew && marks.some(x => !x.square && !x.threat)))); // a line that does not follow on from the last picture
      if (hit) forceNew = false;
      if (isBranch) planFen = bases[0];
      // once a plan is being shown, a later move joins the plan picture instead of jumping back to the real position
      if (hit && !isBranch && planFen !== bases[0] && hit.f !== chain && opts.plans !== false && window.BoardIdeas) {
        const c0 = new Chess(hit.f); const mm = c0.move(hit.mv.san), col = hit.f.split(' ')[1];
        // in the plan picture the piece may stand elsewhere, or the way may be blocked: then work the move out on the picture itself
        const cp = new Chess(planFen), pc = cp.get(mm.from), tg = cp.get(mm.to);
        const ok = pc && pc.type === mm.piece && pc.color === col && !(tg && tg.color === col) && !('brq'.includes(pc.type) && !BoardIdeas.pathClear(cp, mm.from, mm.to)) && !(pc.type === 'p' && mm.from[0] === mm.to[0] && (tg || !BoardIdeas.pathClear(cp, mm.from, mm.to)));
        if (!ok) { hit = null; forceCol = col; }
      }
      if (hit && !isBranch && planFen !== bases[0] && hit.f !== chain && opts.plans !== false && window.BoardIdeas) {
        const c0 = new Chess(hit.f); const mm = c0.move(hit.mv.san), col = hit.f.split(' ')[1];
        const nf = BoardIdeas.place(planFen, mm.from, mm.to, col);
        if (nf) { if (!hidden) out += text.slice(last, m.index); const at = out.length; if (!hidden) { out += sanWords(mm.san); last = re.lastIndex; } lastEnd = re.lastIndex; lastColor = col;
          marks.push({ at, plan: true, fen: planFen, after: nf, from: mm.from, to: mm.to, color: col, label: (col === 'b' ? '…' : '') + mm.san + ' ⇢' }); planFen = nf; continue; }
      }
      lastPrevented = prevented; if (prevented) lastPrevCol = tcol0;
      if (prevented && opts.over) { say(); lastEnd = re.lastIndex; continue; }
      if (prevented) { // threat arrow only: the board does not change
        let fr = null, to = null;
        if (hit) { fr = hit.mv.from; to = hit.mv.to; }
        else { const col = forced || (tokBlack === true ? 'b' : 'w'); for (const cc of (chain || planFen) ? [col] : []) { const sg = BoardIdeas.resolve(chain || planFen, tok, cc); if (sg && sg.length === 1) { fr = sg[0].from; to = sg[0].to; break; } } }
        if (fr) { if (!hidden) out += text.slice(last, m.index); const at = out.length; if (!hidden) { out += sanWords(tok); last = re.lastIndex; } marks.push({ at, threat: true, from: fr, to }); }
        else say();
        lastEnd = re.lastIndex; black = null; numbered = false;
        continue;
      }
      if (hit && marks.some(x => x.fen === hit.f && x.san === hit.mv.san)) { say(); skipped++; const c = new Chess(hit.f); c.move(hit.mv.san); chain = c.fen(); lastFrom = hit.f; lastEnd = re.lastIndex; lastColor = hit.f.split(' ')[1]; continue; } // said twice: shown once
      if (hit) {
        const c = new Chess(hit.f); const mm = c.move(hit.mv.san);
        if (!hidden) out += text.slice(last, m.index); const at = out.length;
        if (!hidden) { out += sanWords(mm.san); last = re.lastIndex; } lastEnd = re.lastIndex; lastColor = hit.f.split(' ')[1];
        marks.push({ at, fen: hit.f, san: mm.san, from: mm.from, to: mm.to, branch: isBranch, label: (hit.f.split(' ')[1] === 'b' ? '…' : '') + mm.san });
        chain = c.fen(); lastFrom = hit.f; chainHist = !!hit.hist || (chainHist && !isBranch);
        continue;
      }
      // a plan move: place it on a copy of the position
      if (opts.plans === false || !window.BoardIdeas || !planFen) { say(); continue; }
      let pcol = forceCol || (plan ? lastColor : color);
      let newLine = false;
      if (branch && marks.some(x => !x.square)) { planFen = bases[0]; newLine = true; forceNew = false; } // "...or the rook goes to c7": another idea, from the start
      else if ((hidden || (route && !chainHist)) && chain && planFen === bases[0]) planFen = chain; // a route after a real line goes on from it, not from a replay of the game so far // "...Kxe7 and the king walks to d7": continue the line being shown
      let segs = BoardIdeas.resolve(planFen, tok, pcol, { walk: hidden || route, avoid: marks.filter(x => x.plan && x.color === pcol).map(x => x.to) });
      if (hidden) { // whose piece? the side that just moved, else the side to move, else the other
        const pref = lastColor || (opts.skip ? opts.skip.fen.split(' ')[1] : planFen.split(' ')[1]) || opts.me; // the side whose moves are being told, else the side to move
        // whose piece, if the words do not say: the one that gets there sooner (then the side that just moved)
        let best = null;
        for (const cc of forced ? [forced] : [pref, pref === 'w' ? 'b' : 'w']) { const sg = BoardIdeas.resolve(planFen, tok, cc, { walk: true }); if (sg && (!best || sg.length < best.sg.length)) best = { sg, cc }; }
        segs = best && best.sg; if (best) pcol = best.cc;
      }
      if (altK >= 0 && segs && segs.length === 1 && marks[altK].from === segs[0].from && marks[altK].to === segs[0].to) { marks[altK].alted = false; planFen = marks[altK].after; say(); lastEnd = re.lastIndex; continue; } // "e3: ... but e3 asks it to leave": the same move, not another option
      { const lb = marks.reduce((a, y, k) => y.branch ? k : a, 0), dx = segs && segs.length === 1 && marks.find((x, i) => (!branch || i >= lb) && !x.alted && !x.threat && x.from === segs[0].from && x.to === segs[0].to);
        if (dx) { say(); lastEnd = re.lastIndex; lastColor = pcol; if (dx.plan && branch) planFen = dx.after; continue; }
        const ty0 = segs && new Chess(planFen).get(segs[0].from), dz = segs && segs.length === 1 && !branch && ty0 && !new Chess(planFen).get(segs[0].to) && marks.find((x, i) => i >= lb && x.plan && !x.alted && x.to === segs[0].to && x.color === pcol && new Chess(x.fen).get(x.from) && new Chess(x.fen).get(x.from).type === ty0.type);
        if (dz) { say(); lastEnd = re.lastIndex; lastColor = pcol; continue; } } // already shown
      if (!segs) { // the piece already stands there in the picture ("Then h3 asks the bishop"): said again, the story goes on
        const t = (tok.match(/[a-h][1-8]/g) || []).pop(), q = t && new Chess(planFen).get(t), ty = /^[KQRBN]/.test(tok) ? tok[0].toLowerCase() : 'p';
        if (q && q.type === ty && q.color === pcol && !tok.includes('x')) { lastEnd = re.lastIndex; lastColor = pcol; }
        say(); continue; }
      if (!hidden) out += text.slice(last, m.index); const at = out.length;
      if (!hidden) { out += route ? tok.split('-').map((x, i) => i ? x : sanWords(x)).join(' ' + T('to') + ' ') : sanWords(tok); last = re.lastIndex; } lastEnd = re.lastIndex;
      for (const [j, sg] of segs.entries()) {
        // never draw an impossible picture: the piece must be there, and a long-range piece needs a free path
        { const c0 = new Chess(planFen), pc = c0.get(sg.from), tg = c0.get(sg.to);
          if (!pc || pc.color !== pcol || (tg && tg.color === pcol)) break;
          if ('brq'.includes(pc.type) && !BoardIdeas.pathClear(c0, sg.from, sg.to)) break;
          if (pc.type === 'p' && sg.from[0] === sg.to[0] && (tg || !BoardIdeas.pathClear(c0, sg.from, sg.to))) break;
          if (pc.type === 'p' && sg.from[0] !== sg.to[0] && !tg && !BoardIdeas.epVictim(c0, sg.from, sg.to, pcol)) break; // a pawn only goes sideways to take
          if (j === segs.length - 1 && tok.includes('x') && !tg && !(pc.type === 'p' && BoardIdeas.epVictim(c0, sg.from, sg.to, pcol))) break; } // "...Bxd3" needs something on d3
        const nf = BoardIdeas.place(planFen, sg.from, sg.to, pcol); if (!nf) break;
        marks.push({ at, plan: true, prose: hidden, fen: planFen, after: nf, from: sg.from, to: sg.to, color: pcol, branch: newLine && !j, label: j ? null : (pcol === 'b' ? '…' : '') + tok + ' ⇢' });
        planFen = nf;
      }
      lastColor = pcol; chain = null;
    }
    out += text.slice(last);
    // a ring on a square that a move of this text already lands on or leaves is noise: the move shows it
    const moveSq = new Set(marks.filter(x => !x.square && !x.threat).flatMap(x => [x.from, x.to]));
    for (let k = marks.length - 1; k >= 0; k--) if (marks[k].square && moveSq.has(marks[k].square) && !marks[k].from) marks.splice(k, 1);
    return { spoken: out, marks, skipped };
  }
};

/* ---------- the curriculum ---------- */
const CURRICULUM_UNITS = [
  { id: 'firststeps', level: 1, n: 1, title: 'First steps: how the pieces move', desc: 'Never played before? Start here: the board, each piece, capturing, getting out of check and your first checkmates, one short lesson each.' },
  { id: 'basics', level: 1, n: 2, title: 'Chess basics', desc: 'Check and mate, piece values, hanging pieces, castling, special moves, mating patterns and a thinking routine.' },
  { id: 'principles', level: 1, n: 3, title: 'Opening principles', desc: 'Centre, development, king safety, gaining time, pins, good and bad trades, poisoned pawns, connecting the rooks and what to do when the opening ends, with Morphy\'s Opera Game.' },
  { id: 'mates', level: 1, n: 4, title: 'Checkmate patterns', desc: 'Twenty-two shapes, from the back rank and the smothered mate to the dovetail, the swallow\'s tail, the kill box and the blind swine: learn the pictures and you will spot them in your games.' },
  { id: 'tactics', level: 2, n: 1, title: 'Tactical motifs', desc: 'From forks and pins to zugzwang, interference and x-rays: each motif explained, shown in two examples, then practised at your depth.' },
  { id: 'traps', level: 2, n: 2, title: 'Opening traps', desc: 'Famous traps that still win games, from Fool\'s mate to the Fishing Pole and the Rubinstein trap: spring them yourself, then see how to avoid them from the other side.' },
  { id: 'calc', level: 2, n: 3, title: 'Calculation and thinking', desc: 'Checks, captures and threats; candidate moves; the blunder check; counting; quiet moves; in-between moves; long lines; sacrifices; pawn races; then train it with the calculation tools.' },
  { id: 'attack', level: 2, n: 4, title: 'Attacking the king', desc: 'The Greek gift, sacrifices on g7, h6, f7 and e6, the h-file, the king in the centre, Lasker\'s double bishop sacrifice, the exchange sacrifice on c3, and four classics, among them the Immortal and the Evergreen Game.' },
  { id: 'defence', level: 2, n: 5, title: 'Defence: saving worse positions', desc: 'Perpetual check, fortresses, stalemate tricks, the only move, counterattack, giving material back, swindles, walking the king to safety and saving endgames: how to hold when you are worse.' },
  { id: 'strategy', level: 3, n: 1, title: 'Strategy: the key ideas', desc: 'Outposts, open files, passed and weak pawns, the blockade, the bishop pair, pawn breaks, prophylaxis, trades, space, the exchange sacrifice, weak colours, making a plan and winning won positions. Practice comes from games of grandmasters.' },
  { id: 'structures', level: 3, n: 2, title: 'Pawn structures', desc: 'Sixteen structures that decide most middlegames, the plans that go with each, and positions from master games to try them.' },
  { id: 'endgames', level: 3, n: 3, title: 'Endgame course', desc: 'Basic mates, king and pawn, rook endings, minor pieces, queens and practical endings, chapter by chapter. Every line was checked against the endgame tables.' },
  { id: 'master', level: 4, n: 1, title: 'Master class', desc: 'Studies and classic games that grandmasters still learn from, from Steinitz, Capablanca, Alekhine and Botvinnik to Tal, Petrosian, Fischer, Karpov, Kasparov, Anand and Carlsen. At each key moment you find the move yourself.' },
  { id: 'champions', level: 4, n: 2, title: 'Games of the champions', desc: 'Thirty-one great games from Botvinnik, Tal, Fischer, Karpov and Kasparov to Carlsen, Ding and Gukesh, played through move by move. At the key moments you choose the move, and the turning point is looked at again.' },
  { id: 'gmstrat', level: 4, n: 3, title: 'Grandmaster strategy', desc: 'Prophylaxis, pawn sacrifices for activity, opposite bishops in the attack, keeping the tension, changing one advantage into another, long manoeuvres and the middlegame without queens, with practice from games of strong players.' },
  { id: 'gmcalc', level: 4, n: 4, title: 'Calculation for masters', desc: 'Candidate moves, quiet killers, the defender\'s best answer, long king hunts, sacrifices without a clear end, zugzwang and deep pawn endings, with the hardest puzzles of the Lichess database.' },
  { id: 'gmend', level: 4, n: 5, title: 'Master endgames', desc: 'Thirty endings where almost every move is the only one: the distant opposition, corresponding squares, Lasker\'s ladder, the Prokeš manoeuvre, fortresses against the queen, two knights against a pawn and more. Checked with the endgame tables.' },
  { id: 'work', level: 4, n: 6, title: 'How grandmasters work', desc: 'Analysing your own games, building an opening file, preparing for an opponent, using the clock, training calculation, playing for the result you need, coming back after a loss, and the way to the title.' },
  { id: 'openings', level: 5, n: 1, title: 'Opening courses', desc: 'Every move explained to the end of master theory, the opponent\'s alternatives with the right answer, then the ideas to play after the theory ends.' }
];
/* the four levels of the course; every unit belongs to one. Opening courses are for every level. */
const LESSON_LEVELS = [
  { n: 1, icon: '🌱', title: 'Beginner', range: 'new to chess – 1000', desc: 'How the pieces move, check and checkmate, the opening principles and the basic mates.', lo: 0, hi: 1000 },
  { n: 2, icon: '⚔️', title: 'Improver', range: '1000 – 1600', desc: 'Tactics, traps, calculation, attacking and defending: where most games are decided.', lo: 1000, hi: 1600 },
  { n: 3, icon: '♜', title: 'Advanced', range: '1600 – 2100', desc: 'Strategy, pawn structures and the endgame course: how strong players make plans.', lo: 1600, hi: 2100 },
  { n: 4, icon: '👑', title: 'Master', range: '2100+', desc: 'Classic games and the games of the champions, grandmaster strategy and endings where only one move is right.', lo: 2100, hi: 9999 },
  { n: 5, icon: '📖', title: 'Opening courses', range: 'every level', desc: 'Your repertoire, every move explained, grouped by opening.', lo: -1, hi: -1 }
];
/* how deep a lesson goes: the app's rating stages; chosen from the rating unless the player picks one on a lesson */
const LESSON_DEPTHS = [
  { n: 1, lo: 0, hi: 1000, title: 'Beginner', range: 'under 1000' },
  { n: 2, lo: 1000, hi: 1400, title: 'Improver', range: '1000 – 1400' },
  { n: 3, lo: 1400, hi: 1800, title: 'Club player', range: '1400 – 1800' },
  { n: 4, lo: 1800, hi: 2000, title: 'Strong club player', range: '1800 – 2000' },
  { n: 5, lo: 2000, hi: 2200, title: 'Expert', range: '2000 – 2200' },
  { n: 6, lo: 2200, hi: 2400, title: 'Master', range: '2200 – 2400' },
  { n: 7, lo: 2400, hi: 9999, title: 'Grandmaster', range: '2400+' }
];
// how often a lesson or a side line comes up at a depth: a small tag on the screen, never read aloud
const Rarity = {
  KINDS: [[15, 'vcommon', 'Very common'], [5, 'common', 'Common'], [1, 'occ', 'Occasional'], [0.2, 'rare', 'Rare'], [-1, 'vrare', 'Very rare']],
  kind(p) { return this.KINDS.find(k => p >= k[0]); },
  pct(p) { return p < 0.1 ? '<0.1%' : p < 10 ? (+p.toFixed(1)) + '%' : Math.round(p) + '%'; },
  at(arr, n) { return Array.isArray(arr) ? arr[Math.min(7, Math.max(1, n || 1)) - 1] : null; },
  title() { return T('How often this comes up in games at your depth: Lichess games of your rating band, the masters database at depths 6 and 7.'); },
  chip(p) { if (p == null) return ''; const k = this.kind(p); return h('span', { class: 'rtag r-' + k[1], title: this.title() }, T(k[2]) + ' · ' + this.pct(p)); },
  html(p) { if (p == null) return ''; const k = this.kind(p); return `<span class="rtag r-${k[1]}" title="${esc(this.title())}">${esc(T(k[2]))} · ${this.pct(p)}</span>`; }
};
const Depth = {
  auto() { const r = +Store.data.profile.currentRating || 1200; return (LESSON_DEPTHS.find(d => r >= d.lo && r < d.hi) || LESSON_DEPTHS[0]).n; },
  chosen() { const s = +(Store.data.settings || {}).lessonDepth; return s >= 1 && s <= 7 ? s : null; },
  get() { return this.chosen() || this.auto(); },
  set(n) { Store.data.settings.lessonDepth = n || null; Store.save(); },
  label(n) { const d = LESSON_DEPTHS[n - 1]; return `${n} · ${T(d.title)} (${T(d.range)})`; }
};
const Curriculum = {
  lessonsOf(unit) {
    const CU = window.CURRICULUM || { concept: [], motifs: [] };
    if (unit === 'traps') return (window.TRAP_LESSONS || []).concat(CU.concept.filter(l => l.unit === 'traps')).map(l => ({ key: 'c-' + l.id, title: l.title, fen: l.steps.find(s => s.fen).fen, build: lv => LessonLib.concept(l, lv) }));
    if (unit === 'basics') return (window.BEGINNER_LESSONS || []).map(l => ({ key: 'c-' + l.id, title: l.title, fen: l.steps.find(s => s.fen).fen, build: lv => LessonLib.concept(l, lv) }));
    if (['principles', 'strategy', 'calc', 'mates', 'attack', 'defence', 'firststeps', 'master', 'champions', 'gmstrat', 'gmcalc', 'gmend', 'work'].includes(unit)) return CU.concept.filter(l => l.unit === unit).map(l => ({ key: 'c-' + l.id, title: l.title, fen: l.steps.find(s => s.fen).fen, build: lv => LessonLib.concept(l, lv) }));
    if (unit === 'tactics') return CU.motifs.filter(m => m.puzzles.length).map(m => ({ key: 'm-' + m.theme, title: m.title, sub: m.desc, fen: m.puzzles[0][1], build: lv => LessonLib.motif(m, lv) }));
    if (unit === 'structures') return (window.STRUCTURES || []).map(s => ({ key: 'st-' + s.id, title: s.title, fen: (() => { const c = new Chess(); s.moves.forEach(m => c.move(m)); return c.fen(); })(), build: lv => LessonLib.structure(s, lv) }));
    if (unit === 'endgames') return (window.EGCOURSE || []).flatMap(ch => ch.lessons.map(l => ({ key: 'eg-' + l.id, title: l.title, chapter: ch.title, fen: l.fen, build: lv => LessonLib.endgame(ENDGAMES.find(e => e.id === l.id) || l, lv) }))).concat(CU.concept.filter(l => l.unit === 'endgames').map(l => ({ key: 'c-' + l.id, title: l.title, chapter: '7. Practical endings', fen: l.steps.find(s => s.fen).fen, build: lv => LessonLib.concept(l, lv) })));
    if (unit === 'openings') {
      const mine = new Set(Openings.all().map(l => l.course));
      const cs = Openings.courses().slice(); // already in family order: all the Sicilians together, and so on
      const chap = c => ((familyOf(c.id) || {}).title ? T(familyOf(c.id).title.split(':')[0]) + ' · ' : '') + (c.side === 'w' ? '♔ ' : '♚ ') + c.name + (mine.has(c.id) ? ' · ' + T('in your repertoire') : '');
      return cs.flatMap(c => { const chapter = chap(c); return c.lines.map(l => ({ key: 'rep-' + l.id, title: l.name, chapter, get fen() { return Openings.fenAfter(l.moves.slice(0, 8)); }, level: l.level || 1, build: lv => LessonLib.courseLine(c, Openings.shape(c, l), lv) })); });
    }
    return [];
  },
  all() { return CURRICULUM_UNITS.flatMap(u => this.lessonsOf(u.id).map((l, idx) => Object.assign(l, { unit: u.id, idx }))); },
  isLocked(l) { return Premium.locked('lessons') && !this.FREE_UNITS.includes(l.unit) && l.idx > 0; },
  nextFor(key) { const a = this.all(); const i = a.findIndex(l => l.key === key); return i >= 0 ? a.slice(i + 1).find(l => l.unit === a[i].unit) : null; },
  FREE_UNITS: ['firststeps', 'basics', 'principles', 'tactics'],
  lockedEntry(key) {
    if (!Premium.locked('lessons')) return false;
    const l = this.all().find(x => x.key === key); return !!l && this.isLocked(l);
  },
  /* the lesson after this one: { title, go }. In an opening course the next line of the course that belongs to your depth
     (then the next course of the family); elsewhere the next lesson of the unit, and after the last one the next unit. */
  nextCourse(c) {
    const f = familyOf(c.id), ids = f ? (c.side === 'w' ? f.w : f.b) : [], c2 = ids.slice(ids.indexOf(c.id) + 1).map(x => Openings.courseById(x)).find(Boolean);
    return c2 ? { title: c2.name, go: () => { c2.lines.forEach(l => Openings.shape(c2, l)); const t = Openings.lessonTree(c2)[0]; Openings.watch(t ? t.l : c2.lines[0]); } } : null;
  },
  after(L) {
    const id = String(L.id || ''), key = L.key || id;
    if (id.startsWith('rep-')) {
      const line = Openings.lineById(id.slice(4)), c = line && Openings.courseById(line.course); if (!c) return null;
      const order = c2 => { c2.lines.forEach(l => Openings.shape(c2, l)); const out = [], add = x => { out.push(x.l); x.kids.forEach(add); }; Openings.lessonTree(c2).forEach(add); return out; };
      const n = L.depth || Depth.get(), list = order(c), i = list.findIndex(l => l.id === line.id), nx = list.slice(i + 1).find(l => (l.level || 1) <= n);
      if (nx) return { title: nx.name, go: () => Openings.watch(nx) };
      if ((c.modelGames || []).length) return { title: `${T('Model game')}: ${c.modelGames[0].title}`, go: () => Openings.playGame(c, 0) };
      return this.nextCourse(c);
    }
    if (id.startsWith('g-')) {
      const m = id.match(/^g-(.+)-(\d+)$/), c = m && Openings.courseById(m[1]); if (!c) return null;
      const g = (c.modelGames || [])[+m[2]]; return g ? { title: `${T('Model game')}: ${g.title}`, go: () => Openings.playGame(c, +m[2]) } : this.nextCourse(c);
    }
    if (id.startsWith('o-')) { const c = Openings.courseById(id.slice(2)); return c ? { title: c.name, go: () => Openings.watch(c.lines[0]) } : null; }
    const us = CURRICULUM_UNITS.filter(u => u.id !== 'openings'); let nx = null;
    for (let k = 0; k < us.length; k++) {
      const list = this.lessonsOf(us[k].id), i = list.findIndex(l => l.key === key); if (i < 0) continue;
      nx = list[i + 1]; if (nx) nx.unit = us[k].id;
      while (!nx && ++k < us.length) { nx = this.lessonsOf(us[k].id)[0]; if (nx) nx.unit = us[k].id; }
      break;
    }
    return nx ? { title: nx.title, go: () => { Lessons.openUnit = nx.unit; Lessons.play(nx); } } : null;
  },
  // the next lesson to watch: from your own level first, then the rest
  firstUndone() {
    const done = Store.data.lessons || {}, r = +Store.data.profile.currentRating || 1200;
    const lv = (LESSON_LEVELS.find(L => L.lo >= 0 && r >= L.lo && r < L.hi) || LESSON_LEVELS[0]).n;
    const unitLevel = id => (CURRICULUM_UNITS.find(u => u.id === id) || {}).level || 1;
    const ok = l => !done[l.key] && !this.isLocked(l) && l.unit !== 'openings';
    const all = this.all();
    return all.find(l => ok(l) && unitLevel(l.unit) === lv) || all.find(l => ok(l) && unitLevel(l.unit) > lv) || all.find(ok);
  }
};

/* ---------- player ---------- */
const Lessons = {
  lesson: null, i: 0, playing: false, board: null, rate: 1, waiting: false, openUnit: null,
  render(root, args = {}) {
    Explorer.init();
    if (args.course === 'openings' && args.name) { this.open(LessonLib.explorerPath(Explorer.path.slice())); this.playing = true; args = {}; }
    if (args.lesson) this.open(args.lesson);
    if (args.unit) this.openUnit = args.unit;
    if (this.lesson && args.view !== 'list') return this.renderPlayer(root);
    this.renderCatalog(root);
  },
  // where "back" goes when the lesson was opened from another page (a course page)
  from: null,
  open(lesson) { Voice.cancel(); this.lesson = lesson; this.ended = false; this.i = 0; this.playing = false; this.exploring = null; this.misses = 0; this.lastExpl = null; },
  // the practice positions are a file of their own, loaded with the first lesson that needs them
  ready(go) { if (window.PRACTICE || !Lazy.files.practice) return go(); Lazy.need(['practice']).then(go, go); },
  play(entry) {
    if (Curriculum.lockedEntry(entry.key) && !Premium.gate('lessons')) return;
    if (String(entry.key).startsWith('rep-')) { const l = Openings.lineById(entry.key.slice(4)); if (l && Openings.missing([l.course]).length) return Openings.with([l.course], () => this.play(entry)); }
    if (!window.PRACTICE && !String(entry.key).startsWith('rep-') && !entry._p) return this.ready(() => this.play({ ...entry, _p: 1 })); if (App.page === 'lessons' && !$('#lBoard')) this.listY = window.scrollY; this.lastKey = entry.key; if (String(entry.key).startsWith('rep-')) this.from = null; this.entry = entry; this.open(entry.build()); this.lesson.key = entry.key; this.playing = true; Promise.resolve(App.go('lessons', { view: 'player' })).then(() => this.toBoard()); },
  // another depth for this lesson: rebuild it and go on from the same move of the main line
  setDepth(n) {
    const L = this.lesson; if (!L) return;
    Depth.set(n === Depth.auto() ? null : n);
    this.wasAt = this.i;
    const cur = L.steps.slice(0, this.i + 1).reverse().find(s => s.ply != null), ply = cur ? cur.ply : -1;
    const entry = this.entry && this.entry.key === L.key ? this.entry : null;
    let nl = null;
    if (entry) nl = entry.build(n);
    else if (L.id && L.id.startsWith('rep-')) { const id = L.id.slice(4); const c = Openings.courseOfLine(id); if (c) nl = LessonLib.courseLine(c, Openings.shape(c, c.lines.find(y => y.id === id)), n); }
    if (!nl) return;
    const key = L.key, was = this.playing;
    this.open(nl); this.lesson.key = key;
    let k = 0; if (ply >= 0) { const j = nl.steps.findIndex(s => s.ply === ply); if (j >= 0) k = j; else { const last = nl.steps.reduce((a, s, j2) => s.ply != null && s.ply <= ply ? j2 : a, 0); k = last; } }
    if (ply < 0 && L.practiceAt != null && nl.practiceAt != null && !String(L.id).startsWith('rep-')) k = this.wasAt >= L.practiceAt ? nl.practiceAt : Math.min(this.wasAt, nl.practiceAt);
    this.i = k; this.playing = was;
    App.go('lessons', { view: 'player' });
  },
  // show the board (not the page title) when a lesson starts
  toBoard() { const b = $('#lBoard') || $('#main .board-wrap'); if (b) { const top = b.getBoundingClientRect().top + window.scrollY - (innerWidth <= 980 ? 70 : 12); window.scrollTo(0, Math.max(0, top)); } },
  backToList() {
    Voice.cancel(); this.playing = false; const k = this.lastKey;
    if (this.from === '@list') { Openings.view = 'list'; return App.go('openings'); }
    if (this.from && this.lesson && /^(rep|o|g)-/.test(this.lesson.id)) { Openings.view = 'course'; Openings.course = this.from; return App.go('openings'); } App.go('lessons', k ? { view: 'list', scrollTo: `[data-key="${k}"]` } : { view: 'list', keepScroll: this.listY || 0 });
  },
  nextLesson() { const L = this.lesson, nx = L && Curriculum.after(L); if (nx) { Voice.cancel(); nx.go(); } else this.backToList(); },
  renderCatalog(root) {
    const done = Store.data.lessons || (Store.data.lessons = {});
    const next = Curriculum.firstUndone();
    // the opening courses have their own page (a map of moves): they are not counted or listed here
    const units = CURRICULUM_UNITS.filter(u => u.id !== 'openings').map(u => [u, Curriculum.lessonsOf(u.id)]).filter(x => x[1].length), every = units.flatMap(x => x[1]);
    const total = every.length, nDone = every.filter(l => done[l.key]).length;
    root.append(h('div', { class: 'card hero' },
      h('h2', {}, '🎬 ' + T('Lessons')),
      h('p', { class: 'muted' }, T('Narrated lessons from the first moves to grandmaster games. Pause any lesson and try your own move.')),
      h('div', { class: 'row gap wrap', style: 'align-items:center' },
        next ? h('button', { class: 'btn primary', onclick: () => this.play(next) }, '▶ ' + T('Continue') + ': ' + next.title) : h('span', { class: 'pill ok' }, '✓ ' + T('All lessons watched')),
        h('span', { class: 'small muted' }, `${nDone} / ${total} ${T('lessons watched')}`)),
      bar0(100 * nDone / Math.max(1, total)),
      h('div', { class: 'famnav', style: 'margin-top:10px' }, ...LESSON_LEVELS.map(L => h('a', { href: '#level-' + L.n, onclick: e => { e.preventDefault(); const t = document.getElementById('level-' + L.n); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }, L.icon + ' ' + T(L.title))))));
    const rating = +Store.data.profile.currentRating || 1200, myLevel = (LESSON_LEVELS.find(L => L.lo >= 0 && rating >= L.lo && rating < L.hi) || LESSON_LEVELS[0]).n;
    let curLevel = 0;
    for (const [u, list] of [...units, [CURRICULUM_UNITS.find(u => u.id === 'openings'), []]]) {
      if (u.id === 'openings') {
        const seen = Object.keys(done).filter(k => k.startsWith('rep-')).length;
        root.append(h('div', { class: 'card unit', id: 'level-5' }, h('button', { class: 'unithead', onclick: () => Openings.map() },
          h('span', { class: 'un' }, '📖'), h('span', { class: 'ut' }, h('b', {}, T(u.title)), h('small', { class: 'muted' }, T('Choose on a board: 1.e4, then 1...e5, then 2.Nf3 and so on, down to the lesson you want.'))),
          h('span', { class: 'uprog' }, OpenMap.nCourses(Openings.courses().length), seen ? h('small', { class: 'muted' }, ` · ${seen} ✓`) : ''), h('span', { class: 'chev' }, '▸'))));
        continue;
      }
      if (u.level && u.level !== curLevel) {
        curLevel = u.level; const L = LESSON_LEVELS.find(x => x.n === curLevel);
        root.append(h('div', { class: 'levelhead' + (L.n === myLevel ? ' mine' : ''), id: 'level-' + L.n },
          h('span', { class: 'lvicon' }, L.icon), h('div', {}, h('b', {}, (L.n < 5 ? T('Level') + ' ' + L.n + ' · ' : '') + T(L.title)), ' ', h('span', { class: 'small muted' }, T(L.range)), h('div', { class: 'small muted' }, T(L.desc))),
          L.n === myLevel ? h('span', { class: 'pill ok' }, T('Recommended for you')) : ''));
      }
      const k = list.filter(l => done[l.key]).length;
      const open = this.openUnit === u.id;
      const body = h('div', { class: 'unitbody' });
      if (open) {
        let chap = null;
        list.forEach((l, i) => {
          if (l.chapter && l.chapter !== chap) { chap = l.chapter; body.append(h('div', { class: 'small muted chap' }, l.chapter)); }
          body.append(h('button', { class: 'lrow' + (done[l.key] ? ' done' : '') + (l.key === this.lastKey ? ' last' : ''), 'data-key': l.key, onclick: () => this.play(l) },
            h('span', { class: 'num' }, done[l.key] ? '✓' : String(i + 1)), h('div', { class: 'mini', html: miniBoard(l.fen) }),
            h('span', { class: 'lt' }, h('b', {}, T(l.title) + (!Curriculum.FREE_UNITS.includes(u.id) && i > 0 ? Premium.lock('lessons') : '')), l.sub ? h('small', { class: 'muted' }, T(l.sub)) : '', l.level > 1 ? h('small', { class: 'muted' }, T('Depth') + ' ' + l.level + '+ · ' + T(LESSON_DEPTHS[l.level - 1].range)) : '')));
        });
        if (u.id === 'tactics') body.append(h('button', { class: 'btn', onclick: () => App.go('tactics') }, T('Go to the tactics trainer')));
        if (u.id === 'endgames') body.append(h('div', { class: 'row gap wrap', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: () => App.go('endgames') }, T('Practise all endgames against the tablebase'))));
        if (u.id === 'calc') body.append(h('div', { class: 'row gap wrap', style: 'margin-top:8px' }, h('button', { class: 'btn', onclick: () => App.go('calc') }, T('Calculation trainer')), h('button', { class: 'btn', onclick: () => App.go('guess') }, T('Guess the move'))));
      }
      root.append(h('div', { class: 'card unit' + (open ? ' open' : '') },
        h('button', { class: 'unithead', 'aria-expanded': String(open), onclick: () => { this.openUnit = open ? null : u.id; App.go('lessons', { view: 'list', keepScroll: window.scrollY }); } },
          h('span', { class: 'un' }, String(u.n)), h('span', { class: 'ut' }, h('b', {}, T(u.title)), h('small', { class: 'muted' }, T(u.desc))),
          h('span', { class: 'uprog' }, `${k}/${list.length}`, bar0(100 * k / list.length)), h('span', { class: 'chev' }, open ? '▾' : '▸')),
        body));
    }
    // extras
    root.append(h('div', { class: 'card' }, h('h3', {}, '📘 ' + T('Interactive books')), h('p', { class: 'small' }, T('Classic books by Capablanca, Nimzowitsch, Steinitz, Emanuel Lasker, Morphy, Mason and Staunton, and any book you add yourself. Every diagram is a live board, every move is clickable and explained.')),
      h('button', { class: 'btn primary', onclick: () => App.go('books', { shelf: true }) }, T('Open the bookshelf'))));
    if (this.openUnit === 'encyclopedia') {
      const fams = LessonLib.familyLessons();
      root.append(h('div', { class: 'card', id: 'encyclo' }, h('h3', {}, `📚 ${T('Opening Encyclopedia')} (${fams.length})`), h('p', { class: 'small muted' }, T('The ideas behind every major opening, narrated over the main line, with the other good moves at each step. For full courses with plans, use Opening courses.')),
        h('div', { class: 'grid3' }, ...fams.map(([k, i]) => h('button', { class: 'lrow', onclick: () => { this.listY = window.scrollY; this.lastKey = null; this.open(LessonLib.explorerPath(Explorer.pathTo(i))); this.playing = true; Promise.resolve(App.go('lessons', { view: 'player' })).then(() => this.toBoard()); } }, h('span', { class: 'lt' }, h('b', {}, k)))))));
    } else root.append(h('button', { class: 'btn', onclick: () => { this.openUnit = 'encyclopedia'; App.go('lessons', { view: 'list', scrollTo: '#encyclo' }); } }, '📚 ' + T('Opening Encyclopedia')));
  },
  renderPlayer(root) {
    const L = this.lesson, nx = Curriculum.after(L);
    document.body.classList.add('focus');
    root.append(h('div', { class: 'train lessonp' },
      h('div', { class: 'boardcol' },
        h('div', { class: 'boards', id: 'lBoards' },
          h('div', { class: 'bslot' }, h('div', { class: 'btitle' }, T('The position')), h('div', { id: 'lBoard' })),
          h('div', { class: 'bslot ideaslot' }, h('div', { class: 'btitle', id: 'lIdeaT' }, '💡 ' + T('The idea')), h('div', { id: 'lIdeaBoard' }))),
        h('div', { class: 'progress' }, h('div', { id: 'lProg' })),
          h('div', { class: 'ctrlbar ctrl' },
            h('button', { class: 'btn', title: T('Restart'), 'aria-label': T('Restart'), onclick: () => this.seek(0) }, '⏮'),
            h('button', { class: 'btn', title: T('Previous'), 'aria-label': T('Previous'), onclick: () => this.seek(Math.max(0, this.i - 2)) }, '◀'),
            h('button', { class: 'btn primary', id: 'lPlay', onclick: () => this.toggle() }, this.playing ? '⏸ ' + T('Pause') : '▶ ' + T('Play')),
            h('button', { class: 'btn', title: T('Next'), 'aria-label': T('Next'), onclick: () => { Voice.cancel(); this.step(false); } }, '▶'),
            h('select', { 'aria-label': T('Speed'), onchange: e => { this.rate = +e.target.value; } }, ...[0.8, 1, 1.15, 1.3, 1.5].map(r => h('option', { value: r, selected: r === this.rate }, r + '×'))),
            h('label', { class: 'chk', style: 'margin:0' }, h('input', { type: 'checkbox', checked: Voice.on, onchange: e => { Store.data.settings.voice = e.target.checked; Store.save(); if (!e.target.checked) Voice.cancel(); } }), h('span', { class: 'vlab' }, ' ' + T('Voice')), h('span', { class: 'vico', title: T('Voice') }, '🔊')))),
      h('div', { class: 'side' },
        h('div', { class: 'card' },
          h('div', { class: 'lnav' }, h('button', { class: 'btn tiny', onclick: () => this.backToList() }, '← ' + (this.from && /^(rep|o|g)-/.test(L.id || '') ? T('Course') : T('All lessons'))), nx ? h('button', { class: 'btn tiny', title: nx.title, onclick: () => this.nextLesson() }, T('Next lesson') + ' →') : ''),
          h('div', { class: 'small muted' }, T(L.course)), h('h2', {}, T(L.title)), L.freq != null && !L.main ? Rarity.chip(L.freq) : '',
          h('div', { class: 'caption', id: 'lCap', 'aria-live': 'polite' }),
          L.depth ? h('div', { class: 'row gap wrap depthrow', style: 'align-items:center;margin-top:8px' },
            h('label', { class: 'small', for: 'lDepth' }, T('Depth')),
            h('select', { id: 'lDepth', 'aria-label': T('Lesson depth'), onchange: e => this.setDepth(+e.target.value) },
              ...LESSON_DEPTHS.map(d => h('option', { value: d.n, selected: d.n === L.depth }, Depth.label(d.n) + (d.n === Depth.auto() ? ' · ' + T('your rating') : '')))),
            h('span', { class: 'small muted' }, Depth.chosen() ? '' : T('chosen from your rating')),
            L.practiceAt ? h('button', { class: 'btn tiny', onclick: () => { Voice.cancel(); this.playing = true; const b = $('#lPlay'); if (b) b.textContent = '⏸ ' + T('Pause'); this.seek(L.practiceAt); } }, '🎯 ' + T('Go to the practice')) : '') : '',
          ),
        h('div', { class: 'card' }, h('h3', {}, T('Transcript')), h('div', { class: 'transcript', id: 'lTr' })))));
    this.orients(L);
    this.board = new Board($('#lBoard'), { orientation: this.orientAt(0), movable: 'none', onUserMove: mv => this.userMove(mv) });
    const tr = $('#lTr');
    L.steps.forEach((s, k) => { const t = s.ask ? (s.voice ? T(s.voice) + ' ' : '') + '(' + T('your move') + ')' : (s.san && s.say ? s.san + ' · ' + T(s.say) : (T(s.say || '') || s.san || '')); if (!t) return; tr.append(h('span', { class: 'ts ' + (s.san && !s.say ? 'mv' : '') + (s.detour ? ' detour' : ''), 'data-k': k, onclick: () => this.seek(k) }, s.tag != null ? Rarity.chip(s.tag) : '', t + ' ')); });
    this.seek(this.i);
  },
  // for each new position in a lesson: the side that is asked to move there (the first "your move" before the next position)
  orients(L) {
    L._or = {}; let c = null, f = -1;
    L.steps.forEach((s, k) => {
      if (s.fen) { c = new Chess(s.fen); f = k; }
      if (s.ask && f >= 0 && !(f in L._or) && c) L._or[f] = c.turn();
      if (s.san && c) { try { c.move(s.san); } catch (e) { } }
    });
  },
  orientAt(k) { // orientation for the position shown before/at step k
    const L = this.lesson; let f = -1;
    for (let j = Math.min(k, L.steps.length - 1); j >= 0; j--) if (L.steps[j].fen) { f = j; break; }
    return (L._or && L._or[f]) || L.orientation || 'w';
  },
  turnBoard(k) { const o = this.orientAt(k); if (this.board && this.board.orientation !== o) this.board.flip(o); },
  stateAt(k) { // board state before step k
    const L = this.lesson; let c = null, last = null;
    for (let j = 0; j < k; j++) { const s = L.steps[j]; if (s.fen) { c = new Chess(s.fen); last = null; } if (s.san && c) { try { const m = c.move(s.san); last = { from: m.from, to: m.to }; } catch (e) { } } }
    return { fen: c ? c.fen() : (L.steps[0].fen || new Chess().fen()), last };
  },
  historyTo(k) { // every position of the lesson's line up to step k (for "3.Nxe5"-style references)
    const L = this.lesson, out = []; let c = null;
    for (let j = 0; j < k && j < L.steps.length; j++) { const s = L.steps[j]; if (s.fen) { c = new Chess(s.fen); out.push(c.fen()); } else if (!c) { c = new Chess(); out.push(c.fen()); } if (s.san && c) { try { c.move(s.san); out.push(c.fen()); } catch (e) { } } }
    return out;
  },
  /* Speak a text and play every move it names on the idea board, in time with the voice.
     bases: [position after the move just played, position before it]. Returns false if the text names no moves. */
  narrate(L, lead, say, bases, o = {}) {
    if (!say || !window.BoardIdeas) return false;
    const N0 = LessonMoves.parse(say, bases, { plans: o.plans !== false, skip: o.skip, history: o.history, me: L.orientation });
    // a move the text names in notation is shown (the words already say it); a hint told only in words ("your queen can reach h6")
    // does not get played out before the question it hints at
    const marks = []; let cut = false;
    for (const mk of N0.marks) { if (mk.threat) { marks.push(mk); continue; } if (mk.square || mk.branch) cut = false; if (cut) continue; if (!mk.square && mk.prose && o.avoid && o.avoid.has(mk.from + mk.to)) { cut = true; continue; } marks.push(mk); }
    const full = lead + N0.spoken, off = lead.length;
    const hasPlan = marks.some(mk => mk.plan), hasMoves = marks.some(mk => !mk.square && !mk.threat);
    // the drawings that are not moves: the step's own arrows, and lines and squares the words name; each appears when the voice gets there
    const extra = (o.draw || []).map(a => ({ arrow: a }));
    if (!hasMoves) { const r = BoardIdeas.parse(this.board.fen(), say, { me: L.orientation, linesOnly: true }); r.arrows.filter(a => a.color === BoardIdeas.COL.line).forEach(a => extra.push({ arrow: a })); Object.keys(r.marks || {}).forEach(sq => { if (!marks.some(mk => mk.square === sq)) extra.push({ square: sq }); }); }
    const extraOk = extra.filter(it => !(it.arrow && o.avoid && o.avoid.has(it.arrow.from + it.arrow.to)));
    if (!marks.length && !extraOk.length) return false;
    this.drawTimes(full, extraOk).forEach(it => marks.push({ at: Math.max(0, it.at - off), draw: it }));
    marks.sort((a, b) => a.at - b.at);
    // squares named before any move are about the real position: they are ringed on the main board, and the second board opens only for moves
    if (!hasMoves) this.ideaOff();
    const IB = hasMoves ? (this.ideaOn(hasPlan ? T('The plan') : T('The line'), bases[0]) || this.board) : this.board;
    let fired = 0, movesShown = false, words = false; const timers = [], ideaArrows = [], mainArrows = [...(this.board.arrows || [])];
    const show = mk => {
      if (this.lesson !== L) return;
      if (mk.threat) { mainArrows.push({ from: mk.from, to: mk.to, color: 'rgba(210,60,50,.85)', dash: true }); this.board.setArrows(mainArrows); return; }
      if (mk.draw) { const it = mk.draw; if (it.square) { this.board.marks = { ...this.board.marks, [it.square]: 'idea' }; this.board.render(); } else mainArrows.push(it.arrow); this.board.setArrows(mainArrows); return; }
      if (mk.branch) { ideaArrows.length = 0; IB.marks = {}; } // a new line ("after ...") starts again from the lesson position
      if (mk.square) {
        const B = movesShown ? IB : this.board, arr = B === this.board ? mainArrows : ideaArrows;
        B.marks = { ...B.marks, [mk.square]: 'idea' };
        if (mk.from && !(o.avoid && o.avoid.has(mk.from + mk.square))) arr.push({ from: mk.from, to: mk.square, color: 'rgba(80,140,230,.8)', width: 9 });
        B.render(); B.setArrows(arr);
      } else if (mk.plan) {
        movesShown = true;
        if (IB.fen().split(' ')[0] !== mk.fen.split(' ')[0]) IB.setFen(mk.fen);
        const rects = IB.squareRects();
        try { IB.setFen(mk.after, { from: mk.from, to: mk.to }); } catch (e) { return; }
        IB.animate({ from: mk.from, to: mk.to, flags: '' }, rects, false);
        Sound.play('move');
        ideaArrows.push({ from: mk.from, to: mk.to, color: mk.color === L.orientation ? 'rgba(46,160,67,.8)' : 'rgba(225,110,40,.85)', dash: true, width: 11 });
        IB.setArrows(ideaArrows);
      } else {
        movesShown = true;
        if (IB.fen().split(' ')[0] !== mk.fen.split(' ')[0] || IB.fen().split(' ')[1] !== mk.fen.split(' ')[1]) IB.setFen(mk.fen);
        try { IB.play(mk.san); } catch (e) { }
        IB.setArrows(ideaArrows); // played moves are shown by the move itself (and its highlight), not by an arrow
      }
      const c2 = $('#lCap .mvlist'); if (c2) { let cur = fired - 1; while (cur > 0 && !marks[cur].label) cur--; c2.querySelectorAll('b').forEach(b => b.classList.toggle('on', +b.dataset.i === cur)); }
    };
    let vg = null; // the speech this narration belongs to: once it is cancelled (seek, pause, next step), its timers must not paint the idea board any more
    const fire = ci => { if (vg !== null && Voice.gen !== vg) { timers.forEach(clearTimeout); return; } while (fired < marks.length && marks[fired].at + off <= ci + 2) { fired++; show(marks[fired - 1]); } };
    const labels = marks.map((mk, i) => mk.label ? `${mk.branch ? '<span class="muted">|</span> ' : ''}<b data-i="${i}">${esc(mk.label)}</b>` : '').filter(Boolean);
    const cap = $('#lCap');
    if (cap && labels.length) cap.insertAdjacentHTML('beforeend', `<p class="small mvlist">${T(hasPlan ? 'On the idea board (the plan)' : 'On the idea board')}: ${labels.join(' ')}</p>`);
    const perChar = 1000 / (2.6 * this.rate * 5.6);
    // the idea board keeps its final picture until the next step; the main board never leaves the real position
    const end = () => { timers.forEach(clearTimeout); fire(1e9); if (o.onend) setTimeout(o.onend, 900); };
    Voice.speak(full, this.rate, end,
      (ci, name) => { if (name === 'word' && !words) { words = true; timers.forEach(clearTimeout); } fire(ci); }, // a voice that reports each word drives the drawings itself
      (at, e2, mpc) => { fire(at - 1); if (words) return; marks.forEach(mk => { const a = mk.at + off; if (a >= at && a < e2) timers.push(setTimeout(() => fire(a), (a - at) * (mpc || perChar))); }); });
    vg = Voice.gen;
    return true;
  },
  seek(k) { if (this.ended) { this.ended = false; const b = $('#lPlay'); if (b) b.textContent = '▶ ' + T('Play'); }
    Voice.cancel(); this.waiting = false; this.exploring = null; this.lastExpl = null;
    const st = this.stateAt(k); this.turnBoard(Math.max(0, k - 1)); this.board.setFen(st.fen, st.last); this.ideaOff(); this.allowExplore();
    this.i = k; this.updUI();
    if (this.playing) this.step(true);
  },
  // the second board: what the narration describes (a plan, a line), next to the real position
  ideaOn(title, fen) {
    const box = $('#lBoards'); if (!box) return null;
    if (!this.ideaBoard || !document.body.contains(this.ideaBoard.el)) this.ideaBoard = new Board($('#lIdeaBoard'), { orientation: this.board.orientation, interactive: false, movable: 'none' });
    if (this.ideaBoard.orientation !== this.board.orientation) this.ideaBoard.flip(this.board.orientation);
    $('#lIdeaT').textContent = '💡 ' + title;
    this.ideaBoard.marks = {}; this.ideaBoard.setFen(fen); box.classList.add('two');
    return this.ideaBoard;
  },
  ideaOff() { const box = $('#lBoards'); if (box) box.classList.remove('two'); },
  // the explanation of the side line you just answered stays readable under the next question
  showLast(cap, keep) { if (!this.lastExpl) return; cap.insertAdjacentHTML('beforeend', `<p class="small muted lastexpl">↩ ${esc(this.lastExpl)}</p>`); if (!keep) this.lastExpl = null; },
  allowExplore() { if (!this.board) return; this.board.movable = this.playing || this.waiting ? (this.waiting ? this.board.chess.turn() : 'none') : 'turn'; },
  toggle() {
    Voice.unlock();
    if (this.ended) return this.nextLesson(); // at the end of a lesson the big button leads on
    this.playing = !this.playing; $('#lPlay').textContent = this.playing ? '⏸ ' + T('Pause') : '▶ ' + T('Play');
    if (this.playing) {
      if (this.exploring) { const st = this.stateAt(this.i); this.board.setFen(st.fen, st.last); this.exploring = null; }
      if (this.i >= this.lesson.steps.length) this.seek(0); else this.step(true);
    } else { Voice.cancel(); this.allowExplore(); }
  },
  updUI() {
    const n = this.lesson.steps.length;
    const p = $('#lProg'); if (p) p.style.width = (100 * this.i / n) + '%';
    $$('#lTr .ts').forEach(e => e.classList.toggle('cur', +e.dataset.k === this.i - 1));
    const cur = $('#lTr .ts.cur'); if (cur && cur.parentElement) { const tr = cur.parentElement; const top = cur.offsetTop - tr.offsetTop; if (top < tr.scrollTop || top > tr.scrollTop + tr.clientHeight - 30) tr.scrollTop = top - 20; }
  },
  step(auto) {
    const L = this.lesson; if (App.page !== 'lessons' || !this.board) return;
    if (this.i >= L.steps.length) return this.finish();
    const s = L.steps[this.i++]; this.updUI();
    if (this.board.marks && Object.values(this.board.marks).includes('idea')) { this.board.marks = {}; this.board.render(); }
    if (s.fen) { this.turnBoard(this.i - 1); this.board.setFen(s.fen); }
    if (s.arrows) { // arrows mark threats, lines and targets; above the beginner units they never give away the coming answer
      const nx = L.steps[this.i]; let hide = null;
      if (nx && nx.ask && L.unit && !['firststeps', 'basics', 'principles', 'mates'].includes(L.unit)) { hide = new Set(); const c0 = new Chess(this.board.fen()); if (s.san) { try { c0.move(s.san); } catch (e) { } } for (const san of [nx.san, ...(nx.accept || [])]) { try { const mv = new Chess(c0.fen()).move(san); if (mv) hide.add(mv.from + mv.to); } catch (e) { } } }
      s._arrows = hide ? s.arrows.filter(a => !hide.has(a.from + a.to)) : s.arrows;
      if (!s.say) this.board.setArrows(s._arrows); // a step that speaks draws them as the voice names them
    }
    if (s.srs) { const S = Store.data.openings.srs; S[s.srs] = SRS.review(S[s.srs], true); Store.save(); }
    const cap = $('#lCap'); if (!cap) return;
    if (s.ask) {
      this.ideaOff();
      this.waiting = s; this.misses = 0; this.board.movable = this.board.chess.turn();
      const c = new Chess(this.board.fen()); const m = c.move(s.san);
      cap.innerHTML = `<p class="ask">🎯 ${esc(s.prompt || T(s.solution ? 'Your move! Find the tactic.' : 'Your move! Find the best move.'))}</p>`;
      this.showLast(cap);
      if (s.voice) Voice.speak(s.voice, this.rate, () => { }); // the question is read while you may already answer
      else if (!s.quiet) Voice.speak(T('Your move.'), this.rate, () => { }); // in a run of practice moves only the screen says it: the voice said it once
      this.askMove = m; return;
    }
    const at = this.i, go = () => { if (this.playing && auto !== null) setTimeout(() => { if (this.playing && this.lesson === L && this.i === at) this.step(true); }, 250); }; // a timer only moves on from the step it was set for
    const before = this.board.fen();
    let text = s.say ? (s.san && !s.noLead ? sanWords(s.san) + '. ' : '') + T(s.say) : '';
    if (s.san && !s.say && s.auto) { const f = Explain.facts(before, s.san); text = sanWords(s.san) + '. ' + (f ? f.text : ''); }
    else if (s.san && s.words && !s.say) text = sanWords(s.san);
    const capText = s.say ? T(s.say) : (s.auto && s.san ? text.slice(sanWords(s.san).length + 2) : '');
    if (s.say || s.san) cap.innerHTML = `<p>${s.san ? '<b class="mvbig">' + esc(s.san) + '</b> ' : ''}${s.tag != null ? Rarity.html(s.tag) + ' ' : ''}${esc(capText)}</p>`;
    if (s.rules) cap.innerHTML = `<p><b>${T('Remember')}</b></p><ul>${s.rules.map(r => `<li>${esc(T(r))}</li>`).join('')}</ul>`;
    if (s.quick) this.showLast(cap, true); else if (s.rep) this.showLast(cap);
    if (s.rep) this.repButtons(cap, s.rep);
    if (s.practice) this.showPractice(s.practice);
    const playMove = () => { if (s.san) { try { this.board.play(s.san); } catch (e) { } } };
    // moves mentioned in the explanation ("after ...exd4 Nxd4", "4.Nxe5? Qg5!") are played on the board as the voice reaches them
    const speakNow = () => {
      const after = this.board.fen();
      // never show the answer to the coming "your move" question (unless the lesson's own arrows already do)
      const ask = L.steps[this.i] && L.steps[this.i].ask ? L.steps[this.i] : null, avoid = new Set();
      if (ask) for (const san of [ask.san, ...(ask.accept || [])]) { try { const mv = new Chess(after).move(san); if (mv) avoid.add(mv.from + mv.to); } catch (e) { } }
      (s._arrows || []).forEach(a => avoid.delete(a.from + a.to));
      const say = s.say ? T(s.say) : '';
      const lead = text.slice(0, Math.max(0, text.length - say.length)); // e.g. the move's own words before the explanation
      // the main board: the real position, the lesson's own arrows and threat arrows only; when the step speaks, they appear as the voice names them
      const own = s._arrows || [];
      this.board.setArrows(text ? [] : own);
      // a course's introduction names moves from far into the line; from the starting position they only make sense as a line from move 1
      const intro = s.intro || (this.i === 1 && s.fen && s.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'));
      const used = !(intro && !/\b1\.\s*[a-hKQRBNO]/.test(say)) && this.narrate(L, lead, say, [after, before], { avoid, draw: text ? own : [], plans: !s.ask, skip: s.san ? { fen: before, san: s.san } : null, history: this.historyTo(this.i), onend: () => { if (this.playing) go(); } });
      if (!used) {
        this.ideaOff();
        const items = own.map(a => ({ arrow: a }));
        if (s.say) { const r = BoardIdeas.parse(this.board.fen(), say, { me: L.orientation, linesOnly: true }); r.arrows.filter(a => a.color === BoardIdeas.COL.line && !avoid.has(a.from + a.to)).forEach(a => items.push({ arrow: a })); Object.keys(r.marks || {}).forEach(sq => items.push({ square: sq })); }
        this.speakDrawn(L, text, items, this.playing ? go : () => { });
      }
      this.allowExplore();
    };
    if (s.san && s.arrowFirst) {
      const c = new Chess(this.board.fen()); let m; try { m = c.move(s.san); } catch (e) { }
      if (m) this.board.setArrows([...(s.arrows || []), { from: m.from, to: m.to }]);
      setTimeout(() => { if (this.lesson !== L) return; playMove(); speakNow(); }, 550);
    } else { playMove(); speakNow(); }
  },
  userMove(mv) {
    if (this.waiting) return this.answer(mv);
    if (this.playing) return false;
    const L = this.lesson; if (L && L.practiceAt != null && this.i > L.practiceAt && this.i < L.steps.length) { this.toggle(); return false; } // in the practice and the side-line questions a move means "go on"
    this.explore(mv); return false;
  },
  // paused: the user tries their own move; explain it with Stockfish
  async explore(mv) {
    this.ideaOff();
    const fen = this.board.fen(); const c = new Chess(fen); let m; try { m = c.move(mv); } catch (e) { return; }
    if (!m) return;
    if (!this.exploring) this.exploring = { fen, last: this.board.lastMove };
    this.board.play(mv);
    const cap = $('#lCap');
    cap.innerHTML = `<p><b class="mvbig">${esc(m.san)}</b> ${T('Thinking…')}</p>`;
    const r = await Explain.deep(fen, m.san, { depth: 13 });
    if (!$('#lCap') || this.playing) return;
    const R = Explain.render(r);
    cap.innerHTML = R.html;
    cap.append(h('div', { class: 'row gap wrap' },
      r && r.reply ? h('button', { class: 'btn tiny', onclick: () => { try { this.board.play(r.reply.san); } catch (e) { } } }, T('Play the answer') + ' ' + r.reply.san) : '',
      h('button', { class: 'btn tiny', onclick: () => { const e = this.exploring; this.exploring = null; if (e) this.board.setFen(e.fen, e.last); cap.innerHTML = `<p class="muted">${T('Back to the lesson position. Press Play to continue.')}</p>`; this.allowExplore(); } }, '↶ ' + T('Back to the lesson'))));
    Voice.speak(R.say, this.rate, () => { });
    this.allowExplore();
  },
  answer(mv) {
    const s = this.waiting; if (!s) return false;
    const c = new Chess(this.board.fen()); let m; try { m = c.move(mv); } catch (e) { return false; }
    const ok = (s.accept || [s.san]).includes(m.san) || (m.from === this.askMove.from && m.to === this.askMove.to) || c.isCheckmate(); // every checkmate is right
    if (ok) {
      const before = this.board.fen();
      if (!this.playing) { this.playing = true; const pb = $('#lPlay'); if (pb) pb.textContent = '⏸ ' + T('Pause'); } // your answer is the signal to go on, also when the lesson was paused (a locked screen pauses it)
      this.board.play(mv); this.waiting = false; this.board.movable = 'none'; Sound.good();
      let txt = s.then ? T(s.then) : '';
      if (!txt && s.auto) { const f = Explain.facts(before, m.san); txt = f ? f.text : ''; }
      const alt = m.san !== s.san && !(m.from === this.askMove.from && m.to === this.askMove.to);
      if (alt && !s.solution) txt = `${m.san} ${T('is also good.')} ${T('The lesson continues with')} ${s.san}. ${txt}`;
      if ($('#lCap')) $('#lCap').innerHTML = `<p class="good">✓ ${T('Correct!')}</p>${txt ? '<p>' + esc(txt) + '</p>' : ''}${s.source ? '<p class="small muted">' + esc(s.source) + '</p>' : ''}`;
      // if the user found an accepted alternative, keep the lesson on its main move from here
      if (m.san !== s.san && !(m.from === this.askMove.from && m.to === this.askMove.to)) { const st = this.stateAt(this.i); this.board.setFen(st.fen, st.last); }
      const at = this.i, L0 = this.lesson, cont = () => { if (this.playing) setTimeout(() => { if (this.playing && this.lesson === L0 && this.i === at) this.step(true); }, 450); else this.allowExplore(); };
      // in the side-line quiz the explanation was heard in the lesson: it is shown, not read again, and the next question comes at once
      if (s.quietThen || s.voice) { Voice.cancel(); if (s.quietThen) { this.lastExpl = txt ? `${s.lastLabel || ''}${m.san}: ${txt}` : null; if (this.playing) setTimeout(() => { if (this.waiting === false && this.lesson === L0 && this.playing && this.i === at) this.step(true); }, alt ? 2600 : 1200); else this.allowExplore(); return true; } }
      // the explanation's moves ("...Qxe7 loses to Rxc8+") are played on the idea board too
      const said = s.then ? T(s.then) : '', lead = txt.slice(0, Math.max(0, txt.length - said.length));
      let afterMain = null; try { const c2 = new Chess(before); c2.move(s.san); afterMain = c2.fen(); } catch (e) { }
      const L = this.lesson;
      const used = afterMain && said && this.narrate(L, lead, said, [afterMain, before], { skip: { fen: before, san: s.san }, history: this.historyTo(this.i), onend: cont });
      if (!used) { if (txt) Voice.speak(txt, this.rate, cont); else cont(); }
      return true;
    }
    Sound.bad(); this.misses = (this.misses || 0) + 1;
    const am = this.askMove;
    $('#lCap').innerHTML = `<p class="bad">${T('Not quite.')} ${this.misses >= 2 ? T('Hint: move the piece on') + ' ' + am.from + '.' : T('Try again.')}</p>`;
    if (this.misses === 1) Explain.deep(this.board.fen(), m.san, { depth: 11 }).then(r => { if (r && this.waiting === s && $('#lCap')) $('#lCap').insertAdjacentHTML('beforeend', `<p class="small muted">${esc(m.san)}: ${esc(r.text)}${r.reply ? ' ' + T('But then') + ' ' + esc(r.reply.san) + '.' : ''}</p>`); });
    if (this.misses >= 3) { this.board.setArrows([{ from: am.from, to: am.to }]); this.misses = 0; }
    return false;
  },
  exportScript() {
    const L = this.lesson; let c = new Chess(L.steps[0].fen || undefined); const out = [];
    for (const s of L.steps) {
      if (s.fen) c = new Chess(s.fen);
      let last = null, san = '';
      if (s.san) { const before = c.fen(); const m = c.move(s.san); last = { from: m.from, to: m.to }; san = m.san; if (s.auto && !s.say) { const f = Explain.facts(before, san); s._auto = f ? f.text : ''; } }
      let say = s.say || (s.san && (s.words || s.ask || s.auto) ? sanWords(s.san) + (s._auto ? '. ' + s._auto : '') : '');
      if (s.ask) say = T('Your move. Pause and find it!') + ' ... ' + sanWords(s.san);
      if (!say && !san) continue;
      out.push({ fen: c.fen(), last, arrows: s.arrows || [], san, say: T(say), text: T(s.say || s._auto || '') });
    }
    Coach.download((L.title || 'lesson').replace(/[^\w]+/g, '_') + '.json', { title: L.title, course: L.course, orientation: L.orientation, steps: out });
    toast(T('Saved. Now run: python tools/make_video.py <file>.json'), 5000);
  },
  showPractice(p) {
    const cap = $('#lCap');
    setTimeout(() => cap && cap.append(h('button', { class: 'btn primary', onclick: () => { Voice.cancel(); if (p.page === 'tactics' && p.args && p.args.theme) { Tactics.mode = 'theme'; Tactics.theme = p.args.theme; } App.go(p.page, p.args); } }, '♟ ' + T('Practice now'))), 50);
  },
  // when each drawing should appear: where the voice names its square, file or rank; drawings the words never name come one sentence at a time
  drawTimes(text, items) {
    const starts = [0]; const sre = /[.!?;:]\s+/g; let mm; while ((mm = sre.exec(text))) starts.push(mm.index + mm[0].length);
    const find = pat => { const m = new RegExp(pat, 'i').exec(text); return m ? m.index : -1; };
    const sqAt = sq => /^[a-h][1-8]$/.test(sq || '') ? find(`\\b${sq}\\b`) : -1;
    const groups = new Map();
    for (const it of items) {
      let at = -1;
      if (it.square) at = sqAt(it.square);
      else if (it.arrow) {
        const a = it.arrow, c = [sqAt(a.to), sqAt(a.from)].filter(x => x >= 0);
        at = c.length ? Math.min(...c) : -1;
        if (at < 0 && a.from && a.to && a.from[0] === a.to[0]) at = find(`\\b${a.from[0]}-file`);
        if (at < 0 && a.from && a.to && a.from[1] === a.to[1]) at = find(`\\b${a.from[1]}(st|nd|rd|th)[- ]rank`);
      }
      if (at < 0) { const k = it.arrow ? it.arrow.from + (it.arrow.color || '') : 'sq'; if (!groups.has(k)) groups.set(k, groups.size); at = starts[Math.min(groups.get(k), starts.length - 1)]; }
      it.at = at;
    }
    return items.sort((a, b) => a.at - b.at);
  },
  // speak a text and put its drawings on the main board as the voice reaches them
  speakDrawn(L, text, items, onend) {
    const B = this.board; items = this.drawTimes(text, items);
    let fired = 0, vg = null, words = false; const timers = [], arrows = [...(B.arrows || [])];
    const apply = it => { if (this.lesson !== L) return; if (it.square) { B.marks = { ...B.marks, [it.square]: 'idea' }; B.render(); B.setArrows(arrows); } else if (it.arrow) { arrows.push(it.arrow); B.setArrows(arrows); } };
    const fire = ci => { if (vg !== null && Voice.gen !== vg) { timers.forEach(clearTimeout); return; } while (fired < items.length && items[fired].at <= ci + 2) apply(items[fired++]); };
    Voice.speak(text, this.rate, () => { fire(1e9); onend && onend(); },
      (ci, name) => { if (name === 'word') { if (!words) { words = true; timers.forEach(clearTimeout); } } fire(ci); },
      (at, e2, mpc) => { fire(at - 1); if (words) return; items.forEach(it => { if (it.at >= at && it.at < e2) timers.push(setTimeout(() => fire(it.at), (it.at - at) * mpc)); }); });
    vg = Voice.gen;
  },
  // the last step of an opening lesson: add the line to the repertoire, or drill it, right here
  repButtons(cap, id) {
    const box = h('div', { class: 'row gap wrap', style: 'margin-top:8px' });
    const draw = () => {
      box.innerHTML = '';
      const inRep = Openings.inRep(id), line = Openings.lineById(id);
      box.append(inRep ? h('span', { class: 'pill ok' }, '✓ ' + T('In your repertoire')) : h('button', { class: 'btn primary', onclick: () => { Openings.addLines([id]); toast(T('Added to your repertoire')); draw(); } }, '➕ ' + T('Add to my repertoire')),
        line ? h('button', { class: 'btn', onclick: () => { this.playing = false; Voice.cancel(); Openings.startQueue([line], 'drill'); } }, '🎯 ' + T('Drill it now')) : '');
    };
    draw(); cap.append(box);
  },
  finish() {
    this.playing = false; const nx = Curriculum.after(this.lesson); this.ended = !!nx && !Queue.session;
    const b = $('#lPlay'); if (b) b.textContent = this.ended ? T('Next lesson') + ' →' : '▶ ' + T('Play');
    const done = (Store.data.lessons ||= {}); done[this.lesson.id] = Date.now(); if (this.lesson.key) done[this.lesson.key] = Date.now();
    if (this.lesson.practiceKey) { const [id, c] = this.lesson.practiceKey, P = Store.data.practice || (Store.data.practice = {}); P[id] = (P[id] || 0) + c; }
    Store.logActivity('lessons'); Store.save();
    this.allowExplore();
    const cap = $('#lCap');
    if (cap) cap.append(h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
      h('span', { class: 'pill ok' }, '✓ ' + T('Lesson complete')),
      Queue.session ? Queue.continueButton() : '',
      nx ? h('button', { class: 'btn' + (Queue.session ? '' : ' primary'), onclick: () => this.nextLesson() }, T('Next lesson') + ': ' + T(nx.title) + ' →') : h('button', { class: 'btn', onclick: () => this.backToList() }, T('All lessons'))));
    const nb = cap && cap.querySelector('.btn.primary'); if (nb) { const q = nb.getBoundingClientRect(); if (q.bottom > innerHeight || q.top < 0) nb.scrollIntoView({ behavior: 'smooth', block: 'end' }); }
  }
};
