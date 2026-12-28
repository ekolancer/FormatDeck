import {Component,useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {tools,type Tool} from './tools'
import './style.css'

const loadWorkspace=()=>import('./Workspace').then(module=>module.Workspace)
const loadLanding=()=>import('./Landing').then(module=>module.default)
const cats=[...new Set(tools.map(t=>t.cat))]
const load=():string[]=>{
  try{
    const stored:unknown=JSON.parse(localStorage.getItem('fav')??'[]')
    if(Array.isArray(stored))return [...new Set(stored.filter((id):id is string=>typeof id==='string'&&tools.some(tool=>tool.id===id)))]
  }catch{}
  return []
}
const glyphs=['run','wait','done','run','wait','run','done','wait','run','done'] as const
const dots=[[0,0],[0,1],[0,2],[1,2],[2,2],[2,1],[2,0],[1,0],[1,1]] as const
function Field(){
  const [positions,setPositions]=useState<{x:number;y:number}[]>([])
  const [phases]=useState(()=>glyphs.map(()=>`${-Math.random()*2.4}s`))
  useEffect(()=>{
    const pause=()=>document.documentElement.toggleAttribute('data-page-hidden',document.hidden)
    pause()
    document.addEventListener('visibilitychange',pause)
    return()=>document.removeEventListener('visibilitychange',pause)
  },[])
  useEffect(()=>{const place=()=>{const width=innerWidth;setPositions(glyphs.map((_,i)=>{const segment=Math.floor(i/2);const x=width*(i%2===0 ? .06+(segment%2)*.08 : .82-(segment%2)*.08);return{x:Math.round(x/24)*24,y:Math.round((innerHeight*(segment+1)/(Math.ceil(glyphs.length/2)+1))/24)*24}}))};place();addEventListener('resize',place);return()=>removeEventListener('resize',place)},[])
  return <div className="field" aria-hidden="true"><div className="field-glow"/><div className="field-grid"/>{glyphs.map((kind,i)=><div key={i} className={`pixel-glyph ${kind}`} style={{left:positions[i]?.x??0,top:positions[i]?.y??0,'--phase':phases[i]} as CSSProperties}>{dots.map(([row,col])=><b key={`${row}-${col}`} style={{left:col*24,top:row*24} as CSSProperties}/>)}</div>)}</div>
}

function RouteError(){
  return <div className="p-8"><p role="alert">Halaman gagal dimuat. Build aplikasi mungkin sudah berubah.</p><a className="btn" href={location.href} target="_blank" rel="noopener">Buka ulang di tab baru</a></div>
}
class Boundary extends Component<{children:ReactNode},{bad:boolean}>{
  state={bad:false};static getDerivedStateFromError(){return{bad:true}}
  render(){return this.state.bad?<RouteError/>:this.props.children}
}
function App(){
  const [hash,setHash]=useState(location.hash),[q,setQ]=useState(''),[fav,setFav]=useState(load)
  const dlg=useRef<HTMLDialogElement>(null)
  const tool=tools.find(t=>'#'+t.id===hash)
  const [Workspace,setWorkspace]=useState<Awaited<ReturnType<typeof loadWorkspace>>|null>(null)
  const [Landing,setLanding]=useState<Awaited<ReturnType<typeof loadLanding>>|null>(null)
  const [failedRoute,setFailedRoute]=useState('')
  const route=tool?'workspace':'landing'
  useEffect(()=>{
    let active=true
    if(route==='workspace'&&!Workspace)loadWorkspace().then(view=>{if(active)setWorkspace(()=>view)}).catch(()=>{if(active)setFailedRoute(route)})
    if(route==='landing'&&!Landing)loadLanding().then(view=>{if(active)setLanding(()=>view)}).catch(()=>{if(active)setFailedRoute(route)})
    return()=>{active=false}
  },[route,Workspace,Landing])
  const loading=failedRoute===route?<RouteError/>:<div className={tool?'min-w-0 flex-1':'landing-main'} aria-busy="true"><p role="status" className="p-8">Memuat FormatDeck…</p></div>
  useEffect(()=>{const h=()=>{setHash(location.hash);dlg.current?.close();scrollTo(0,0)}
    const k=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setQ('');if(!dlg.current?.open)dlg.current?.showModal()}}
    addEventListener('hashchange',h);addEventListener('keydown',k);return()=>{removeEventListener('hashchange',h);removeEventListener('keydown',k)}},[])
  const toggle=(id:string)=>{const n=fav.includes(id)?fav.filter(x=>x!==id):[...fav,id];setFav(n);try{localStorage.setItem('fav',JSON.stringify(n))}catch{}}
  const found=tools.filter(t=>(t.name+t.cat).toLowerCase().includes(q.toLowerCase()))
  const link=(t:Tool)=><a key={t.id} href={'#'+t.id} aria-current={t===tool?'page':undefined} className="tool-nav-link block rounded-md px-2 py-1 text-sm hover:bg-hover">{t.name}</a>
  const group=(title:string,list:Tool[])=>list.length>0&&<section key={title}><h2 className="mb-1 mt-4 px-2 text-sm font-bold">{title}</h2>{list.map(link)}</section>
  return <div className={tool?'workspace-page':'landing-page'}>
    <Field/>
    <header className={tool?'workspace-header absolute inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-line px-4':'landing-header'}>
      <a href="#" className={tool?'workspace-brand inline-flex min-h-11 items-center font-bold tracking-tight':'landing-brand'}><span>Format</span><span className="brand-deck">Deck</span><span className={tool?'hidden':'brand-suffix'}> / tools</span></a>
      <nav aria-label="Navigasi utama" className={tool?'':'landing-nav'}>
        {!tool&&<button className="catalog-nav" onClick={()=>document.getElementById('katalog')?.scrollIntoView()}>Katalog tool</button>}
        <button className={tool?'btn text-sm text-muted':'landing-search'} onClick={()=>{setQ('');dlg.current?.showModal()}}>Cari tool <kbd className="kbd">Ctrl K</kbd></button>
      </nav>
    </header>
    {tool?<div className="flex min-h-dvh flex-col pt-14 md:h-dvh md:flex-row">
      <label className="workspace-menu-label px-4 py-3" htmlFor="workspace-tool">Pilih tool<select id="workspace-tool" className="workspace-menu" value={tool.id} onChange={event=>{location.hash=event.target.value}}>{cats.map(category=><optgroup key={category} label={category}>{tools.filter(item=>item.cat===category).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></label>
      <nav aria-label="Daftar tool" className="workspace-nav hidden w-60 shrink-0 overflow-auto border-r border-line bg-panel px-3 pb-6 md:block">{group('Favorit',tools.filter(t=>fav.includes(t.id)))}{cats.map(c=>group(c,tools.filter(t=>t.cat===c)))}</nav>
      {Workspace?<Boundary key={tool.id}><Workspace tool={tool} fav={fav.includes(tool.id)} toggle={()=>toggle(tool.id)}/></Boundary>:loading}
    </div>:Landing?<Boundary><Landing/></Boundary>:loading}
    <dialog ref={dlg} aria-label="Cari tool" className="tool-dialog m-auto max-h-[70dvh] w-[min(32rem,92vw)] p-3">
      <div className="dialog-heading"><label htmlFor="tool-search">Cari tool</label><button className="btn" onClick={()=>dlg.current?.close()}>Tutup</button></div>
      <input id="tool-search" autoFocus aria-label="Cari tool" placeholder="Nama tool atau kategori" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&found[0]){location.hash=found[0].id;dlg.current?.close()}}} className="mb-2 w-full rounded-md border border-line bg-canvas p-2"/>
      {found.length?found.map(link):<p className="p-2 text-muted">Tidak ada tool yang cocok.</p>}
    </dialog>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
