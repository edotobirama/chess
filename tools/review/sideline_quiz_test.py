import asyncio, time
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg = await b.new_page(viewport={'width':1440,'height':800})
    await pg.route('**/data/cloud-config.js', lambda r: r.fulfill(body='window.CLOUD_CONFIG={};', content_type='text/javascript'))
    errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto('http://localhost:8811/?p=7'); await pg.wait_for_timeout(3000)
    await pg.evaluate("()=>{Store.data.profile.onboarded=true;Store.data.settings.voice=false;Store.data.profile.currentRating=900;Store.data.settings.lessonDepth=null;Store.data.openings.mine=[];Store.save();App.go('lessons')}"); await pg.wait_for_timeout(500)
    await pg.evaluate("()=>Lazy.need(['courses'])"); await pg.wait_for_timeout(1500)
    await pg.evaluate("()=>{window._said=[]; const sp=Voice.speak.bind(Voice); Voice.speak=(t,r,cb,...a)=>{window._said.push(t); return sp(t, r, cb, ...a)}; Lessons.play(Curriculum.all().find(x=>x.key==='rep-italian-1'));}")
    k = await pg.evaluate("()=>Lessons.lesson.steps.findIndex(s=>s.ask && s.prompt && s.prompt.startsWith('Side line'))-1")
    await pg.evaluate("(i)=>{Voice.cancel();Lessons.playing=true;Lessons.seek(i)}", k)
    t0=time.time(); last=None
    for t in range(200):
      await pg.wait_for_timeout(150)
      r = await pg.evaluate("()=>[Lessons.i, Lessons.lesson.steps.length, !!Lessons.waiting, ($('#lCap .ask')||{}).textContent||'', Lessons.waiting && Lessons.waiting.san, Lessons.waiting && JSON.stringify(Lessons.waiting.accept||null)]")
      if r[2] and r[3]!=last:
        last=r[3]; mv = 'Ng5' if '3...Nf6' in r[3] else r[4]
        ok = await pg.evaluate("(m)=>Lessons.answer(m)", mv)
        cap = await pg.evaluate("()=>$('#lCap').textContent")
        print('%.1fs'%(time.time()-t0), r[3], 'accept', r[5], 'played', mv, ok, '|', cap[:90])
      if r[0] >= r[1] and not r[2]: break
    await pg.wait_for_timeout(1500)
    print('final caption:', await pg.evaluate("()=>$('#lCap').textContent"))
    await pg.evaluate("()=>{[...document.querySelectorAll('#lCap button')].find(b=>b.textContent.includes('Add to my repertoire')).click()}")
    await pg.wait_for_timeout(500)
    print('after click:', await pg.evaluate("()=>[$('#lCap').textContent, Openings.inRep('italian-1')]"))
    await pg.screenshot(path='/tmp/rep.png')
    print(errs[:3]); await b.close()
asyncio.run(main())
