import asyncio, json, sys
import os
PREFIX = sys.argv[1] if len(sys.argv) > 1 else "rep-italian"  # the lessons to dump, e.g. rep-ruy
from playwright.async_api import async_playwright
JS = r"""async () => {
  await Lazy.need(['courses','structures']); await Openings.need(Openings.courses().map(c=>c.id));
  const all = Curriculum.all().filter(l => (l.key === "__PREFIX__" || l.key.startsWith("__PREFIX__-"))); const out = [];
  const TOK = /(?:\d{1,3}\.(?:\s*\.\.)?|\.\.\.|…)?(?<![\w\-/])(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:-[a-h][1-8])*(?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?)(?![\w])/g;
  const PN = { k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: '' };
  for (const l of all) {
    for (const LV of [1,2,3,4,5,6,7]) { let L; try { L = l.build(LV); } catch (e) { continue; } if (!L || !L.steps) continue;
    let c = null; const hist = [];
    for (let j = 0; j < L.steps.length; j++) { const s = L.steps[j];
      if (s.fen) { c = new Chess(s.fen); hist.push(c.fen()); } else if (!c) { c = new Chess(); hist.push(c.fen()); }
      const before = c.fen(); if (s.san) { try { c.move(s.san); hist.push(c.fen()); } catch (e) { break; } } const after = c.fen();
      const text = s.ask ? s.then : s.say; if (!text) continue;
      const intro0 = s.intro || (j === 0 && s.fen && s.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'));
      const intro = intro0;
      const bases = [after, before], skip = s.san ? { fen: before, san: s.san } : null;
      let N = { marks: [] };
      if (!(intro && !/\b1\.\s*[a-hKQRBNO]/.test(text))) N = LessonMoves.parse(text, bases, { plans: !s.ask || true, skip, history: hist, me: L.orientation });
      const marks = N.marks.filter(m => !m.square);
      const hasMoves = TOK.test(text) || /\b(knight|bishop|rook|queen|king|pawn)\b.{0,30}\b(to|for)\s+[a-h][1-8]\b|castl|\b[a-h][1-8]\b/i.test(text); TOK.lastIndex = 0;
      if (!marks.length && !hasMoves) continue;
      const shown = marks.map(m => {
        if (m.threat) return 'X' + m.from + m.to;
        const b = new Chess(m.fen); const p = b.get(m.from); const pc = p ? (p.color === 'b' ? '…' : '') + (PN[p.type] || '') : '?';
        return (m.branch ? '| ' : '') + (m.plan ? '~' : '') + pc + m.from + '-' + m.to;
      }).join(' ');
      out.push({ inp: { text, bases, skip, hist: hist.slice(), me: L.orientation, intro: !!intro }, k: l.key + '@' + LV, j, mv: s.san ? (s.ask ? 'ASK ' : '') + s.san : '', turn: after.split(' ')[1], t: text.replace(/\s+/g, ' '), s: shown });
    }
  }
  }
  return out;
}"""
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg = await b.new_page()
    await pg.route('**/data/cloud-config.js', lambda r: r.fulfill(body='window.CLOUD_CONFIG={};', content_type='text/javascript'))
    await pg.goto('http://localhost:8811/?p=7'); await pg.wait_for_timeout(2500)
    if PREFIX.startswith('@'):   # @file: exactly the lesson keys listed in the file (one per line)
      keys = [x.strip() for x in open(PREFIX[1:]) if x.strip()]
      js = JS.replace('(l.key === "__PREFIX__" || l.key.startsWith("__PREFIX__-"))', json.dumps(keys) + '.includes(l.key)')
    else: js = JS.replace("__PREFIX__", PREFIX)
    r = await pg.evaluate(js.replace("[1,2,3,4,5,6,7]", "[" + os.environ.get("LEVELS", "1,2,3,4,5,6,7") + "]"))
    json.dump(r, open('/tmp/rv/inputs_it.json','w'), ensure_ascii=False)
    lines = []
    for x in r:
      lines.append(f"{x['k']}#{x['j']} [{x['turn']}{' after ' + x['mv'] if x['mv'] else ''}] {x['t']}\n    => {x['s'] or '(nothing shown)'}")
    open('/tmp/rv/base_it.txt','w').write('\n'.join(lines))
    print(len(r), 'texts;', sum(1 for x in r if x['s']), 'with a picture;', sum(1 for x in r if not x['s']), 'nothing shown')
    await b.close()
asyncio.run(main())
