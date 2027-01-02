/// <reference types="vite/client" />
import {useEffect,useState} from 'react'
import {useText} from './language'

export function Offline(){
  const t=useText()
  const [state,setState]=useState<'off'|'busy'|'ready'|'error'>('off')
  const supported=import.meta.env.PROD&&typeof navigator!=='undefined'&&'serviceWorker' in navigator&&'caches' in window
  useEffect(()=>{
    if(supported)navigator.serviceWorker.getRegistration('/').then(reg=>{
      if(reg?.active?.scriptURL===location.origin+'/sw.js')setState(previous=>previous==='off'?'ready':previous)
    }).catch(()=>setState('error'))
  },[supported])
  async function toggle(){
    setState('busy')
    try{
      if(state==='ready'){
        const reg=await navigator.serviceWorker.getRegistration('/')
        if(reg?.active?.scriptURL===location.origin+'/sw.js')await reg.unregister()
        for(const name of await caches.keys())if(name.startsWith('formatdeck-static-'))await caches.delete(name)
        setState('off')
      }else{
        const reg=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
        const worker=reg.installing
        if(worker)await new Promise<void>((resolve,reject)=>{
          const check=()=>{
            if(worker.state==='activated'||worker.state==='installed')resolve()
            if(worker.state==='redundant')reject()
          }
          worker.addEventListener('statechange',check)
          check()
        })
        await navigator.serviceWorker.ready
        setState('ready')
      }
    }catch{setState('error')}
  }
  if(!supported)return null
  return <button className="btn" disabled={state==='busy'} onClick={toggle} aria-live="polite">
    {state==='busy'?t('Menyiapkan…','Working…'):state==='ready'?t('Offline aktif · Nonaktifkan','Offline ready · Disable'):state==='error'?t('Gagal · Coba lagi','Failed · Retry'):t('Aktifkan offline','Enable offline')}
  </button>
}
