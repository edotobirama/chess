/* Translations. English is the source language; other languages live in data/i18n_<lang>.js as window.I18N_<LANG> = { dict: {...}, pieces: {...}, voice: 'hi-IN' }.
   Strings are translated through T() where code builds them, and every rendered screen is also passed through a text-node translator. */
'use strict';
const I18N = {
  lang: 'en', dict: null, pack: null, observer: null,
  languages: [['en', 'English'], ['hi', 'हिन्दी (Hindi)']],
  async use(lang) {
    this.lang = lang;
    if (lang === 'en') { this.dict = null; this.pack = null; this.stopObserver(); return; }
    await Lazy.need([lang]);
    this.pack = window['I18N_' + lang.toUpperCase()] || null;
    this.dict = this.pack ? this.pack.dict : null;
    this.startObserver();
  },
  t(s) {
    if (!this.dict || s == null) return s;
    const k = String(s);
    if (this.dict[k] != null) return this.dict[k];
    const tr = k.trim(); if (this.dict[tr] != null) return k.replace(tr, this.dict[tr]);
    // patterns like "12 items due" → "{n} items due"
    const m = tr.match(/^(.*?)(\d[\d,.]*)(.*)$/);
    if (m) { const key = m[1] + '{n}' + m[3]; if (this.dict[key] != null) return k.replace(tr, this.dict[key].replace('{n}', m[2])); }
    return s;
  },
  translateTree(root) {
    if (!this.dict || !root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 1) {
        if (n.tagName === 'M' || n.classList.contains('notr') || n.closest('.booktext, .mono, .movelist')) continue;
        for (const a of ['placeholder', 'title']) if (n.hasAttribute && n.hasAttribute(a)) { const v = n.getAttribute(a); const t = this.t(v); if (t !== v) n.setAttribute(a, t); }
        continue;
      }
      const p = n.parentElement; if (!p || p.closest('.booktext, .mono, .movelist, script, style, .notr, svg')) continue;
      const v = n.nodeValue; if (!v.trim()) continue;
      const t = this.t(v); if (t !== v) n.nodeValue = t;
    }
  },
  startObserver() {
    if (this.observer) return;
    this.observer = new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) { if (n.nodeType === 1) this.translateTree(n); else if (n.nodeType === 3 && n.parentElement) this.translateTree(n.parentElement); } });
    this.observer.observe(document.body, { childList: true, subtree: true });
    this.translateTree(document.body);
  },
  stopObserver() { if (this.observer) { this.observer.disconnect(); this.observer = null; } },
  voiceLang() { return this.pack && this.pack.voice || 'en'; },
  piece(p) { return this.pack && this.pack.pieces ? this.pack.pieces[p] : null; }
};
function T(s) { return I18N.t(s); }
window.I18N = I18N;
