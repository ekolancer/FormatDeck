import {useEffect,useRef,useState} from 'react'
import * as THREE from 'three'
import {tools} from './tools'

const pipelineModes=['json','yaml','sql','csv'] as const
function AgentFlow({mode,run}:{mode:string;run:number}){
  const host=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const element=host.current
    if(!element||matchMedia('(max-width: 639px)').matches||!('WebGLRenderingContext' in window))return
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true})
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.setSize(element.clientWidth,element.clientHeight);element.appendChild(renderer.domElement)
    const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-6,6,2.4,-2.4,.1,20)
    camera.position.z=10
    const lineMat=new THREE.LineBasicMaterial({color:'#5688ff',transparent:true,opacity:.34})
    const stationMat=new THREE.MeshBasicMaterial({color:'#7785a0'})
    const pts=[new THREE.Vector3(-5,0,0),new THREE.Vector3(-2.5,0,0),new THREE.Vector3(0,0,0),new THREE.Vector3(2.5,0,0),new THREE.Vector3(5,0,0)]
    const curves=pts.slice(0,-1).map((point,index)=>new THREE.CatmullRomCurve3([point,new THREE.Vector3(point.x+.5,0,0),pts[index+1]]))
    curves.forEach(curve=>scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)),lineMat)))
    const stationGeo=new THREE.BoxGeometry(.32,.32,.12)
    const stations=pts.slice(1,4).map((point,index)=>{const node=new THREE.Mesh(stationGeo,stationMat.clone());node.position.copy(point);node.userData.stage=index;scene.add(node);return node})
    const packetGeo=new THREE.BoxGeometry(.12,.12,.1),packetMat=new THREE.MeshBasicMaterial({color:'#c4d2ff'})
    const packets=Array.from({length:6},(_,index)=>{const mesh=new THREE.Mesh(packetGeo,packetMat);scene.add(mesh);return{mesh,offset:index/6}})
    const started=performance.now(),duration=2200;let frame=0,active=true
    const draw=(now:number)=>{if(!active)return;const progress=reduced?1:Math.min((now-started)/duration,1);stations.forEach((station,index)=>{station.material.color.set(progress>(index+1)*.23?'#68d6bb':'#8c9ab6')});packets.forEach(({mesh,offset})=>{const p=Math.max(0,Math.min(1,(progress-offset*.22)*1.25));const curveIndex=Math.min(curves.length-1,Math.floor(p*curves.length));mesh.position.copy(curves[curveIndex].getPoint(Math.min(1,p*curves.length-curveIndex))) });renderer.render(scene,camera);if(!reduced&&progress<1)frame=requestAnimationFrame(draw)}
    const observer=new ResizeObserver(()=>{renderer.setSize(element.clientWidth,element.clientHeight);if(reduced)renderer.render(scene,camera)})
    observer.observe(element);draw(started)
    return()=>{active=false;cancelAnimationFrame(frame);observer.disconnect();scene.traverse(object=>{if(object instanceof THREE.Mesh||object instanceof THREE.Line){object.geometry.dispose();const mats=Array.isArray(object.material)?object.material:[object.material];mats.forEach(material=>material.dispose())}});renderer.dispose();renderer.domElement.remove()}
  },[mode,run])
  return <div className="agent-flow" ref={host} aria-hidden="true"/>
}

export function Hero(){
  const [mode,setMode]=useState<(typeof pipelineModes)[number]>('json'),[run,setRun]=useState(0),[input,setInput]=useState(tools.find(t=>t.id==='json')!.sample),[output,setOutput]=useState(''),[error,setError]=useState('')
  const selected=tools.find(tool=>tool.id===mode)!
  useEffect(()=>{let active=true;setOutput('');setError('');Promise.resolve().then(()=>selected.run(input)).then(result=>{if(active)setOutput(result)}).catch(()=>{if(active){setOutput('');setError(mode==='json'?'JSON belum valid. Periksa struktur input.':'Input belum valid untuk format ini. Periksa sintaks lalu coba lagi.')} });return()=>{active=false}},[selected,input,mode])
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
          <AgentFlow mode={mode} run={run}/>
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
      <div className="demo-caption"><span>Coba langsung. Ubah input di atas.</span><span>{mode==='json'?'JSON.parse / JSON.stringify':selected.name+' · diproses lokal'}</span></div>
    </div>
  </section>
}
