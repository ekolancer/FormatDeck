import {jsonPathSample,schemaSample} from './analysis-options'
import {loadModule} from './load-module'
import {formatTextDiff} from './text-diff'
import type {Tool} from './tools'

export type Settings={
  indent:'2'|'4'|'tab'
  minify:boolean
  dialect:'postgresql'|'mysql'|'sqlite'|'tsql'|'sql'
  keywordCase:'upper'|'lower'|'preserve'
  textCase:'all'|'upper'|'lower'|'title'|'camel'|'snake'|'kebab'
  schema?:string
  jsonPath?:string
  cronZone?:string
}
export const defaultSettings:Settings={indent:'2',minify:false,dialect:'postgresql',keywordCase:'upper',textCase:'all'}

export async function processTool(tool:Tool,input:string,settings:Settings,onWarning?:(warning?:string)=>void):Promise<string>{
  switch(tool.id){
    case 'diff':return formatTextDiff(input)
    case 'json-schema':return (await loadModule(()=>import('./json-analysis'))).validateJsonSchema(input,settings.schema??schemaSample)
    case 'json-path':return (await loadModule(()=>import('./json-analysis'))).exploreJsonPath(input,settings.jsonPath??jsonPathSample)
    case 'cron-builder':return (await loadModule(()=>import('./cron-builder'))).previewCron(input,settings.cronZone)
    case 'json':return (await loadModule(()=>import('./data-formatters'))).formatJsonText(input,settings.indent,settings.minify,onWarning)
    case 'yaml':return (await loadModule(()=>import('./data-formatters'))).formatYamlText(input,settings.indent)
    case 'csv':return (await loadModule(()=>import('./data-formatters'))).formatCsvMarkdown(input)
    case 'b64':return tool.run(input)
    case 'sql':return (await loadModule(()=>import('sql-formatter'))).format(input,{
      language:settings.dialect,keywordCase:settings.keywordCase,
      tabWidth:settings.indent==='4'?4:2,useTabs:settings.indent==='tab'
    })
    case 'case':{
      if(settings.textCase==='all')return tool.run(input)
      if(settings.textCase==='upper')return input.toUpperCase()
      if(settings.textCase==='lower')return input.toLowerCase()
      const words=input.replace(/([a-z0-9])([A-Z])/g,'$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(word=>word.toLowerCase())
      const cap=(word:string)=>word.charAt(0).toUpperCase()+word.slice(1)
      if(settings.textCase==='title')return words.map(cap).join(' ')
      if(settings.textCase==='camel')return words.map((word,index)=>index?cap(word):word).join('')
      return words.join(settings.textCase==='snake'?'_':'-')
    }
    default:return tool.run(input,onWarning)
  }
}

// Offsets and columns use UTF-16, matching JSON.parse and textarea selections.
function locationAt(input:string,offset:number){
  let line=1,start=0
  for(const match of input.matchAll(/\r\n|\r|\n/g)){
    const next=match.index+match[0].length
    if(next>offset)break
    line++;start=next
  }
  return {line,column:offset-start+1,offset}
}
function offsetAt(input:string,line:number,column:number):number|undefined{
  let current=1,start=0
  for(const match of input.matchAll(/\r\n|\r|\n/g)){
    if(current===line)return column<=match.index-start+1?start+column-1:undefined
    current++;start=match.index+match[0].length
  }
  if(current===line&&column<=input.length-start+1)return start+column-1
}
// Recent V8 omits positions for unexpected tokens. Scan JSON grammar only after
// matching its actual exception; token searches alone mislocate repeated tokens.
function jsonErrorOffset(input:string):number{
  let offset=0
  const stack=['value']
  const space=()=>{while(/[\t\n\r ]/.test(input[offset]??'x'))offset++}
  const fail=()=>offset
  while(stack.length){
    space()
    const state=stack.pop()!,char=input[offset]
    if(state==='key'||state==='firstKey'){
      if(state==='firstKey'&&char==='}'){offset++;stack.pop();continue}
      if(char!=='"')return fail()
      stack.push(':','string');continue
    }
    if(state==='objectEnd'||state==='arrayEnd'){
      if(char===(state==='objectEnd'?'}':']')){offset++;continue}
      if(char!==',')return fail()
      offset++;stack.push(state,state==='objectEnd'?'key':'value');continue
    }
    if(state===':'){
      if(char!==':')return fail()
      offset++;stack.push('value');continue
    }
    if(state==='firstValue'&&char===']'){offset++;stack.pop();continue}
    if(state==='value'||state==='firstValue'){
      if(char==='{'){offset++;stack.push('objectEnd','firstKey');continue}
      if(char==='['){offset++;stack.push('arrayEnd','firstValue');continue}
    }
    if(char==='"'){
      const token=/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/y
      token.lastIndex=offset
      const match=token.exec(input)
      if(!match)return fail()
      offset=token.lastIndex;continue
    }
    if(state==='string')return fail()
    const literal=char==='t'?'true':char==='f'?'false':char==='n'?'null':undefined
    if(literal){
      for(const expected of literal){if(input[offset]!==expected)return fail();offset++}
      continue
    }
    const number=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
    number.lastIndex=offset
    if(!number.exec(input))return fail()
    offset=number.lastIndex
  }
  space();return offset
}
export function errorDetails(error:unknown,input:string):{message:string;line?:number;column?:number;offset?:number}{
  const detail=error!==null&&typeof error==='object'?error as {message?:unknown;name?:unknown;linePos?:unknown;pos?:unknown;position?:unknown}:{}
  const message=typeof detail.message==='string'?detail.message:String(error)
  const point=Array.isArray(detail.linePos)?detail.linePos[0]:undefined
  if(point&&Number.isInteger(point.line)&&point.line>0&&Number.isInteger(point.col)&&point.col>0){
    const offset=offsetAt(input,point.line,point.col)
    return {message,line:point.line,column:point.col,...(offset===undefined?{}:{offset})}
  }
  const position=Array.isArray(detail.pos)?detail.pos[0]:detail.pos??detail.position
  const match=message.match(/\bposition\s+(\d+)\b/i)
  const offset=typeof position==='number'?position:match?Number(match[1]):undefined
  if(offset!==undefined&&Number.isInteger(offset)&&offset>=0&&offset<=input.length)return {message,...locationAt(input,offset)}
  const coordinates=message.match(/\bline\s+(\d+)\s*(?:,\s*)?column\s+(\d+)\b/i)
  if(coordinates){
    const line=Number(coordinates[1]),column=Number(coordinates[2])
    if(line>0&&column>0){
      const offset=offsetAt(input,line,column)
      return {message,line,column,...(offset===undefined?{}:{offset})}
    }
  }
  if(detail.name==='SyntaxError'&&/unexpected end of (?:JSON input|JSON data|data)/i.test(message))return {message,...locationAt(input,input.length)}
  if(detail.name==='SyntaxError'&&/^(?:Unexpected token .+|".*") is not valid JSON$/s.test(message)){
    try{JSON.parse(input)}catch(native){
      if(native instanceof SyntaxError&&native.message===message)return {message,...locationAt(input,jsonErrorOffset(input))}
    }
  }
  return {message}
}

// Retain selection inside outer markers; empty selections leave caret between markers.
export function formatSelection(input:string,start:number,end:number,kind:'bold'|'italic'|'strike'|'mono'|'quote'):{text:string;start:number;end:number}{
  if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<start||end>input.length)throw new RangeError('Rentang seleksi tidak valid')
  if(kind==='quote'){
    let first=0,last=input.length
    const anchor=end>start?end-1:start
    for(const match of input.matchAll(/\r\n|\r|\n/g)){
      const next=match.index+match[0].length
      if(next<=start)first=next
      if(next>anchor){last=match.index;break}
    }
    const replacement=input.slice(first,last).split(/(\r\n|\r|\n)/).map((part,index)=>index%2?part:'> '+part).join('')
    return {text:input.slice(0,first)+replacement+input.slice(last),start:first+2,end:first+replacement.length}
  }
  const marker={bold:'*',italic:'_',strike:'~',mono:'```'}[kind]
  if(start===end)return {text:input.slice(0,start)+marker+marker+input.slice(end),start:start+marker.length,end:start+marker.length}
  const parts=input.slice(start,end).split(/(\r\n|\r|\n)/)
  const replacement=parts.map((part,index)=>{
    if(index%2||!part.trim())return part
    const match=part.match(/^(\s*)(.*?)(\s*)$/)!
    return match[1]+marker+match[2]+marker+match[3]
  }).join('')
  const first=parts[0],last=parts[parts.length-1]
  return {
    text:input.slice(0,start)+replacement+input.slice(end),
    start:start+(first.trim()?first.length-first.trimStart().length+marker.length:0),
    end:start+replacement.length-(last.trim()?last.length-last.trimEnd().length+marker.length:0)
  }
}

