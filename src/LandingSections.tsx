import {useEffect,useState} from 'react'
import {useLandingVisual} from './use-landing-visual'
import {tools,type Tool} from './tools'
import {htmlPreviewDocument,staticPreviewMarkup} from './preview'

const categories=[...new Set(tools.map(tool=>tool.cat))]
const details:Record<string,[string,string]>={
  wa:['Preview pesan dengan sintaks tebal, miring, dan kutipan.','Pesan'],
  md:['Lihat heading, tabel, dan isi dokumen Markdown.','Preview'],
  html:['Jalankan potongan HTML dalam sandbox.','Preview'],
  csv:['Ubah baris CSV menjadi tabel Markdown.','Konversi'],
  clean:['Buang baris kosong dan duplikat, lalu urutkan teks.','Teks'],
  json:['Validasi JSON dan rapikan indentasinya.','Format'],
  'json-tree':['Buka dan tutup cabang objek atau array tanpa mengubah data.','Inspeksi'],
  'json-csv':['Ubah array objek datar menjadi tabel CSV.','Konversi'],
  'csv-json':['Ubah baris CSV menjadi objek JSON dengan nilai teks.','Konversi'],
  'yaml-json':['Ubah satu dokumen YAML menjadi JSON.','Konversi'],
  yaml:['Baca YAML atau JSON, keluarkan sebagai YAML.','Konversi'],
  sql:['Rapikan query dengan sintaks PostgreSQL.','Format'],
  jwt:['Baca header dan payload, tanpa verifikasi signature.','Decode'],
  b64:['Encode teks dan decode Base64 menjadi teks.','Konversi'],
  time:['Baca timestamp dalam UTC dan zona waktu Indonesia.','Waktu'],
  hash:['Hitung SHA-256, SHA-512, dan buat UUID v4.','Generate'],
  cron:['Jelaskan jadwal cron dalam bahasa Indonesia.','Jadwal'],
  'cron-builder':['Susun lima kolom cron dan lihat jadwal berikutnya dalam zona waktu pilihan.','Jadwal'],
  'json-schema':['Validasi JSON terhadap schema Draft-07.','Validasi'],
  'json-path':['Tampilkan lokasi dan nilai yang cocok dengan ekspresi JSONPath.','Inspeksi'],
  chmod:['Terjemahkan izin oktal menjadi notasi rwx.','Izin akses'],
  cidr:['Hitung netmask, network, dan rentang host IPv4.','Jaringan'],
  case:['Ubah teks ke camelCase, snake_case, dan format lain.','Teks'],
  diff:['Bandingkan dua teks untuk melihat baris yang berubah.','Perbandingan'],
  latex:['Render ekspresi LaTeX menjadi notasi matematika.','Preview'],
  mermaid:['Lihat diagram dari sintaks Mermaid.','Diagram'],
  regex:['Uji pola regex, posisi match, dan capture group.','Pencocokan'],
  ts:['Buat definisi tipe TypeScript dari data JSON.','Konversi'],
  url:['Encode URL dan escape karakter HTML.','Konversi'],
  invisible:['Tampilkan karakter Unicode yang tersembunyi.','Inspeksi'],
  color:['Ukur rasio kontras dan cek kelulusan WCAG AA.','Aksesibilitas'],
  env:['Ambil nama variabel dan tandai key duplikat.','Konfigurasi'],
  spf:['Urai record SPF atau DMARC untuk dibaca.','DNS'],
}

const paths:Record<string,string>={
    md:'M2 5h20v14H2z M5 15V9l3 4 3-4v6 M17 9v6m-2-2 2 2 2-2',
    html:'M8 6l-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18',
    csv:'M3 4h18v16H3zM3 9h18M3 14h18M10 9v11',
    clean:'M10 4h11M10 10h8M3 16h18M3 21h13M5 3v8m-3-4h6',
    json:'M9 3H7q-2 0-2 3v3q0 3-3 3 3 0 3 3v3q0 3 2 3h2M15 3h2q2 0 2 3v3q0 3 3 3-3 0-3 3v3q0 3-2 3h-2',
    sql:'M3 6a9 3 0 1 0 18 0 9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0',
    jwt:'M12 2l9 4v5q0 7-9 11-9-4-9-11V6zM12 8v7m-3-5 6 3m-6 0 6-3',
    yaml:'M3 5h3m4 0h11M7 12h3m4 0h7M7 19h3m4 0h7',
    time:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 6v6l4 2',
    hash:'M10 3 6 21M18 3l-4 18M4 9h17M3 15h17',
    diff:'M4 6h6M7 3v6M14 18h6M3 21 21 3',
    regex:'M14 3v12M9 6l10 6M9 12l10-6M4 18h2v2H4z',
    color:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 2v20M15 6v12M18 9v6',
    case:'M2 19 8 5l6 14M5 14h6M16 10q6-2 6 3v6m0-6q-8 0-6 5 3 3 6-1',
    mermaid:'M3 3h7v6H3zM14 15h7v6h-7zM6 9v9h8',

    Chat:'M4 4h16v12H9l-5 4V4Z M8 8h8 M8 12h5',
    Dokumen:'M6 3h8l4 4v14H6V3Z M14 3v5h4 M9 12h6 M9 16h6',
    Dev:'m8 6-6 6 6 6 M16 6l6 6-6 6 M14 3l-4 18',
    Ops:'M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6',
    Jaringan:'M9 3h6v6H9V3Z M3 15h6v6H3v-6Z M15 15h6v6h-6v-6Z M12 9v3 M6 15v-3h12v3',
  }
