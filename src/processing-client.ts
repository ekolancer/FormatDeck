import {ModuleLoadError} from './load-module'
import type {Tool} from './tools'
import type {Settings} from './processing'

export type WorkerRequest={id:string;input:string;settings:Settings}|{before:string;after:string}
type WorkerResult={result?:string;warning?:string;error?:{name:string;message:string;pos?:number;linePos?:{line:number;col:number}[]}}

export function shouldUseWorker(toolId:string,input:string):boolean{
  if(toolId==='json-schema'||toolId==='json-path'||toolId==='cron-builder')return true
  if(toolId==='diff'){
    if(input.length>=64*1024)return true
    const parts=input.split(/^=====$/m)
    if(parts.length!==2)return false
    const lines=parts.map(part=>part.replace(/^\n|\n$/g,'').split('\n').length)
    return lines[0]*lines[1]>=40_000
  }
  return input.length>=64*1024&&['clean','json','yaml','sql','csv','b64','json-tree','json-csv','csv-json','yaml-json'].includes(toolId)
}

export function processInWorker(tool:Tool,input:string,settings:Settings,signal:AbortSignal,onWarning?:(warning?:string)=>void):Promise<string>{
  return runProcessingWorker({id:tool.id,input,settings},signal,onWarning)
}

export function compareInWorker(before:string,after:string,signal:AbortSignal):Promise<string>{
  return runProcessingWorker({before,after},signal)
}

function runProcessingWorker(request:WorkerRequest,signal:AbortSignal,onWarning?:(warning?:string)=>void):Promise<string>{
  return new Promise((resolve,reject)=>{
    if(signal.aborted){reject(new DOMException('Proses dibatalkan','AbortError'));return}
    const worker=new Worker(new URL('./processing.worker.ts',import.meta.url),{type:'module'})
    let settled=false
    const finish=()=>{if(settled)return;settled=true;clearTimeout(timeout);signal.removeEventListener('abort',abort);worker.terminate()}
    const fail=(error:Error)=>{finish();reject(error)}
    const abort=()=>fail(new DOMException('Proses dibatalkan','AbortError'))
    const timeout=setTimeout(()=>fail(new Error('Pemrosesan melewati batas 30 detik. Input tetap tersedia.')),30000)
    signal.addEventListener('abort',abort,{once:true})
    worker.onmessage=({data}:MessageEvent<WorkerResult>)=>{
      finish()
      if(data.error){const error=Object.assign(new Error(data.error.message),{name:data.error.name,pos:data.error.pos,linePos:data.error.linePos});reject(error);return}
      onWarning?.(data.warning)
      resolve(data.result??'')
    }
    worker.onerror=event=>{event.preventDefault();fail(new ModuleLoadError(event.error??event.message))}
    signal.aborted?abort():worker.postMessage(request)
  })
}
