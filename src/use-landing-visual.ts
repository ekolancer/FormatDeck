import {useMotionPaused} from './Motion'
import {useEffect,useRef} from 'react'
import type {LandingVisual} from './landing-visuals'

export function useLandingVisual(){
  const paused=useMotionPaused()
  const host=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const element=host.current
    if(paused||!element||!window.IntersectionObserver||!window.ResizeObserver||!window.WebGL2RenderingContext)return
    const motion=matchMedia('(min-width: 640px) and (prefers-reduced-motion: no-preference)')
    let visible=false,disposed=false,pending=false,failed=false
    let visual:LandingVisual|undefined
    const enabled=()=>visible&&!document.hidden&&motion.matches
    const sync=async()=>{
      if(disposed)return
      if(visual){visual.setActive(enabled());return}
      if(!enabled()||pending||failed)return
      pending=true
      const canvas=document.createElement('canvas')
      let context:WebGL2RenderingContext|null=null
      try{
        context=canvas.getContext('webgl2',{alpha:true,antialias:true})
        if(!context){failed=true;return}
        const {mountLandingVisual}=await import('./landing-visuals')
        if(disposed||!enabled())return
        visual=mountLandingVisual(element,canvas,context)
        canvas.addEventListener('webglcontextlost',()=>{failed=true;visual?.dispose();visual=undefined},{once:true})
        visual.setActive(true)
      }catch{
        failed=true
      }finally{
        pending=false
        if(!visual)context?.getExtension('WEBGL_lose_context')?.loseContext()
      }
    }
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;void sync()})
    observer.observe(element)
    motion.addEventListener('change',sync)
    document.addEventListener('visibilitychange',sync)
    return()=>{
      disposed=true
      observer.disconnect()
      motion.removeEventListener('change',sync)
      document.removeEventListener('visibilitychange',sync)
      visual?.dispose()
    }
  },[paused])
  return host
}