function ToolIcon({tool}:{tool:Tool}){
  return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"><path d={paths[tool.id]??paths[tool.cat]??paths.Dev}/></svg>
}

export function ProductShowcase(){
  const [id,setId]=useState('wa'),[preview,setPreview]=useState({html:'',error:'',loading:true})
  const visual=useLandingVisual()
  const selected=tools.find(tool=>tool.id===id)!
  useEffect(()=>{let active=true;setPreview({html:'',error:'',loading:true});Promise.resolve().then(()=>selected.run(selected.sample)).then(html=>{if(active)setPreview({html,error:'',loading:false})}).catch(()=>{if(active)setPreview({html:'',error:'Preview gagal dimuat. Buka editor untuk mencoba kembali.',loading:false})});return()=>{active=false}},[selected])
  return <section className="product-showcase" aria-labelledby="showcase-title">
    <div className="showcase-copy">
      <h2 id="showcase-title">Bukan cuma kode.<br/><span>Pesan juga perlu rapi.</span></h2>
      <p>Susun pesan WhatsApp atau periksa dokumen Markdown. Lihat sintaks dan hasilnya berdampingan.</p>
      <div className="preview-switch" aria-label="Pilih contoh workspace">
        {['wa','md'].map(value=><button key={value} aria-pressed={id===value} onClick={()=>setId(value)}>{value==='wa'?'WhatsApp':'Markdown'}</button>)}
      </div>
      <a href={'#'+id} className="showcase-link">Buka {selected.name}</a>
    </div>
    <div className="showcase-scene" aria-label={'Workspace '+selected.name+' dengan input dan hasil nyata'}>
      <div className="workspace-depth" ref={visual} aria-hidden="true"/>
      <div className="scene-panel scene-nav"><div className="scene-panel-head">Tool workspace <span>Daftar tool</span></div><ul>{categories.map(category=><li key={category}>{category}</li>)}</ul></div>
      <div className="scene-panel scene-editor"><div className="scene-panel-head">{selected.name} <span>Input</span></div><pre>{selected.sample}</pre></div>
      <div className="scene-panel scene-result" aria-busy={preview.loading}><div className="scene-panel-head">Hasil preview <span>Browser lokal</span></div>{preview.loading?<p role="status">Memuat preview…</p>:preview.error?<p role="alert">{preview.error}</p>:<iframe title={'Hasil preview '+selected.name} loading="lazy" width="560" height="180" sandbox="" referrerPolicy="no-referrer" srcDoc={htmlPreviewDocument('<style>body{margin:0;padding:16px;color:#173027;font:14px/1.7 system-ui,sans-serif;overflow-wrap:anywhere}h1{font-size:22px;margin:0 0 12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #a7b8ac;padding:6px;text-align:left}blockquote{margin:8px 0;padding-left:8px}code{font-family:monospace}</style>'+staticPreviewMarkup(preview.html))}/>}</div>
    </div>
  </section>
}

