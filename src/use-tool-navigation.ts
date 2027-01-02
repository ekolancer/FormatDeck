import {useCallback,useEffect,useRef,useState,type MouseEvent} from 'react'

const historyIndex='formatdeckIndex'
const confirmLeave=()=>window.confirm(document.documentElement.lang==='en'?'Discard changes in all tabs and leave the editor?':'Perubahan di semua tab akan hilang. Tinggalkan editor?')

export function useToolNavigation(){
  const [hash,setHash]=useState(location.hash),[dirty,setDirty]=useState(false)
  const current=useRef(location.hash),index=useRef(history.state?.[historyIndex]??0),restoring=useRef(false),confirming=useRef(false),edited=useRef(false)
  const canLeave=()=>{
    if(confirming.current)return false
    if(!edited.current)return true
    confirming.current=true
    try{return confirmLeave()}finally{confirming.current=false}
  }
  const trackEdits=useCallback((value:boolean)=>{edited.current=value;setDirty(value)},[])
  const commit=useCallback((next:string)=>{
    current.current=next
    trackEdits(false)
    setHash(next)
    window.scrollTo(0,0)
  },[trackEdits])

  useEffect(()=>{
    history.replaceState({...history.state,[historyIndex]:index.current},'')
    const onHistory=()=>{
      if(confirming.current)return
      const next=location.hash,destination=history.state?.[historyIndex]
      if(restoring.current){if(next===current.current)restoring.current=false;return}
      if(next===current.current){if(typeof destination==='number')index.current=destination;return}
      if(!canLeave()){
        if(typeof destination==='number'&&destination!==index.current){
          restoring.current=true
          history.go(index.current-destination)
        }else history.replaceState({...history.state,[historyIndex]:index.current},'',current.current||'#')
        return
      }
      index.current=typeof destination==='number'?destination:index.current+1
      if(destination===undefined)history.replaceState({...history.state,[historyIndex]:index.current},'')
      commit(next)
    }
    addEventListener('popstate',onHistory)
    addEventListener('hashchange',onHistory)
    return()=>{removeEventListener('popstate',onHistory);removeEventListener('hashchange',onHistory)}
  },[commit])
  useEffect(()=>{
    if(!dirty)return
    const protect=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=true}
    addEventListener('beforeunload',protect)
    return()=>removeEventListener('beforeunload',protect)
  },[dirty])

  const navigate=(next:string,onNavigate?:()=>void)=>{
    if(restoring.current)return false
    if(next===current.current)return true
    if(!canLeave())return false
    history.pushState({...history.state,[historyIndex]:++index.current},'',next||'#')
    onNavigate?.()
    commit(next)
    return true
  }
  const followLink=(event:MouseEvent<HTMLElement>)=>{
    if(event.defaultPrevented||event.button!==0||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return
    const link=(event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
    if(!link||link.target||link.hasAttribute('download'))return
    event.preventDefault()
    navigate(link.hash)
  }
  return {hash,trackEdits,navigate,followLink}
}
