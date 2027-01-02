export function detectFormats(input:string):string[]{
  const limit=8192,sample=input.slice(0,limit).trimStart()
  if(!sample)return []
  const formats:string[]=[]
  if(sample[0]==='{'||sample[0]==='['){
    if(input.length<=limit){
      try{JSON.parse(sample);formats.push('json','yaml')}catch{}
    }else if(/^(?:\{\s*"|\[\s*(?:[\[{"\d-]|true\b|false\b|null\b))/.test(sample))formats.push('json','yaml')
  }
  if(formats.includes('json'))return [...formats,'json-tree']
  if(/^(?:---\s*$|[\w.-]+:[ \t]+\S)/m.test(sample))formats.push('yaml','yaml-json')
  if(/^(?:select\b[\s\S]*\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b|create\s+(?:table|view)\b)/i.test(sample))formats.push('sql')
  if(/^(?:<!doctype\s+html\b|<[a-z][\w:-]*(?:\s[^>]*|\s*\/?)>)/i.test(sample))formats.push('html')
  if(/^(?:#{1,6}[ \t]+\S|```|~~~)/m.test(sample))formats.push('md')
  if(/^(?:flowchart|graph)\s+(?:LR|RL|TB|BT|TD)\b|^(?:sequenceDiagram|classDiagram|erDiagram|stateDiagram-v2)\b/.test(sample))formats.push('mermaid')
  if(/^(?:export[ \t]+)?[A-Za-z_][\w]*=[^\n]*$/m.test(sample))formats.push('env')
  if(/^\d{10}(?:\d{3})?$/.test(sample.trim())&&input.length<=limit)formats.push('time')
  if(/^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/.test(sample.trim())&&input.length<=limit)formats.push('jwt')
  const cidr=sample.trim().match(/^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/)
  if(cidr&&input.length<=limit&&Number(cidr[2])<=32&&cidr[1].split('.').every(n=>Number(n)<=255))formats.push('cidr')
  const rows=sample.split(/\r\n|\r|\n/)
  if(input.length>limit)rows.pop()
  const head=rows.filter(row=>row.trim()).slice(0,4)
  if(head.length>=2&&[',',';','\t'].some(delimiter=>{
    const columns=(row:string)=>row.replace(/"(?:[^"]|"")*"/g,'').split(delimiter).length
    const count=columns(head[0])
    return count>1&&head.every(row=>columns(row)===count)
  }))formats.push('csv','csv-json')
  return formats
}

export const resultDestinations:Readonly<Record<string,readonly string[]>>={
  json:['yaml','ts','json-tree','json-csv','json-schema','json-path'],yaml:['yaml-json'],
  'json-csv':['csv-json'],'csv-json':['json-tree'],'yaml-json':['json-tree'],wa:['clean']
}
