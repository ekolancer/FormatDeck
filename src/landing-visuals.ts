import * as THREE from 'three'

export type LandingVisual={setActive:(active:boolean)=>void;dispose:()=>void}

function flow(){
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-6,6,2.4,-2.4,.1,20)
  camera.position.z=10
  const lineMaterial=new THREE.LineBasicMaterial({color:'#5688ff',transparent:true,opacity:.34})
  const points=[-5,-2.5,0,2.5,5].map(x=>new THREE.Vector3(x,0,0))
  const curves=points.slice(0,-1).map((point,index)=>new THREE.CatmullRomCurve3([point,new THREE.Vector3(point.x+.5,0,0),points[index+1]]))
  curves.forEach(curve=>scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)),lineMaterial)))
  const stationGeometry=new THREE.BoxGeometry(.32,.32,.12)
  const stations=points.slice(1,4).map(point=>{
    const mesh=new THREE.Mesh(stationGeometry,new THREE.MeshBasicMaterial({color:'#7785a0'}))
    mesh.position.copy(point);scene.add(mesh);return mesh
  })
  const packetGeometry=new THREE.BoxGeometry(.12,.12,.1),packetMaterial=new THREE.MeshBasicMaterial({color:'#c4d2ff'})
  const packets=Array.from({length:6},()=>{
    const mesh=new THREE.Mesh(packetGeometry,packetMaterial);scene.add(mesh);return mesh
  })
  return {scene,camera,step:(elapsed:number)=>{
    const progress=Math.min(elapsed/2200,1)
    stations.forEach((station,index)=>station.material.color.set(progress>(index+1)*.23?'#68d6bb':'#8c9ab6'))
    packets.forEach((mesh,index)=>{
      const position=Math.max(0,Math.min(1,(progress-index/6*.22)*1.25))*curves.length
      const curve=Math.min(curves.length-1,Math.floor(position))
      mesh.position.copy(curves[curve].getPoint(position-curve))
    })
    return progress<1
  }}
}

function depth(element:HTMLDivElement,requestDraw:()=>void){
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,100)
  camera.position.set(0,0,11)
  const rig=new THREE.Group();scene.add(rig)
  const sheets=[{x:-1.6,y:.25,z:-1.1,color:'#18243b'},{x:0,y:0,z:0,color:'#202d46'},{x:1.55,y:-.3,z:1,color:'#24334c'}]
  sheets.forEach(({x,y,z,color},index)=>{
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(3.9,2.65),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.94}))
    panel.position.set(x,y,z);panel.rotation.y=-.12;rig.add(panel)
    const ink=new THREE.MeshBasicMaterial({color:index===2?'#8bcdbb':'#aab8d1',transparent:true,opacity:.8})
    for(let row=0;row<6;row++){
      const width=1.1+((row*37+index*23)%11)/10,line=new THREE.Mesh(new THREE.PlaneGeometry(width,.025),ink)
      line.position.set(x-1.2+width/2,y+.78-row*.24,z+.02);rig.add(line)
    }
  })
  let x=0,y=0
  const move=(event:PointerEvent)=>{
    const rect=element.getBoundingClientRect()
    x=Math.max(-1,Math.min(1,(event.clientX-rect.left)/rect.width*2-1))*.07
    y=Math.max(-1,Math.min(1,(event.clientY-rect.top)/rect.height*2-1))*-.05
    requestDraw()
  }
  const leave=()=>{x=0;y=0;requestDraw()}
  const parent=element.parentElement??element
  parent.addEventListener('pointermove',move)
  parent.addEventListener('pointerleave',leave)
  return {scene,camera,step:()=>{
    const dx=x-rig.rotation.y,dy=y-rig.rotation.x
    if(Math.max(Math.abs(dx),Math.abs(dy))<.0005){rig.rotation.set(y,x,0);return false}
    rig.rotation.y+=dx*.09;rig.rotation.x+=dy*.09
    return true
  },cleanup:()=>{
    parent.removeEventListener('pointermove',move)
    parent.removeEventListener('pointerleave',leave)
  }}
}

export function mountLandingVisual(element:HTMLDivElement,canvas:HTMLCanvasElement,context:WebGL2RenderingContext,kind:'flow'|'depth'):LandingVisual{
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,kind==='flow'?1.25:1.5))
  let active=false,frame=0,elapsed=0,last=0,disposed=false,needsResize=true
  const requestDraw=()=>{if(active&&!disposed&&!frame)frame=requestAnimationFrame(draw)}
  const {scene,camera,step,...visual}=kind==='flow'?flow():depth(element,requestDraw)
  const resize=new ResizeObserver(()=>{needsResize=true;requestDraw()})
  function draw(now:number){
    frame=0
    if(!active||disposed)return
    if(needsResize){
      const width=element.clientWidth,height=element.clientHeight
      if(!width||!height)return
      if(camera instanceof THREE.PerspectiveCamera){camera.aspect=width/height;camera.updateProjectionMatrix()}
      renderer.setSize(width,height,false)
      needsResize=false
    }
    if(last)elapsed+=now-last
    last=now
    const more=step(elapsed)
    renderer.render(scene,camera)
    if(more)requestDraw()
  }
  resize.observe(element)
  element.appendChild(canvas)
  return {
    setActive(value){
      if(active===value||disposed)return
      active=value;last=0
      canvas.hidden=!value
      if(value)requestDraw()
      else{cancelAnimationFrame(frame);frame=0}
    },
    dispose(){
      if(disposed)return
      disposed=true
      cancelAnimationFrame(frame)
      resize.disconnect()
      if('cleanup' in visual)visual.cleanup?.()
      const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>()
      scene.traverse(object=>{
        if(object instanceof THREE.Mesh||object instanceof THREE.Line){
          geometries.add(object.geometry)
          for(const material of Array.isArray(object.material)?object.material:[object.material])materials.add(material)
        }
      })
      geometries.forEach(geometry=>geometry.dispose())
      materials.forEach(material=>material.dispose())
      renderer.dispose()
      if(!context.isContextLost())renderer.forceContextLoss()
      canvas.remove()
    }
  }
}
