// The build supplies a version and a closed list of public application files.
const prefix='formatdeck-static-'
const name=prefix+version
const paths=new Set(files)
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(name).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))))
})
// Let open editors finish with their original module graph before switching versions.
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith(prefix)&&key!==name)await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  const url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==self.location.origin||url.search||!paths.has(url.pathname))return
  event.respondWith(caches.match(url.pathname,{cacheName:name}).then(response=>response??fetch(request)))
})
