import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'

const visualChunk=/\/assets\/landing-visuals-[\w-]+\.js$/
const landingChunk=/\/assets\/Landing-[\w-]+\.js$/

export async function checkRendering(browser,origin){
  const workspace=await browser.newContext()
  try{
    const page=await workspace.newPage(),scripts=new Map()
    page.on('response',response=>{
      if(response.request().resourceType()==='script'&&response.url().startsWith(origin+'/assets/'))scripts.set(response.url(),response)
    })
    const root=await page.goto(`${origin}/#json`)
    await page.getByLabel('Hasil teks').waitFor()
    const resources=[...scripts.values()]
    const gzipBytes=(await Promise.all(resources.map(async response=>gzipSync(await response.body()).length))).reduce((sum,size)=>sum+size,0)
    assert.ok(gzipBytes<120_000,`JSON workspace loaded ${gzipBytes} gzip bytes`)
    assert.ok(![...scripts.keys()].some(url=>landingChunk.test(url)||visualChunk.test(url)), 'Workspace must not load landing or Three.js')
    assert.match(root.headers()['cache-control'],/must-revalidate/)
    assert.ok(resources.length>1)
    for(const resource of resources){
      assert.match(new URL(resource.url()).pathname,/-[\w-]{8}\.js$/)
      assert.match(resource.headers()['cache-control'],/max-age=31536000, immutable/)
    }
    const font=await workspace.request.get(`${origin}/fonts/inter-latin.woff2`)
    assert.ok(font.ok())
    assert.doesNotMatch(font.headers()['cache-control'],/immutable/)
    console.log(`PASS: cold JSON workspace loads ${gzipBytes} gzip bytes without landing or Three.js.`)
  }finally{await workspace.close()}

  for(const options of [{viewport:{width:390,height:844}},{reducedMotion:'reduce'},null]){
    const context=await browser.newContext(options??{})
    try{
      const page=await context.newPage(),visualRequests=[]
      if(!options)await page.addInitScript(()=>Object.defineProperty(window,'WebGL2RenderingContext',{value:undefined}))
      page.on('request',request=>{if(visualChunk.test(request.url()))visualRequests.push(request.url())})
      await page.goto(origin)
      await page.getByLabel('Hasil JSON').waitFor()
      await page.locator('.workspace-depth').scrollIntoViewIfNeeded()
      await page.locator('.showcase-link').waitFor()
      await page.locator('.workspace-depth').evaluate(element=>new Promise(resolve=>{
        const observer=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){observer.disconnect();resolve()}})
        observer.observe(element)
      }))
      assert.deepEqual(visualRequests,[])
      assert.ok(await page.locator('.processor>svg').isVisible())
      const pixel=page.locator('.pixel-glyph.run:visible b').first()
      assert.ok(await pixel.isVisible())
      if(options?.reducedMotion){
        assert.equal(await page.locator('.lift').evaluate(el=>getComputedStyle(el).animationName),'none')
        assert.equal(await pixel.evaluate(el=>getComputedStyle(el).animationName),'none')
      }else assert.equal(await pixel.evaluate(el=>getComputedStyle(el).animationName),'pixels-run')
      assert.equal(await page.locator('.workspace-depth canvas').count(),0)
    }finally{await context.close()}
  }

  const visuals=await browser.newContext({viewport:{width:1280,height:800}})
  try{
    const page=await visuals.newPage()
    let blocked=0
    await page.route(visualChunk,route=>{blocked++;return route.abort()})
    const failed=page.waitForEvent('requestfailed',{predicate:request=>visualChunk.test(request.url())})
    await page.goto(origin)
    await page.getByLabel('Hasil JSON').waitFor()
    const chip=page.locator('.processor')
    await chip.getByRole('button',{name:'Jeda animasi'}).click()
    assert.equal(await chip.locator('.lift').evaluate(el=>getComputedStyle(el).animationPlayState),'paused')
    const background=page.locator('.pixel-glyph.wait b').first()
    assert.equal(await background.evaluate(el=>getComputedStyle(el).animationPlayState),'paused')
    await chip.getByRole('button',{name:'Putar animasi'}).click()
    assert.equal(await background.evaluate(el=>getComputedStyle(el).animationPlayState),'running')
    await page.getByRole('button',{name:'SQL',exact:true}).click()
    await page.getByRole('img',{name:/Prosesor SQL/}).waitFor()
    const flow=page.locator('.workspace-depth')
    await flow.scrollIntoViewIfNeeded()
    await failed
    assert.ok(blocked>0)
    assert.equal(await flow.locator('canvas').count(),0)
    await page.getByRole('link',{name:'Buka editor lengkap'}).click()
    await page.getByLabel('Hasil teks').waitFor()

    await page.unroute(visualChunk)
    await page.goto(origin+'/?visual=available')
    await flow.scrollIntoViewIfNeeded()
    const canvas=flow.locator('canvas')
    await canvas.waitFor()
    await page.evaluate(()=>scrollTo(0,0))
    await canvas.waitFor({state:'hidden'})
    assert.equal(await canvas.count(),1)
    await flow.scrollIntoViewIfNeeded()
    await canvas.waitFor()
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>true})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await canvas.waitFor({state:'hidden'})
    await page.evaluate(()=>{
      Reflect.deleteProperty(document,'hidden')
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await canvas.waitFor()
  }finally{await visuals.close()}

  const recovery=await browser.newContext()
  try{
    const page=await recovery.newPage(),parser=/\/assets\/data-formatters-[\w-]+\.js$/
    await page.route(parser,route=>route.abort())
    await page.goto(`${origin}/#json`)
    const source='{"keep":"draft fixture"}',input=page.getByRole('textbox',{name:'Input',exact:true})
    await input.fill(source)
    const reopen=page.getByRole('link',{name:'buka ulang di tab baru'})
    await reopen.waitFor()
    assert.equal(await input.getAttribute('aria-invalid'),'false')
    const popup=page.waitForEvent('popup')
    await reopen.click()
    const fresh=await popup
    await fresh.getByLabel('Hasil teks').waitFor()
    assert.equal(await input.inputValue(),source)
  }finally{await recovery.close()}
  console.log('PASS: cache, visual fallback and pause, and editor recovery without losing input.')
}
