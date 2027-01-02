import {useText} from './language'
import {useEffect,useRef} from 'react'
import {cronPresets,cronTimeZones,jsonPathSample,schemaSample} from './analysis-options'
import {decodeTextFile,type Settings} from './processing'

const cronFields=['Menit','Jam','Tanggal','Bulan','Hari dalam minggu']

export function AnalysisSettings({id,input,settings,setOption,setInput,onError}:{
  id:string;input:string;settings:Settings;setOption:<K extends keyof Settings>(key:K,value:Settings[K])=>void;
  setInput:(value:string)=>boolean;onError:(message:string)=>void
}){
  const tr=useText()
  const schemaFile=useRef<HTMLInputElement>(null),schemaVersion=useRef(0)
  useEffect(()=>()=>{schemaVersion.current++},[])
  if(id==='json-schema')return <fieldset className="workspace-settings analysis-settings"><legend>JSON Schema Draft-07</legend>
    <label className="schema-label">{tr('Schema JSON','JSON schema')}<textarea rows={4} spellCheck={false} value={settings.schema??schemaSample} onChange={event=>{
      schemaVersion.current++
      const text=event.target.value
      if(text.length>32768){onError(tr('Schema melebihi 32.768 karakter.','Schema exceeds 32,768 characters.'));return}
      onError('');setOption('schema',text)
    }}/></label>
    <button type="button" className="btn" onClick={()=>schemaFile.current?.click()}>{tr('Buka file schema','Open schema file')}</button>
    <input ref={schemaFile} type="file" accept=".json,application/json" hidden onChange={async event=>{
      const file=event.currentTarget.files?.[0],revision=++schemaVersion.current
      event.currentTarget.value=''
      if(!file)return
      if(file.size>32768*3){onError(tr('File schema melebihi batas ukuran.','Schema file is too large.'));return}
      try{
        const schema=decodeTextFile(new Uint8Array(await file.arrayBuffer()))
        if(revision!==schemaVersion.current)return
        if(schema.length>32768){onError(tr('Schema melebihi 32.768 karakter.','Schema exceeds 32,768 characters.'));return}
        onError('');setOption('schema',schema)
      }catch(error){if(revision===schemaVersion.current)onError(error instanceof Error?error.message:'File schema tidak dapat dibaca.')}
    }}/>
    <p>{tr('Data yang diperiksa ada di panel Input. Referensi hanya dari schema ini.','The input pane contains the data to validate. Only local schema references are supported.')}</p>
  </fieldset>
  if(id==='json-path')return <fieldset className="workspace-settings analysis-settings"><legend>{tr('Query JSONPath','JSONPath query')}</legend>
    <label className="query-label">{tr('Ekspresi JSONPath','JSONPath expression')}<input spellCheck={false} value={settings.jsonPath??jsonPathSample} onChange={event=>{
      const query=event.target.value
      if(query.length>1024){onError(tr('JSONPath melebihi 1.024 karakter.','JSONPath exceeds 1,024 characters.'));return}
      onError('');setOption('jsonPath',query)
    }}/></label>
    <p>{tr('Hasil berisi lokasi dan nilai setiap kecocokan.','Results include each matching path and value.')}</p>
  </fieldset>
  if(id!=='cron-builder')return null
  const fields=input.trim().split(/\s+/)
  const parts=fields.length===5?fields:['*','*','*','*','*']
  return <fieldset className="workspace-settings analysis-settings"><legend>{tr('Jadwal cron','Cron schedule')}</legend>
    <label>Preset<select value={cronPresets.some(([,value])=>value===fields.join(' '))?fields.join(' '):''} onChange={event=>setInput(event.target.value)}><option value="" disabled>{tr('Pilih preset','Choose preset')}</option>{cronPresets.map(([label,value],i)=><option value={value} key={value}>{tr(label,['Every minute','Hourly','Daily at 08:00','Weekdays at 08:00','First of the month at 08:00'][i])}</option>)}</select></label>
    <label>{tr('Zona waktu','Time zone')}<select value={settings.cronZone??'Asia/Jakarta'} onChange={event=>setOption('cronZone',event.target.value)}>{cronTimeZones.map(zone=><option key={zone}>{zone}</option>)}</select></label>
    <div className="cron-fields">{cronFields.map((label,index)=><label key={label}>{tr(label,['Minute','Hour','Day of month','Month','Day of week'][index])}<input maxLength={48} spellCheck={false} value={parts[index]} onChange={event=>{
      const value=event.target.value.replace(/\s/g,'')
      if(!value)return
      setInput(parts.map((field,i)=>i===index?value:field).join(' '))
    }}/></label>)}</div>
    <p>{tr('Angka atau *, daftar, rentang, dan interval. Hari Minggu: 0 atau 7.','Use numbers, *, lists, ranges and intervals. Sunday is 0 or 7.')}</p>
  </fieldset>
}
