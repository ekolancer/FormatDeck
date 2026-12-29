import assert from 'node:assert/strict'
import {readFile,writeFile,unlink} from 'node:fs/promises'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {build} from 'vite'
import react from '@vitejs/plugin-react'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

const entry=fileURLToPath(new URL('../src/Hero.tsx',import.meta.url))
const temporary=new URL('.landing-check.mjs',import.meta.url)
try{
  const result=await build({configFile:false,plugins:[react()],logLevel:'error',build:{ssr:entry,write:false}})
  await writeFile(temporary,result.output.find(file=>file.type==='chunk'&&file.isEntry).code)
  const {Hero}=await import(pathToFileURL(fileURLToPath(temporary)).href)
  const html=renderToStaticMarkup(createElement(Hero))
  assert.match(html,/href="#wa"/)
  assert.match(html,/href="#json"/)
  assert.match(html,/<label for="demo-input">Input JSON<\/label>/)
  assert.match(html,/Masukkan data untuk melihat hasil/)
  assert.doesNotMatch(html,/aria-label="Hasil JSON"/)
  assert.doesNotMatch(html,/JSON valid/)
  assert.doesNotMatch(html,/<canvas/)
  const sections=await build({configFile:false,plugins:[react()],logLevel:'error',build:{ssr:fileURLToPath(new URL('../src/LandingSections.tsx',import.meta.url)),write:false}})
  await writeFile(temporary,sections.output.find(file=>file.type==='chunk'&&file.isEntry).code)
  const {ToolCatalog,ProductShowcase,WorkflowSection}=await import(pathToFileURL(fileURLToPath(temporary)).href+'?sections')
  const catalog=renderToStaticMarkup(createElement(ToolCatalog))
  for(const id of ['json-tree','json-csv','csv-json','yaml-json','json-schema','json-path','cron-builder'])assert.ok(catalog.includes(`href="#${id}"`),id)
  assert.equal((catalog.match(/aria-pressed="true"/g)||[]).length,1)
  assert.match(catalog,/<label for="catalog-search">Cari di katalog<\/label>/)
  assert.match(catalog,/href="#color"/)
  assert.match(catalog,/viewBox="0 0 24 24"/)
  assert.doesNotMatch(catalog,/DB_PASSWORD=rahasia/)
  const showcase=renderToStaticMarkup(createElement(ProductShowcase))
  assert.match(showcase,/Memuat preview/)
  assert.match(showcase,/href="#wa"/)
  assert.match(showcase,/aria-pressed="false"/)
  assert.match(renderToStaticMarkup(createElement(WorkflowSection)),/Salin untuk dipakai/)
  const css=await readFile(new URL('../src/style.css',import.meta.url),'utf8')
  const tokens={}
  for(const [,name,value] of css.matchAll(/--([\w-]+):\s*(#[\da-f]{6})\s*;/gi))tokens[name]??=value
  const luminance=hex=>hex.slice(1).match(/../g).map(part=>parseInt(part,16)/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0)
  for(const [text,surface] of [['color-ink','color-panel'],['color-muted','surface-strong'],['text-on-accent','color-accent'],['color-link','surface-strong'],['color-danger','color-danger-surface']]){
    const values=[luminance(tokens[text]),luminance(tokens[surface])].sort((a,b)=>b-a)
    assert.ok((values[0]+.05)/(values[1]+.05)>=4.5,`${text} on ${surface} must meet WCAG AA`)
  }
  assert.match(css,/--font-sans:'Inter'/)
  assert.equal(tokens['color-accent'],'#2e6be6')
  assert.equal(tokens['color-canvas'],'#09090b')
  console.log('PASS: landing render, tool routes, states, Inter/black/blue tokens, and five WCAG AA text pairs.')
}finally{
  await unlink(temporary).catch(()=>{})
}
