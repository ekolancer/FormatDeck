import {processTool,type Settings} from './processing'
import {tools} from './tools'

type Request={id:string;input:string;settings:Settings}
type Response={result?:string;warning?:string;error?:{name:string;message:string;pos?:number;linePos?:{line:number;col:number}[]}}

self.onmessage=async(event:MessageEvent<Request>)=>{
  const {id,input,settings}=event.data
  try{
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
