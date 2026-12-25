import {useState} from 'react'
import {tools} from './tools'

export function Hero(){
  const sample=tools.find(t=>t.id==='json')!.sample
  const [input,setInput]=useState(sample)
  let output='',error=''
  if(input.trim()){
    try{output=JSON.stringify(JSON.parse(input),null,2)}
    catch{error='JSON belum valid. Periksa tanda kutip, koma, dan kurung.'}
  }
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
    </div>
    <div className="live-demo" aria-label="Demo JSON Formatter">
      <div className="demo-toolbar">
        <h2>JSON Formatter</h2>
        <a href="#json">Buka editor lengkap</a>
      </div>
      <div className="demo-panes">
        <div className="demo-pane">
          <div className="demo-pane-label"><label htmlFor="demo-input">Input JSON</label><button onClick={()=>setInput(sample)}>Reset contoh</button></div>
          <textarea id="demo-input" value={input} onChange={e=>setInput(e.target.value)} spellCheck={false} placeholder="Tempel JSON Anda di sini"/>
        </div>
        <div className="demo-pane demo-result">
          <div className="demo-pane-label"><span>Hasil</span><span>{error?'Periksa input':output?'JSON valid':'Menunggu input'}</span></div>
          {error?<p role="alert" className="demo-error">{error}</p>:output?<pre aria-label="Hasil JSON">{output}</pre>:<p className="demo-empty">Masukkan JSON untuk melihat hasil format.</p>}
        </div>
      </div>
      <div className="demo-caption"><span>Coba langsung. Ubah input di atas.</span><span>JSON.parse / JSON.stringify</span></div>
    </div>
  </section>
}
