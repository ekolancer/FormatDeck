import {Component,useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {tools,type Tool} from './tools'
import type {EditorControls,EditorAction} from './Workspace'
import {useToolNavigation} from './use-tool-navigation'
import './style.css'

const loadWorkspace=()=>import('./Workspace').then(module=>module.Workspace)
const loadLanding=()=>import('./Landing').then(module=>module.default)
const cats=[...new Set(tools.map(t=>t.cat))]
const aliases:Record<string,string>={json:'beautify prettify minify',yaml:'yml config',sql:'query database',csv:'excel spreadsheet tabel',b64:'base64 encode decode',time:'epoch tanggal',diff:'compare bandingkan',md:'markdown md',wa:'chat pesan whatsapp',env:'dotenv environment',regex:'regular expression regex','json-tree':'tree pohon struktur','json-csv':'export spreadsheet','csv-json':'import spreadsheet','yaml-json':'yml convert','json-schema':'validate draft 07','json-path':'query rfc 9535','cron-builder':'schedule jadwal timezone'}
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
  const {hash,trackEdits,navigate,followLink}=useToolNavigation()
  const [q,setQ]=useState(''),[fav,setFav]=useState(load),[actions,setActions]=useState<EditorAction[]>([])
  const [transfer,setTransfer]=useState<{id:string;text:string}|null>(null)
  const dlg=useRef<HTMLDialogElement>(null),search=useRef<HTMLInputElement>(null),origin=useRef<HTMLElement|null>(null),editorControls=useRef<EditorControls>(null)
  const tool=tools.find(t=>'#'+t.id===hash)
  const [Workspace,setWorkspace]=useState<Awaited<ReturnType<typeof loadWorkspace>>|null>(null)
  const [Landing,setLanding]=useState<Awaited<ReturnType<typeof loadLanding>>|null>(null)
  const [failedRoute,setFailedRoute]=useState('')
  useEffect(()=>{document.title=tool?tool.name+' · FormatDeck':hash==='#tools'?'Tools · FormatDeck':'FormatDeck'},[hash,tool])
  const route=tool?'workspace':'landing'
  useEffect(()=>{
    let active=true
    if(route==='workspace'&&!Workspace)loadWorkspace().then(view=>{if(active)setWorkspace(()=>view)}).catch(()=>{if(active)setFailedRoute(route)})
    if(route==='landing'&&!Landing)loadLanding().then(view=>{if(active)setLanding(()=>view)}).catch(()=>{if(active)setFailedRoute(route)})
    return()=>{active=false}
  },[route,Workspace,Landing])
  const loading=failedRoute===route?<RouteError/>:<div className={tool?'min-w-0 flex-1':'landing-main'} aria-busy="true"><p role="status" className="p-8">Memuat FormatDeck…</p></div>
  const openPalette=()=>{
    if(dlg.current?.open||document.querySelector('dialog[open]'))return
    origin.current=document.activeElement instanceof HTMLElement?document.activeElement:null
    setActions(editorControls.current?.actions??[]);setQ('');dlg.current?.showModal();search.current?.focus()
  }
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.isComposing||event.altKey||event.shiftKey||!(event.ctrlKey||event.metaKey)||event.key.toLowerCase()!=='k')return
      if(document.querySelector('dialog[open]:not(#tool-palette)'))return
      event.preventDefault();openPalette()
    }
    addEventListener('keydown',key)
    return()=>removeEventListener('keydown',key)
  },[])
  useEffect(()=>{if(dlg.current?.open)dlg.current.close()},[hash])
  useEffect(()=>{
    if(tool&&Workspace)editorControls.current?.focusInput()
    setTransfer(null)
  },[tool,Workspace])
  const openWith=(id:string,text:string)=>navigate('#'+id,()=>setTransfer({id,text}))
  const toggle=(id:string)=>{const n=fav.includes(id)?fav.filter(x=>x!==id):[...fav,id];setFav(n);try{localStorage.setItem('fav',JSON.stringify(n))}catch{}}
  const terms=q.toLowerCase().trim().split(/\s+/)
  const matches=(text:string)=>terms.every(term=>text.toLowerCase().includes(term))
  const found=tools.filter(t=>matches(`${t.name} ${t.cat} ${t.id} ${aliases[t.id]??''}`))
  const matchingActions=actions.filter(action=>matches(`${action.label} ${action.keywords}`))
  const runAction=(action:EditorAction)=>{
    if(action.disabled)return
    dlg.current?.close();action.run()
  }
  const link=(t:Tool,inPalette=false)=><a key={t.id} href={'#'+t.id} aria-current={t===tool?'page':undefined} className="tool-nav-link block rounded-md px-2 py-1 text-sm hover:bg-hover" onClick={inPalette&&t===tool?event=>{if(!event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey)dlg.current?.close()}:undefined}>{t.name}</a>
  const group=(title:string,list:Tool[])=>list.length>0&&<section key={title}><h2 className="mb-1 mt-4 px-2 text-sm font-bold">{title}</h2>{list.map(t=>link(t))}</section>
  return <div className={tool?'workspace-page':'landing-page'} onClick={followLink}>
    {tool&&<Field/>}
    <header className={tool?'workspace-header absolute inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-line px-4':'landing-header'}>
      <a href="#" className={tool?'workspace-brand inline-flex min-h-11 items-center font-bold tracking-tight':'landing-brand'}><span>Format</span><span className="brand-deck">Deck</span></a>
      <nav aria-label="Navigasi utama" className={tool?'':'landing-nav'}>
        {!tool&&<a href="#" className="home-nav" aria-current={!hash?'page':undefined}>Beranda</a>}
        <a href="#tools" className="catalog-nav" aria-current={hash==='#tools'?'page':undefined}>Tools</a>
        <button className={tool?'btn text-sm text-muted':'landing-search'} onClick={openPalette}>Cari tool <kbd className="kbd">Ctrl K</kbd></button>
      </nav>
    </header>
    {tool?<div className="flex min-h-dvh flex-col pt-14 md:h-dvh md:flex-row">
      <label className="workspace-menu-label px-4 py-3" htmlFor="workspace-tool">Pilih tool<select id="workspace-tool" className="workspace-menu" value={tool.id} onChange={event=>{navigate('#'+event.currentTarget.value)}}>{cats.map(category=><optgroup key={category} label={category}>{tools.filter(item=>item.cat===category).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></label>
      <nav aria-label="Daftar tool" className="workspace-nav hidden w-60 shrink-0 overflow-auto border-r border-line bg-panel px-3 pb-6 md:block">{group('Favorit',tools.filter(t=>fav.includes(t.id)))}{cats.map(c=>group(c,tools.filter(t=>t.cat===c)))}</nav>
      {Workspace?<Boundary key={tool.id}><Workspace tool={tool} fav={fav.includes(tool.id)} toggle={()=>toggle(tool.id)} onDirtyChange={trackEdits} controls={editorControls} initialInput={transfer?.id===tool.id?transfer.text:undefined} onOpenWith={openWith}/></Boundary>:loading}
    </div>:Landing?<Boundary><Landing catalog={hash==='#tools'}/></Boundary>:loading}
    <dialog id="tool-palette" ref={dlg} aria-label="Palet perintah" onClose={()=>{
      setActions([]);setQ('')
      if(document.querySelector('dialog[open]'))return
      if(origin.current?.isConnected)origin.current.focus({preventScroll:true})
      else editorControls.current?.focusInput()
    }} className="tool-dialog m-auto max-h-[70dvh] w-[min(32rem,92vw)] p-3">
      <div className="dialog-heading"><label htmlFor="tool-search">Cari tool atau aksi</label><button className="btn" onClick={()=>dlg.current?.close()}>Tutup</button></div>
      <input id="tool-search" ref={search} autoFocus placeholder="Contoh: beautify, undo" value={q} onChange={event=>setQ(event.target.value)} onKeyDown={event=>{
        if(event.key!=='Enter'||event.nativeEvent.isComposing)return
        event.preventDefault()
        const action=matchingActions.find(item=>!item.disabled)
        if(q.trim()&&action)runAction(action)
        else if(found[0]&&navigate('#'+found[0].id))dlg.current?.close()
        else if(action)runAction(action)
      }} className="mb-2 w-full rounded-md border border-line bg-canvas p-2"/>
      {matchingActions.length>0&&<div role="group" aria-label="Aksi editor">{matchingActions.map(action=><button key={action.label} className="palette-action" disabled={action.disabled} onClick={()=>runAction(action)}>{action.label}</button>)}</div>}
      {found.map(t=>link(t,true))}
      {!found.length&&!matchingActions.length&&<p className="p-2 text-muted">Tidak ada tool atau aksi yang cocok.</p>}
    </dialog>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
