import type {Node as JsonNode} from 'jsonc-parser'
import type {Scalar} from 'yaml'
import {parseJsonTree} from './data-formatters'
import {loadModule} from './load-module'

const raw=(input:string,node:JsonNode)=>input.slice(node.offset,node.offset+node.length)
const fail=(message:string,node?:JsonNode)=>{throw Object.assign(new Error(message),node&&{pos:node.offset})}
const jsonNumber=/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/
const escapeHtml=(text:string)=>text.replace(/[&<>]/g,char=>char==='&'?'&amp;':char==='<'?'&lt;':'&gt;')

function outputBudget(){
  // Bound expansion before building large JSON outputs from repeated column names.
  const limit=5*1024*1024
  const encoder=new TextEncoder()
  let remaining=limit
  return (text:string)=>{
    if(text.length>remaining||(remaining-=encoder.encode(text).byteLength)<0)throw Error('Hasil konversi melebihi batas ukuran. Kurangi input.')
    return text
  }
}

export async function renderJsonTree(input:string):Promise<string>{
  const tree=parseJsonTree(input,await loadModule(()=>import('jsonc-parser')))
  let count=0
  const bounded=outputBudget()
  const render=(node:JsonNode,label:string,depth:number):string=>{
    if(++count>5000||depth>100)fail('Pohon melebihi 5.000 simpul atau 100 tingkat.',node)
    if(node.type!=='array'&&node.type!=='object')return bounded(`<li><code>${escapeHtml(label+raw(input,node))}</code></li>`)
    const children=node.children??[]
    const summary=node.type==='array'?`[${children.length}]`:`{${children.length}}`
    if(!children.length)return bounded(`<li><code>${escapeHtml(label+summary)}</code></li>`)
    const entries=children.map((child,index)=>{
      if(node.type==='array')return render(child,`${index}: `,depth+1)
      const [key,value]=child.children!
      return render(value,raw(input,key)+': ',depth+1)
    }).join('')
    return bounded(`<li><details${depth===0?' open':''}><summary><code>${escapeHtml(label+summary)}</code></summary><ul>`)+entries+bounded('</ul></details></li>')
  }
  return bounded('<style>body{margin:12px;font:16px/1.6 system-ui;color:#24242a}ul{list-style:none;padding-inline-start:1.2rem;margin:0}body>ul{padding:0}summary{cursor:pointer;min-height:44px}code{white-space:pre-wrap;overflow-wrap:anywhere}</style><ul>')+render(tree,'JSON ',0)+bounded('</ul>')
}

export async function jsonToCsv(input:string,onWarning?:(message:string)=>void):Promise<string>{
  const tree=parseJsonTree(input,await loadModule(()=>import('jsonc-parser')))
  if(tree.type!=='array'||!tree.children?.length)fail('JSON harus berupa array berisi minimal satu objek datar.',tree)
  const rows=tree.children!
  const keys:string[]=[]
  let typed=false
  const csvCell=(value:string,node:JsonNode)=>{
    if(/^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(value))fail('Sel teks atau nama kolom berpotensi dibaca sebagai formula spreadsheet.',node)
    return value
  }
  const values=rows.map((row,index)=>{
    if(row.type!=='object'||!row.children?.length)fail(`Baris ${index+1} harus berupa objek datar dengan kolom.`,row)
    const record=new Map<string,string>()
    for(const property of row.children!){
      const [key,value]=property.children!,name=key.value as string
      if(!name.trim())fail('Nama kolom tidak boleh kosong.',key)
      if(record.has(name))fail('Nama kolom duplikat tidak didukung.',key)
      if(index===0)keys.push(csvCell(name,key))
      if(value.type==='string')record.set(name,csvCell(value.value as string,value))
      else if(value.type==='number'||value.type==='boolean'){typed=true;record.set(name,raw(input,value))}
      else fail('Nilai null, objek, dan array tidak dapat dikonversi ke CSV tanpa kehilangan tipe.',value)
    }
    if(record.size!==keys.length||!keys.every(key=>record.has(key)))fail(`Kolom baris ${index+1} harus sama dengan baris pertama.`,row)
    return keys.map(key=>record.get(key)!)
  })
  const Papa=(await loadModule(()=>import('papaparse'))).default
  const csv=outputBudget()(Papa.unparse([keys,...values],{quotes:true,newline:'\r\n'}))
  if(typed)onWarning?.('CSV tidak membawa tipe. Angka dan boolean menjadi teks saat dikonversi kembali; spreadsheet dapat membulatkan angka.')
  return csv
}

