"""Builds every lesson of the given opening courses (all without arguments) at all seven depths in the real app and plays its steps on a board:
every move must be legal, every question must have its answer among the accepted moves, no empty steps, no leftovers."""
import sys, os, json, time
from playwright.sync_api import sync_playwright
JS = r"""
async ([IDS, KEYS, LV]) => {
  await new Promise(r => Lessons.ready(r)); if (!window.OPENINGS_COURSES && Lazy.files.courses) { try { await Lazy.need(['courses']); } catch (e) {} }
  const out = { lessons: 0, builds: 0, steps: 0, asks: 0, bad: [], byUnit: {}, len: {} };
  await Lazy.need(['courses']); const ids = IDS.length ? IDS : Openings.courses().map(c => c.id); await Openings.need(ids);
  if (!KEYS) return ids.flatMap(i => Openings.courseById(i) ? Openings.courseById(i).lines.map(l => 'rep-' + l.id) : ['no course ' + i]);
  const want = new Set(KEYS);
  for (const l of Curriculum.lessonsOf('openings').filter(l => want.has(l.key)).map(l => Object.assign(l, { unit: Openings.lineById(l.key.slice(4)).course }))) {
    out.lessons++; out.byUnit[l.unit] = (out.byUnit[l.unit] || 0) + 1; 
    for (const n of LV) {
      let L; try { L = l.build(n); } catch (e) { out.bad.push(l.key + ' d' + n + ' build: ' + e.message); continue; }
      out.builds++; let c = null, k = 0; if (!L.practiceAt) out.bad.push(l.key + ' d' + n + ' has no questions'); if (L.steps.filter(s => s.say && !s.ask).length < 4) out.bad.push(l.key + ' d' + n + ' has almost no text');
      if (!L.depth) out.bad.push(l.key + ' d' + n + ' has no depth');
      for (const s of L.steps) {
        out.steps++; k++;
        try {
          if (s.fen) c = new Chess(s.fen); if (!c) throw Error('no position');
          if (s.ask) { out.asks++; const t = (s.accept || [s.san]).map(x => new Chess(c.fen()).move(x)); if (t.some(x => !x)) throw Error('accept'); }
          if (s.san) { if (!c.move(s.san)) throw Error('illegal'); }
          if (!s.say && !s.san && !s.fen && !s.practice) throw Error('empty step');
          if (/undefined|null|NaN|\{|\}/.test(s.say || '') || /undefined|\{|\}/.test(s.then || '')) throw Error('text: ' + s.say);
          for (const a of s.arrows || []) if (!/^[a-h][1-8]$/.test(a.from) || !/^[a-h][1-8]$/.test(a.to)) throw Error('arrow');
        } catch (e) { out.bad.push(`${l.key} d${n} step ${k} ${s.san || ''}: ${e.message}`); }
      }
      const u = out.len[l.unit] = out.len[l.unit] || []; u.push(L.steps.length);
    }
  }
  for (const u in out.len) { const a = out.len[u].sort((x, y) => x - y); out.len[u] = [a[0], a[a.length >> 1], a[a.length - 1]]; }
  return out;
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(viewport={'width': 390, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.route('**/data/cloud-config.js', lambda r: r.fulfill(body='window.CLOUD_CONFIG={};', content_type='text/javascript'))
    pg.goto('http://localhost:8811/index.html'); pg.wait_for_function('typeof Curriculum !== "undefined" && typeof Lessons !== "undefined"'); time.sleep(2)
    LV = [int(x) for x in os.environ.get('LEVELS', '1,2,3,4,5,6,7').split(',')]; keys = pg.evaluate(JS, [sys.argv[1:], None, LV]); tot = [0, 0, 0, 0]; bad = []
    for i in range(0, len(keys), 12):
        r = pg.evaluate(JS, [sys.argv[1:], keys[i:i + 12], LV]); bad += r['bad']; tot = [x + r[k] for x, k in zip(tot, ('lessons', 'builds', 'steps', 'asks'))]
        if i // 12 % 10 == 9: print(i + 12, 'of', len(keys), len(bad), 'problems', flush=True)
    print('lessons %d builds %d steps %d questions %d' % tuple(tot), 'of', len(keys)); print(len(bad), 'problems'); print('\n'.join(bad[:40])); print('page errors', errs[:5]); b.close()
