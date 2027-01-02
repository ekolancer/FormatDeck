import {useText,useTerm} from './language'
import {useEffect,useState} from 'react'
import {Processor} from './Processor'
import {tools} from './tools'

const pipelineModes=['json','yaml','sql','csv'] as const
export function Hero(){
  const tr=useText(),term=useTerm()
  const [mode,setMode]=useState<(typeof pipelineModes)[number]>('json'),[input,setInput]=useState(tools.find(t=>t.id==='json')!.sample),[output,setOutput]=useState(''),[error,setError]=useState('')

  const selected=tools.find(tool=>tool.id===mode)!
  useEffect(()=>{let active=true;setOutput('');setError('');Promise.resolve().then(()=>selected.run(input)).then(result=>{if(active)setOutput(result)}).catch(failure=>{if(active){setOutput('');setError(failure?.name==='ModuleLoadError'?'Modul demo gagal dimuat. Buka editor untuk mencoba kembali.':mode==='json'?'JSON belum valid. Periksa struktur input.':'Input belum valid untuk format ini. Periksa sintaks lalu coba lagi.')} });return()=>{active=false}},[selected,input,mode])
  const changeMode=(next:(typeof pipelineModes)[number])=>{setMode(next);setInput(tools.find(tool=>tool.id===next)!.sample)}
  return <section className="landing-hero" aria-labelledby="landing-title">
    <div className="hero-intro">
      <div className="intro-copy"><h1 id="landing-title">{tr('Rapikan kode.','Format code.')}<br/><span>{tr('Lanjutkan kerja.','Keep working.')}</span></h1>
      <div className="hero-summary">
        <p>{tr('Format JSON, konversi data, dan pratinjau dokumen langsung di browser.','Format JSON, convert data and preview documents in your browser.')}</p>
        <div className="hero-actions">
          <a href="#wa" className="landing-button landing-button-primary">{tr('Buka formatter','Open formatter')}</a>
          <a href="#tools" className="landing-button">{tr('Lihat semua tool','Explore all tools')}<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M6 12h14m-6-6 6 6-6 6"/></svg></a>
        </div>
        <p className="hero-note">{tr('Input tetap di perangkat Anda.','Your input stays on your device.')}</p>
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
        <h2>{term(selected.name)}</h2>
        <a href={'#'+mode}>{tr('Buka editor lengkap','Open full editor')}</a>
      </div>
      <div className="demo-panes">
        <div className="demo-pane">
          <div className="demo-pane-label"><label htmlFor="demo-input">Input {mode.toUpperCase()}</label><button onClick={()=>setInput(selected.sample)}>{tr('Reset contoh','Reset sample')}</button></div>
          <textarea id="demo-input" value={input} onChange={e=>setInput(e.target.value)} spellCheck={false} placeholder={tr('Tempel '+mode.toUpperCase()+' Anda di sini','Paste '+mode.toUpperCase()+' here')}/>
        </div>
        <div className="demo-pane demo-result">
          <div className="demo-pane-label"><span>{tr('Hasil','Output')}</span><span>{error?tr('Periksa input','Check input'):output?(mode==='json'?tr('JSON valid','Valid JSON'):tr('Selesai','Done')):tr('Menunggu input','Waiting for input')}</span></div>
          {error?<p role="alert" className="demo-error">{tr(error,mode==='json'?'Invalid JSON. Check the input structure.':'Check the input format or open the editor to retry.')}</p>:output?<pre aria-label={tr('Hasil ','Output ')+mode.toUpperCase()}>{output}</pre>:<p className="demo-empty">{tr('Masukkan data untuk melihat hasil.','Enter data to see the result.')}</p>}
        </div>
      </div>
      <div className="demo-caption"><span>{tr('Coba langsung. Ubah input di atas.','Try editing the input above.')}</span><span>{term(selected.name)+tr(' · diproses lokal',' · processed locally')}</span></div>
    </div>
  </section>
}
