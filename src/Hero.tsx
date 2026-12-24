import {useEffect,useRef} from 'react'

function useScene(ref:React.RefObject<HTMLCanvasElement|null>){
  useEffect(()=>{
    let stop=()=>{},dead=false
    import('three').then(T=>{
      const el=ref.current;if(dead||!el)return
      let r:InstanceType<typeof T.WebGLRenderer>
      try{r=new T.WebGLRenderer({canvas:el,antialias:true,alpha:true})}catch{return}
      const scene=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.1,100),g=new T.Group();cam.position.z=12;scene.add(g)
      const box=(w:number,h:number,x:number,y:number,z:number,color:number,edge=false)=>{
        const geo=new T.BoxGeometry(w,h,.08),m=new T.Mesh(geo,new T.MeshBasicMaterial({color}));m.position.set(x,y,z);g.add(m)
        if(edge)m.add(new T.LineSegments(new T.EdgesGeometry(geo),new T.LineBasicMaterial({color:0xbcc8d8})))}
      box(4.6,3,0,0,0,0xffffff,true);box(4.6,3,.5,.5,-.9,0xf4f7fb,true);box(4.6,3,1,1,-1.8,0xeaeff6,true)
      ;[[1.4,0x0b7a52],[3.4,0xa8b4c4],[2.8,0xa8b4c4],[1.9,0x3b5bdb]].forEach(([w,c],i)=>box(w,.14,-1.9+w/2,.9-i*.5,.12,c))
      const tick=(x:number)=>g.add(new T.Line(new T.BufferGeometry().setFromPoints([[x,-1.05],[x+.13,-1.18],[x+.42,-.88]].map(([a,b])=>new T.Vector3(a,b,.12))),new T.LineBasicMaterial({color:0x1d8fc4})))
      tick(1.35);tick(1.55)
      const still=matchMedia('(prefers-reduced-motion: reduce)').matches
      let px=0,py=0,visible=true
      const draw=(t=0)=>{if(!visible)return;const s=still?0:t/1000;g.rotation.y+=(-.38+px*.18-g.rotation.y)*(still?1:.05);g.rotation.x+=(.12+py*.1-g.rotation.x)*(still?1:.05);g.children.forEach((c,i)=>{if(i>2)c.position.z=.12+Math.sin(s+i)*.05});r.render(scene,cam)}
      const size=()=>{const {clientWidth:w,clientHeight:h}=el;r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()
        const wide=w>=1024,halfH=Math.tan(17.5*Math.PI/180)*12;g.position.set(wide?halfH*cam.aspect*.45:0,wide?0:2,0);g.scale.setScalar(wide?1:Math.min(.6,cam.aspect));draw()}
      const move=(e:PointerEvent)=>{px=e.clientX/innerWidth-.5;py=e.clientY/innerHeight-.5}
      const ro=new ResizeObserver(size);ro.observe(el)
      const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting});io.observe(el)
      if(!still){addEventListener('pointermove',move);r.setAnimationLoop(draw)}
      stop=()=>{ro.disconnect();io.disconnect();removeEventListener('pointermove',move);r.setAnimationLoop(null);scene.traverse(o=>{const m=o as import('three').Mesh;m.geometry?.dispose();(m.material as import('three').Material|undefined)?.dispose()});r.dispose()}
    }).catch(()=>{})
    return()=>{dead=true;stop()}
  },[ref])
}

export function Hero(){
  const ref=useRef<HTMLCanvasElement>(null);useScene(ref)
  return <section className="grid-bg relative min-h-[max(640px,100svh)] overflow-clip border-b border-line">
    <canvas ref={ref} aria-hidden className="absolute inset-0 z-0 size-full"/>
    <div className="pointer-events-none absolute inset-0 z-1 bg-linear-to-t from-white via-white/80 to-transparent lg:bg-linear-to-r"/>
    <div className="relative z-2 mx-auto flex min-h-[max(640px,100svh)] max-w-7xl items-end px-6 pb-16 lg:items-center lg:pb-0">
      <div className="max-w-[540px]">
        <h1 className="text-4xl font-bold leading-[1.08] tracking-[-0.025em] sm:text-6xl">Format pesan WhatsApp sepresisi editor kode.</h1>
        <p className="mt-5 max-w-[56ch] text-muted">Tulis dengan sintaks WhatsApp dan lihat hasilnya seketika. Teks Anda diproses di browser.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#wa" className="btn primary px-5 py-2.5">Buka formatter</a>
          <button className="btn px-5 py-2.5" onClick={()=>document.getElementById('katalog')?.scrollIntoView({behavior:'smooth'})}>Lihat semua tool</button>
        </div>
      </div>
    </div>
  </section>
}
