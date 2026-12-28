import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'
import react from '@vitejs/plugin-react'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
const server=await createServer({root:fileURLToPath(new URL('..',import.meta.url)),configFile:false,plugins:[react()],logLevel:'error',server:{middlewareMode:true}})
try{
  const {Workspace}=await server.ssrLoadModule('/src/Workspace.tsx')
  const {tools}=await server.ssrLoadModule('/src/tools.ts')
  const render=id=>renderToStaticMarkup(createElement(Workspace,{tool:tools.find(tool=>tool.id===id),fav:false,toggle:()=>{}}))
  const json=render('json')
  for(const label of ['Buka file','Unduh hasil','Salin hasil','Minify JSON','Indentasi','5 MiB','Ganti input','Batal'])assert.ok(json.includes(label),label)
  assert.match(json,/aria-busy="true"/)
  assert.match(json,/<button class="btn" disabled="">Unduh hasil/)
  assert.match(json,/<label for="workspace-input">Input<\/label>/)
  const wa=render('wa')
  for(const label of ['Tebal','Miring','Coret','Monospace','Kutipan'])assert.ok(wa.includes(label),label)
  assert.doesNotMatch(wa,/Pengaturan WhatsApp/)
  for(const id of ['yaml','sql','case'])assert.match(render(id),/<fieldset/)
  assert.doesNotMatch(render('clean'),/<fieldset/)
  assert.match(json,/Minify JSON/)
  assert.match(json,/Memproses input/)
  console.log('PASS: editor file controls, safe defaults, settings, WA selection actions, replacement recovery and labels.')
}finally{await server.close()}
