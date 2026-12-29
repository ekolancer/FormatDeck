import {processTool} from './processing'
import type {WorkerRequest} from './processing-client'
import {compareText} from './text-diff'
import {tools} from './tools'
type Response={result?:string;warning?:string;error?:{name:string;message:string;pos?:number;linePos?:{line:number;col:number}[]}}

self.onmessage=async({data}:MessageEvent<WorkerRequest>)=>{
  try{
    if('before' in data){self.postMessage({result:compareText(data.before,data.after)} satisfies Response);return}
    const {id,input,settings}=data
    const tool=tools.find(item=>item.id===id)
    if(!tool)throw new Error(`Tool tidak ditemukan: ${id}`)
    let warning:string|undefined
    const result=await processTool(tool,input,settings,value=>{warning=value})
    self.postMessage({result,warning} satisfies Response)
  }catch(error){
    const value=error instanceof Error?error:new Error(String(error))
    const detail=value as Error&{pos?:number;linePos?:{line:number;col:number}[]}
    self.postMessage({error:{name:value.name,message:value.message,pos:detail.pos,linePos:detail.linePos}} satisfies Response)
  }
}
