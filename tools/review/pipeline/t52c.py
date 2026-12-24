import asyncio, json, sys
# play every lesson of the given prefixes at every level, in chunks of lessons on a fresh page each
import os
PFX = sys.argv[1:]; CH = 10; LEVELS = os.environ.get('LEVELS', '1,2,3,4,5,6,7')
EXACT = bool(PFX and PFX[0].startswith('@'))
if EXACT: PFX = [x.strip() for x in open(PFX[0][1:]) if x.strip()]   # @file: exact lesson keys
PLAY = """async ([keys])=>{
  const out=[];
  for (const e of Curriculum.all().filter(l=>keys.includes(l.key))) for (const lv of [1,2,3,4,5,6,7]) {
    Lessons.play(e); await new Promise(r=>setTimeout(r,60)); Lessons.playing=false; Voice.cancel();
    Lessons.open(e.build(lv)); Lessons.lesson.key=e.key; App.go('lessons',{view:'player'}); await new Promise(r=>setTimeout(r,120));
    Lessons.playing=false; Voice.cancel();
    const L=Lessons.lesson; let asks=0, wrong=[], guard=0; Lessons.i=0;
    while(Lessons.i < L.steps.length && guard++<600){ Lessons.step(false); Voice.cancel(); if(Lessons.waiting){ const s=Lessons.waiting; asks++; if(!Lessons.answer(s.san)) wrong.push(s.san); Voice.cancel(); } }
    out.push([e.key, lv, L.depth, L.steps.length, asks, wrong.length, (window._perr||0)]);
  }
  return out; }"""
PLAY = PLAY.replace('[1,2,3,4,5,6,7]', '[' + LEVELS + ']')
async def page(b, errs):
    pg = await b.new_page(viewport={'width':1280,'height':800})
    await pg.route('**/data/cloud-config.js', lambda r: r.fulfill(body='window.CLOUD_CONFIG={};', content_type='text/javascript'))
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.add_init_script("window.addEventListener('error', ()=>{window._perr=(window._perr||0)+1})")
    await pg.goto('http://localhost:8811/?p=7'); await pg.wait_for_timeout(2000)
    await pg.evaluate("()=>{Store.data.profile.onboarded=true;Store.data.settings.voice=false;Store.save();App.go('lessons')}"); await pg.wait_for_timeout(600)
    await pg.evaluate("()=>Lazy.need(['courses'])"); await pg.wait_for_timeout(600)
    return pg
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--js-flags=--max-old-space-size=1500'])
    errs = []
    pg = await page(b, errs)
    keys = await pg.evaluate("([PFX,EX])=>Curriculum.all().filter(l=>PFX.some(p=>l.key===p||(!EX&&l.key.startsWith(p+'-')))).map(l=>l.key)", [PFX, EXACT])
    await pg.close()
    r = []
    for i in range(0, len(keys), CH):
        for tr in range(4):   # a chunk whose page crashed (memory) runs again on a fresh browser
            try:
                pg = await page(b, errs)
                r += await pg.evaluate(PLAY, [keys[i:i+CH]])
                await pg.close(); break
            except Exception as e:
                print('retry chunk', i, str(e)[:80], flush=True)
                try: await b.close()
                except Exception: pass
                await asyncio.sleep(30)
                b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--js-flags=--max-old-space-size=1500'])
        else: print('CHUNK FAILED', i, keys[i:i+CH])
    bad = [x for x in r if x[5] or x[6]]
    for x in bad: print('BAD', x)
    print('rows', len(r), 'lessons', len(set(x[0] for x in r)), 'bad', len(bad))
    print('errors', errs[:5]); await b.close()
from playwright.async_api import async_playwright
asyncio.run(main())
