import {useEffect,useRef,useState} from 'react'

const marks={json:'{ }',yaml:'- :',sql:'SQL',csv:'a,b'}
const traces=[
  'M0 46 L172 138 H222','M0 105 H68 L213 182','M0 183 H98 L180 226 H228',
  'M0 267 H70 L162 218','M0 352 L189 251 H244','M84 400 L285 293',
]
const outline='M-147 -8 L-16 -78 Q0 -86 16 -78 L147 -8 Q162 0 147 8 L16 78 Q0 86 -16 78 L-147 8 Q-162 0 -147 -8Z'
function Plate({y,top=false}:{y:number;top?:boolean}){
  return <g transform={`translate(320 ${y})`}>
    <path d="M-154.5 0V17Q-154 21 -147 25L-16 95Q0 103 16 95L147 25Q154 21 154.5 17V0Z" fill="url(#edge)" stroke="#8b9ab9"/>
    <path d={outline} fill={top?'url(#crystal)':'url(#steel)'} stroke={top?'#c4e4ff':'#8799bd'} strokeWidth="2"/>
    <path d={outline} transform="scale(.9)" fill="none" stroke="#d3eaff" opacity=".4"/>
    {Array.from({length:12},(_,i)=><path key={i} d={`M${34+i*9} ${71-i*4.8}v7`} stroke={i<3?'#adebff':'#0c1424'} strokeWidth="3"/>)}
    {!top&&<path d={outline} transform="translate(0 -6) scale(.82)" fill="#13336d" stroke="#57b9ff" strokeWidth="6"/>}
  </g>
}

export function Processor({mode}:{mode:keyof typeof marks}){
  const [paused,setPaused]=useState(false)
  const host=useRef<HTMLDivElement>(null)
  const [visible,setVisible]=useState(true)
  useEffect(()=>{
    if(!host.current||!window.IntersectionObserver)return
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting))
    observer.observe(host.current)
    return ()=>observer.disconnect()
  },[])
  return <div className="processor" ref={host} data-paused={paused||!visible}>
    <svg viewBox="0 0 640 400" role="img" aria-label={'Prosesor '+mode.toUpperCase()+' dengan aliran data dari kiri ke kanan'}
      onPointerMove={e=>{
        if(paused||e.pointerType==='touch')return
        const svg=e.currentTarget,box=svg.getBoundingClientRect()
        svg.style.setProperty('--dx',((e.clientX-box.left)/box.width-.5)*32+'px')
        svg.style.setProperty('--dy',((e.clientY-box.top)/box.height-.5)*26+'px')
      }} onPointerLeave={e=>e.currentTarget.removeAttribute('style')}>
      <defs>
        <linearGradient id="steel" x2="1" y2=".4"><stop stopColor="#566785"/><stop offset=".55" stopColor="#101a2c"/><stop offset="1" stopColor="#44587a"/></linearGradient>
        <linearGradient id="edge">
          {['#c7d6e7','#354864','#0d1624','#415578','#d0e6ff','#6179a1','#1b263f','#4f6081','#d4e4fa'].map((color,i)=><stop key={i} offset={i/8} stopColor={color}/>)}
        </linearGradient>
        <linearGradient id="crystal" x1=".2" y1="0" x2=".75" y2="1">
          <stop stopColor="#91deff"/><stop offset=".34" stopColor="#438fff"/><stop offset=".7" stopColor="#1744cb"/><stop offset="1" stopColor="#091d6b"/>
        </linearGradient>
        <linearGradient id="wire"><stop stopColor="#679dfb" stopOpacity="0"/><stop offset="1" stopColor="#709cef"/></linearGradient>
        <pattern id="lattice" width="48" height="26" patternUnits="userSpaceOnUse"><path d="M0 0L48 26M48 0L0 26" fill="none" stroke="#708cc2" strokeOpacity=".15"/></pattern>
        <radialGradient id="fade"><stop offset=".4" stopColor="white"/><stop offset="1" stopColor="black"/></radialGradient>
        <mask id="grid-fade"><rect width="640" height="400" fill="url(#fade)"/></mask>
      </defs>
      <rect width="640" height="400" fill="url(#lattice)" mask="url(#grid-fade)"/>
      {[0,1].map(side=><g key={side} transform={side?'translate(640 0) scale(-1 1)':undefined} fill="none">
        {traces.map((d,i)=><g key={i}>
          <path d={d} stroke="url(#wire)" strokeWidth="1.5"/>
          <path className="signal" d={d} pathLength="100" stroke="#86d5ff" strokeWidth="3" strokeLinecap="round" strokeDasharray="6 114" style={{animationDelay:-i*.43+'s',animationDirection:side?'reverse':'normal'}}/>
        </g>)}
      </g>)}
      <Plate y={246}/>
      <g className="mid-plate"><Plate y={197}/></g>
      <g className="top-plate"><g className="lift" key={mode}>
        <Plate y={144} top/>
        <text transform="matrix(1 .53 -1 .53 320 145)" fill="white" textAnchor="middle" dominantBaseline="central" fontFamily="var(--font-mono)" fontWeight="700" fontSize="61">{marks[mode]}</text>
      </g></g>
    </svg>
    <button className="motion-control" aria-label={paused?'Putar animasi':'Jeda animasi'} onClick={()=>setPaused(!paused)}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d={paused?'M4 2L14 8L4 14Z':'M4 2H7V14H4ZM9 2H12V14H9Z'}/></svg>
    </button>
  </div>
}
