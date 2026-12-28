import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {preview} from 'vite'

const rules=await readFile(new URL('../dist/_headers',import.meta.url),'utf8')
const headersFor=pathname=>{
  const headers=new Map()
  let applies=false
  for(const line of rules.trimEnd().split(/\r?\n/)){
    const entry=line.trim()
    if(!entry||entry.startsWith('#'))continue
    if(!/^\s/.test(line)){applies=entry.endsWith('*')?pathname.startsWith(entry.slice(0,-1)):pathname===entry;continue}
    if(!applies)continue
    if(entry.startsWith('! ')){headers.delete(entry.slice(2).toLowerCase());continue}
    const separator=entry.indexOf(':')
    headers.set(entry.slice(0,separator).toLowerCase(),entry.slice(separator+1).trim())
  }
  return headers
}
const host=await preview({logLevel:'error',preview:{host:'127.0.0.1',port:0},plugins:[{
  name:'test-pages-headers',
  configurePreviewServer(server){server.middlewares.use((req,res,next)=>{
    for(const [name,value] of headersFor(new URL(req.url,'http://localhost').pathname))res.setHeader(name,value)
    next()
  })}
}]})
let browser
try{
  const origin=`http://127.0.0.1:${host.httpServer.address().port}`
  browser=await chromium.launch()
  const context=await browser.newContext({permissions:['clipboard-read','clipboard-write']})
  const unexpected=[],errors=[]
  await context.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin===origin&&url.pathname!=='/preview-check.png')return route.continue()
    unexpected.push(url.href)
    return route.abort()
  })
  const page=await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror',error=>errors.push(error.message))
  const root=await page.goto(origin)
  assert.equal(root.headers()['x-content-type-options'],'nosniff')
  assert.match(root.headers()['content-security-policy'],/frame-ancestors 'none'/)
  assert.doesNotMatch(root.headers()['content-security-policy'].match(/script-src [^;]+/)[0],/unsafe/)
  await page.evaluate(()=>localStorage.setItem('fav','{"invalid":true}'))
  await page.goto(origin+'/#html')
  await page.reload()
  const input=page.getByRole('textbox',{name:'Input',exact:true})
  const optIn=page.getByRole('checkbox',{name:/Jalankan JavaScript/})
  const outer=page.locator('iframe[title="Pratinjau"]')
  const staticFrame=outer.contentFrame()
  const fixture='<h1>Preview fixture</h1><script>document.querySelector("h1").textContent=self.origin==="null"?"JavaScript terisolasi":"JavaScript aktif"</script><img src="/preview-check.png"><img src="https://example.invalid/preview.png"><a href="https://example.invalid/">Contoh tautan</a>'
  await page.getByRole('button',{name:'Pin',exact:true}).click()
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('fav'))),['html'])
  await input.fill(fixture)
  await staticFrame.getByRole('heading',{name:'Preview fixture'}).waitFor()
  assert.equal(await outer.getAttribute('sandbox'),'')
  assert.equal(await optIn.isChecked(),false)
  assert.equal(await staticFrame.getByText('Contoh tautan').getAttribute('href'),null)
  assert.deepEqual(unexpected,[])
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Unduh hasil'}).click()
  assert.equal(await readFile(await (await download).path(),'utf8'),fixture)
  await page.getByRole('button',{name:'Salin hasil'}).click()
  await page.getByText('Hasil disalin',{exact:true}).waitFor()
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),fixture)

  await optIn.check()
  await staticFrame.frameLocator('iframe').getByRole('heading',{name:'JavaScript terisolasi',exact:true}).waitFor()
  assert.equal(await staticFrame.locator('iframe').getAttribute('sandbox'),'allow-scripts')
  assert.deepEqual(unexpected,[])
  await input.fill(fixture.replace('Preview fixture','Preview diperbarui'))
  await staticFrame.getByRole('heading',{name:'Preview diperbarui'}).waitFor()
  assert.equal(await optIn.isChecked(),false)

  for(const [id,selector,expected] of [['md','h1','Judul'],['wa','b','Pengumuman'],['latex','math',null],['mermaid','svg',null]]){
    await page.goto(origin+'/#'+id)
    const content=page.frameLocator('iframe[title="Pratinjau"]').locator(selector).first()
    await content.waitFor({state:'attached'})
    if(expected)assert.equal(await content.textContent(),expected)
  }
  await page.goto(origin+'/#regex')
  await page.getByLabel('Hasil teks').getByText(/budi@contoh/).waitFor()
  await page.goto(origin+'/#json')
  const worker=page.waitForEvent('worker')
  await input.fill(JSON.stringify({large:'a'.repeat(70000)}))
  assert.match((await worker).url(),/processing\.worker/)
  await page.locator('.workspace-status').getByText('Siap',{exact:true}).waitFor()
  assert.match(await page.getByLabel('Hasil teks').textContent(),/"large": "a{70000}"/)
  await page.reload()
  assert.doesNotMatch(await input.inputValue(),/a{100}/)
  assert.deepEqual(errors,[])
  assert.deepEqual(unexpected,[])
  console.log('PASS: production CSP, local assets, preview isolation and opt-in, copy/download, parsers, and workers.')
}finally{
  await browser?.close()
  await new Promise((resolve,reject)=>host.httpServer.close(error=>error?reject(error):resolve()))
}
