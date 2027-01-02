import assert from 'node:assert/strict'
import {chromium,firefox,webkit} from 'playwright'
import {preview} from 'vite'

async function checkMobile(browser,origin){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const checkWidth=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page.url())
  await page.goto(origin)
  await page.getByLabel('Hasil JSON').waitFor()
  await checkWidth()
  await page.getByRole('link',{name:'Tools',exact:true}).tap()
  await page.getByRole('button',{name:'Jeda animasi'}).tap()
  assert.equal(await page.locator('.field').getAttribute('data-paused'),'true')
  await page.getByLabel('Cari di katalog').fill('JSON Formatter')
  await checkWidth()
  await page.locator('a.tool-card[href="#json"]').tap()
  const input=page.getByRole('textbox',{name:'Input',exact:true})
  await page.getByRole('button',{name:'Putar animasi'}).tap()
  assert.equal(await page.locator('.field').getAttribute('data-paused'),'false')
  const fixture='{"id":9007199254740993,"teks":"👋"}'
  await input.fill(fixture)
  const output=page.getByLabel('Hasil teks')
  await output.filter({hasText:'9007199254740993'}).waitFor()
  assert.match(await output.textContent(),/"teks": "👋"/)
  await checkWidth()
  const picker=page.getByRole('combobox',{name:'Pilih tool'})
  page.once('dialog',dialog=>dialog.dismiss())
  await picker.selectOption('html')
  assert.equal(await input.inputValue(),fixture)
  assert.equal(await picker.inputValue(),'json')
  page.once('dialog',dialog=>dialog.accept())
  await picker.selectOption('html')
  await page.waitForURL('**/#html')
  const optIn=page.getByRole('checkbox',{name:/Jalankan JavaScript/})
  await optIn.waitFor()
  await input.fill('<h1>Pratinjau</h1><script>document.querySelector("h1").textContent="Aktif"</script>')
  const frame=page.locator('iframe[title="Pratinjau"]')
  await frame.contentFrame().getByRole('heading',{name:'Pratinjau'}).waitFor()
  assert.equal(await frame.getAttribute('sandbox'),'')
  assert.equal(await optIn.isChecked(),false)
  assert.deepEqual(errors,[])
}

const host=await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0}})
try{
  const origin='http://127.0.0.1:'+host.httpServer.address().port
  const engines=process.argv.slice(2)
  for(const engine of engines.length?engines:['firefox','webkit']){
    const browser=await ({chromium,firefox,webkit})[engine].launch()
    try{
      await checkMobile(browser,origin)
      console.log('PASS ('+engine+'): mobile layout, touch navigation, JSON precision, guarded edits and HTML sandbox.')
    }finally{await browser.close()}
  }
}finally{await host.close()}
