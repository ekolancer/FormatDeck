import {readFile,readdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const files=['/','/preview/','/manifest.webmanifest','/icon-192.png','/icon-512.png']
for(const dir of ['assets','fonts']){
  for(const name of await readdir('dist/'+dir)){
    if(/\.(js|css|woff2)$/.test(name))files.push('/'+dir+'/'+name)
  }
}
const template=await readFile('scripts/service-worker.js','utf8')
const version=createHash('sha256').update(template)
for(const path of files.sort()){
  version.update(path).update(await readFile('dist'+path+(path.endsWith('/')?'index.html':'')))
}
await writeFile('dist/sw.js',`const version='${version.digest('hex')}', files=${JSON.stringify(files)};\n`+template)
