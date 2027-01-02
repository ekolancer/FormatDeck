import {useCallback,useEffect,useRef,useState,type ComponentProps} from 'react'
import {Workspace} from './Workspace'
import {useText} from './language'

type Props=ComponentProps<typeof Workspace>
type DocumentTab={id:number;edited:boolean}

export function Documents(props:Props){
  const t=useText()
  const [tabs,setTabs]=useState<DocumentTab[]>([{id:1,edited:false}])
  const [active,setActive]=useState(1)
  const next=useRef(2)
  const selected=useRef<HTMLButtonElement>(null)
  const index=tabs.findIndex(tab=>tab.id===active)
  const update=useCallback((id:number,edited:boolean)=>{
    setTabs(list=>list.some(tab=>tab.id===id&&tab.edited!==edited)
      ?list.map(tab=>tab.id===id?{id,edited}:tab):list)
  },[])
  const {onDirtyChange}=props
  useEffect(()=>onDirtyChange?.(tabs.some(tab=>tab.edited)),[tabs,onDirtyChange])
  useEffect(()=>{
    selected.current?.scrollIntoView({block:'nearest',inline:'nearest'})
    document.getElementById('workspace-input')?.focus({preventScroll:true})
  },[active])
  const add=()=>{
    const id=next.current++
    setTabs([...tabs,{id,edited:false}])
    setActive(id)
  }
  const close=()=>{
    if(tabs.length===1)return
    if(tabs[index].edited&&!confirm(t('Tutup tab dan buang perubahan?','Close tab and discard edits?')))return
    setTabs(tabs.filter(tab=>tab.id!==active))
    setActive(tabs[index-1]?.id??tabs[1].id)
  }
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if(e.defaultPrevented||e.isComposing||!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||document.querySelector('dialog[open],.workspace-expanded')||document.fullscreenElement)return
      if(e.code==='KeyN')add()
      else if(e.code==='KeyW')close()
      else if(e.code==='BracketRight'||e.code==='BracketLeft'){
        const offset=e.code==='BracketRight'?1:-1
        setActive(tabs[(index+offset+tabs.length)%tabs.length].id)
      }else return
      e.preventDefault()
    }
    addEventListener('keydown',shortcut)
    return ()=>removeEventListener('keydown',shortcut)
  })
  return <div className="documents">
    <div className="document-bar" role="group" aria-label={t('Tab dokumen','Document tabs')}>
      <div className="document-list">
        {tabs.map(tab=><button key={tab.id} ref={tab.id===active?selected:null} aria-pressed={tab.id===active} onClick={()=>setActive(tab.id)}>
          {t('Dokumen','Document')} {tab.id}{tab.edited?' •':''}
        </button>)}
      </div>
      <button onClick={add} aria-keyshortcuts="Alt+N" title="Alt+N">+ {t('Tab baru','New tab')}</button>
      {tabs.length>1&&<button onClick={close} aria-keyshortcuts="Alt+W" title="Alt+W" aria-label={t('Tutup tab','Close tab')}>×</button>}
    </div>
    {tabs.map(tab=><Document key={tab.id} {...props} initialInput={tab.id===1?props.initialInput:''} id={tab.id} update={update} active={tab.id===active}/>)}
  </div>
}

function Document({id,active,update,...props}:Props & {id:number;active:boolean;update:(id:number,value:boolean)=>void}){
  const dirty=useCallback((value:boolean)=>update(id,value),[id,update])
  return <Workspace {...props} active={active} controls={active?props.controls:undefined} onDirtyChange={dirty} blank={id!==1}/>
}
