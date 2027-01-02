import {useEffect,useState,type CSSProperties} from 'react'
import {useMotionPaused} from './Motion'

const glyphs=['run','wait','done','run','wait','run','done','wait','run','done'] as const
const dots=[[0,0],[0,1],[0,2],[1,2],[2,2],[2,1],[2,0],[1,0],[1,1]] as const
export function Field(){
  const paused=useMotionPaused()
  const [phases]=useState(()=>glyphs.map(()=>`${-Math.random()*2.4}s`))
  useEffect(()=>{
    const pause=()=>document.documentElement.toggleAttribute('data-page-hidden',document.hidden)
    pause()
    document.addEventListener('visibilitychange',pause)
    return()=>document.removeEventListener('visibilitychange',pause)
  },[])
  return <div className="field" aria-hidden="true" data-paused={paused}>
    <div className="field-glow"/>
    <div className="field-grid"/>
    {glyphs.map((kind,i)=>{
      const row=Math.floor(i/2)
      const style={
        left:(i%2===0 ? 6+row%2*8 : 82-row%2*8)+'%',
        top:100*(row+1)/(Math.ceil(glyphs.length/2)+1)+'%',
        '--phase':phases[i],
      } as CSSProperties
      return <div key={i} className={'pixel-glyph '+kind} style={style}>
        {dots.map(([y,x])=><b key={y+'-'+x} style={{left:x*24,top:y*24}}/>)}
      </div>
    })}
  </div>
}
