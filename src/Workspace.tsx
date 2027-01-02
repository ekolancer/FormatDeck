import {useText,useTerm} from './language'
import {useEffect,useImperativeHandle,useMemo,useRef,useState,type CSSProperties,type DragEvent,type Ref} from 'react'
import {useEditorHistory,type EditorSelection,type EditorSnapshot} from './editor-history'
import {tools,type Tool} from './tools'
import {defaultSettings,processTool,errorDetails,formatSelection,MAX_FILE_BYTES,decodeTextFile,outputFile,type Settings} from './processing'
import {compareInWorker,processInWorker,shouldUseWorker} from './processing-client'
import {detectFormats,resultDestinations} from './format-hints'
import {htmlPreviewDocument,staticPreviewMarkup} from './preview'
import {AnalysisSettings} from './AnalysisSettings'
import {jsonPathSample,schemaSample} from './analysis-options'

const exceedsInputLimit=(text:string)=>text.length>MAX_FILE_BYTES||(text.length>MAX_FILE_BYTES/3&&new TextEncoder().encode(text).byteLength>MAX_FILE_BYTES)

type Issue=ReturnType<typeof errorDetails>
type Result={source:string;settings:Settings;out:string;issue?:Issue;warning?:string;cancelled?:boolean;loadFailed?:boolean}
export type EditorAction={label:string;keywords:string;run:()=>void;disabled?:boolean}
export type EditorControls={actions:EditorAction[];focusInput:()=>void}
export function Workspace({active=true,blank=false,tool,fav,toggle,onDirtyChange,controls,initialInput,onOpenWith}:{active?:boolean;blank?:boolean;tool:Tool;fav:boolean;toggle:()=>void;onDirtyChange?:(dirty:boolean)=>void;controls?:Ref<EditorControls>;initialInput?:string;onOpenWith?:(id:string,text:string)=>boolean}){
  const tr=useText(),term=useTerm()
  const [input,setInput]=useState(initialInput??tool.sample),[settings,setSettings]=useState<Settings>({...defaultSettings})
  const [result,setResult]=useState<Result|null>(null),[htmlScripts,setHtmlScripts]=useState(false)
  const loadedPreviews=useRef(new WeakSet<HTMLIFrameElement>())
  const [notice,setNotice]=useState(''),[fileError,setFileError]=useState(''),[reading,setReading]=useState(false),[dragging,setDragging]=useState(false)
  const [pending,setPending]=useState<{text:string;name:string}|null>(null)
  const [comparison,setComparison]=useState<{source:Result;text?:string;error?:string}|null>(null)
  const [flowNotice,setFlowNotice]=useState('')
  const [wrap,setWrap]=useState(false),[split,setSplit]=useState(50),[expanded,setExpanded]=useState(false),[fullScreen,setFullScreen]=useState(false)
  const [query,setQuery]=useState(''),[replacement,setReplacement]=useState(''),[findNotice,setFindNotice]=useState('')
  const [saved,setSaved]=useState<string|null>(blank?'':initialInput===undefined?tool.sample:null)
  const suggestions=useMemo(()=>detectFormats(input).flatMap(id=>tools.find(candidate=>candidate.id===id)??[]),[input])
  const bytes=useMemo(()=>new TextEncoder().encode(input).byteLength,[input])
  const lines=useMemo(()=>{let count=1;for(let i=0;i<input.length;i++){const c=input.charCodeAt(i);if(c===10||c===13&&input.charCodeAt(i+1)!==10)count++}return count},[input])
  const lineNumbers=useMemo(()=>Array.from({length:Math.min(lines,5000)},(_,i)=>i+1).join('\n'),[lines])
  const editorHistory=useEditorHistory()
  const findDialog=useRef<HTMLDialogElement>(null),findField=useRef<HTMLInputElement>(null),findSelection=useRef<EditorSelection>({start:0,end:0})
  const beforeEdit=useRef<EditorSnapshot|null>(null),editor=useRef<HTMLElement>(null),fullScreenButton=useRef<HTMLButtonElement>(null)
  const textarea=useRef<HTMLTextAreaElement>(null),gutter=useRef<HTMLPreElement>(null),picker=useRef<HTMLInputElement>(null),confirm=useRef<HTMLDialogElement>(null)
  const revision=useRef(0),readId=useRef(0),dirty=useRef(!blank&&initialInput!==undefined),mounted=useRef(true),dragDepth=useRef(0),cancelRun=useRef<(()=>void)|null>(null)
  const compareDialog=useRef<HTMLDialogElement>(null),compareRun=useRef<AbortController|null>(null),compareButton=useRef<HTMLButtonElement>(null)
  const [cancelable,setCancelable]=useState(false)
  const busy=Boolean(input.trim())&&(!result||result.source!==input||result.settings!==settings)
  const out=!busy&&input.trim()?result?.out??'':''
  const issue=!busy&&input.trim()?result?.issue:undefined
  const warning=!busy&&input.trim()?result?.warning:undefined
  const loadFailed=Boolean(issue&&result?.loadFailed)
  const ready=Boolean(out&&!issue&&!reading&&!pending)
  const exportText=tool.id==='wa'||tool.id==='json-tree'?input:out
  const blocksTransfer=Boolean(warning&&tool.id==='json')
  const destinations=(resultDestinations[tool.id]??[]).flatMap(id=>tools.find(candidate=>candidate.id===id)??[])
  const transferred=useRef(!blank&&initialInput!==undefined)
  useEffect(()=>{if(transferred.current)onDirtyChange?.(true)},[onDirtyChange])
  useEffect(()=>{
    mounted.current=true
    return()=>{mounted.current=false;readId.current++;compareRun.current?.abort()}
  },[])
  useEffect(()=>{
    if(!ready||(comparison&&comparison.source!==result))compareDialog.current?.close()
  },[ready,result,comparison])
  useEffect(()=>{
    if(!active||!input.trim())return
    let live=true,controller:AbortController|undefined
    const sourceRevision=revision.current
    const worker=shouldUseWorker(tool.id,input)
    const timer=setTimeout(()=>{
      if(worker){controller=new AbortController();cancelRun.current=()=>controller?.abort();setCancelable(true)}
      let warning:string|undefined
      const job=worker?processInWorker(tool,input,settings,controller!.signal,value=>{warning=value}):processTool(tool,input,settings,value=>{warning=value})
      job.then(out=>{if(live&&sourceRevision===revision.current)setResult({source:input,settings,out,warning})}).catch(error=>{if(live&&sourceRevision===revision.current&&error?.name!=='AbortError')setResult({source:input,settings,out:'',issue:errorDetails(error,input),loadFailed:error?.name==='ModuleLoadError'})}).finally(()=>{if(live){cancelRun.current=null;setCancelable(false)}})
    },200)
    return()=>{live=false;clearTimeout(timer);controller?.abort();cancelRun.current=null;setCancelable(false)}
  },[active,input,settings,tool])
  useEffect(()=>{if(active&&pending&&!confirm.current?.open)confirm.current?.showModal()},[active,pending])
  const snapshot=():EditorSnapshot=>{
    const el=textarea.current
    const start=el?.selectionStart??0,end=el?.selectionEnd??0
    // Textarea selection offsets omit the CR in CRLF; imported text retains it.
    let rawStart=start,rawEnd=end
    for(let cr=input.indexOf('\r\n');cr>=0&&cr<rawEnd;cr=input.indexOf('\r\n',cr+2)){
      if(cr<rawStart)rawStart++
      rawEnd++
    }
    return {text:input,start:rawStart,end:rawEnd}
  }
  const selectInput=(selection:EditorSelection,text=input,focus=true)=>{
    const el=textarea.current
    if(!el)return
    let start=selection.start,end=selection.end
    for(let cr=text.indexOf('\r\n');cr>=0&&cr<selection.end;cr=text.indexOf('\r\n',cr+2)){
      if(cr<selection.start)start--
      end--
    }
    if(focus)el.focus({preventScroll:true})
    el.setSelectionRange(start,end)
    if(!wrap){
      const row=el.value.slice(0,start).split('\n').length
      el.scrollTop=Math.max(0,(row-3)*24)
    }
    if(gutter.current)gutter.current.scrollTop=el.scrollTop
  }
  const analysisChanged=(options:Settings)=>
    tool.id==='json-schema'&&(options.schema??schemaSample)!==schemaSample||
    tool.id==='json-path'&&(options.jsonPath??jsonPathSample)!==jsonPathSample||
    tool.id==='cron-builder'&&(options.cronZone??'Asia/Jakarta')!=='Asia/Jakarta'
  const applyText=(text:string,baseline=saved)=>{
    revision.current++;dirty.current=true;setHtmlScripts(false);setResult(null);setInput(text);setNotice('');setFileError('');setFlowNotice('')
    onDirtyChange?.(text!==baseline||analysisChanged(settings))
  }
  const change=(text:string,selection?:EditorSelection,before=snapshot(),kind?:string,baseline=saved)=>{
    if(exceedsInputLimit(text)){
      setFileError(tr('Input melebihi batas 5 MiB. Input sebelumnya tetap disimpan.','Input exceeds 5 MiB. Previous input was retained.'));return false
    }
    if(text===input)return true
    editorHistory.record(before,selection??{start:text.length,end:text.length},kind)
    applyText(text,baseline)
    return true
  }
  const applyFile=(text:string,name:string)=>{
    if(change(text,undefined,snapshot(),undefined,text)){
      editorHistory.breakGroup();setSaved(text);onDirtyChange?.(analysisChanged(settings));dirty.current=true;setNotice('File '+name+' dibuka.');textarea.current?.focus()
    }
  }
  const restore=(direction:'undo'|'redo')=>{
    const previous=editorHistory.move(direction,snapshot())
    if(previous){applyText(previous.text);requestAnimationFrame(()=>selectInput(previous,previous.text))}
  }
  const openFiles=async(files:FileList|File[])=>{
    const id=++readId.current,startRevision=revision.current
    setFileError('');setNotice('');setFlowNotice('')
    if(files.length!==1){setReading(false);setFileError(tr('Pilih satu file teks UTF-8 setiap kali impor.','Select one UTF-8 file at a time.'));return}
    const file=files[0]
    if(file.size>MAX_FILE_BYTES){setReading(false);setFileError(tr('File melebihi batas 5 MiB. Input tidak diubah.','File exceeds 5 MiB. Input unchanged.'));return}
    setReading(true)
    try{
      const text=decodeTextFile(new Uint8Array(await file.arrayBuffer()))
      if(!mounted.current||id!==readId.current)return
      if(revision.current!==startRevision||dirty.current)setPending({text,name:file.name})
      else applyFile(text,file.name)
    }catch(error){if(mounted.current&&id===readId.current)setFileError(error instanceof Error?error.message:'File tidak dapat dibaca. Input tidak diubah.')}
    finally{if(mounted.current&&id===readId.current)setReading(false)}
  }
  const drop=(event:DragEvent)=>{event.preventDefault();dragDepth.current=0;setDragging(false);if(event.dataTransfer.files.length)void openFiles(event.dataTransfer.files)}
  const copy=async()=>{try{await navigator.clipboard.writeText(exportText);if(mounted.current)setNotice(tr('Hasil disalin','Output copied'))}catch{if(mounted.current)setFileError(tr('Clipboard tidak tersedia. Pilih hasil dan salin manual.','Clipboard unavailable. Select the output and copy manually.'))}}
  const download=()=>{
    setFileError('')
    let url=''
    try{
      const metadata=outputFile(tool.id)
      url=URL.createObjectURL(new Blob([exportText],{type:metadata.mime}))
      const link=document.createElement('a');link.href=url;link.download='formatdeck-'+tool.id+'.'+metadata.extension;document.body.append(link);link.click();link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),1000);setNotice('Unduhan hasil dimulai.')
    }catch{if(url)URL.revokeObjectURL(url);setFileError('Unduhan gagal dibuat. Salin hasil atau coba kembali.')}
  }
  const mark=(kind:Parameters<typeof formatSelection>[3])=>{
    const {start,end}=snapshot()
    const next=formatSelection(input,start,end,kind)
    if(change(next.text,next))requestAnimationFrame(()=>selectInput(next,next.text))
  }
  const locate=()=>{
    if(issue?.offset!==undefined)selectInput({start:issue.offset,end:Math.min(input.length,issue.offset+1)})
  }
  const openFind=()=>{
    const {start,end}=snapshot()
    findSelection.current={start,end};setFindNotice('');editorHistory.breakGroup()
    findDialog.current?.showModal();findField.current?.focus()
  }
  const nextMatch=(start:number)=>{
    const index=input.indexOf(query,start)
    return index<0?input.indexOf(query):index
  }
  const highlight=(start:number)=>{
    findSelection.current={start,end:start+query.length}
    selectInput(findSelection.current,input,false)
    setFindNotice(`Ditemukan di baris ${input.slice(0,start).split(/\r\n|\r|\n/).length}.`)
  }
  const findNext=()=>{
    if(!query)return
    const index=nextMatch(findSelection.current.end)
    if(index<0)setFindNotice(tr('Teks tidak ditemukan.','Text not found.'))
    else highlight(index)
  }
  const replace=(all:boolean)=>{
    if(!query)return
    const {start,end}=findSelection.current
    const index=start!==end&&input.slice(start,end)===query?start:nextMatch(end)
    if(index<0){setFindNotice(tr('Teks tidak ditemukan.','Text not found.'));return}
    const cursor=index+replacement.length,selection={start:cursor,end:cursor}
    if(all&&replacement.length>query.length){
      let size=input.length
      for(let match=input.indexOf(query);match>=0;match=input.indexOf(query,match+query.length)){
        size+=replacement.length-query.length
        if(size>MAX_FILE_BYTES){setFindNotice('Hasil melebihi batas 5 MiB. Input tidak diubah.');return}
      }
    }
    const text=all?input.replaceAll(query,()=>replacement):input.slice(0,index)+replacement+input.slice(index+query.length)
    if(change(text,selection)){
      findSelection.current=all?{start:0,end:0}:selection
      requestAnimationFrame(()=>{if(findDialog.current?.open)selectInput(findSelection.current,text,false)})
      setFindNotice(all?'Semua kecocokan diganti.':'Satu kecocokan diganti.')
    }else setFindNotice('Hasil melebihi batas 5 MiB. Input tidak diubah.')
  }
  const update=<K extends keyof Settings>(key:K,value:Settings[K])=>{
    const next={...settings,[key]:value}
    setSettings(next);setNotice('')
    if(key==='schema'||key==='jsonPath'||key==='cronZone')onDirtyChange?.(input!==saved||analysisChanged(next))
  }
  const runPreview=(frame:HTMLIFrameElement)=>{
    if(loadedPreviews.current.has(frame))return
    loadedPreviews.current.add(frame)
    frame.contentWindow?.postMessage(htmlPreviewDocument(out,true),location.origin)
  }
  const toggleFullScreen=()=>{
    const page=editor.current?.closest('.workspace-page')
    if(page&&document.fullscreenElement===page){void document.exitFullscreen().catch(()=>setExpanded(false));return}
    if(expanded){setExpanded(false);return}
    if(page?.requestFullscreen)void page.requestFullscreen().catch(()=>setExpanded(true))
    else setExpanded(true)
  }
  useEffect(()=>{
    const sync=()=>setFullScreen(Boolean(document.fullscreenElement&&document.fullscreenElement===editor.current?.closest('.workspace-page')))
    document.addEventListener('fullscreenchange',sync)
    return()=>{
      document.removeEventListener('fullscreenchange',sync)
      if(document.fullscreenElement?.classList.contains('workspace-page'))void document.exitFullscreen().catch(()=>{})
    }
  },[])
  useEffect(()=>{
    if(!expanded)return
    const exit=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!findDialog.current?.open&&!confirm.current?.open&&!document.querySelector('dialog[open]')){event.preventDefault();setExpanded(false);fullScreenButton.current?.focus()}}
    document.addEventListener('keydown',exit)
    return()=>document.removeEventListener('keydown',exit)
  },[expanded])
  useEffect(()=>{
    if(!expanded)return
    const previous=document.body.style.overflow,background:HTMLElement[]=[]
    document.body.style.overflow='hidden'
    const page=editor.current?.closest('.workspace-page')
    for(let node:HTMLElement|null=editor.current;node&&node!==page;node=node.parentElement){
      for(const sibling of node.parentElement?.children??[]){
        if(sibling!==node&&sibling instanceof HTMLElement&&!sibling.inert&&sibling.id!=='tool-palette'){
          sibling.inert=true;background.push(sibling)
        }
      }
    }
    return()=>{document.body.style.overflow=previous;for(const item of background)item.inert=false}
  },[expanded])
  const isFullScreen=fullScreen||expanded
  const adjustSplit=(value:number)=>setSplit(Math.max(25,Math.min(75,Math.round(value))))
  useImperativeHandle(controls,()=>({
    focusInput:()=>textarea.current?.focus({preventScroll:true}),
    actions:[
      {label:tr('Cari dan ganti','Find and replace'),keywords:'find replace pencarian',run:openFind},
      {label:tr('Urungkan','Undo'),keywords:'undo',run:()=>restore('undo'),disabled:!editorHistory.canUndo},
      {label:tr('Ulangi','Redo'),keywords:'redo',run:()=>restore('redo'),disabled:!editorHistory.canRedo},
      {label:wrap?tr('Nonaktifkan bungkus baris','Disable line wrap'):tr('Bungkus baris','Wrap lines'),keywords:'word wrap',run:()=>setWrap(!wrap)},
      {label:isFullScreen?tr('Keluar layar penuh','Exit full screen'):tr('Layar penuh','Full screen'),keywords:'fullscreen',run:toggleFullScreen},
      {label:tr('Buka file','Open file'),keywords:'open import impor',run:()=>picker.current?.click(),disabled:reading},
      {label:tr('Salin hasil','Copy output'),keywords:'copy',run:()=>void copy(),disabled:!out||busy||reading},
      {label:tr('Unduh hasil','Download output'),keywords:'download export ekspor',run:download,disabled:!out||busy||reading}
    ]
  }))
  const transfer=(id:string,text:string)=>{
    setFlowNotice('')
    if(exceedsInputLimit(text)){
      setFlowNotice('Teks melebihi batas 5 MiB dan tidak bisa diteruskan.');return
    }
    onOpenWith?.(id,text)
  }
  const openComparison=()=>{
    const dialog=compareDialog.current
    if(!ready||!result||!dialog||dialog.open)return
    compareRun.current?.abort()
    const controller=new AbortController()
    compareRun.current=controller
    setComparison(null);dialog.showModal()
    if(input===exportText){setComparison({source:result,text:''});return}
    void compareInWorker(input,exportText,controller.signal).then(text=>{
      if(!controller.signal.aborted)setComparison({source:result,text})
    },error=>{
      if(!controller.signal.aborted)setComparison({source:result,error:error instanceof Error&&error.message==='Teks terlalu panjang'?'Perbandingan melewati batas kerja Text Diff. Gunakan input yang lebih pendek.':'Perbandingan gagal. Input dan hasil tetap tersedia.'})
    })
  }
  useEffect(()=>{
    if(!active){
      setHtmlScripts(false)
      setDragging(false)
    }
  },[active])
  if(!active)return null
  const body='min-h-0 flex-1 overflow-auto p-3 font-mono text-[13px] leading-6'
  return <main ref={editor} className={'workspace-editor flex min-w-0 flex-1 flex-col bg-panel'+(expanded?' workspace-expanded':'')}>
    <header className="workspace-header flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-sm">
      <div className="mr-auto"><h1 className="text-lg font-bold tracking-tight">{term(tool.name)}</h1><p className="text-xs text-muted">{term(tool.cat)}</p></div>
      <button className="btn" aria-pressed={fav} onClick={toggle}>{fav?tr('Lepas pin','Unpin'):'Pin'}</button>
      <button className="btn" onClick={()=>{change(tool.sample)}}>{tr('Contoh','Sample')}</button>
      <button className="btn" onClick={()=>{change('')}}>{tr('Hapus','Clear')}</button>
      <button className="btn" onClick={()=>picker.current?.click()} disabled={reading}>{tr('Buka file','Open file')}</button>
      <button className="btn" disabled={!out||busy||reading} onClick={download}>{tr('Unduh hasil','Download output')}</button>
      <button className="btn primary" disabled={!out||busy||reading} onClick={copy}>{tr('Salin hasil','Copy output')}</button>
      {cancelable&&<button className="btn" onClick={()=>{cancelRun.current?.();setResult({source:input,settings,out:'',cancelled:true});setCancelable(false)}}>{tr('Batalkan proses','Cancel processing')}</button>}
      <input ref={picker} type="file" tabIndex={-1} hidden aria-label={tr('File teks UTF-8','UTF-8 text file')} onChange={event=>{if(event.target.files?.length)void openFiles(event.target.files);event.target.value=''}}/>
    </header>
    <div className="editor-actions" role="group" aria-label={tr('Kontrol editor','Editor controls')}>
      <button className="btn" onClick={openFind}>{tr('Cari dan ganti','Find and replace')}</button>
      <button className="btn" disabled={!editorHistory.canUndo} onClick={()=>restore('undo')}>{tr('Urungkan','Undo')}</button>
      <button className="btn" disabled={!editorHistory.canRedo} onClick={()=>restore('redo')}>{tr('Ulangi','Redo')}</button>
      <button className="btn" onClick={()=>setWrap(!wrap)} aria-pressed={wrap}>{tr('Bungkus baris','Wrap lines')}</button>
      <button className="btn" ref={fullScreenButton} onClick={toggleFullScreen} aria-pressed={isFullScreen}>{isFullScreen?tr('Keluar layar penuh','Exit full screen'):tr('Layar penuh','Full screen')}</button>
      <label className="editor-split">{tr('Lebar panel input','Input pane width')}<input type="range" min="25" max="75" step="5" value={split} onChange={event=>adjustSplit(event.currentTarget.valueAsNumber)}/></label>
    </div>
    {['json','yaml','sql','case'].includes(tool.id)&&<fieldset className="workspace-settings"><legend>{tr('Pengaturan '+tool.name,term(tool.name)+' settings')}</legend>
      {['json','yaml','sql'].includes(tool.id)&&<label>{tr('Indentasi','Indentation')}<select value={settings.indent} onChange={e=>update('indent',e.target.value as Settings['indent'])}><option value="2">{tr('2 spasi','2 spaces')}</option><option value="4">{tr('4 spasi','4 spaces')}</option>{tool.id!=='yaml'&&<option value="tab">Tab</option>}</select></label>}
      {tool.id==='json'&&<label className="settings-checkbox"><input type="checkbox" checked={settings.minify} onChange={e=>update('minify',e.target.checked)}/>Minify JSON</label>}
      {tool.id==='sql'&&<><label>{tr('Dialek SQL','SQL dialect')}<select value={settings.dialect} onChange={e=>update('dialect',e.target.value as Settings['dialect'])}>{['postgresql','mysql','sqlite','tsql','sql'].map(value=><option key={value} value={value}>{value==='tsql'?'Transact-SQL':value==='sql'?tr('SQL standar','Standard SQL'):value==='postgresql'?'PostgreSQL':value==='mysql'?'MySQL':'SQLite'}</option>)}</select></label><label>Keyword<select value={settings.keywordCase} onChange={e=>update('keywordCase',e.target.value as Settings['keywordCase'])}><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="preserve">{tr('Pertahankan','Preserve')}</option></select></label></>}
      {tool.id==='case'&&<label>{tr('Format teks','Text case')}<select value={settings.textCase} onChange={e=>update('textCase',e.target.value as Settings['textCase'])}><option value="all">{tr('Semua format','All formats')}</option><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="title">Title Case</option><option value="camel">camelCase</option><option value="snake">snake_case</option><option value="kebab">kebab-case</option></select></label>}
    </fieldset>}
    <AnalysisSettings key={tool.id} id={tool.id} input={input} settings={settings} setOption={update} setInput={change} onError={setFileError}/>
    <div className="file-hint"><span>{reading?tr('Membaca file…','Reading file…'):tr('Buka atau jatuhkan satu file teks UTF-8, maksimum 5 MiB. Input tidak disimpan sebagai draft.','Open or drop one UTF-8 text file up to 5 MiB. No draft is saved.')}</span><span role="status">{notice}</span></div>
    {onOpenWith&&suggestions.length>0&&<div className="editor-actions workspace-flow" role="group" aria-label={tr('Saran format','Suggested formats')}>
      <span>{suggestions.length>1?tr('Beberapa kemungkinan format:','Possible formats:'):tr('Kemungkinan format:','Possible format:')}</span>
      {suggestions.map(candidate=>candidate.id===tool.id?<span key={candidate.id}>{term(candidate.name)} ({tr('aktif','active')})</span>:<button key={candidate.id} className="btn" onClick={()=>transfer(candidate.id,input)}>{tr('Gunakan','Use')} {term(candidate.name)}</button>)}
    </div>}
    {fileError&&<p role="alert" className="file-error">{fileError}</p>}
    {flowNotice&&<p role="status" className="file-hint">{flowNotice}</p>}
    <div className={'workspace-panes grid min-h-0 flex-1 gap-3 p-3'+(dragging?' is-dragging':'')} style={{'--input-width':`${split}%`} as CSSProperties} onDragEnter={event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();dragDepth.current++;setDragging(true)}}} onDragOver={event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();event.dataTransfer.dropEffect='copy'}}} onDragLeave={()=>{dragDepth.current=Math.max(0,dragDepth.current-1);if(!dragDepth.current)setDragging(false)}} onDrop={drop}>
      <div className="pane"><div className="bar"><label htmlFor="workspace-input">Input</label><span>{lines} {tr('baris',lines===1?'line':'lines')}, {bytes} {tr('byte',bytes===1?'byte':'bytes')}</span></div>
        {tool.id==='wa'&&<div role="group" aria-label="Format teks WhatsApp" className="wa-toolbar">{([['bold',tr('Tebal','Bold')],['italic',tr('Miring','Italic')],['strike',tr('Coret','Strikethrough')],['mono','Monospace'],['quote',tr('Kutipan','Quote')]] as const).map(([kind,label])=><button key={kind} className="btn" onClick={()=>mark(kind)}>{label}</button>)}</div>}
        <div className="flex min-h-0 flex-1">{!wrap&&<pre ref={gutter} aria-hidden className="workspace-gutter select-none overflow-hidden border-r border-line px-2 py-3 text-right font-mono text-[13px] leading-6">{lineNumbers}</pre>}
          <textarea ref={textarea} id="workspace-input" aria-label="Input" aria-invalid={Boolean(issue&&!loadFailed)} aria-describedby={issue?'input-error':undefined} wrap={wrap?'soft':'off'} spellCheck={false} placeholder={tr('Tempel atau ketik di sini','Paste or type here')} className={body+' min-w-0 resize-none'+(wrap?' whitespace-pre-wrap break-words':' whitespace-pre')} value={input}
            onBeforeInput={()=>{beforeEdit.current=snapshot()}}
            onPointerDown={editorHistory.breakGroup}
            onBlur={()=>{beforeEdit.current=null;editorHistory.breakGroup()}}
            onKeyDown={event=>{
              beforeEdit.current=snapshot()
              if(event.nativeEvent.isComposing||event.altKey||!(event.ctrlKey||event.metaKey))return
              const key=event.key.toLowerCase()
              if(key==='z'||key==='y'){event.preventDefault();restore(key==='y'||event.shiftKey?'redo':'undo')}
            }}
            onChange={event=>{
              const el=event.currentTarget,kind=(event.nativeEvent as InputEvent).inputType
              if(kind==='historyUndo'||kind==='historyRedo'){
                const before=beforeEdit.current
                beforeEdit.current=null
                el.value=input
                if(before)selectInput(before,input,false)
                restore(kind==='historyUndo'?'undo':'redo')
                return
              }
              const selection={start:el.selectionStart,end:el.selectionEnd}
              const before=beforeEdit.current??{text:input,start:Math.max(0,selection.start-(el.value.length-input.length)),end:Math.max(0,selection.start-(el.value.length-input.length))}
              beforeEdit.current=null
              if(!change(el.value,selection,before,kind==='insertText'||kind==='deleteContentBackward'?kind:undefined)){
                el.value=input;selectInput(before,input,false)
              }
            }} onScroll={event=>{if(gutter.current)gutter.current.scrollTop=event.currentTarget.scrollTop}}/>
        </div></div>
      <div className="pane" aria-busy={busy}><div className="bar"><span>{tr('Hasil','Output')}</span><span role="status" className="workspace-status">{busy?tr('Memproses input…','Processing…'):issue?(loadFailed?tr('Modul gagal dimuat','Could not load module'):tr('Input tidak valid','Invalid input')):result?.cancelled?tr('Proses dibatalkan','Processing cancelled'):out?tr('Siap','Ready'):''}</span></div>
        <div className="editor-actions workspace-flow" role="group" aria-label={tr('Alur hasil','Output actions')}>
          {onOpenWith&&destinations.length>0&&<details className="result-destinations">
            <summary className="btn">{tr('Buka hasil dengan…','Open output with…')}</summary>
            <div role="group" aria-label={tr('Tujuan hasil','Destination tools')}>
              {destinations.map(candidate=><button className="btn" key={candidate.id} disabled={!ready||blocksTransfer} onClick={()=>{
                if(ready&&!blocksTransfer)transfer(candidate.id,exportText)
              }}>{term(candidate.name)}</button>)}
              {blocksTransfer&&<p>{tr('Perbaiki kunci duplikat sebelum meneruskan hasil.','Fix duplicate keys before sending the result.')}</p>}
            </div>
          </details>}
          <button ref={compareButton} className="btn" onClick={openComparison} disabled={!ready}>{tr('Bandingkan','Compare')}</button>
        </div>
        {busy?<p className={body+' text-muted'}>{tr('Menyiapkan hasil. Input tetap bisa diedit.','Preparing output. You can keep editing.')}</p>:issue?<div id="input-error" role="alert" className="workspace-error input-error"><p>{issue.message}</p>{loadFailed&&<p>{tr('Salin atau simpan input, lalu ','Copy or save the input, then ')}<a href={location.href} target="_blank" rel="noopener">{tr('buka ulang di tab baru','reopen in a new tab')}</a>{tr('. Tab ini tetap terbuka.','. This tab will stay open.')}</p>}{issue.line!==undefined&&<p>Baris {issue.line}, kolom {issue.column}</p>}{issue.offset!==undefined&&<button className="btn" onClick={locate}>{tr('Temukan error di input','Locate error in input')}</button>}</div>:result?.cancelled?<p role="status" className={body+' text-muted'}>{tr('Proses dibatalkan. Input tetap tersedia; ubah input untuk mencoba lagi.','Processing cancelled. Edit the input to try again.')}</p>:!out?<p className={body+' text-muted'}>{tr('Hasil muncul di sini.','Output appears here.')}</p>:<>{warning&&<p role="status" className="file-hint">{warning}</p>}{tool.id==='html'&&<label className="file-hint"><input type="checkbox" checked={htmlScripts} onChange={event=>setHtmlScripts(event.target.checked)}/>{tr('Jalankan JavaScript. Aktifkan hanya untuk HTML yang dipercaya: skrip dapat menavigasi pratinjau ke situs lain.','Run JavaScript. Only enable it for trusted HTML. Scripts can navigate the preview to another site.')}</label>}{tool.view?(htmlScripts&&tool.id==='html'?<iframe key="scripts" onLoad={event=>runPreview(event.currentTarget)} width="640" height="480" title="Pratinjau" referrerPolicy="no-referrer" src="/preview/" className="workspace-preview min-h-0 w-full flex-1"/>:<iframe key="static" width="640" height="480" title="Pratinjau" sandbox="" referrerPolicy="no-referrer" srcDoc={htmlPreviewDocument(staticPreviewMarkup(out))} className="workspace-preview min-h-0 w-full flex-1"/>):<pre aria-label={tr('Hasil teks','Text output')} className={body+' whitespace-pre-wrap break-words'}>{out}</pre>}</>}
      </div>
    </div>
    <dialog ref={compareDialog} className="tool-dialog replace-dialog workspace-comparison" aria-labelledby="comparison-title" onClose={()=>{
      if(compareDialog.current?.open)return
      compareRun.current?.abort();compareRun.current=null;setComparison(null)
      if(compareButton.current?.disabled)textarea.current?.focus({preventScroll:true})
      else compareButton.current?.focus({preventScroll:true})
    }}>
      <div className="dialog-heading"><h2 id="comparison-title">{tr('Perbandingan teks','Text comparison')}</h2><button className="btn" onClick={()=>compareDialog.current?.close()}>{tr('Tutup perbandingan','Close comparison')}</button></div>
      <p>{tr('Bandingkan input dengan teks yang disalin atau diunduh, bukan kesetaraan maknanya. Baris hilang ditandai dengan − dan baris baru dengan +.','Compare the input with the exact text copied or downloaded. Removed lines start with − and added lines with +.')}</p>
      {comparison?.source!==result?<p role="status">{tr('Membandingkan teks…','Comparing text…')}</p>:comparison?.error?<p role="alert">{comparison.error}</p>:comparison?.text?<pre tabIndex={0} aria-label="Perbedaan teks">{comparison.text}</pre>:<p role="status">{tr('Input dan hasil sama persis sebagai teks.','Input and output are identical.')}</p>}
    </dialog>
    <dialog ref={findDialog} className="tool-dialog replace-dialog editor-find" aria-labelledby="editor-find-title" onClose={()=>selectInput(findSelection.current)}>
      <div className="dialog-heading"><h2 id="editor-find-title">{tr('Cari dan ganti','Find and replace')}</h2><button className="btn" onClick={()=>findDialog.current?.close()}>{tr('Tutup pencarian','Close search')}</button></div>
      <form onSubmit={event=>{event.preventDefault();findNext()}}>
        <label>{tr('Cari teks','Find text')}<input ref={findField} value={query} onChange={event=>{setQuery(event.target.value);setFindNotice('')}}/></label>
        <label>{tr('Ganti dengan','Replace with')}<input value={replacement} onChange={event=>setReplacement(event.target.value)}/></label>
        <p role="status">{findNotice}</p>
        <div className="editor-actions"><button type="submit" className="btn" disabled={!query}>{tr('Cari berikutnya','Find next')}</button><button type="button" className="btn" disabled={!query} onClick={()=>replace(false)}>{tr('Ganti satu','Replace')}</button><button type="button" className="btn" disabled={!query} onClick={()=>replace(true)}>{tr('Ganti semua','Replace all')}</button></div>
      </form>
    </dialog>
    <dialog ref={confirm} className="tool-dialog replace-dialog" aria-labelledby="replace-title" onCancel={()=>setPending(null)} onClose={()=>setPending(null)}><h2 id="replace-title">{tr('Ganti input yang sudah diedit?','Replace edited input?')}</h2><p>File <strong>{pending?.name}</strong>{tr(' akan mengganti input saat ini. Input sebelumnya akan hilang.',' will replace the current input. Previous input will be lost.')}</p><div><button className="btn" autoFocus onClick={()=>{confirm.current?.close();setPending(null)}}>{tr('Batal','Cancel')}</button><button className="btn primary" onClick={()=>{if(pending)applyFile(pending.text,pending.name);confirm.current?.close();setPending(null)}}>{tr('Ganti input','Replace input')}</button></div></dialog>
  </main>
}
