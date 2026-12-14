/* Add your own book: PDF (text or scanned), EPUB, TXT, HTML, PGN, or photos/scans of pages.
   Scanned pages are read with OCR (Tesseract, offline). Every move in the text is matched against the position
   on the board; a move that the text does not show clearly is replaced by the most likely legal move and marked
   as a GUESS, so you always know what was read and what was inferred. Books are kept in this browser (IndexedDB). */
'use strict';
const BookImport = {
  /* ---------- libraries, loaded only when needed ---------- */
  _libs: {},
  script(src) { return this._libs[src] ||= new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.append(s); }); },
  async pdfjs() {
    if (this._pdf) return this._pdf;
    const m = await import(new URL('lib/pdfjs/pdf.min.mjs', location.href).href);
    m.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs/pdf.worker.min.mjs', location.href).href;
    return this._pdf = m;
  },
  async ocrWorker(progress) {
    if (this._ocr) return this._ocr;
    await this.script('lib/tesseract/tesseract.min.js');
    const base = new URL('lib/tesseract/', location.href).href;
    this._ocr = await Tesseract.createWorker('eng', 1, {
      workerPath: base + 'worker.min.js', corePath: base + 'core', langPath: base + 'lang', gzip: true,
      logger: m => progress && m.status && progress(m.status + (m.progress ? ' ' + Math.round(m.progress * 100) + '%' : ''))
    });
    return this._ocr;
  },
  /* ---------- reading files into raw pages of text ---------- */
  async read(files, progress) {
    files = [...files]; const pages = []; let title = '';
    const imgs = files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|bmp|gif|tiff?)$/i.test(f.name));
    for (const f of files.filter(f => !imgs.includes(f))) {
      title = title || f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') pages.push(...await this.readPdf(f, progress));
      else if (/\.epub$/i.test(f.name)) { const r = await this.readEpub(f, progress); if (r.title) title = r.title; pages.push(...r.pages); }
      else if (/\.html?$/i.test(f.name)) pages.push({ n: pages.length + 1, blocks: this.htmlBlocks(new DOMParser().parseFromString(await f.text(), 'text/html').body) });
      else pages.push({ n: pages.length + 1, text: await f.text() });
    }
    if (imgs.length) {
      title = title || imgs[0].name.replace(/\.[^.]+$/, '').replace(/[_-]+\d*$/, '').replace(/[_-]+/g, ' ');
      imgs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      for (let i = 0; i < imgs.length; i++) {
        progress(`${T('Reading page')} ${i + 1} / ${imgs.length} (OCR)`);
        const bmp = await createImageBitmap(imgs[i]);
        const cv = document.createElement('canvas'); const sc = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
        cv.width = bmp.width * sc; cv.height = bmp.height * sc; cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
        pages.push(await this.ocrPage(cv, pages.length + 1, progress));
      }
    }
    return { title: title || T('My book'), pages };
  },
  async readPdf(file, progress) {
    const pdfjs = await this.pdfjs();
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      progress(`${T('Reading page')} ${p} / ${doc.numPages}`);
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      // rebuild lines from the text items; a bigger vertical gap than usual starts a new paragraph
      const lines = []; let cur = null;
      for (const it of tc.items) {
        if (!it.transform) continue;
        const y = it.transform[5], hgt = Math.abs(it.transform[3]) || it.height || 10;
        if (!cur || Math.abs(y - cur.y) > hgt * 0.5) { cur = { y, h: hgt, t: '' }; lines.push(cur); }
        cur.t += it.str;
      }
      let text = '';
      lines.forEach((l, i) => { if (i) { const gap = Math.abs(lines[i - 1].y - l.y); text += gap > Math.max(l.h, lines[i - 1].h) * 1.75 ? '\n\n' : '\n'; } text += l.t; });
      const letters = (text.match(/[A-Za-z]/g) || []).length;
      // little or no real text on the page: it is a scan, so read the picture
      if (letters < 60 || /[�]{3,}/.test(text)) {
        const vp = page.getViewport({ scale: 2.2 });
        const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        progress(`${T('Page')} ${p} / ${doc.numPages}: ${T('scanned, reading with OCR')}`);
        out.push(await this.ocrPage(cv, p, progress));
      } else out.push({ n: p, text, pdf: true, img: null });
      page.cleanup();
    }
    return out;
  },
  async pageThumb(page) {
    const vp = page.getViewport({ scale: 1.1 }); const cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; return cv.toDataURL('image/jpeg', 0.6);
  },
  async ocrPage(canvas, n, progress) {
    const w = await this.ocrWorker(progress);
    const { data } = await w.recognize(canvas, {}, { blocks: true });
    // keep word confidences so that unclear moves can be flagged
    const words = []; const lines = [];
    for (const b of (data.blocks || [])) for (const par of (b.paragraphs || [])) {
      for (const ln of (par.lines || [])) { lines.push(ln.words.map(w => w.text).join(' ')); for (const wd of ln.words) words.push([wd.text, wd.confidence]); }
      lines.push('');
    }
    const small = document.createElement('canvas'); const sc = Math.min(1, 900 / canvas.width); small.width = canvas.width * sc; small.height = canvas.height * sc;
    small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
    return { n, text: lines.length ? lines.join('\n') : data.text, ocr: true, conf: data.confidence, words, img: small.toDataURL('image/jpeg', 0.6) };
  },
  async readEpub(file, progress) {
    await this.script('lib/jszip.min.js');
    const zip = await JSZip.loadAsync(file);
    const cont = await zip.file('META-INF/container.xml').async('text');
    const opfPath = cont.match(/full-path="([^"]+)"/)[1]; const dir = opfPath.replace(/[^/]*$/, '');
    const opf = new DOMParser().parseFromString(await zip.file(opfPath).async('text'), 'application/xml');
    const title = (opf.querySelector('title') || {}).textContent || '';
    const items = {}; opf.querySelectorAll('manifest item').forEach(i => items[i.getAttribute('id')] = i.getAttribute('href'));
    const pages = []; const spine = [...opf.querySelectorAll('spine itemref')];
    for (let k = 0; k < spine.length; k++) {
      progress(`${T('Reading chapter')} ${k + 1} / ${spine.length}`);
      const href = items[spine[k].getAttribute('idref')]; if (!href) continue;
      const path = (dir + href).replace(/[^/]+\/\.\.\//g, '');
      const f = zip.file(decodeURIComponent(path)); if (!f) continue;
      const doc = new DOMParser().parseFromString(await f.async('text'), 'application/xhtml+xml');
      // diagrams inside the epub stay as pictures
      for (const im of doc.querySelectorAll('img, image')) {
        const src = im.getAttribute('src') || im.getAttribute('xlink:href') || im.getAttribute('href'); if (!src) continue;
        const ip = (path.replace(/[^/]*$/, '') + src).replace(/[^/]+\/\.\.\//g, ''); const imf = zip.file(decodeURIComponent(ip));
        if (imf) { const b64 = await imf.async('base64'); im.setAttribute('data-src', `data:image/${/png$/i.test(ip) ? 'png' : /svg$/i.test(ip) ? 'svg+xml' : 'jpeg'};base64,${b64}`); }
      }
      pages.push({ n: k + 1, blocks: this.htmlBlocks(doc.body || doc.documentElement) });
    }
    return { title, pages };
  },
  htmlBlocks(root) {
    const out = [];
    const walk = el => {
      for (const n of el.children || []) {
        const tag = n.tagName.toLowerCase();
        if (/^h[1-6]$/.test(tag)) out.push({ t: 'h', text: n.textContent.trim() });
        else if (tag === 'img' || tag === 'image' || tag === 'svg' && n.querySelector('image')) { const s = n.getAttribute('data-src') || (n.querySelector && n.querySelector('image') && n.querySelector('image').getAttribute('data-src')); if (s) out.push({ t: 'img', src: s }); }
        else if (['p', 'li', 'pre', 'blockquote', 'td', 'dd', 'dt'].includes(tag) && !n.querySelector('p, div, h1, h2, h3, h4')) { const im = n.querySelector('img[data-src]'); if (im) out.push({ t: 'img', src: im.getAttribute('data-src') }); const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push({ t: 'p', text: t }); }
        else if (n.children && n.children.length) walk(n);
        else { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push({ t: 'p', text: t }); }
      }
    };
    walk(root); return out;
  },
  /* ---------- pages -> paragraphs and headings ---------- */
  paragraphs(page) {
    if (page.blocks) return page.blocks;
    const out = []; let buf = [];
    const flush = () => { const t = buf.join(' ').replace(/\s+/g, ' ').replace(/(\w)- (\w)/g, '$1$2').trim(); if (t) out.push({ t: 'p', text: t }); buf = []; };
    let tags = {};
    for (const raw of page.text.split('\n')) {
      const l = raw.trim().replace(/[{}]/g, ' ');
      const tag = raw.trim().match(/^\[(\w+)\s+"(.*)"\]$/);
      if (tag) { tags[tag[1]] = tag[2]; if (tag[1] === 'Event' || tag[1] === 'White') { flush(); } continue; }
      if (Object.keys(tags).length) { if (tags.White || tags.Event) out.push({ t: 'h', text: [tags.White && tags.Black ? tags.White + ' – ' + tags.Black : '', tags.Event, tags.Date && tags.Date.slice(0, 4)].filter(x => x && !/^\?/.test(x)).join(', ') || 'Game' }); tags = {}; }
      if (!l) { flush(); continue; }
      if (/^\d{1,4}$/.test(l)) continue; // page numbers
      const head = l.length < 70 && (/^(chapter|part|game|lesson|section|book)\b/i.test(l) || (l === l.toUpperCase() && /[A-Z]{4}/.test(l) && !/\d\./.test(l)));
      if (head) { flush(); out.push({ t: 'h', text: l }); continue; }
      buf.push(l);
      if (/[.!?:]$/.test(l) && l.length < 38 && !page.pdf) flush();
    }
    flush(); return out;
  },
  /* ---------- the chess reader: finds every move and ties it to a position ---------- */
  MOVE_RE: /(\d{1,3})(?![-\d])\s*(\.\s*\.\s*\.|\.{1,3}|…|,)?\s*|(\.\.\.|…)(?=\s*[KQRBNOa-h♔-♞])|[O0o]-[O0o](?:-[O0o])?[+#]?|[KQRBN♔♕♖♗♘♚♛♜♝♞][a-h]?[1-8]?[x×:]?[a-h][1-8][+#]?|[KQRBN][a-h]?[x×:]?[a-h][1-8lIiOoSsZzG|](?![a-z])[+#]?|[a-h][x×:][a-h][1-8](?:=?[QRBN])?[+#]?|[a-h][1-8](?:=?[QRBN])?[+#]?(?![a-z])|[()]/g,
  FIG: { '♔': 'K', '♕': 'Q', '♖': 'R', '♗': 'B', '♘': 'N', '♚': 'K', '♛': 'Q', '♜': 'R', '♝': 'B', '♞': 'N' },
  // characters OCR often confuses in chess notation
  CONF: { 'l': '1', 'I': '1', 'i': '1', '|': '1', 'o': '0', 'O': '0', 'S': '5', 's': '5', 'Z': '2', 'z': '2', 'G': '6', 'b': '6', 'q': 'g', '9': 'g', 'c': 'e', 'e': 'c', 'h': 'b', 'B': '8', '8': 'B', 'H': 'N', 'M': 'N', 'k': 'K', 'n': 'N', 'r': 'R', 't': 'f', 'f': 't' },
  norm(tok) { return tok.replace(/[♔♕♖♗♘♚♛♜♝♞]/g, c => this.FIG[c]).replace(/[×:]/g, 'x').replace(/^[O0o]-[O0o](-[O0o])?/, m => m.replace(/[0o]/g, 'O')).replace(/[!?]+$/, ''); },
  lev(a, b) { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; },
  // returns {mv, guess:bool, alts:[moves]} or null
  SAN_OK: /^(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h](?:x[a-h])?[1-8](?:=?[QRBN])?|O-O(?:-O)?)[+#]?$/,
  match(fen, tok, fuzzy = true) {
    const c = new Chess(fen); const legal = c.moves({ verbose: true });
    const t = this.norm(tok);
    const strip = s => s.replace(/[+#x=]/g, '');
    let ex = legal.filter(m => strip(m.san) === strip(t) || (m.san.startsWith('O-O') && strip(m.san) === strip(t)));
    if (!ex.length) { // "Nbd2" written "Nd2", "exd5" written "ed5", pawn captures without x
      ex = legal.filter(m => { const s = strip(m.san), q = strip(t); return (m.piece !== 'p' && s.length === 4 && s[0] + s.slice(2) === q) || (m.piece === 'p' && m.captured && (q === m.from[0] + m.to || q === m.from[0] + m.to[0])); });
    }
    if (ex.length === 1) return { mv: ex[0], guess: false, alts: [] };
    if (ex.length > 1) return { mv: ex[0], guess: true, alts: ex.slice(1), why: 'ambiguous' };
    // a well-formed move that is simply not legal here belongs to another position: do not guess
    if (!fuzzy && this.SAN_OK.test(t)) return null;
    // OCR repair: try the most likely confusions one character at a time
    const cands = new Map();
    for (let i = 0; i < tok.length; i++) { const r = this.CONF[tok[i]]; if (r) { const v = tok.slice(0, i) + r + tok.slice(i + 1); for (const m of legal) if (strip(m.san) === strip(this.norm(v))) cands.set(m.san, m); } }
    if (cands.size === 1) return { mv: [...cands.values()][0], guess: true, alts: [], why: 'ocr' };
    // closest legal move by spelling, preferring the same destination square
    const dest = (t.match(/[a-h][1-8]/g) || []).pop();
    const scored = legal.map(m => ({ m, d: this.lev(strip(m.san), strip(t)) - (dest && m.to === dest ? 0.5 : 0) })).sort((a, b) => a.d - b.d);
    if (scored.length && scored[0].d <= 1.5) return { mv: scored[0].m, guess: true, alts: scored.slice(1, 3).filter(x => x.d <= 2).map(x => x.m), why: 'closest' };
    return null;
  },
  /* Turn paragraphs into book blocks with clickable moves. Keeps the main line of the current game and allows
     variations by move number or in brackets. */
  parse(paras, opts = {}) {
    const blocks = []; let game = null; let stats = { moves: 0, guesses: 0, unlinked: 0, games: 0 };
    const newGame = (fen) => { game = { start: fen || new Chess().fen(), main: [fen || new Chess().fen()], cur: null, stack: [] }; stats.games++; };
    const plyOf = (n, black) => 2 * (n - 1) + (black ? 1 : 0);
    const startPly = g => { const f = g.start.split(' '); return 2 * (+f[5] - 1) + (f[1] === 'b' ? 1 : 0); };
    const mk = (r, before, cls, aside) => {
      const c = new Chess(before); const m = c.move(r.mv); stats.moves++; if (r.guess) stats.guesses++;
      const attrs = [`s="${esc(m.san)}"`, `u="${m.from}${m.to}${m.promotion || ''}"`, `f="${esc(c.fen())}"`, `b="${esc(before)}"`];
      if (aside) attrs.push('k="i"');
      if (r.guess) attrs.push(`g="${r.why || 'guess'}"`);
      if (r.alts && r.alts.length) attrs.push(`a="${esc(r.alts.map(a => `${a.from}${a.to}${a.promotion || ''},${a.san},${before}`).join('|'))}"`);
      return { html: `<m ${attrs.join(' ')}>`, fen: c.fen() };
    };
    for (const p of paras) {
      if (p.t === 'h') {
        if (/^(game|partie|\d+\.\s)/i.test(p.text) || /\bvs?\.?\b|–| - /.test(p.text)) game = null; // a new game title
        const prev = blocks[blocks.length - 1];
        if (prev && prev.t === 'img' && prev.note === 'page') { blocks.splice(blocks.length - 1, 0, { t: 'h', x: esc(p.text) }); continue; } // keep the page picture inside its chapter
        blocks.push({ t: 'h', x: esc(p.text) }); continue;
      }
      if (p.t === 'img') { blocks.push({ t: 'img', src: p.src, note: 'book' }); continue; }
      if (p.t === 'page') { blocks.push({ t: 'img', src: p.img, note: 'page', page: p.n, conf: p.conf }); continue; }
      if (p.t === 'fig') { blocks.push(p); newGame(p.fen); continue; }
      const text = p.text;
      // a FEN in the text sets up the board
      const fenM = text.match(/([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s+[wb]\s+(?:[KQkq]{1,4}|-)\s+(?:[a-h][36]|-)(?:\s+\d+\s+\d+)?/);
      if (fenM) { try { const fen = new Chess(fenM[0].split(' ').length < 6 ? fenM[0] + ' 0 1' : fenM[0]).fen(); blocks.push({ t: 'fig', fen, src: 'described' }); newGame(fen); } catch (e) { } }
      let html = '', last = 0, moveCount = 0, num = null, black = false, depth = 0, dots = false, lastEnd = -10;
      const re = new RegExp(this.MOVE_RE.source + '|' + DescNot.RE.source, 'g'); let m;
      const lowConf = new Set((p.words || []).filter(w => w[1] < 70).map(w => w[0]));
      while ((m = re.exec(text))) {
        const tok = m[0];
        if (m[3]) { dots = true; continue; }
        if (m[1]) { num = +m[1]; black = !!m[2] && /\.\s*\.|…|\.\.\./.test(m[2]); if (!m[2] && !/^\s*[KQRBNO0a-h♔-♞]/.test(text.slice(re.lastIndex))) num = null; continue; }
        if (!tok.trim()) continue;
        if (tok === '(') { if (game) { game.stack.push(game.cur); game.altNext = true; } depth++; continue; }
        if (tok === ')') { if (game && game.stack.length) game.cur = game.stack.pop(); depth = Math.max(0, depth - 1); continue; }
        // is this really a move? A lone square like "b7" in prose counts only right after a number or another move
        let before = null, aside = false;
        const bare = /^[a-h][1-8][+#]?$/.test(tok);
        if (bare && num == null && m.index - lastEnd > 4) { dots = false; continue; }
        if (num === 1 && !black && depth === 0 && game && game.main.length > 2) newGame();
        if (!game && num == null) { continue; }
        if (!game) newGame();
        if (num != null) {
          const p0 = plyOf(num, black) - startPly(game);
          if (game.cur && p0 === game.cur.ply) { before = game.cur.fen; aside = true; }
          else if (p0 === game.main.length - 1) { game.cur = null; before = game.main[p0]; }
          else if (p0 >= 0 && p0 < game.main.length - 1) { game.cur = { fen: game.main[p0], ply: p0 }; before = game.cur.fen; aside = true; }
          else { before = null; }
        } else if (game.altNext && game.cur == null && game.main.length > 1) {
          const p0 = game.main.length - 2; game.cur = { fen: game.main[p0], ply: p0 }; before = game.cur.fen; aside = true;
        } else if (game.cur) { before = game.cur.fen; aside = true; }
        else before = game.main[game.main.length - 1];
        game.altNext = false;
        num = null;
        // "...c5" with no number: only if it is Black's turn in the current line
        if (dots && before && before.split(' ')[1] !== 'b') before = null;
        dots = false;
        if (!before) { stats.unlinked++; html += esc(text.slice(last, m.index)) + `<m class="q">${esc(tok)}</m>`; last = re.lastIndex; continue; }
        let r = null;
        if (!/[a-h][1-8]/.test(this.norm(tok)) && !/^O-O/.test(this.norm(tok)) && /-|Kt|Castles|P|x/.test(tok)) { const rd = DescNot.readings(before, tok); if (rd.length) r = { mv: rd[0], guess: rd.length > 1, alts: rd.slice(1), why: rd.length > 1 ? 'ambiguous' : '' }; }
        else r = this.match(before, tok, !!p.ocr || !this.SAN_OK.test(this.norm(tok)));
        if (r && lowConf.has(tok) && !r.guess) { r.guess = true; r.why = 'unclear'; }
        if (!r) {
          // a bare square or move that does not fit is probably ordinary text
          if (/^[a-h][1-8]$/.test(tok)) continue;
          stats.unlinked++; html += esc(text.slice(last, m.index)) + `<m class="q">${esc(tok)}</m>`; last = re.lastIndex; continue;
        }
        const out = mk(r, before, '', aside || depth > 0);
        html += esc(text.slice(last, m.index)) + out.html + esc(tok) + '</m>'; last = re.lastIndex; moveCount++; lastEnd = re.lastIndex;
        if (aside || game.cur) { game.cur = { fen: out.fen, ply: (game.cur ? game.cur.ply : game.main.length - 1) + 1 }; }
        else game.main.push(out.fen);
      }
      html += esc(text.slice(last));
      if (game) { game.cur = null; game.stack = []; }
      const moveHeavy = moveCount >= 6 && moveCount * 6 > text.replace(/\s/g, '').length * 0.5;
      blocks.push({ t: moveHeavy ? 'moves' : 'p', x: html, src: p.ocr ? 'ocr' : undefined });
    }
    return { blocks, stats };
  },
  /* ---------- whole pipeline ---------- */
  async importFiles(files, opts = {}) {
    const progress = opts.progress || (() => { });
    this.keepImages = opts.keepImages !== false;
    const raw = await this.read(files, progress);
    progress(T('Finding the moves…'));
    const paras = [];
    for (const pg of raw.pages) {
      if (pg.ocr && pg.img) paras.push({ t: 'page', n: pg.n, img: pg.img, conf: pg.conf });
      for (const p of this.paragraphs(pg)) { if (pg.ocr) { p.ocr = true; p.words = pg.words; } paras.push(p); }
    }
    const res = this.parse(paras); const blocks = res.blocks;
    const id = 'u' + Date.now().toString(36);
    const book = { id, title: opts.title || raw.title, author: opts.author || T('Added by you'), year: new Date().getFullYear(), user: true, scan: raw.pages.some(p => p.ocr), stats: res.stats, blocks, added: Date.now() };
    await this.save(book);
    return book;
  },
  async save(book) {
    const meta = { id: book.id, title: book.title, author: book.author, year: book.year, user: true, scan: book.scan, stats: book.stats, added: book.added };
    const S = Store.data.books || (Store.data.books = {}); S.mine = (S.mine || []).filter(b => b.id !== book.id).concat(meta); Store.save();
    if (!(await IDB.set('book:' + book.id, book.blocks))) localStorage.setItem('chessAscent.book:' + book.id, JSON.stringify(book.blocks));
  },
  async load(id) { const b = await IDB.get('book:' + id); if (b) return b; const s = localStorage.getItem('chessAscent.book:' + id); return s ? JSON.parse(s) : null; },
  async remove(id) { const S = Store.data.books; S.mine = (S.mine || []).filter(b => b.id !== id); Store.save(); await IDB.set('book:' + id, null); localStorage.removeItem('chessAscent.book:' + id); },
  /* ---------- the "add a book" card ---------- */
  card() {
    const status = h('div', { class: 'small', id: 'biStatus' });
    const input = h('input', { type: 'file', multiple: true, accept: '.pdf,.epub,.txt,.pgn,.html,.htm,image/*', style: 'display:none', onchange: async e => {
      const files = e.target.files; if (!files.length) return;
      const btn = $('#biBtn'); btn.disabled = true;
      try {
        const book = await this.importFiles(files, { progress: t => status.textContent = t, keepImages: $('#biImgs') ? $('#biImgs').checked : true });
        const s = book.stats;
        status.innerHTML = `✓ <b>${esc(book.title)}</b>: ${s.moves} ${T('moves found')}${s.guesses ? `, <span class="warn">${s.guesses} ${T('of them guessed (marked in orange)')}</span>` : ''}${s.unlinked ? `, ${s.unlinked} ${T('not linked (they need a position on the board first)')}` : ''}.`;
        Books.refreshList(); setTimeout(() => Books.open(book.id, 0), 900);
      } catch (er) { console.error(er); status.innerHTML = `<span class="bad">${T('Could not read this file')}: ${esc(er.message || String(er))}</span>`; }
      btn.disabled = false; e.target.value = '';
    } });
    return h('div', { class: 'card addbook' },
      h('h3', {}, '➕ ' + T('Add your own book')),
      h('p', { class: 'small' }, T('PDF, EPUB, TXT, HTML or PGN, or photos and scans of the pages. Every move in the text becomes clickable, is played on the board and explained. Scanned pages are read with OCR on your device; where the print is unclear, the app makes its best guess and marks it as a guess.')),
      h('div', { class: 'row gap wrap', style: 'align-items:center' },
        h('button', { class: 'btn primary', id: 'biBtn', onclick: () => { if (Premium.gate('books')) input.click(); } }, T('Choose files') + Premium.lock('books')), input,
        h('label', { class: 'chk', style: 'margin:0' }, h('input', { type: 'checkbox', id: 'biImgs', checked: true }), ' ' + T('Keep page pictures (to see diagrams)'))),
      status,
      h('p', { class: 'small muted' }, T('Tips: for photos, shoot each page flat and in good light, and pick all pages at once in order. Books that start from a diagram: click the diagram\'s first move and set up the position with "Set position". The book stays on this device only.')));
  }
};
window.BookImport = BookImport;
