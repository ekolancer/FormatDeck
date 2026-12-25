import {Component,useEffect,useRef,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {tools,type Tool} from './tools'
import {Hero} from './Hero'
import {ProductShowcase,ToolCatalog,WorkflowSection} from './LandingSections'
import './style.css'

const cats=[...new Set(tools.map(t=>t.cat))]
const load=():string[]=>{try{return JSON.parse(localStorage.getItem('fav')??'[]')}catch{return []}}

class Boundary extends Component<{children:ReactNode},{bad:boolean}>{
  state={bad:false};static getDerivedStateFromError(){return{bad:true}}
  render(){return this.state.bad?<div role="alert" className="p-8">Tool gagal dimuat. <button className="btn" onClick={()=>location.reload()}>Muat ulang</button></div>:this.props.children}
}
const Btn=({tip,onClick,children}:{tip:string;onClick:()=>void;children:ReactNode})=>
  <span className="group relative"><button className="btn text-sm" onClick={onClick}>{children}</button>
  <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-10 mt-1 hidden w-max max-w-52 rounded-md border border-line bg-hover px-2 py-1 text-xs text-ink group-hover:block group-focus-within:block">{tip}</span></span>

function Workspace({tool,fav,toggle}:{tool:Tool;fav:boolean;toggle:()=>void}){
  const [input,setInput]=useState(tool.sample),[out,setOut]=useState(''),[err,setErr]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(true)
  useEffect(()=>{let live=true;setBusy(Boolean(input.trim()));setErr('');const t=setTimeout(async()=>{
    if(!input.trim()){setOut('');return}
    try{const r=await tool.run(input);if(live){setOut(r);setErr('')}}catch(e){if(live){setOut('');setErr((e as Error).message)}}
    finally{if(live)setBusy(false)}
  },200);return()=>{live=false;clearTimeout(t)}},[input,tool])
  const copy=async()=>{try{await navigator.clipboard.writeText(out);setNote('Hasil disalin')}catch{setNote('Gagal menyalin, salin manual')}setTimeout(()=>setNote(''),2000)}
  const lines=input.split('\n').length,gutter=useRef<HTMLPreElement>(null)
  const body='min-h-0 flex-1 overflow-auto p-3 font-mono text-[13px] leading-6'
  return <main className="flex min-w-0 flex-1 flex-col bg-panel">
    <header className="workspace-header flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-sm">
      <div className="mr-auto"><h1 className="text-lg font-bold tracking-tight">{tool.name}</h1><p className="text-xs text-muted">{tool.cat}</p></div>
      <Btn tip="Sematkan di atas daftar" onClick={toggle}>{fav?'Lepas pin':'Pin'}</Btn>
      <Btn tip="Kembalikan contoh input" onClick={()=>setInput(tool.sample)}>Contoh</Btn>
      <Btn tip="Kosongkan input" onClick={()=>setInput('')}>Hapus</Btn>
      <button className="btn primary" disabled={!out||busy} onClick={copy}>Salin hasil</button></header>
    <div className="grid min-h-0 flex-1 gap-3 p-3 md:grid-cols-2">
      <div className="pane"><div className="bar"><label htmlFor="workspace-input">Input</label><span>{lines} baris, {input.length} karakter</span></div>
        <div className="flex min-h-0 flex-1">
          <pre aria-hidden ref={gutter} className="workspace-gutter select-none overflow-hidden border-r border-line px-2 py-3 text-right font-mono text-[13px] leading-6">{Array.from({length:Math.min(lines,5000)},(_,i)=>i+1).join('\n')}</pre>
          <textarea id="workspace-input" aria-label="Input" wrap="off" placeholder="Tempel atau ketik di sini" spellCheck={false} className={body+' min-w-0 resize-none whitespace-pre'} value={input} onChange={e=>setInput(e.target.value)} onScroll={e=>{if(gutter.current)gutter.current.scrollTop=e.currentTarget.scrollTop}}/>
        </div></div>
      <div className="pane" aria-busy={busy}><div className="bar"><span>Hasil</span><span role="status" className="workspace-status">{busy?'Memproses input…':note||(err?'':out?'Siap':'')}</span></div>
        {busy?<p className={body+' text-muted'}>Menyiapkan hasil. Input tetap bisa diedit.</p>
        :err?<pre role="alert" className={body+' whitespace-pre-wrap workspace-error'}>{err}</pre>
        :!out?<p className={body+' text-muted'}>Hasil muncul di sini.</p>
        :tool.view?<iframe width="640" height="480" title="Pratinjau" sandbox={tool.id==='html'?'allow-scripts':''} srcDoc={out} className="workspace-preview min-h-0 w-full flex-1"/>
        :<pre className={body+' whitespace-pre-wrap break-words'}>{out}</pre>}
      </div>
    </div>
  </main>
}

function App(){
  const [hash,setHash]=useState(location.hash),[q,setQ]=useState(''),[fav,setFav]=useState(load)
  const dlg=useRef<HTMLDialogElement>(null)
  const tool=tools.find(t=>'#'+t.id===hash)
  useEffect(()=>{const h=()=>{setHash(location.hash);dlg.current?.close();scrollTo(0,0)}
    const k=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setQ('');if(!dlg.current?.open)dlg.current?.showModal()}}
    addEventListener('hashchange',h);addEventListener('keydown',k);return()=>{removeEventListener('hashchange',h);removeEventListener('keydown',k)}},[])
  const toggle=(id:string)=>{const n=fav.includes(id)?fav.filter(x=>x!==id):[...fav,id];setFav(n);try{localStorage.setItem('fav',JSON.stringify(n))}catch{}}
  const found=tools.filter(t=>(t.name+t.cat).toLowerCase().includes(q.toLowerCase()))
  const link=(t:Tool)=><a key={t.id} href={'#'+t.id} aria-current={t===tool?'page':undefined} className="tool-nav-link block rounded-md px-2 py-1 text-sm hover:bg-hover">{t.name}</a>
  const group=(title:string,list:Tool[])=>list.length>0&&<section key={title}><h2 className="mb-1 mt-4 px-2 text-sm font-bold">{title}</h2>{list.map(link)}</section>
  return <div className={tool?'workspace-page':'landing-page'}>
    <header className={tool?'workspace-header absolute inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-line px-4':'landing-header'}>
      <a href="#" className={tool?'inline-flex min-h-11 items-center font-bold tracking-tight':'landing-brand'}>FormatDeck<span className={tool?'hidden':'brand-suffix'}> / tools</span></a>
      <nav aria-label="Navigasi utama" className={tool?'':'landing-nav'}>
        {!tool&&<button className="catalog-nav" onClick={()=>document.getElementById('katalog')?.scrollIntoView()}>Katalog tool</button>}
        <button className={tool?'btn text-sm text-muted':'landing-search'} onClick={()=>{setQ('');dlg.current?.showModal()}}>Cari tool <kbd className="kbd">Ctrl K</kbd></button>
      </nav>
    </header>
    {tool?<div className="flex min-h-dvh flex-col pt-14 md:h-dvh md:flex-row">
      <label className="workspace-menu-label px-4 py-3" htmlFor="workspace-tool">Pilih tool<select id="workspace-tool" className="workspace-menu" value={tool.id} onChange={event=>{location.hash=event.target.value}}>{cats.map(category=><optgroup key={category} label={category}>{tools.filter(item=>item.cat===category).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></label>
      <nav aria-label="Daftar tool" className="workspace-nav hidden w-60 shrink-0 overflow-auto border-r border-line bg-panel px-3 pb-6 md:block">{group('Favorit',tools.filter(t=>fav.includes(t.id)))}{cats.map(c=>group(c,tools.filter(t=>t.cat===c)))}</nav>
      <Boundary key={tool.id}><Workspace tool={tool} fav={fav.includes(tool.id)} toggle={()=>toggle(tool.id)}/></Boundary>
    </div>:<>
      <main className="landing-main">
        <Hero/>
        <ProductShowcase/>
        <ToolCatalog/>
        <WorkflowSection/>
      </main>
      <footer className="landing-footer"><a href="#" className="landing-brand">FormatDeck</a><p>Input diproses di browser Anda.</p><button onClick={()=>scrollTo(0,0)}>Kembali ke atas</button></footer>
    </>}
    <dialog ref={dlg} aria-label="Cari tool" className="tool-dialog m-auto max-h-[70dvh] w-[min(32rem,92vw)] p-3">
      <div className="dialog-heading"><label htmlFor="tool-search">Cari tool</label><button className="btn" onClick={()=>dlg.current?.close()}>Tutup</button></div>
      <input id="tool-search" autoFocus aria-label="Cari tool" placeholder="Nama tool atau kategori" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&found[0]){location.hash=found[0].id;dlg.current?.close()}}} className="mb-2 w-full rounded-md border border-line bg-canvas p-2"/>
      {found.length?found.map(link):<p className="p-2 text-muted">Tidak ada tool yang cocok.</p>}
    </dialog>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
