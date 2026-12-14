/* Interactive books: every diagram is a live board, every move in the text is clickable; read-aloud narration plays the moves. */
'use strict';
const Books = {
  builtin: [
    { id: 'cf', title: 'Chess Fundamentals', author: 'José Raúl Capablanca', year: 1921, dep: 'book_cf', data: () => window.BOOK_CF,
      desc: 'The world champion’s course: endings first, then the middlegame, then openings. The best first book.' },
    { id: 'mcc', title: 'My Chess Career', author: 'José Raúl Capablanca', year: 1920, dep: 'book_mcc', data: () => window.BOOK_MCC, parts: true,
      desc: 'How a boy from Havana became the strongest player in the world, told through his best annotated games.' },
    { id: 'ms', title: 'My System (Part 1)', author: 'Aron Nimzowitsch', year: 1925, dep: 'book_ms', data: () => window.BOOK_MS, parts: true,
      desc: 'The most influential book on strategy: the centre, open files, the 7th rank and the passed pawn. Chapters 1 to 4.' },
    { id: 'ls', title: 'Chess Strategy', author: 'Edward Lasker', year: 1915, dep: 'book_lasker', data: () => window.BOOK_LASKER,
      desc: 'Principles behind the openings, middlegame play and endings, with many complete games.' },
    { id: 'el', title: 'Chess and Checkers: The Way to Mastership', author: 'Edward Lasker', year: 1918, dep: 'book_el', data: () => window.BOOK_EL, parts: true,
      desc: 'A compact, modern-notation course: basic mates, openings, the middle game, two master games and problems.' },
    { id: 'bb', title: 'The Blue Book of Chess', author: 'based on Howard Staunton', year: 'revised ed.', dep: 'book_bb', data: () => window.BOOK_BB, parts: true,
      desc: 'Rules, then every recognised opening analysed move by move, 85 illustrative games by Morphy, Anderssen and others, and the basic endings.' },
    { id: 'mason', title: 'The Principles of Chess', author: 'James Mason', year: 1894, dep: 'book_mason', data: () => window.BOOK_MASON, parts: true, scan: true,
      desc: 'Elements, general principles and practical play, with the elementary endings set out on many diagrams.' },
    { id: 'steinitz', title: 'The Modern Chess Instructor', author: 'William Steinitz', year: 1889, dep: 'book_steinitz', data: () => window.BOOK_STEINITZ, parts: true, scan: true,
      desc: 'The first world champion on the laws, notation and training of the mind, his opening introductions, and the book’s illustrative games played through in full. The opening tables are left out.' },
    { id: 'cs', title: 'Common Sense in Chess', author: 'Emanuel Lasker', year: 1896, dep: 'book_cs', data: () => window.BOOK_CS, parts: true, scan: true,
      desc: 'Twelve lectures by the world champion on the principles of every stage of the game.' },
    { id: 'morphy', title: 'Morphy’s Games of Chess', author: 'Paul Morphy, notes by J. Löwenthal', year: 1859, dep: 'book_morphy', data: () => window.BOOK_MORPHY, parts: true, scan: true,
      desc: '130 games of the greatest attacking player of the 19th century: matches, blindfold and casual games.' }],
  book: null, sec: 0, board: null, sections: null, reading: false, userData: {},
  get list() { return this.builtin.concat(((Store.data && Store.data.books && Store.data.books.mine) || []).map(m => ({ ...m, parts: true, desc: `${m.stats ? m.stats.moves + ' ' + T('moves') + (m.stats.guesses ? ', ' + m.stats.guesses + ' ' + T('guessed') : '') : ''}`, data: () => this.userData[m.id] }))); },
  refreshList() { if (App.page === 'books' && !this.book) App.go('books', { shelf: true }); },
  get explainOn() { return Store.data.settings.bookExplain !== false; },
  saved() { return Store.data.books || (Store.data.books = {}); },
  progress(id) { const S = this.saved(); const n = Object.keys(S).filter(k => k.startsWith(id + ':')).length; return n; },
  load(id) {
    const b = this.list.find(x => x.id === id);
    this.book = b; const blocks = b.data() || [];
    // sections: split at headings (h) and section/game titles
    const secs = []; let cur = null; let part = '';
    const nice = t => (b.parts && t === t.toUpperCase() && /[A-Z]{3}/.test(t)) ? t.toLowerCase().replace(/(^|[\s(“"-])([a-z])/g, (m, a, c) => a + c.toUpperCase()).replace(/\b(Of|The|And|In|On|To|A|An|With|For|At)\b/g, (m, w, i) => i ? w.toLowerCase() : w).replace(/^./, c => c.toUpperCase()) : t;
    blocks.forEach((bl, i) => {
      const txt = (bl.x || '').replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
      const isHead = bl.t === 'h' || (bl.t === 'c' && (bl.s || /^\d+\.\s+[A-Z][A-Z'’ ,\-]+$/.test(txt.trim()) || /^GAME \d+\./.test(txt.trim())));
      if (bl.t === 'h' && (b.parts || /^(PART|CHAPTER)/.test(txt))) part = txt;
      const onlyHeads = cur && cur.blocks.every(x => x.t === 'c' && x.s);
      if (b.parts && isHead && cur && onlyHeads && (bl.t === 'c' || !cur.blocks.length)) {
        // consecutive headings with nothing between them: one section, combined title
        const t = txt.trim(), low = cur.title.toLowerCase();
        if (t && !low.includes(t.toLowerCase()) && !t.toLowerCase().includes(low)) cur.title = (cur.title + ': ' + nice(t)).slice(0, 90);
        else if (t.length > cur.title.length) cur.title = nice(t);
        if (bl.t === 'h') { cur.part = part; return; }
        cur.blocks.push(bl); return;
      }
      if (isHead || !cur) { cur = { title: (b.parts ? nice(txt.trim()) : txt.trim()) || 'Start', part, blocks: [] }; secs.push(cur); if (isHead && bl.t === 'h') return; }
      cur.blocks.push(bl);
    });
    this.sections = secs.filter(s => s.blocks.length > 0);
    this.total = this.sections.length;
  },
  open(id, sec) { this.stop(); App.go('books', { book: id, sec: sec != null ? sec : (this.saved()['pos:' + id] || 0) }); },
  render(root, args = {}) {
    if (args.shelf) { this.book = null; }
    const id = args.book || (this.book && this.book.id);
    if (!id) return this.shelf(root);
    const B = this.list.find(x => x.id === id);
    if (!B) return this.shelf(root);
    if (!B.data()) {
      root.append(h('div', { class: 'card muted' }, T('Opening the book…')));
      if (B.user) BookImport.load(B.id).then(d => { this.userData[B.id] = d || []; if (App.page === 'books') App.go('books', { ...args, book: id }); });
      else Lazy.need([B.dep]).then(() => { if (App.page === 'books') App.go('books', { ...args, book: id }); });
      return;
    }
    if (!this.book || this.book.id !== id || !this.sections) { this.load(id); this.sec = 0; }
    if (args.sec != null) this.sec = Math.min(args.sec, this.sections.length - 1);
    this.sec = Math.max(0, Math.min(this.sec || 0, this.sections.length - 1));
    const S = this.sections[this.sec];
    const saved = this.saved();
    if (saved[B.id + ':' + this.sec] == null) { saved[B.id + ':' + this.sec] = 1; Store.logActivity('lessons'); }
    saved['pos:' + B.id] = this.sec; saved.last = B.id;
    Store.save();
    const toc = h('select', { class: 'toc', 'aria-label': T('Contents'), onchange: e => { this.stop(); this.sec = +e.target.value; App.go('books'); } },
      ...this.sections.map((s, i) => h('option', { value: i, selected: i === this.sec }, (s.part && !s.title.startsWith(s.part) ? s.part.replace('CHAPTER', 'Ch.').slice(0, 34) + ' · ' : '') + s.title.slice(0, 60))));
    root.append(h('div', { class: 'reader' },
      h('div', { class: 'text' },
        h('div', { class: 'card bookhead' },
          h('div', { class: 'row gap wrap', style: 'align-items:center' },
            h('button', { class: 'btn', onclick: () => { this.stop(); App.go('books', { shelf: true }); } }, '← ' + T('All books')),
            h('div', { class: 'grow', style: 'min-width:180px' }, h('b', {}, B.title), h('div', { class: 'small muted' }, `${B.author}, ${B.year}${B.user ? '' : ' · ' + T('Public domain')}${B.scan ? ' · ' + T('from a scanned copy: unclear moves are marked as guesses') : ''}`))),
          toc,
          h('div', { class: 'row gap wrap', style: 'margin-top:8px' },
            h('button', { class: 'btn', disabled: this.sec === 0, onclick: () => { this.stop(); this.sec--; App.go('books'); } }, '← ' + T('Previous')),
            h('button', { class: 'btn', disabled: this.sec >= this.sections.length - 1, onclick: () => { this.stop(); this.sec++; App.go('books'); } }, T('Next') + ' →'),
            h('span', { class: 'small muted', style: 'margin-left:auto' }, `${this.sec + 1} / ${this.sections.length}`))),
        h('div', { class: 'card booktext', id: 'bText' }, h('h2', {}, S.title), ...S.blocks.filter((bl, k) => !(k === 0 && bl.t === 'c' && S.title.toLowerCase().includes((bl.x || '').replace(/<[^>]+>/g, '').replace(/&#x27;/g, "'").trim().toLowerCase().slice(0, 40)))).map((bl, k) => this.renderBlock(bl, k)))),
      h('div', { class: 'boardcol sticky bookboard' }, h('div', { id: 'bBoard' }),
        h('div', { class: 'bctl', role: 'toolbar', 'aria-label': T('Book controls') },
          h('button', { class: 'btn', title: T('Previous move'), 'aria-label': T('Previous move'), onclick: () => this.stepMove(-1) }, '◀'),
          h('button', { class: 'btn primary', id: 'bRead', onclick: () => { Voice.unlock(); this.reading ? this.stop() : this.readAloud(); } }, this.reading ? '⏸ ' + T('Stop') : '🔊 ' + T('Read aloud')),
          h('button', { class: 'btn', title: T('Next move'), 'aria-label': T('Next move'), onclick: () => this.stepMove(1) }, '▶'),
          h('button', { class: 'btn' + (this.explainOn ? ' on' : ''), id: 'bExp', title: T('Explain every move'), 'aria-label': T('Explain every move'), onclick: e => { Store.data.settings.bookExplain = !this.explainOn; Store.save(); e.currentTarget.classList.toggle('on', this.explainOn); if (this.explainOn && this._lastShown) this.explainMove(this._lastShown); else $('#bWhy').innerHTML = ''; } }, '💡'),
          h('button', { class: 'btn', title: T('Flip the board'), 'aria-label': T('Flip the board'), onclick: () => this.board.flip() }, '⇅'),
          h('details', { class: 'bmore' }, h('summary', { class: 'btn', 'aria-label': T('More') }, '⋯'),
            h('div', { class: 'bmenu' },
              h('button', { class: 'btn', onclick: () => this.setPosition() }, T('Set position (FEN)')),
              h('button', { class: 'btn', onclick: () => App.go('play', { fen: this.board.fen(), orientation: this.board.orientation }) }, T('Play from here')),
              h('button', { class: 'btn', onclick: () => this.evaluate() }, 'Stockfish'),
              h('label', { class: 'chk', style: 'margin:4px 0' }, h('input', { type: 'checkbox', checked: !!Store.data.settings.bookExplainAloud, onchange: e => { Store.data.settings.bookExplainAloud = e.target.checked; Store.save(); } }), ' ' + T('Explain each move aloud while reading')),
              h('label', {}, T('Reading speed') + ' ', h('select', { onchange: e => { Store.data.settings.readRate = +e.target.value; Store.save(); } }, ...[0.8, 0.9, 1, 1.1, 1.25, 1.4].map(v => h('option', { value: v, selected: v === this.rate() }, v + '×'))))))),
        h('div', { class: 'card small binfo', id: 'bInfo' }, T('Tap any diagram or any move in the text.')),
        h('div', { class: 'card small bwhy', id: 'bWhy' }))));
    this.board = new Board($('#bBoard'), { interactive: true, onUserMove: mv => { this.board.play(mv); $('#bInfo').textContent = 'Exploring your own move. Click a move in the text to return.'; return true; } });
    const first = S.blocks.find(b => b.t === 'fig') || null;
    const firstMove = $$('#bText m').find(m => !m.closest('.bgame'));
    if (first) this.showFig($('#bText .bfig'), first);
    else if (firstMove) this.showMove(firstMove);
    this.markUnlinked($('#bText'));
    $$('#bText m').forEach(m => m.addEventListener('click', () => { this.stop(); this.showMove(m); }));
  },
  // moves the book mentions that could not be tied to a position ahead of time: clickable, worked out on click
  markUnlinked(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('m, .bgame, h2, h3, .bfig') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const t = n.nodeValue; DescNot.RE.lastIndex = 0; let m, last = 0; const frag = document.createDocumentFragment(); let any = false;
      while ((m = DescNot.RE.exec(t))) {
        if (!m[0].trim() || !DescNot.parse(m[0])) continue;
        any = true; frag.append(t.slice(last, m.index));
        const el = document.createElement('m'); el.className = 'q'; el.textContent = m[0]; frag.append(el); last = m.index + m[0].length;
      }
      if (any) { frag.append(t.slice(last)); n.replaceWith(frag); }
    }
  },
  shelf(root) {
    const S = this.saved();
    const last = this.list.find(x => x.id === S.last);
    const card = B => {
      const read = this.progress(B.id);
      return h('div', { class: 'bookcard', role: 'button', tabindex: '0', onclick: () => this.open(B.id), onkeydown: e => { if (e.key === 'Enter') this.open(B.id); } },
        h('div', { class: 'spine', 'aria-hidden': 'true' }, h('span', {}, B.author.split(',')[0].split(' ').slice(-1)[0])),
        h('div', { class: 'bk' },
          h('b', {}, B.title), h('div', { class: 'small muted' }, `${B.author} · ${B.year}`),
          h('p', { class: 'small' }, B.desc),
          h('div', { class: 'row gap wrap small' }, read ? h('span', { class: 'pill ok' }, `${read} ${T('sections read')}`) : h('span', { class: 'pill' }, T('Not started')),
            B.user ? h('span', { class: 'pill' }, T('Your book')) : '', B.scan ? h('span', { class: 'pill warn' }, T('Scanned copy')) : h('span', { class: 'pill' }, T('Clean text')))));
    };
    root.append(
      last ? h('div', { class: 'card row gap wrap', style: 'align-items:center' }, h('div', { class: 'grow' }, h('div', { class: 'small muted' }, T('Continue reading')), h('b', {}, last.title)),
        h('button', { class: 'btn primary', onclick: () => this.open(last.id) }, T('Continue'))) : '',
      h('p', { class: 'muted small' }, T('Classic books, now out of copyright. Diagrams are live boards and moves in the text can be clicked; read-aloud plays the moves as it talks. A move that can be read more than one way shows the other readings, and nothing is shown that the text does not support.')),
      BookImport.card(),
      (S.mine || []).length ? h('h3', {}, T('Your books')) : '',
      (S.mine || []).length ? h('div', { class: 'shelf' }, ...this.list.filter(b => b.user).map(B => { const c = card(B); c.append(h('button', { class: 'link small delbook', onclick: async e => { e.stopPropagation(); if (confirm(T('Remove this book from this device?'))) { await BookImport.remove(B.id); App.go('books', { shelf: true }); } } }, T('remove'))); return c; })) : '',
      h('h3', {}, T('Classic books')),
      h('div', { class: 'shelf' }, ...this.builtin.map(card)));
  },
  renderBlock(bl, k) {
    if (bl.t === 'game') {
      const box = h('details', { class: 'bgame' },
        h('summary', {}, h('span', { class: 'pill' }, '♟ ' + T('Full game')), ' ', h('b', {}, bl.title), h('span', { class: 'small muted' }, ' · ' + (bl.note ? T(bl.note) : T('complete score from a master-games database; click any move')))),
        h('div', { class: 'gmoves mono', html: bl.x }));
      box.addEventListener('toggle', () => { if (box.open) { const m = box.querySelector('m'); if (m) this.showMove(m); } });
      return box;
    }
    if (bl.t === 'fig') {
      const label = ({ image: 'Diagram', scan: 'Diagram read from the scan, confirmed by the moves that follow', described: 'Position described in the text', line: 'Position reached in the text', game: 'Position from the game score' })[bl.src] || 'Diagram';
      const el = h('div', { class: 'bfig', title: 'Show on the board', html: miniBoard(bl.fen) + `<div class="small muted">${T(label)} · ${bl.fen.split(' ')[1] === 'w' ? T('White') : T('Black')} ${T('to move')}</div>` });
      el.addEventListener('click', () => { this.stop(); this.showFig(el, bl); });
      el._bl = bl;
      if (!bl.orig) return el;
      // the printed diagram, to compare with the board read from it
      return h('div', {}, el, h('details', { class: 'small muted borig' }, h('summary', {}, T('Printed original')), h('img', { src: bl.orig, alt: 'original diagram', loading: 'lazy' })));
    }
    if (bl.t === 'h') return h('h3', { html: bl.x });
    if (bl.t === 'img' && bl.note === 'page') return h('details', { class: 'bpage' }, h('summary', { class: 'small' }, `📄 ${T('Page')} ${bl.page}${bl.conf != null ? ' · ' + T('read with OCR') + ', ' + T('confidence') + ' ' + Math.round(bl.conf) + '%' : ''} · ${T('show the scanned page (diagrams)')}`), h('img', { src: bl.src, alt: 'page ' + bl.page, loading: 'lazy' }));
    if (bl.t === 'img' && bl.note === 'book') return h('div', { class: 'bimg' }, h('img', { src: bl.src, alt: 'diagram', loading: 'lazy' }), h('div', { class: 'small muted' }, T('Picture from the book. If it is a diagram, use ⋯ → Set position to put it on the board.')));
    if (bl.t === 'img') return h('div', { class: 'bimg' }, h('img', { src: bl.src, alt: 'diagram', loading: 'lazy' }), h('div', { class: 'small muted' }, bl.note === 'scan' ? T('Original diagram from the book. It is shown as printed because the automatic reading of it could not be confirmed by the moves in the text, and a possibly wrong board is worse than none.') : T('Original diagram from the book')));
    return h(bl.t === 'moves' ? 'div' : 'p', { class: bl.t === 'moves' ? 'bmoves mono' : bl.t === 'c' ? 'bc' : '', html: bl.x });
  },
  showFig(el, bl) {
    $$('#bText .on').forEach(e => e.classList.remove('on')); el && el.classList.add('on');
    try { this.board.setFen(bl.fen); } catch (e) { }
    this.board.setArrows([]); this.curFen = bl.fen; this.prevFen = null;
    if ($('#bInfo')) $('#bInfo').innerHTML = T('Diagram position. Click the moves below it to follow the text.');
  },
  showMove(m, fromReader) {
    $$('#bText .on').forEach(e => e.classList.remove('on')); m.classList.add('on');
    if (m.classList.contains('q')) return this.resolve(m);
    const u = m.getAttribute('u'), k = m.getAttribute('k');
    const aside = (k === 'i' || k === 'r') && !m.closest('.bmoves, .bgame');
    const alts = (m.getAttribute('a') || '').split('|').filter(Boolean).map(x => { const [uu, san, bf] = x.split(','); return { u: uu, san, b: bf }; });
    this.show({ u, san: m.getAttribute('s'), f: m.getAttribute('f'), b: m.getAttribute('b'), text: m.textContent, aside, alts, db: k === 'd', guess: m.getAttribute('g') });
    if (!fromReader) { const r = m.getBoundingClientRect(); const bb = $('.bookboard'); const top = bb && innerWidth <= 980 ? bb.getBoundingClientRect().bottom + 8 : 70; if (r.top < top || r.bottom > innerHeight - 70) window.scrollTo({ top: scrollY + r.top - top - 40, behavior: 'smooth' }); }
    Sound.move();
  },
  // put one reading of a move on the board; alts are the other ways the same words can be read here
  show(r) {
    const side = fen => (fen || '').split(' ')[1] === 'b' ? T('Black') : T('White');
    if (r.aside && r.b) {
      this.board.setFen(r.b);
      this.board.setArrows([{ from: r.u.slice(0, 2), to: r.u.slice(2, 4), color: 'rgba(240,150,30,.85)' }]);
      this.prevFen = null; this.curFen = r.b;
    } else {
      this.board.setFen(r.f, { from: r.u.slice(0, 2), to: r.u.slice(2, 4) });
      this.prevFen = r.b || this.curFen; this.curFen = r.f;
    }
    const tag = r.aside ? `<span class="pill warn">${T('mentioned in the text')}</span> ` : '';
    const note = r.db ? ` <span class="pill ok" title="${T('This move was checked against the actual game score')}">${T('checked against the game')}</span>` : '';
    let html = `${tag}<b>${esc(side(r.b || r.f && DescNot.flip(r.f)))} ${esc(r.san)}</b> <span class="muted">(${esc(r.text)} in the book's notation)</span>${note}`;
    if (r.alts && r.alts.length) {
      html += `<div class="small" style="margin-top:6px">${T('The words can also be read as')}: ` +
        r.alts.map((x, i) => `<button class="btn tiny altbtn" data-i="${i}">${esc(side(x.b))} ${esc(x.san)}</button>`).join(' ') +
        ` <span class="muted">${T('The board shows the most likely reading.')}</span></div>`;
    }
    if (r.guess) html += `<div class="small guessnote" style="margin-top:6px">⚠ ${T('Best guess')}: ${r.guess === 'ocr' ? T('the print is unclear here (OCR); this is the legal move closest to what was read.') : r.guess === 'unclear' ? T('the scan was hard to read at this word; the move fits the position, but check it against the page picture.') : r.guess === 'closest' ? T('the text as read is not a legal move here; this is the closest legal move.') : T('the text can be read as more than one move; this is the most likely one.')}</div>`;
    $('#bInfo').innerHTML = html;
    this._lastShown = r; if (this.explainOn) this.explainMove(r);
    $$('#bInfo .altbtn').forEach(btn => btn.addEventListener('click', () => {
      const x = r.alts[+btn.dataset.i], others = [{ u: r.u, san: r.san, b: r.b }, ...r.alts.filter((_, j) => j !== +btn.dataset.i)];
      const c = new Chess(x.b); c.move({ from: x.u.slice(0, 2), to: x.u.slice(2, 4), promotion: x.u[4] || 'q' });
      this.show({ u: x.u, san: x.san, b: x.b, f: c.fen(), text: r.text, aside: true, alts: others });
    }));
  },
  resolve(m) {
    const seen = new Set(), found = [];
    const bases = [this.curFen, this.prevFen].filter(Boolean);
    for (const f of bases) for (const g of [f, DescNot.flip(f)]) {
      const alg = /[a-h][1-8]|O-O|0-0/.test(m.textContent);
      const reads = alg ? (() => { const r = BookImport.match(g, m.textContent.trim()); return r ? [r.mv, ...(r.alts || [])] : []; })() : DescNot.readings(g, m.textContent);
      for (const mv of reads) {
        const key = g.split(' ').slice(0, 2).join(' ') + mv.from + mv.to;
        if (seen.has(key)) continue; seen.add(key);
        found.push({ u: mv.from + mv.to + (mv.promotion || ''), san: mv.san, b: g });
      }
    }
    if (!bases.length || !found.length || found.length > 3) {
      this.board.setArrows([]);
      $('#bInfo').innerHTML = `<span class="pill">${T('not linked')}</span> <b>${esc(m.textContent)}</b> <span class="muted">${!bases.length ? T('Click a diagram or a move near this one first; then this move can be worked out from that position.') : found.length > 3 ? T('This could be several different moves from the position on the board, so it is not shown rather than guessed.') : T('This move does not fit the position on the board. It probably refers to a position the book does not show here.')}</span>`;
      return;
    }
    const x = found[0], c = new Chess(x.b); c.move({ from: x.u.slice(0, 2), to: x.u.slice(2, 4), promotion: x.u[4] || 'q' });
    this.show({ u: x.u, san: x.san, b: x.b, f: c.fen(), text: m.textContent, aside: true, alts: found.slice(1) });
    $('#bInfo').insertAdjacentHTML('beforeend', `<div class="small muted" style="margin-top:4px">${T('Worked out from the position on the board.')}</div>`);
  },
  // what the move does and why, with Stockfish's verdict and the best answer
  async explainMove(r) {
    const el = $('#bWhy'); if (!el || !r || !r.san) return;
    const before = r.b || (r.f && DescNot.flip(r.f)); if (!before) return;
    const tok = (this._expTok = (this._expTok || 0) + 1);
    const f = Explain.facts(before, r.san);
    el.innerHTML = f ? `<p><b>${T('Why')} ${esc(r.san)}?</b> ${esc(f.text)}</p><p class="muted small">${T('Stockfish is checking…')}</p>` : '';
    const d = await Explain.deep(before, r.san, { depth: 12 });
    if (tok !== this._expTok || !$('#bWhy')) return;
    el.innerHTML = Explain.render(d).html;
  },
  setPosition() {
    const fen = prompt(T('Paste a FEN to set up the board (for example a diagram in the book). Moves you click next are read from this position.'), this.board.fen());
    if (!fen) return;
    try { const c = new Chess(fen.trim()); this.board.setFen(c.fen()); this.curFen = c.fen(); this.prevFen = null; $('#bInfo').innerHTML = T('Position set. Tap the moves that follow it in the text.'); } catch (e) { toast(T('That is not a valid FEN.')); }
  },
  stepMove(d) {
    const all = $$('#bText m').filter(m => !m.closest('details:not([open])') && !m.classList.contains('q')); const cur = $('#bText m.on'); let i = cur ? all.indexOf(cur) + d : 0;
    if (all[i]) this.showMove(all[i]);
  },
  async evaluate() {
    const fen = this.board.fen(); $('#bInfo').innerHTML = 'Stockfish is thinking…';
    const r = await Engine.analyse(fen, { depth: 18 }); if (!r) return;
    const sgn = fen.split(' ')[1] === 'w' ? 1 : -1; let san = ''; try { san = new Chess(fen).move(uciToMove(r.best)).san; } catch (e) { }
    $('#bInfo').innerHTML = `Stockfish: <b>${fmtScore(sgn * r.score, r.mate != null ? sgn * r.mate : null)}</b>, best ${esc(san)}`;
    this.board.setArrows([{ ...uciToMove(r.best), color: 'rgba(40,110,220,.75)' }]);
  },
  /* Read aloud: speaks each paragraph, replacing book notation with spoken moves and playing them on the board in sync. */
  readAloud() {
    this.reading = true; const rb = $('#bRead'); if (rb) rb.textContent = '⏸ ' + T('Stop');
    const els = $$('#bText > p, #bText > .bmoves, #bText > .bfig, #bText > h2, #bText > h3');
    const startAt = Math.max(0, els.findIndex(e => e.classList.contains('on') || e.querySelector('.on')));
    const aloud = !!Store.data.settings.bookExplainAloud;
    const next = (i) => {
      if (!this.reading || App.page !== 'books') return;
      if (i >= els.length) { this.stop(); if (this.sec < this.sections.length - 1) { this.sec++; App.go('books'); setTimeout(() => this.readAloud(), 400); } return; }
      const el = els[i];
      this.scrollToText(el);
      if (el.classList.contains('bfig')) { this.showFig(el, el._bl); Voice.speak(T('Look at the diagram.'), this.rate(), () => next(i + 1)); return; }
      // build the spoken text: book notation becomes spoken moves, and each move is played when it is reached
      let text = ''; const marks = [];
      el.childNodes.forEach(n => {
        if (n.nodeName === 'M' && n.getAttribute('s')) {
          marks.push({ at: text.length, el: n });
          let w = ' ' + sanWords(n.getAttribute('s'));
          if (aloud && n.getAttribute('b')) { const f = Explain.facts(n.getAttribute('b'), n.getAttribute('s')); if (f && f.points[0]) w += '. ' + f.points[0].replace(/\.$/, '') + '.'; }
          text += w + ' ';
        } else if (n.nodeName === 'BR') text += '. ';
        else text += n.textContent;
      });
      text = text.replace(/\s+/g, ' ');
      let fired = 0; const timers = [];
      const fire = ci => { while (fired < marks.length && marks[fired].at <= ci + 2) { this.showMove(marks[fired].el, true); fired++; } };
      const perChar = 1000 / (2.6 * this.rate() * 5.6);
      el.classList.add('reading');
      Voice.speak(text, this.rate(), () => { timers.forEach(clearTimeout); el.classList.remove('reading'); fire(1e9); next(i + 1); },
        ci => fire(ci),
        (at, end) => { fire(at - 1); marks.forEach(mk => { if (mk.at >= at && mk.at < end) timers.push(setTimeout(() => this.reading && fire(mk.at), (mk.at - at) * perChar)); }); });
      this._timers = timers;
    };
    next(startAt);
  },
  // keep the line being read visible under the sticky board on phones
  scrollToText(el) {
    const bb = $('.bookboard'); const stickyH = bb && getComputedStyle(bb).position === 'sticky' && innerWidth <= 980 ? bb.getBoundingClientRect().height + 60 : 80;
    const r = el.getBoundingClientRect();
    if (r.top < stickyH || r.top > innerHeight - 120) window.scrollTo({ top: scrollY + r.top - stickyH - 10, behavior: 'smooth' });
  },
  rate() { return Store.data.settings.readRate || 1; },
  stop() { this.reading = false; (this._timers || []).forEach(clearTimeout); Voice.cancel(); const b = $('#bRead'); if (b) b.textContent = '🔊 ' + T('Read aloud'); $$('#bText .reading').forEach(e => e.classList.remove('reading')); }
};
// phones stop speech when the screen locks or the app goes to the background: stop cleanly so Read aloud can restart
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (Books.reading) Books.stop();
  if (window.Lessons && Lessons.playing) { Lessons.playing = false; Voice.cancel(); const b = $('#lPlay'); if (b) b.textContent = '▶ ' + T('Play'); }
});
