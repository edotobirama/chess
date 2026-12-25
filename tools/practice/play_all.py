"""Builds every lesson that is not an opening course at all seven depths in the real app and plays its steps on a board:
every move must be legal, every question must have its answer among the accepted moves, no empty steps, no leftovers."""
import sys, json, time
from playwright.sync_api import sync_playwright
JS = r"""
async () => {
  await new Promise(r => Lessons.ready(r)); if (!window.OPENINGS_COURSES && Lazy.files.courses) { try { await Lazy.need(['courses']); } catch (e) {} }
  const out = { lessons: 0, builds: 0, steps: 0, asks: 0, bad: [], byUnit: {}, len: {} };
  const list = Curriculum.all().filter(l => l.unit !== 'openings');
  let extra = []; try { extra = Openings.courses().map(c => ({ key: 'o-' + c.id, unit: 'o', title: c.name, build: lv => LessonLib.openingTactics(c, lv) })); } catch (e) { out.bad.push('no courses ' + e); }
  for (const l of [...list, ...extra]) {
    out.lessons++; out.byUnit[l.unit] = (out.byUnit[l.unit] || 0) + 1; const sig = new Set();
    for (let n = 1; n <= 7; n++) {
      let L; try { L = l.build(n); } catch (e) { out.bad.push(l.key + ' d' + n + ' build: ' + e.message); continue; }
      out.builds++; let c = null, k = 0; if (!L.practiceAt && l.unit !== 'work') out.bad.push(l.key + ' d' + n + ' has no practice');
      if (!L.depth && l.unit !== 'work') out.bad.push(l.key + ' d' + n + ' has no depth'); sig.add(JSON.stringify(L.steps.map(s => [s.san, s.say, s.fen])));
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
    if (sig.size < 5 && l.unit !== 'work') out.bad.push(l.key + ': only ' + sig.size + ' different depths');
  }
  for (const u in out.len) { const a = out.len[u].sort((x, y) => x - y); out.len[u] = [a[0], a[a.length >> 1], a[a.length - 1]]; }
  return out;
}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox']); pg = b.new_page(viewport={'width': 390, 'height': 800}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.route('**/data/cloud-config.js', lambda r: r.fulfill(body='window.CLOUD_CONFIG={};', content_type='text/javascript'))
    pg.goto('http://localhost:8811/index.html'); pg.wait_for_function('typeof Curriculum !== "undefined" && typeof Lessons !== "undefined"'); time.sleep(2)
    r = pg.evaluate(JS); bad = r.pop('bad'); print(json.dumps(r)); print(len(bad), 'problems'); print('\n'.join(bad[: int(sys.argv[1]) if len(sys.argv) > 1 else 60])); print('page errors', errs[:5]); b.close()
