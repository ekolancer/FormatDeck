import {loadModule} from './load-module'
export type JsonIndent='2'|'4'|'tab'

export function parseJsonTree(input:string,{parseTree,printParseErrorCode,ParseErrorCode}:typeof import('jsonc-parser')){
  if(!input.trim())throw Object.assign(new SyntaxError('JSON document must not be empty'),{pos:input.length})
  const errors:import('jsonc-parser').ParseError[]=[]
  const tree=parseTree(input,errors,{allowTrailingComma:false,disallowComments:true})
  if(errors.length||!tree){const first=errors[0],message=first?.error===ParseErrorCode.InvalidCommentToken?'Comments are not allowed':first?`${printParseErrorCode(first.error)} at position ${first.offset}`:'JSON document must not be empty';throw Object.assign(new SyntaxError(message),{pos:first?.offset??input.length})}
  return tree
}

export async function formatJsonText(input:string,indent:JsonIndent='2',minify=false,onWarning?:(warning?:string)=>void):Promise<string>{
  const parser=await loadModule(()=>import('jsonc-parser'))
  const {applyEdits,createScanner,format,SyntaxKind}=parser
  const tree=parseJsonTree(input,parser)
  const duplicateOffsets:number[]=[]
  const visit=(node:import('jsonc-parser').Node)=>{
    if(node.type==='object'){
      const keys=new Set<string>()
      for(const property of node.children??[]){
        const key=property.children?.[0]
        if(key?.type!=='string')continue
        const name=String(key.value)
        if(keys.has(name))duplicateOffsets.push(key.offset)
        keys.add(name)
        const value=property.children?.[1]
        if(value)visit(value)
      }
    }else for(const child of node.children??[])visit(child)
  }
  visit(tree)
  const lines=[...new Set(duplicateOffsets.map(offset=>input.slice(0,offset).split(/\r\n|\r|\n/).length))]
  onWarning?.(lines.length?`Kunci duplikat pada baris ${lines.join(', ')}. Semua pasangan tetap dipertahankan.`:undefined)
  if(minify){
    const scanner=createScanner(input,true),tokens:string[]=[]
    let kind:typeof SyntaxKind[keyof typeof SyntaxKind]
    while((kind=scanner.scan())!==SyntaxKind.EOF)tokens.push(input.slice(scanner.getTokenOffset(),scanner.getTokenOffset()+scanner.getTokenLength()))
    return tokens.join('')
  }
  return applyEdits(input,format(input,undefined,{insertSpaces:indent!=='tab',tabSize:indent==='4'?4:2,eol:'\n'}))
}

export async function formatYamlText(input:string,indent:'2'|'4'|'tab'='2'):Promise<string>{
  const {LineCounter,Scalar,isMap,isSeq,parseDocument}=await loadModule(()=>import('yaml'))
  const document=parseDocument(input,{
    lineCounter:new LineCounter(),intAsBigInt:true,
    // Keep numeric tokens intact when JSON values cannot round-trip through Number.
    customTags:tags=>tags.map(tag=>typeof tag!=='string'&&!tag.collection&&(tag.tag==='tag:yaml.org,2002:int'||tag.tag==='tag:yaml.org,2002:float')?{
      ...tag,stringify:(node,...args)=>node.source??tag.stringify?.(node,...args)??String(node.value)
    }:tag)
  })
  if(document.errors.length)throw document.errors[0]
  const visit=(node:typeof document.contents)=>{
    if(isMap(node)){
      node.flow=false
      for(const pair of node.items){
        if(pair.key instanceof Scalar&&typeof pair.key.value==='string'&&/^[A-Za-z_][\w.-]*$/.test(pair.key.value)&&!/^(?:null|true|false|yes|no|on|off)$/i.test(pair.key.value))pair.key.type=Scalar.PLAIN
        visit(pair.value)
      }
    }else if(isSeq(node)){
      node.flow=false
      for(const item of node.items)visit(item)
    }
  }
  if(document.contents)visit(document.contents)
  return document.toString({indent:indent==='4'?4:2,lineWidth:0})
}

export async function formatCsvMarkdown(input:string):Promise<string>{
  if(!input.trim())return ''
  const Papa=(await loadModule(()=>import('papaparse'))).default
  const parsed=Papa.parse<string[]>(input,{skipEmptyLines:true})
  const invalid=parsed.errors.find(error=>error.code!=='UndetectableDelimiter')
  if(invalid)throw new Error(`CSV tidak valid: ${invalid.message}`)
  const rows=parsed.data
  if(!rows.length)return ''
  const columns=rows[0].length
  const mismatch=rows.findIndex(row=>row.length!==columns)
  if(mismatch>=0)throw new Error(`Jumlah kolom CSV tidak konsisten pada baris ${mismatch+1}`)
  const cell=(value:string)=>value.replace(/\\/g,'\\\\').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\|/g,'\\|').replace(/\r\n|\r|\n/g,'<br>')
  const row=(values:string[])=>'| '+values.map(cell).join(' | ')+' |'
  return [row(rows[0]),row(rows[0].map(()=> '---')),...rows.slice(1).map(row)].join('\n')
}

