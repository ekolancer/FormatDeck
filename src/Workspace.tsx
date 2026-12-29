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
export function Workspace({tool,fav,toggle,onDirtyChange,controls,initialInput,onOpenWith}:{tool:Tool;fav:boolean;toggle:()=>void;onDirtyChange?:(dirty:boolean)=>void;controls?:Ref<EditorControls>;initialInput?:string;onOpenWith?:(id:string,text:string)=>boolean}){
  const [input,setInput]=useState(initialInput??tool.sample),[settings,setSettings]=useState<Settings>({...defaultSettings})
  const [result,setResult]=useState<Result|null>(null),[htmlScripts,setHtmlScripts]=useState(false)
  const loadedPreviews=useRef(new WeakSet<HTMLIFrameElement>())
  const [notice,setNotice]=useState(''),[fileError,setFileError]=useState(''),[reading,setReading]=useState(false),[dragging,setDragging]=useState(false)
  const [pending,setPending]=useState<{text:string;name:string}|null>(null)
  const [comparison,setComparison]=useState<{source:Result;text?:string;error?:string}|null>(null)
  const [flowNotice,setFlowNotice]=useState('')
  const [wrap,setWrap]=useState(false),[split,setSplit]=useState(50),[expanded,setExpanded]=useState(false),[fullScreen,setFullScreen]=useState(false)
  const [query,setQuery]=useState(''),[replacement,setReplacement]=useState(''),[findNotice,setFindNotice]=useState('')
  const [saved,setSaved]=useState<string|null>(initialInput===undefined?tool.sample:null)
  const suggestions=useMemo(()=>detectFormats(input).flatMap(id=>tools.find(candidate=>candidate.id===id)??[]),[input])
  const bytes=useMemo(()=>new TextEncoder().encode(input).byteLength,[input])
  const lines=useMemo(()=>{let count=1;for(let i=0;i<input.length;i++){const c=input.charCodeAt(i);if(c===10||c===13&&input.charCodeAt(i+1)!==10)count++}return count},[input])
  const lineNumbers=useMemo(()=>Array.from({length:Math.min(lines,5000)},(_,i)=>i+1).join('\n'),[lines])
  const editorHistory=useEditorHistory()
  const findDialog=useRef<HTMLDialogElement>(null),findField=useRef<HTMLInputElement>(null),findSelection=useRef<EditorSelection>({start:0,end:0})
  const beforeEdit=useRef<EditorSnapshot|null>(null),editor=useRef<HTMLElement>(null),fullScreenButton=useRef<HTMLButtonElement>(null)
  const textarea=useRef<HTMLTextAreaElement>(null),gutter=useRef<HTMLPreElement>(null),picker=useRef<HTMLInputElement>(null),confirm=useRef<HTMLDialogElement>(null)
  const revision=useRef(0),readId=useRef(0),dirty=useRef(initialInput!==undefined),mounted=useRef(true),dragDepth=useRef(0),cancelRun=useRef<(()=>void)|null>(null)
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
  const transferred=useRef(initialInput!==undefined)
  useEffect(()=>{if(transferred.current)onDirtyChange?.(true)},[onDirtyChange])
  useEffect(()=>{
    mounted.current=true
    return()=>{mounted.current=false;readId.current++;compareRun.current?.abort()}
  },[])
  useEffect(()=>{
    if(!ready||(comparison&&comparison.source!==result))compareDialog.current?.close()
  },[ready,result,comparison])
  useEffect(()=>{
    if(!input.trim())return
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
  },[input,settings,tool])
  useEffect(()=>{if(pending&&!confirm.current?.open)confirm.current?.showModal()},[pending])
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
      setFileError('Input melebihi batas 5 MiB. Input sebelumnya tetap disimpan.');return false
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
    if(files.length!==1){setReading(false);setFileError('Pilih satu file teks UTF-8 setiap kali impor.');return}
    const file=files[0]
    if(file.size>MAX_FILE_BYTES){setReading(false);setFileError('File melebihi batas 5 MiB. Input tidak diubah.');return}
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
  const copy=async()=>{try{await navigator.clipboard.writeText(exportText);if(mounted.current)setNotice('Hasil disalin')}catch{if(mounted.current)setFileError('Clipboard tidak tersedia. Pilih hasil dan salin manual.')}}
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
    if(index<0)setFindNotice('Teks tidak ditemukan.')
    else highlight(index)
  }
  const replace=(all:boolean)=>{
    if(!query)return
    const {start,end}=findSelection.current
    const index=start!==end&&input.slice(start,end)===query?start:nextMatch(end)
    if(index<0){setFindNotice('Teks tidak ditemukan.');return}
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
      {label:'Cari dan ganti',keywords:'find replace pencarian',run:openFind},
      {label:'Urungkan',keywords:'undo',run:()=>restore('undo'),disabled:!editorHistory.canUndo},
      {label:'Ulangi',keywords:'redo',run:()=>restore('redo'),disabled:!editorHistory.canRedo},
      {label:wrap?'Nonaktifkan bungkus baris':'Bungkus baris',keywords:'word wrap',run:()=>setWrap(!wrap)},
      {label:isFullScreen?'Keluar layar penuh':'Layar penuh',keywords:'fullscreen',run:toggleFullScreen},
      {label:'Buka file',keywords:'open import impor',run:()=>picker.current?.click(),disabled:reading},
      {label:'Salin hasil',keywords:'copy',run:()=>void copy(),disabled:!out||busy||reading},
      {label:'Unduh hasil',keywords:'download export ekspor',run:download,disabled:!out||busy||reading}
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
  const body='min-h-0 flex-1 overflow-auto p-3 font-mono text-[13px] leading-6'
  return <main ref={editor} className={'workspace-editor flex min-w-0 flex-1 flex-col bg-panel'+(expanded?' workspace-expanded':'')}>
    <header className="workspace-header flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 text-sm">
      <div className="mr-auto"><h1 className="text-lg font-bold tracking-tight">{tool.name}</h1><p className="text-xs text-muted">{tool.cat}</p></div>
      <button className="btn" aria-pressed={fav} onClick={toggle}>{fav?'Lepas pin':'Pin'}</button>
      <button className="btn" onClick={()=>{change(tool.sample)}}>Contoh</button>
      <button className="btn" onClick={()=>{change('')}}>Hapus</button>
      <button className="btn" onClick={()=>picker.current?.click()} disabled={reading}>Buka file</button>
      <button className="btn" disabled={!out||busy||reading} onClick={download}>Unduh hasil</button>
      <button className="btn primary" disabled={!out||busy||reading} onClick={copy}>Salin hasil</button>
      {cancelable&&<button className="btn" onClick={()=>{cancelRun.current?.();setResult({source:input,settings,out:'',cancelled:true});setCancelable(false)}}>Batalkan proses</button>}
      <input ref={picker} type="file" tabIndex={-1} hidden aria-label="File teks UTF-8" onChange={event=>{if(event.target.files?.length)void openFiles(event.target.files);event.target.value=''}}/>
    </header>
    <div className="editor-actions" role="group" aria-label="Kontrol editor">
      <button className="btn" onClick={openFind}>Cari dan ganti</button>
      <button className="btn" disabled={!editorHistory.canUndo} onClick={()=>restore('undo')}>Urungkan</button>
      <button className="btn" disabled={!editorHistory.canRedo} onClick={()=>restore('redo')}>Ulangi</button>
      <button className="btn" onClick={()=>setWrap(!wrap)} aria-pressed={wrap}>Bungkus baris</button>
      <button className="btn" ref={fullScreenButton} onClick={toggleFullScreen} aria-pressed={isFullScreen}>{isFullScreen?'Keluar layar penuh':'Layar penuh'}</button>
      <label className="editor-split">Lebar panel input<input type="range" min="25" max="75" step="5" value={split} onChange={event=>adjustSplit(event.currentTarget.valueAsNumber)}/></label>
    </div>
    {['json','yaml','sql','case'].includes(tool.id)&&<fieldset className="workspace-settings"><legend>Pengaturan {tool.name}</legend>
      {['json','yaml','sql'].includes(tool.id)&&<label>Indentasi<select value={settings.indent} onChange={e=>update('indent',e.target.value as Settings['indent'])}><option value="2">2 spasi</option><option value="4">4 spasi</option>{tool.id!=='yaml'&&<option value="tab">Tab</option>}</select></label>}
      {tool.id==='json'&&<label className="settings-checkbox"><input type="checkbox" checked={settings.minify} onChange={e=>update('minify',e.target.checked)}/>Minify JSON</label>}
      {tool.id==='sql'&&<><label>Dialek SQL<select value={settings.dialect} onChange={e=>update('dialect',e.target.value as Settings['dialect'])}>{['postgresql','mysql','sqlite','tsql','sql'].map(value=><option key={value} value={value}>{value==='tsql'?'Transact-SQL':value==='sql'?'SQL standar':value==='postgresql'?'PostgreSQL':value==='mysql'?'MySQL':'SQLite'}</option>)}</select></label><label>Keyword<select value={settings.keywordCase} onChange={e=>update('keywordCase',e.target.value as Settings['keywordCase'])}><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="preserve">Pertahankan</option></select></label></>}
      {tool.id==='case'&&<label>Format teks<select value={settings.textCase} onChange={e=>update('textCase',e.target.value as Settings['textCase'])}><option value="all">Semua format</option><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="title">Title Case</option><option value="camel">camelCase</option><option value="snake">snake_case</option><option value="kebab">kebab-case</option></select></label>}
    </fieldset>}
    <AnalysisSettings key={tool.id} id={tool.id} input={input} settings={settings} setOption={update} setInput={change} onError={setFileError}/>
    <div className="file-hint"><span>{reading?'Membaca file…':'Buka atau jatuhkan satu file teks UTF-8, maksimum 5 MiB. Input tidak disimpan sebagai draft.'}</span><span role="status">{notice}</span></div>
    {onOpenWith&&suggestions.length>0&&<div className="editor-actions workspace-flow" role="group" aria-label="Saran format">
      <span>{suggestions.length>1?'Beberapa kemungkinan format:':'Kemungkinan format:'}</span>
      {suggestions.map(candidate=>candidate.id===tool.id?<span key={candidate.id}>{candidate.name} (aktif)</span>:<button key={candidate.id} className="btn" onClick={()=>transfer(candidate.id,input)}>Gunakan {candidate.name}</button>)}
    </div>}
    {fileError&&<p role="alert" className="file-error">{fileError}</p>}
    {flowNotice&&<p role="status" className="file-hint">{flowNotice}</p>}
    <div className={'workspace-panes grid min-h-0 flex-1 gap-3 p-3'+(dragging?' is-dragging':'')} style={{'--input-width':`${split}%`} as CSSProperties} onDragEnter={event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();dragDepth.current++;setDragging(true)}}} onDragOver={event=>{if(event.dataTransfer.types.includes('Files')){event.preventDefault();event.dataTransfer.dropEffect='copy'}}} onDragLeave={()=>{dragDepth.current=Math.max(0,dragDepth.current-1);if(!dragDepth.current)setDragging(false)}} onDrop={drop}>
      <div className="pane"><div className="bar"><label htmlFor="workspace-input">Input</label><span>{lines} baris, {bytes} byte</span></div>
        {tool.id==='wa'&&<div role="group" aria-label="Format teks WhatsApp" className="wa-toolbar">{([['bold','Tebal'],['italic','Miring'],['strike','Coret'],['mono','Monospace'],['quote','Kutipan']] as const).map(([kind,label])=><button key={kind} className="btn" onClick={()=>mark(kind)}>{label}</button>)}</div>}
        <div className="flex min-h-0 flex-1">{!wrap&&<pre ref={gutter} aria-hidden className="workspace-gutter select-none overflow-hidden border-r border-line px-2 py-3 text-right font-mono text-[13px] leading-6">{lineNumbers}</pre>}
          <textarea ref={textarea} id="workspace-input" aria-label="Input" aria-invalid={Boolean(issue&&!loadFailed)} aria-describedby={issue?'input-error':undefined} wrap={wrap?'soft':'off'} spellCheck={false} placeholder="Tempel atau ketik di sini" className={body+' min-w-0 resize-none'+(wrap?' whitespace-pre-wrap break-words':' whitespace-pre')} value={input}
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
      <div className="pane" aria-busy={busy}><div className="bar"><span>Hasil</span><span role="status" className="workspace-status">{busy?'Memproses input…':issue?(loadFailed?'Modul gagal dimuat':'Input tidak valid'):result?.cancelled?'Proses dibatalkan':out?'Siap':''}</span></div>
        <div className="editor-actions workspace-flow" role="group" aria-label="Alur hasil">
          {onOpenWith&&destinations.length>0&&<details className="result-destinations">
            <summary className="btn">Buka hasil dengan…</summary>
            <div role="group" aria-label="Tujuan hasil">
              {destinations.map(candidate=><button className="btn" key={candidate.id} disabled={!ready||blocksTransfer} onClick={()=>{
                if(ready&&!blocksTransfer)transfer(candidate.id,exportText)
              }}>{candidate.name}</button>)}
              {blocksTransfer&&<p>Perbaiki kunci duplikat sebelum meneruskan hasil.</p>}
            </div>
          </details>}
          <button ref={compareButton} className="btn" onClick={openComparison} disabled={!ready}>Bandingkan</button>
        </div>
        {busy?<p className={body+' text-muted'}>Menyiapkan hasil. Input tetap bisa diedit.</p>:issue?<div id="input-error" role="alert" className="workspace-error input-error"><p>{issue.message}</p>{loadFailed&&<p>Salin atau simpan input, lalu <a href={location.href} target="_blank" rel="noopener">buka ulang di tab baru</a>. Tab ini tetap terbuka.</p>}{issue.line!==undefined&&<p>Baris {issue.line}, kolom {issue.column}</p>}{issue.offset!==undefined&&<button className="btn" onClick={locate}>Temukan error di input</button>}</div>:result?.cancelled?<p role="status" className={body+' text-muted'}>Proses dibatalkan. Input tetap tersedia; ubah input untuk mencoba lagi.</p>:!out?<p className={body+' text-muted'}>Hasil muncul di sini.</p>:<>{warning&&<p role="status" className="file-hint">{warning}</p>}{tool.id==='html'&&<label className="file-hint"><input type="checkbox" checked={htmlScripts} onChange={event=>setHtmlScripts(event.target.checked)}/>Jalankan JavaScript. Aktifkan hanya untuk HTML yang dipercaya: skrip dapat menavigasi pratinjau ke situs lain.</label>}{tool.view?(htmlScripts&&tool.id==='html'?<iframe key="scripts" onLoad={event=>runPreview(event.currentTarget)} width="640" height="480" title="Pratinjau" referrerPolicy="no-referrer" src="/preview/" className="workspace-preview min-h-0 w-full flex-1"/>:<iframe key="static" width="640" height="480" title="Pratinjau" sandbox="" referrerPolicy="no-referrer" srcDoc={htmlPreviewDocument(staticPreviewMarkup(out))} className="workspace-preview min-h-0 w-full flex-1"/>):<pre aria-label="Hasil teks" className={body+' whitespace-pre-wrap break-words'}>{out}</pre>}</>}
      </div>
    </div>
    <dialog ref={compareDialog} className="tool-dialog replace-dialog workspace-comparison" aria-labelledby="comparison-title" onClose={()=>{
      if(compareDialog.current?.open)return
      compareRun.current?.abort();compareRun.current=null;setComparison(null)
      if(compareButton.current?.disabled)textarea.current?.focus({preventScroll:true})
      else compareButton.current?.focus({preventScroll:true})
    }}>
      <div className="dialog-heading"><h2 id="comparison-title">Perbandingan teks</h2><button className="btn" onClick={()=>compareDialog.current?.close()}>Tutup perbandingan</button></div>
      <p>Bandingkan input dengan teks yang disalin atau diunduh, bukan kesetaraan maknanya. Baris hilang ditandai dengan − dan baris baru dengan +.</p>
      {comparison?.source!==result?<p role="status">Membandingkan teks…</p>:comparison?.error?<p role="alert">{comparison.error}</p>:comparison?.text?<pre tabIndex={0} aria-label="Perbedaan teks">{comparison.text}</pre>:<p role="status">Input dan hasil sama persis sebagai teks.</p>}
    </dialog>
    <dialog ref={findDialog} className="tool-dialog replace-dialog editor-find" aria-labelledby="editor-find-title" onClose={()=>selectInput(findSelection.current)}>
      <div className="dialog-heading"><h2 id="editor-find-title">Cari dan ganti</h2><button className="btn" onClick={()=>findDialog.current?.close()}>Tutup pencarian</button></div>
      <form onSubmit={event=>{event.preventDefault();findNext()}}>
        <label>Cari teks<input ref={findField} value={query} onChange={event=>{setQuery(event.target.value);setFindNotice('')}}/></label>
        <label>Ganti dengan<input value={replacement} onChange={event=>setReplacement(event.target.value)}/></label>
        <p role="status">{findNotice}</p>
        <div className="editor-actions"><button type="submit" className="btn" disabled={!query}>Cari berikutnya</button><button type="button" className="btn" disabled={!query} onClick={()=>replace(false)}>Ganti satu</button><button type="button" className="btn" disabled={!query} onClick={()=>replace(true)}>Ganti semua</button></div>
      </form>
    </dialog>
    <dialog ref={confirm} className="tool-dialog replace-dialog" aria-labelledby="replace-title" onCancel={()=>setPending(null)} onClose={()=>setPending(null)}><h2 id="replace-title">Ganti input yang sudah diedit?</h2><p>File <strong>{pending?.name}</strong> akan mengganti input saat ini. Input sebelumnya akan hilang.</p><div><button className="btn" autoFocus onClick={()=>{confirm.current?.close();setPending(null)}}>Batal</button><button className="btn primary" onClick={()=>{if(pending)applyFile(pending.text,pending.name);confirm.current?.close();setPending(null)}}>Ganti input</button></div></dialog>
  </main>
}
