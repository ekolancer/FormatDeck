import {useEffect,useState} from 'react'
import {useLandingVisual} from './use-landing-visual'
import {tools} from './tools'

const pipelineModes=['json','yaml','sql','csv'] as const
export function Hero(){
  const [mode,setMode]=useState<(typeof pipelineModes)[number]>('json'),[run,setRun]=useState(0),[input,setInput]=useState(tools.find(t=>t.id==='json')!.sample),[output,setOutput]=useState(''),[error,setError]=useState('')
  const visual=useLandingVisual('flow',run)
  const selected=tools.find(tool=>tool.id===mode)!
  useEffect(()=>{let active=true;setOutput('');setError('');Promise.resolve().then(()=>selected.run(input)).then(result=>{if(active)setOutput(result)}).catch(failure=>{if(active){setOutput('');setError(failure?.name==='ModuleLoadError'?'Modul demo gagal dimuat. Buka editor untuk mencoba kembali.':mode==='json'?'JSON belum valid. Periksa struktur input.':'Input belum valid untuk format ini. Periksa sintaks lalu coba lagi.')} });return()=>{active=false}},[selected,input,mode])
  const changeMode=(next:(typeof pipelineModes)[number])=>{setMode(next);setInput(tools.find(tool=>tool.id===next)!.sample);setRun(value=>value+1)}
  return <section className="landing-hero" aria-labelledby="landing-title">
    <div className="hero-intro">
      <h1 id="landing-title">Rapikan kode.<br/><span>Lanjutkan kerja.</span></h1>
      <div className="hero-summary">
        <p>Formatter, converter, dan viewer untuk pekerjaan developer sehari-hari. Buka tool, tempel input, ambil hasilnya.</p>
        <div className="hero-actions">
          <a href="#wa" className="landing-button landing-button-primary">Buka formatter</a>
          <button className="landing-button" onClick={()=>document.getElementById('katalog')?.scrollIntoView()}>Lihat semua tool</button>
        </div>
        <p className="hero-note">Input diproses di browser Anda.</p>
      </div>
      <div className="pipeline-wrap">
        <div className="pipeline-modes" aria-label="Pilih alur pemrosesan">
          {pipelineModes.map(value=><button key={value} aria-pressed={mode===value} onClick={()=>changeMode(value)}>{value.toUpperCase()}</button>)}
        </div>
        <div className="hero-visual" role="img" aria-label="Alur pemrosesan lokal dalam browser: input melewati Lexer atau Parser, Validator, lalu Formatter hingga menjadi output terstruktur.">
          <div className="agent-flow" ref={visual} aria-hidden="true"/>
          <span className="sandbox-label">Browser Sandbox · lokal</span>
          <span className="flow-label flow-source">Input mentah</span>
          <span className="flow-label flow-lexer">Lexer / Parser</span>
          <span className="flow-label flow-validator">Validator</span>
          <span className="flow-label flow-formatter">Formatter</span>
          <span className="flow-label flow-result">Terstruktur</span>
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
