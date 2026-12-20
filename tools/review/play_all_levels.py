import asyncio, json
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg = await b.new_page(viewport={'width':1280,'height':800})
    await pg.route('**/data/cloud-config.js', lambda r: r.fulfill(body='window.CLOUD_CONFIG={};', content_type='text/javascript'))
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://localhost:8811/?p=7'); await pg.wait_for_timeout(2500)
    await pg.evaluate("()=>{Store.data.profile.onboarded=true;Store.data.settings.voice=false;Store.save();App.go('lessons')}"); await pg.wait_for_timeout(800)
    await pg.evaluate("()=>Lazy.need(['courses'])"); await pg.wait_for_timeout(800)
    r = await pg.evaluate("""async ()=>{
      const out=[];
      for (const e of Curriculum.all().filter(l=>l.key.startsWith('rep-italian'))) for (const lv of [1,2,3,4,5,6,7]) {
        Lessons.play(e); await new Promise(r=>setTimeout(r,60)); Lessons.playing=false; Voice.cancel();
        Lessons.open(e.build(lv)); Lessons.lesson.key=e.key; App.go('lessons',{view:'player'}); await new Promise(r=>setTimeout(r,120));
        Lessons.playing=false; Voice.cancel();
        const L=Lessons.lesson; let asks=0, wrong=[], guard=0; Lessons.i=0;
        while(Lessons.i < L.steps.length && guard++<600){ Lessons.step(false); Voice.cancel(); if(Lessons.waiting){ const s=Lessons.waiting; asks++; if(!Lessons.answer(s.san)) wrong.push(s.san); Voice.cancel(); } }
        out.push([e.key, lv, L.depth, L.steps.length, asks, wrong.length]);
      }
      return out; }""")
    for x in r: print(x)
    print('errors', errs[:5]); await b.close()
asyncio.run(main())
