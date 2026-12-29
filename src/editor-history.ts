import {useRef} from 'react'

export type EditorSelection={start:number;end:number}
export type EditorSnapshot=EditorSelection&{text:string}

type EditGroup={kind:string;end:number;time:number}
// Keep snapshots bounded without serializing or persisting editor content.
const historyBudget=16*1024*1024

export function useEditorHistory(){
  const state=useRef<{undo:EditorSnapshot[];redo:EditorSnapshot[];group?:EditGroup}>({undo:[],redo:[]}).current
  const record=(before:EditorSnapshot,after:EditorSelection,kind?:string)=>{
    const time=performance.now(),group=state.group
    if(!kind||group?.kind!==kind||group.end!==before.start||before.start!==before.end||time-group.time>650)state.undo.push(before)
    state.group=kind&&after.start===after.end?{kind,end:after.end,time}:undefined
    state.redo=[]
    let size=0,keep=0
    for(let i=state.undo.length-1;i>=0&&keep<100;i--){
      size+=state.undo[i].text.length
      if(size>historyBudget)break
      keep++
    }
    if(state.undo.length>keep)state.undo.splice(0,state.undo.length-keep)
  }
  const move=(direction:'undo'|'redo',current:EditorSnapshot)=>{
    const previous=state[direction].pop()
    if(previous){
      state[direction==='undo'?'redo':'undo'].push(current)
      state.group=undefined
    }
    return previous
  }
  return {record,move,canUndo:state.undo.length>0,canRedo:state.redo.length>0,breakGroup:()=>{state.group=undefined}}
}
