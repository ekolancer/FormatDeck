import {useEffect,useRef} from 'react'
import {cronPresets,cronTimeZones,jsonPathSample,schemaSample} from './analysis-options'
import {decodeTextFile,type Settings} from './processing'

const cronFields=['Menit','Jam','Tanggal','Bulan','Hari dalam minggu']

export function AnalysisSettings({id,input,settings,setOption,setInput,onError}:{
  id:string;input:string;settings:Settings;setOption:<K extends keyof Settings>(key:K,value:Settings[K])=>void;
  setInput:(value:string)=>boolean;onError:(message:string)=>void
}){
  const schemaFile=useRef<HTMLInputElement>(null),schemaVersion=useRef(0)
  useEffect(()=>()=>{schemaVersion.current++},[])
  if(id==='json-schema')return <fieldset className="workspace-settings analysis-settings"><legend>JSON Schema Draft-07</legend>
    <label className="schema-label">Schema JSON<textarea rows={4} spellCheck={false} value={settings.schema??schemaSample} onChange={event=>{
      schemaVersion.current++
      const text=event.target.value
      if(text.length>32768){onError('Schema melebihi 32.768 karakter.');return}
      onError('');setOption('schema',text)
    }}/></label>
    <button type="button" className="btn" onClick={()=>schemaFile.current?.click()}>Buka file schema</button>
    <input ref={schemaFile} type="file" accept=".json,application/json" hidden onChange={async event=>{
      const file=event.currentTarget.files?.[0],revision=++schemaVersion.current
      event.currentTarget.value=''
      if(!file)return
      if(file.size>32768*3){onError('File schema melebihi batas ukuran.');return}
      try{
        const schema=decodeTextFile(new Uint8Array(await file.arrayBuffer()))
        if(revision!==schemaVersion.current)return
        if(schema.length>32768){onError('Schema melebihi 32.768 karakter.');return}
        onError('');setOption('schema',schema)
      }catch(error){if(revision===schemaVersion.current)onError(error instanceof Error?error.message:'File schema tidak dapat dibaca.')}
    }}/>
    <p>Data yang diperiksa ada di panel Input. Referensi hanya dari schema ini.</p>
  </fieldset>
  if(id==='json-path')return <fieldset className="workspace-settings analysis-settings"><legend>Query JSONPath</legend>
    <label className="query-label">Ekspresi JSONPath<input spellCheck={false} value={settings.jsonPath??jsonPathSample} onChange={event=>{
      const query=event.target.value
      if(query.length>1024){onError('JSONPath melebihi 1.024 karakter.');return}
      onError('');setOption('jsonPath',query)
    }}/></label>
    <p>Hasil berisi lokasi dan nilai setiap kecocokan.</p>
  </fieldset>
  if(id!=='cron-builder')return null
  const fields=input.trim().split(/\s+/)
  const parts=fields.length===5?fields:['*','*','*','*','*']
  return <fieldset className="workspace-settings analysis-settings"><legend>Jadwal cron</legend>
    <label>Preset<select value={cronPresets.some(([,value])=>value===fields.join(' '))?fields.join(' '):''} onChange={event=>setInput(event.target.value)}><option value="" disabled>Pilih preset</option>{cronPresets.map(([label,value])=><option value={value} key={value}>{label}</option>)}</select></label>
    <label>Zona waktu<select value={settings.cronZone??'Asia/Jakarta'} onChange={event=>setOption('cronZone',event.target.value)}>{cronTimeZones.map(zone=><option key={zone}>{zone}</option>)}</select></label>
    <div className="cron-fields">{cronFields.map((label,index)=><label key={label}>{label}<input maxLength={48} spellCheck={false} value={parts[index]} onChange={event=>{
      const value=event.target.value.replace(/\s/g,'')
      if(!value)return
      setInput(parts.map((field,i)=>i===index?value:field).join(' '))
    }}/></label>)}</div>
    <p>Angka atau *, daftar, rentang, dan interval. Hari Minggu: 0 atau 7.</p>
  </fieldset>
}
