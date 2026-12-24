import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {tools,type Tool} from './tools'
import './style.css'

const find=()=>tools.find(t=>t.id===location.hash.slice(1))??tools[0]

function Workspace({tool}:{tool:Tool}){
  const [input,setInput]=useState(tool.sample)
  const [out,setOut]=useState('')
  const [err,setErr]=useState('')
  useEffect(()=>{
    let live=true
    const t=setTimeout(async()=>{
      try{const r=await tool.run(input);if(live){setOut(r);setErr('')}}
      catch(e){if(live){setOut('');setErr((e as Error).message)}}
    },200)
    return()=>{live=false;clearTimeout(t)}
  },[input,tool])
  return <main>
    <header><h1>{tool.name}</h1><button onClick={()=>navigator.clipboard.writeText(out)}>Salin hasil</button></header>
    <div className="split">
      <textarea aria-label="Input" spellCheck={false} value={input} onChange={e=>setInput(e.target.value)}/>
      {err?<pre role="alert">{err}</pre>:tool.view?<iframe title="Pratinjau" sandbox="" srcDoc={out}/>:<pre>{out}</pre>}
    </div>
  </main>
}

function App(){
  const [tool,setTool]=useState(find)
  const [q,setQ]=useState('')
  useEffect(()=>{const f=()=>setTool(find());addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[])
  useEffect(()=>{const k=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();document.getElementById('q')?.focus()}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[])
  const list=tools.filter(t=>(t.name+t.cat).toLowerCase().includes(q.toLowerCase()))
  return <div className="app">
    <nav>
      <strong>FormatDeck</strong>
      <input id="q" placeholder="Cari tool (Ctrl+K)" value={q} onChange={e=>setQ(e.target.value)}/>
      {[...new Set(list.map(t=>t.cat))].map(c=><section key={c}><h2>{c}</h2>
        {list.filter(t=>t.cat===c).map(t=><a key={t.id} href={'#'+t.id} aria-current={t===tool?'page':undefined}>{t.name}</a>)}
      </section>)}
    </nav>
    <Workspace key={tool.id} tool={tool}/>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