export async function csvToJson(input:string):Promise<string>{
  const Papa=(await loadModule(()=>import('papaparse'))).default
  const parsed=Papa.parse<string[]>(input,{dynamicTyping:false,delimitersToGuess:[',',';','\t']})
  const invalid=parsed.errors.find(error=>error.code!=='UndetectableDelimiter')
  if(invalid)throw Error(`CSV tidak valid: ${invalid.message}`)
  // Papa Parse emits an extra empty record when the file ends with its record separator.
  if(input.endsWith(parsed.meta.linebreak)&&parsed.data.at(-1)?.length===1&&parsed.data.at(-1)?.[0]==='')parsed.data.pop()
  const [keys,...rows]=parsed.data
  if(!keys?.length||keys.some(key=>!key.trim()))throw Error('CSV harus memiliki nama kolom yang tidak kosong.')
  if(new Set(keys).size!==keys.length)throw Error('Nama kolom CSV duplikat.')
  if(!rows.length)throw Error('CSV hanya berisi header; nama kolom tidak bisa dipertahankan tanpa record.')
  const bounded=outputBudget()
  return bounded('[\n')+rows.map((row,index)=>{
    if(row.length!==keys.length)throw Error(`Jumlah kolom tidak cocok pada record ${index+2}.`)
    return bounded(index?',\n  {\n':'  {\n')+keys.map((key,column)=>bounded((column?',\n    ':'    ')+JSON.stringify(key)+': '+JSON.stringify(row[column]))).join('')+bounded('\n  }')
  }).join('')+bounded('\n]')
}

export async function yamlToJson(input:string):Promise<string>{
  const {LineCounter,isAlias,isMap,isScalar,isSeq,parseDocument}=await loadModule(()=>import('yaml'))
  const doc=parseDocument(input,{lineCounter:new LineCounter(),schema:'core',version:'1.2',intAsBigInt:true,merge:false})
  if(doc.errors.length)throw doc.errors[0]
  if(doc.warnings.length)throw doc.warnings[0]
  if(doc.directives?.yaml.version!=='1.2')throw Error('Gunakan YAML 1.2 untuk konversi JSON.')
  if(!doc.contents||isScalar(doc.contents)&&doc.contents.value===null&&doc.contents.source==='')throw Error('Dokumen YAML kosong; tulis null jika itu nilai yang dimaksud.')
  const numeric=(node:Scalar)=>{
    if(typeof node.value==='number'&&/^[+-]?\.(?:inf|nan)$/i.test(node.source??''))throw Error('Infinity dan NaN tidak punya representasi JSON.')
    if(!node.source)throw Error('Token angka YAML tidak tersedia.')
    if(typeof node.value==='bigint')return /^-0+$/.test(node.source)?'-0':String(node.value)
    const number=node.source.replace(/^\+/,'').replace(/^(-?)\./,(_,sign)=>sign+'0.').replace(/^(-?)0+(?=\d)/,'$1').replace(/\.(?=[eE]|$)/,'.0')
    if(!jsonNumber.test(number))throw Error('Format angka YAML tidak dapat dikonversi ke JSON.')
    return number
  }
  const bounded=outputBudget()
  const render=(node:unknown,depth:number):string=>{
    if(depth>100)throw Error('YAML melebihi 100 tingkat.')
    if(isAlias(node))throw Error('Alias YAML tidak didukung untuk konversi JSON.')
    if(node&&typeof node==='object'&&('tag' in node&&node.tag||'anchor' in node&&node.anchor))throw Error('Tag eksplisit dan anchor YAML tidak didukung untuk konversi JSON.')
    if(node===null||isScalar(node)&&node.value===null)return bounded('null')
    const indent='  '.repeat(depth),childIndent=indent+'  '
    if(isMap(node)){
      const seen=new Set<string>()
      const fields=node.items.map(({key,value},index)=>{
        if(!isScalar(key)||typeof key.value!=='string'||key.tag||key.anchor||key.value==='<<'&&key.type==='PLAIN')throw Error('Kunci YAML harus berupa teks biasa, tanpa merge, tag, atau anchor.')
        if(seen.has(key.value))throw Error('Kunci YAML duplikat.')
        seen.add(key.value)
        return bounded((index?',\n':'')+childIndent+JSON.stringify(key.value)+': ')+render(value,depth+1)
      })
      return fields.length?bounded('{\n')+fields.join('')+bounded('\n'+indent+'}'):bounded('{}')
    }
    if(isSeq(node))return node.items.length?bounded('[\n')+node.items.map((value,index)=>bounded((index?',\n':'')+childIndent)+render(value,depth+1)).join('')+bounded('\n'+indent+']'):bounded('[]')
    if(isScalar(node)){
      if(typeof node.value==='string'||typeof node.value==='boolean')return bounded(JSON.stringify(node.value))
      if(typeof node.value==='number'||typeof node.value==='bigint')return bounded(numeric(node))
    }
    throw Error('Nilai YAML tidak dapat dikonversi ke JSON.')
  }
  return render(doc.contents,0)
}
