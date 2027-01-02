import {checkDocuments} from './documents-browser.mjs'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {checkRendering} from './rendering-browser.mjs'
import {checkEditor} from './editor-browser.mjs'
import {checkWorkflow} from './workflow-browser.mjs'
import {checkCatalog} from './catalog-browser.mjs'
import {checkAnalysis} from './analysis-browser.mjs'

const target=process.env.FORMATDECK_BASE_URL?new URL(process.env.FORMATDECK_BASE_URL):null
if(target&&(target.protocol!=='https:'||target.href!==target.origin+'/'))throw new Error('FORMATDECK_BASE_URL must be an HTTPS origin without credentials, path, query, or fragment.')

async function localPreview(){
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
  return preview({logLevel:'error',preview:{host:'127.0.0.1',port:0},plugins:[{
    name:'test-pages-headers',
    configurePreviewServer(server){server.middlewares.use((req,res,next)=>{
      const headers=headersFor(new URL(req.url,'http://localhost').pathname)
      const writeHead=res.writeHead
      res.writeHead=function(...args){
        for(const [name,value] of headers)this.setHeader(name,value)
        return writeHead.apply(this,args)
      }
      next()
    })}
  }]})
}
const host=target?null:await localPreview()
let browser
try{
  const origin=target?.origin??`http://127.0.0.1:${host.httpServer.address().port}`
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
  const shell=await context.request.get(origin+'/preview/',{maxRedirects:0})
  for(const [path,status,headers,ancestors] of [
    ['/',root.status(),root.headers(),'none'],
    ['/preview/',shell.status(),shell.headers(),'self']
  ]){
    const csp=headers['content-security-policy']??''
    assert.equal(status,200,`${path}: unexpected HTTP status`)
    assert.ok(csp,`${path}: missing Content-Security-Policy; deploy the Phase 3 build first`)
    assert.equal(headers['x-content-type-options'],'nosniff',path)
    assert.equal(headers['referrer-policy'],'no-referrer',path)
    assert.match(csp,new RegExp(`frame-ancestors '${ancestors}'`),path)
    assert.equal(csp.match(/(?:^|;\s*)script-src\s+([^;]+)/)?.[1],path==='/'?"'self'":"'unsafe-inline'",path)
    const directives=csp.split(';').map(rule=>rule.trim())
    for(const rule of ["base-uri 'none'","form-action 'none'",...(path==='/'?
      ["default-src 'self'","object-src 'none'","frame-src 'self'"]:["default-src 'none'"])]){
      assert.ok(directives.includes(rule),path+' missing '+rule)
    }
    assert.equal(headers['x-frame-options'],path==='/'?'DENY':'SAMEORIGIN',path)
  }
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
  page.on('dialog',dialog=>dialog.accept())

  for(const [id,selector,expected] of [['md','h1','Judul'],['wa','b','Pengumuman'],['latex','math',null],['mermaid','svg',null]]){
    await page.goto(origin+'/#'+id)
    const content=page.frameLocator('iframe[title="Pratinjau"]').locator(selector).first()
    await content.waitFor({state:'attached'})
    if(expected)assert.equal(await content.textContent(),expected)
  }
  await page.goto(origin+'/#regex')
  await page.getByLabel('Hasil teks').getByText(/budi@contoh/).waitFor()
  await page.goto(origin+'/#json')
  await page.getByLabel('Hasil teks').waitFor()
  const workerScripts=new Set()
  const collectScript=request=>{
    if(request.url().startsWith(origin+'/assets/')&&request.url().endsWith('.js'))workerScripts.add(request.url())
  }
  if(!target)page.on('request',collectScript)
  const worker=page.waitForEvent('worker')
  await input.fill(JSON.stringify({large:'a'.repeat(70000)}))
  const workerURL=(await worker).url()
  assert.match(workerURL,/processing\.worker/)
  await page.locator('.workspace-status').getByText('Siap',{exact:true}).waitFor()
  assert.match(await page.getByLabel('Hasil teks').textContent(),/"large": "a{70000}"/)
  if(!target){
    page.off('request',collectScript)
    assert.ok(workerScripts.has(workerURL),'Missing worker entry in request trace')
    // Worker responses can be unavailable after termination. Read the emitted scripts.
    let bytes=0
    for(const url of workerScripts){
      const file=new URL('../dist'+new URL(url).pathname,import.meta.url)
      bytes+=gzipSync(await readFile(file)).length
    }
    assert.ok(bytes<100_000,`Large JSON worker loaded ${bytes} gzip bytes`)
    console.log(`PASS: large JSON worker and imports load ${bytes} gzip bytes.`)
  }
  await page.reload()
  assert.doesNotMatch(await input.inputValue(),/a{100}/)
  assert.deepEqual(errors,[])
  assert.deepEqual(unexpected,[])
  console.log(`PASS (${target?.origin??'local build'}): CSP, local assets, preview isolation and opt-in, copy/download, parsers, and workers.`)
  if(!target){await checkRendering(browser,origin);await checkEditor(browser,origin);await checkWorkflow(browser,origin);await checkAnalysis(browser,origin);await checkCatalog(browser,origin);await checkDocuments(browser,origin)}
}finally{
  await browser?.close()
  if(host)await new Promise((resolve,reject)=>host.httpServer.close(error=>error?reject(error):resolve()))
}