export const MAX_FILE_BYTES=5*1024*1024
export function decodeTextFile(bytes:Uint8Array):string{
  if(bytes.byteLength>MAX_FILE_BYTES)throw new Error('Ukuran file melebihi 5 MiB')
  let text:string
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{throw new Error('File bukan teks UTF-8 yang valid. Input tidak diubah.')}
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u.test(text))throw new Error('File mengandung karakter kontrol biner')
  return text
}
export function outputFile(toolId:string):{extension:string;mime:string}{
  switch(toolId){
    case 'json':case 'json-schema':case 'json-path':case 'json-tree':case 'csv-json':case 'yaml-json':case 'jwt':case 'invisible':return {extension:'json',mime:'application/json'}
    case 'json-csv':return {extension:'csv',mime:'text/csv;charset=utf-8'}
    case 'yaml':return {extension:'yaml',mime:'application/yaml'}
    case 'sql':return {extension:'sql',mime:'application/sql'}
    case 'csv':return {extension:'md',mime:'text/markdown'}
    case 'wa':return {extension:'txt',mime:'text/plain;charset=utf-8'}
    case 'ts':return {extension:'ts',mime:'text/plain;charset=utf-8'}
    case 'md':case 'html':case 'latex':return {extension:'html',mime:'text/html;charset=utf-8'}
    case 'mermaid':return {extension:'svg',mime:'image/svg+xml'}
    default:return {extension:'txt',mime:'text/plain'}
  }
}
