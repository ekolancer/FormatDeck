import assert from 'node:assert/strict'

export async function checkCatalog(browser,origin){
  const context=await browser.newContext({reducedMotion:'reduce'})
  try{
    const page=await context.newPage()
    page.setDefaultTimeout(10000)
    await page.goto(origin)
    const demo=page.locator('#demo-input')
    const result=page.locator('.demo-result pre')
    await result.waitFor()
    assert.deepEqual(JSON.parse(await result.textContent()),JSON.parse(await demo.inputValue()))
    await demo.fill('{')
    await page.locator('.demo-error').waitFor()
    await demo.fill('{"id":9007199254740993}')
    assert.match(await result.textContent(),/9007199254740993/)

    assert.equal(await page.locator('.tool-directory').count(),0)
    await page.getByRole('link',{name:'Tools',exact:true}).click()
    await page.waitForURL('**/#tools')
    const search=page.getByLabel('Cari di katalog')
    await search.fill('jsonpath')
    assert.equal(await page.locator('a.tool-card').count(),1)
    await page.getByLabel('Tampilkan contoh').check()
    assert.ok(await page.locator('.tool-specimen').isVisible())
    await page.getByRole('button',{name:/^Chat/}).click()
    await page.getByRole('button',{name:'Reset pencarian'}).click()
    await page.setViewportSize({width:360,height:800})
    await page.reload()
    await search.waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.setViewportSize({width:1280,height:800})
    const routes=await page.locator('a.tool-card').evaluateAll(cards=>cards.map(card=>card.hash))
    assert.equal(new Set(routes).size,routes.length)
    assert.ok(routes.length>=33)
    for(const route of routes){
      // Start fresh so a previous tool's ready state cannot satisfy this check.
      await page.goto('about:blank')
      await page.goto(origin+'/'+route)
      const input=page.locator('#workspace-input')
      const sample=await input.inputValue()
      assert.ok(sample.length,route)
      const status=page.locator('.workspace-status')
      await status.filter({hasText:/Siap|tidak valid|gagal dimuat/}).waitFor()
      assert.equal(await status.textContent(),'Siap',route)
      assert.equal(await input.inputValue(),sample,route)
    }
    console.log('PASS: JSON demo recovery and unchanged sample inputs for '+routes.length+' tools.')
  }finally{await context.close()}
}
