import type {Node} from 'jsonc-parser'
import type {JsonValue} from 'jsonpath-rfc9535'
import type {Schema,OutputUnit} from '@cfworker/json-schema'
import draft07 from './draft-07.schema.json'
import {parseJsonTree} from './data-formatters'
import {loadModule} from './load-module'

const locate=(text:string,node:Node)=>text.slice(node.offset,node.offset+node.length)

function decimal(token:string){
  const [digits,exp='0']=token.split(/e/i),[whole,fraction='']=digits.split('.')
  const coefficient=(whole+fraction).replace(/^(-?)0+(?=\d)/,'$1')
  if(/^[-]?0$/.test(coefficient))return '0'
  const trimmed=coefficient.replace(/0+$/,'')
  return trimmed+'e'+(BigInt(exp)-BigInt(fraction.length)+BigInt(coefficient.length-trimmed.length))
}

function readJson(text:string,parser:typeof import('jsonc-parser'),exactNumbers:boolean){
  const tree=parseJsonTree(text,parser)
  let count=0
  const check=(node:Node,depth:number)=>{
    if(++count>100_000||depth>100)throw Error('JSON melebihi 100.000 simpul atau 100 tingkat.')
    if(node.type==='object'){
      const keys=new Set<string>()
      for(const property of node.children??[]){
        const key=property.children![0]
        if(keys.has(key.value))throw Object.assign(new SyntaxError('Kunci JSON duplikat tidak didukung.'),{pos:key.offset})
        keys.add(key.value)
      }
    }else if(exactNumbers&&node.type==='number'){
      const token=locate(text,node),number=node.value as number
      if(!Number.isFinite(number)||token.length>1024||decimal(token)!==decimal(String(number))||Number.isInteger(number)&&!Number.isSafeInteger(number)){
        throw Object.assign(new RangeError('Angka di luar presisi yang didukung. Gunakan string untuk angka ini.'),{pos:node.offset})
      }
    }
    for(const child of node.children??[])check(child,depth+1)
  }
  check(tree,0)
  return {tree,value:JSON.parse(text) as JsonValue}
}

export async function validateJsonSchema(input:string,schemaText:string):Promise<string>{
  if(schemaText.length>32_768)throw Error('Schema melebihi 32.768 karakter.')
  const [{Validator,dereference},parser]=await Promise.all([loadModule(()=>import('@cfworker/json-schema')),loadModule(()=>import('jsonc-parser'))])
  const {value}=readJson(input,parser,true)
  let schema:JsonValue
  try{schema=readJson(schemaText,parser,true).value}catch(error){throw Error('Schema tidak valid: '+(error instanceof Error?error.message:String(error)))}
  if(typeof schema!=='boolean'&&(!schema||typeof schema!=='object'||Array.isArray(schema)))throw Error('Schema harus berupa objek atau boolean.')
  if(typeof schema==='object'&&schema.$schema!==undefined&&!/^https?:\/\/json-schema\.org\/draft-07\/schema#?$/.test(String(schema.$schema)))throw Error('Gunakan JSON Schema Draft-07.')
  const definition=typeof schema==='boolean'?schema:schema as Schema
  const mostSpecific=(errors:OutputUnit[])=>errors.reduce((best,issue)=>issue.instanceLocation.length>=best.instanceLocation.length?issue:best)
  const structure=new Validator(draft07 as Schema,'7',false).validate(definition)
  if(!structure.valid){
    const issue=mostSpecific(structure.errors)
    throw Error(`Schema tidak valid (${issue.instanceLocation.slice(0,256)}): ${issue.error.slice(0,512)}`)
  }
  const lookup=dereference(definition)
  for(const node of new Set(Object.values(lookup))){
    if(typeof node==='boolean')continue
    if(['$recursiveRef','$recursiveAnchor','$dynamicRef','$dynamicAnchor','unevaluatedItems','unevaluatedProperties','prefixItems','minContains','maxContains','dependentRequired','dependentSchemas'].some(key=>Object.hasOwn(node,key)))throw Error('Schema memakai kata kunci dari draft yang tidak didukung.')
    if(typeof node.$ref==='string'){
      if(!node.$ref.startsWith('#'))throw Error('Referensi eksternal tidak didukung; gunakan $ref lokal yang diawali #.')
      if(!Object.hasOwn(lookup,node.__absolute_ref__??node.$ref))throw Error('Schema memiliki $ref lokal yang tidak ditemukan.')
    }
  }
  let report
  try{report=new Validator(definition,'7',false).validate(value)}catch(error){
    if(error instanceof RangeError)throw Error('Referensi schema berulang atau terlalu dalam.')
    throw error
  }
  return JSON.stringify({valid:report.valid,jumlahKesalahan:report.errors.length,kesalahan:report.errors.slice(0,100).map(({instanceLocation,keyword,error})=>({lokasi:instanceLocation.slice(0,1024),aturan:keyword,pesan:error.slice(0,1024)}))},null,2)
}

export async function exploreJsonPath(input:string,expression:string):Promise<string>{
  const path=expression.trim()
  if(!path||expression.length>1024)throw Error('Isi JSONPath dengan maksimal 1.024 karakter.')
  const [{exec},{default:parse},parser]=await Promise.all([loadModule(()=>import('jsonpath-rfc9535')),loadModule(()=>import('jsonpath-rfc9535/parser')),loadModule(()=>import('jsonc-parser'))])
  let query:ReturnType<typeof parse>
  try{query=parse(path)}catch{throw Error('Sintaks JSONPath tidak valid. Periksa ekspresi di pengaturan.')}
  const usesFilters=query.segments.some(segment=>segment.node.type==='BracketedSelection'&&segment.node.selectors.some(selector=>selector.type==='FilterSelector'))
  const {tree,value}=readJson(input,parser,usesFilters)
  const result:string[]=[]
  let size=4
  const encoder=new TextEncoder()
  exec(value,path,(_,segments)=>{
    // The library escapes member names in callback paths; look up the original keys.
    const keys=segments.map(segment=>typeof segment==='number'?segment:JSON.parse('"'+segment.replace(/\\'|\\\\|"/g,match=>match==='"'?'\\"':match==="\\'"?"'":match)+'"'))
    const node=parser.findNodeAtLocation(tree,keys)
    if(!node)throw Error('Lokasi hasil JSONPath tidak ditemukan.')
    const normalized='$'+segments.map(segment=>typeof segment==='number'?`[${segment}]`:`['${segment}']`).join('')
    const entry=`  {"path": ${JSON.stringify(normalized)}, "value": ${locate(input,node)}}`
    if(result.length===5000||(size+=encoder.encode(entry).byteLength+2)>5*1024*1024)throw Error('Hasil JSONPath melebihi 5.000 kecocokan atau 5 MiB. Persempit query.')
    result.push(entry)
  })
  return result.length?'[\n'+result.join(',\n')+'\n]':'[]'
}
