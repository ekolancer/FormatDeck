import {useEffect,useState} from 'react'
import {Processor} from './Processor'
import {tools} from './tools'

const pipelineModes=['json','yaml','sql','csv'] as const
export function Hero(){
  const [mode,setMode]=useState<(typeof pipelineModes)[number]>('json'),[input,setInput]=useState(tools.find(t=>t.id==='json')!.sample),[output,setOutput]=useState(''),[error,setError]=useState('')

  const selected=tools.find(tool=>tool.id===mode)!
  useEffect(()=>{let active=true;setOutput('');setError('');Promise.resolve().then(()=>selected.run(input)).then(result=>{if(active)setOutput(result)}).catch(failure=>{if(active){setOutput('');setError(failure?.name==='ModuleLoadError'?'Modul demo gagal dimuat. Buka editor untuk mencoba kembali.':mode==='json'?'JSON belum valid. Periksa struktur input.':'Input belum valid untuk format ini. Periksa sintaks lalu coba lagi.')} });return()=>{active=false}},[selected,input,mode])
  const changeMode=(next:(typeof pipelineModes)[number])=>{setMode(next);setInput(tools.find(tool=>tool.id===next)!.sample)}
  return <section className="landing-hero" aria-labelledby="landing-title">
    <div className="hero-intro">
      <div className="intro-copy"><h1 id="landing-title">Rapikan kode.<br/><span>Lanjutkan kerja.</span></h1>
      <div className="hero-summary">
        <p>Format JSON, konversi data, dan pratinjau dokumen langsung di browser.</p>
        <div className="hero-actions">
          <a href="#wa" className="landing-button landing-button-primary">Buka formatter</a>
          <a href="#tools" className="landing-button">Lihat semua tool<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M6 12h14m-6-6 6 6-6 6"/></svg></a>
        </div>
        <p className="hero-note">Input tetap di perangkat Anda.</p>
      </div>
      </div>
      <div className="pipeline-wrap">
        <Processor mode={mode}/>
        <div className="pipeline-modes" aria-label="Pilih alur pemrosesan">
          {pipelineModes.map(value=><button key={value} aria-pressed={mode===value} onClick={()=>changeMode(value)}>{value.toUpperCase()}</button>)}
        </div>
      </div>
    </div>
    <div className="live-demo" aria-label={'Demo '+selected.name}>
      <div className="demo-toolbar">
        <h2>{selected.name}</h2>
        <a href={'#'+mode}>Buka editor lengkap</a>
      </div>
      <div className="demo-panes">
        <div className="demo-pane">
          <div className="demo-pane-label"><label htmlFor="demo-input">Input {mode.toUpperCase()}</label><button onClick={()=>setInput(selected.sample)}>Reset contoh</button></div>
          <textarea id="demo-input" value={input} onChange={e=>setInput(e.target.value)} spellCheck={false} placeholder={'Tempel '+mode.toUpperCase()+' Anda di sini'}/>
        </div>
        <div className="demo-pane demo-result">
          <div className="demo-pane-label"><span>Hasil</span><span>{error?'Periksa input':output?(mode==='json'?'JSON valid':'Selesai'):'Menunggu input'}</span></div>
          {error?<p role="alert" className="demo-error">{error}</p>:output?<pre aria-label={'Hasil '+mode.toUpperCase()}>{output}</pre>:<p className="demo-empty">Masukkan data untuk melihat hasil.</p>}
        </div>
      </div>
      <div className="demo-caption"><span>Coba langsung. Ubah input di atas.</span><span>{selected.name+' · diproses lokal'}</span></div>
    </div>
  </section>
}