export function ToolCatalog(){
  const [category,setCategory]=useState('Semua'),[query,setQuery]=useState('')
  const [examples,setExamples]=useState(false)
  const visible=tools.filter(tool=>(category==='Semua'||category===tool.cat)&&(tool.id+' '+tool.name+' '+tool.cat+' '+details[tool.id]?.[0]).toLowerCase().includes(query.trim().toLowerCase()))
  return <section id="katalog" className="tool-directory" aria-labelledby="catalog-title">
    <div className="directory-heading"><div><h1 id="catalog-title">Katalog tools</h1><p>{tools.length} alat untuk kode, teks, dan data. Semua diproses di browser Anda.</p></div>
      <div className="catalog-search"><label htmlFor="catalog-search">Cari di katalog</label>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input id="catalog-search" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Cari nama atau fungsi tool…"/></div>
    </div>
    <div className="catalog-controls">
      <div className="category-filter" aria-label="Filter kategori tool">{['Semua',...categories].map(item=><button key={item} aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}<span>{item==='Semua'?tools.length:tools.filter(tool=>tool.cat===item).length}</span></button>)}</div>
      <label className="sample-toggle"><input type="checkbox" checked={examples} onChange={event=>setExamples(event.target.checked)}/> Tampilkan contoh</label>
    </div>
    <p className="catalog-count" role="status">{visible.length} tool ditampilkan{category==='Semua'?'':' dalam '+category}</p>
    <div className={examples?"tool-cards examples":"tool-cards"}>{visible.map(tool=><ToolCard key={tool.id} tool={tool}/>)}</div>
    {!visible.length&&<div className="catalog-empty"><h3>Tool tidak ditemukan.</h3><p>Ganti kata pencarian atau tampilkan semua kategori.</p><button className="landing-button" onClick={()=>{setCategory('Semua');setQuery('')}}>Reset pencarian</button></div>}
  </section>
}

function ToolCard({tool}:{tool:Tool}){
  const [description,kind]=details[tool.id]??['Buka tool untuk memproses input Anda.','Tool']
  const snippet=tool.id==='env'?'DB_HOST=\nDB_PASSWORD=\nDB_NAME=':tool.sample.split('\n').slice(0,3).join('\n')
  return <a href={'#'+tool.id} className={'tool-card tool-card-'+tool.cat.toLowerCase()}>
    <div className="tool-card-top"><ToolIcon tool={tool}/><span>{kind}</span><svg className="tool-open" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M7 17 17 7M7 7h10v10"/></svg></div>
    <div className="tool-specimen" aria-hidden="true">{tool.id==='color'?<div className="color-specimen"><span style={{background:'#18B879'}}/><span style={{background:'#08140F'}}/><code>#18B879 / #08140F</code></div>
      :tool.id==='wa'?<div className="message-specimen"><strong>Pengumuman</strong><p><em>Rapat</em> pukul <s>09.00</s> 10.00</p><small>Harap hadir</small></div>
      :tool.id==='md'||tool.id==='csv'?<table className="table-specimen"><thead><tr>{(tool.id==='md'?['A','B']:['nama','kota']).map(value=><th key={value}>{value}</th>)}</tr></thead><tbody><tr>{(tool.id==='md'?['1','2']:['Budi','Jakarta']).map(value=><td key={value}>{value}</td>)}</tr></tbody></table>
      :tool.id==='mermaid'?<svg width="300" height="80" viewBox="0 0 300 80" fill="none"><g stroke="currentColor" strokeWidth="1.5"><rect x="1" y="20" width="78" height="40" rx="6"/><rect x="111" y="20" width="78" height="40" rx="6"/><rect x="221" y="20" width="78" height="40" rx="6"/><path d="M79 40h32m-7-5 7 5-7 5M189 40h32m-7-5 7 5-7 5"/></g><g fill="currentColor" fontSize="12" textAnchor="middle"><text x="40" y="45">Input</text><text x="150" y="45">Parser</text><text x="260" y="45">Preview</text></g></svg>
      :tool.id==='diff'?<div className="diff-specimen"><span>  satu</span><del>- dua</del><ins>+ tiga</ins></div>
      :<pre>{snippet}</pre>}</div>
    <h2>{tool.name}</h2><p>{description}</p>
  </a>
}

export function WorkflowSection(){
  return <section className="workflow-section" aria-labelledby="workflow-title">
    <div className="workflow-heading"><h2 id="workflow-title">Dari input mentah<br/>ke hasil siap pakai.</h2><p>Input diproses di browser. Tool favorit bisa Anda pin, lalu buka kembali lewat pencarian.</p></div>
    <div className="workflow-track" aria-label="Alur penggunaan formatter">
      <div><svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M5 3h10l4 4v14H5V3Zm10 0v5h4M8 12h8M8 16h5"/></svg><h3>Tempel input</h3><p>Pakai data Anda atau contoh bawaan.</p></div>
      <div><svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="m4 8 4 4-4 4M12 7h8M12 12h5M12 17h8"/></svg><h3>Periksa hasil</h3><p>Format dan preview mengikuti input.</p></div>
      <div><svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M8 8h12v13H8V8ZM16 8V3H3v14h5"/></svg><h3>Salin untuk dipakai</h3><p>Ambil hasil lewat tombol Salin hasil.</p></div>
    </div>
    <div className="workflow-action"><p>Mulai dengan pesan yang sedang Anda tulis.</p><a href="#wa" className="landing-button landing-button-primary">Buka WhatsApp Formatter</a></div>
  </section>
}
