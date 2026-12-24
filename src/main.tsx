import {Component,useEffect,useRef,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {tools,type Tool} from './tools'
import {Hero} from './Hero'
import './style.css'

const cats=[...new Set(tools.map(t=>t.cat))]
const load=():string[]=>{try{return JSON.parse(localStorage.getItem('fav')??'[]')}catch{return []}}

class Boundary extends Component<{children:ReactNode},{bad:boolean}>{
  state={bad:false};static getDerivedStateFromError(){return{bad:true}}
  render(){return this.state.bad?<div role="alert" className="p-8">Tool gagal dimuat. <button className="btn" onClick={()=>location.reload()}>Muat ulang</button></div>:this.props.children}
}
const Btn=({tip,onClick,children}:{tip:string;onClick:()=>void;children:ReactNode})=>
  <span className="group relative"><button className="btn text-sm" onClick={onClick}>{children}</button>
  <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-10 mt-1 hidden w-max max-w-52 rounded-md border border-line bg-hover px-2 py-1 text-xs group-hover:block group-focus-within:block">{tip}</span></span>

function Workspace({tool,fav,toggle}:{tool:Tool;fav:boolean;toggle:()=>void}){
  const [input,setInput]=useState(tool.sample),[out,setOut]=useState(''),[err,setErr]=useState(''),[note,setNote]=useState('')
  useEffect(()=>{let live=true;const t=setTimeout(async()=>{
    if(!input.trim()){setOut('');setErr('');return}
    try{const r=await tool.run(input);if(live){setOut(r);setErr('')}}catch(e){if(live){setOut('');setErr((e as Error).message)}}
  },200);return()=>{live=false;clearTimeout(t)}},[input,tool])
  const copy=async()=>{try{await navigator.clipboard.writeText(out);setNote('Hasil disalin')}catch{setNote('Gagal menyalin, salin manual')}setTimeout(()=>setNote(''),2000)}
  const area='h-[45dvh] w-full overflow-auto rounded-[10px] border border-line p-3 font-mono text-[13px] md:h-full'
  return <main className="flex min-w-0 flex-1 flex-col gap-3 p-4">
    <header className="flex flex-wrap items-center gap-2"><h1 className="mr-auto text-xl font-bold">{tool.name}</h1>
      <Btn tip="Sematkan di atas daftar" onClick={toggle}>{fav?'Lepas pin':'Pin'}</Btn>
      <Btn tip="Kembalikan contoh input" onClick={()=>setInput(tool.sample)}>Contoh</Btn>
      <Btn tip="Kosongkan input" onClick={()=>setInput('')}>Hapus</Btn>
      <Btn tip="Salin hasil ke clipboard" onClick={copy}>Salin</Btn></header>
    <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-2">
      <textarea aria-label="Input" placeholder="Tempel atau ketik di sini" spellCheck={false} className={area+' resize-none bg-panel'} value={input} onChange={e=>setInput(e.target.value)}/>
      {err?<pre role="alert" className={area+' whitespace-pre-wrap text-red-300'}>{err}</pre>
      :!out?<p className={area+' text-muted'}>Hasil muncul di sini.</p>
      :tool.view?<iframe title="Pratinjau" sandbox={tool.id==='html'?'allow-scripts':''} srcDoc={out} className={area+' bg-white [color-scheme:light]'}/>
      :<pre className={area+' whitespace-pre-wrap break-words'}>{out}</pre>}
    </div>
    <div role="status" className="h-5 text-sm text-accent">{note}</div>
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
  const link=(t:Tool)=><a key={t.id} href={'#'+t.id} aria-current={t===tool?'page':undefined} className="block rounded-md px-2 py-1 hover:bg-hover aria-[current]:bg-hover aria-[current]:text-accent">{t.name}</a>
  const group=(title:string,list:Tool[])=>list.length>0&&<section key={title}><h2 className="mb-1 mt-4 text-sm text-muted">{title}</h2>{list.map(link)}</section>
  return <>
    <div className="absolute inset-x-0 top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-canvas px-4">
      <a href="#" className="font-bold">FormatDeck</a>
      <button className="btn font-mono text-xs" onClick={()=>{setQ('');dlg.current?.showModal()}}>Cari tool Ctrl+K</button>
    </div>
    {tool?<div className="flex min-h-dvh flex-col pt-14 md:h-dvh md:flex-row">
      <nav className="hidden w-60 shrink-0 overflow-auto border-r border-line p-3 md:block">{group('Favorit',tools.filter(t=>fav.includes(t.id)))}{cats.map(c=>group(c,tools.filter(t=>t.cat===c)))}</nav>
      <Boundary key={tool.id}><Workspace tool={tool} fav={fav.includes(tool.id)} toggle={()=>toggle(tool.id)}/></Boundary>
    </div>:<>
      <Hero/>
      <div id="katalog" className="mx-auto grid max-w-7xl gap-x-8 border-t border-line px-6 py-16 sm:grid-cols-2 lg:grid-cols-4">{cats.map(c=>group(c,tools.filter(t=>t.cat===c)))}</div>
      <footer className="border-t border-line p-6 text-center text-sm text-muted">Input diproses di browser Anda.</footer>
    </>}
    <dialog ref={dlg} aria-label="Cari tool" className="m-auto max-h-[70dvh] w-[min(32rem,92vw)] rounded-[10px] border border-line bg-panel p-3 text-ink backdrop:bg-black/60">
      <input autoFocus aria-label="Cari tool" placeholder="Nama tool atau kategori" value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&found[0]){location.hash=found[0].id;dlg.current?.close()}}} className="mb-2 w-full rounded-md border border-line bg-canvas p-2"/>
      {found.length?found.map(link):<p className="p-2 text-muted">Tidak ada tool yang cocok.</p>}
    </dialog>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
