import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const server=await createServer({root:fileURLToPath(new URL('..',import.meta.url)),configFile:false,logLevel:'error',server:{middlewareMode:true}})
try{
  const {defaultSettings,processTool,errorDetails,formatSelection,decodeTextFile,MAX_FILE_BYTES,outputFile}=await server.ssrLoadModule('/src/processing.ts')
  const {formatJsonText,formatYamlText,formatCsvMarkdown}=await server.ssrLoadModule('/src/data-formatters.ts')
  const {detectFormats}=await server.ssrLoadModule('/src/format-hints.ts')
  assert.deepEqual(detectFormats('graph LR\n A-->B'),['mermaid'])
  assert.deepEqual(detectFormats('DB_HOST=localhost'),['env'])
  assert.deepEqual(detectFormats('192.168.1.2/24'),['cidr'])
  assert.deepEqual(detectFormats('192.168.400.2/24'),[])
  assert.deepEqual(detectFormats('1798070400'),['time'])
  assert.deepEqual(detectFormats('eyJabc.eyJdef.x'),['jwt'])
  const {compareText}=await server.ssrLoadModule('/src/text-diff.ts')
  assert.deepEqual(detectFormats('{"count":9007199254740993}'),['json','yaml','json-tree'])
  assert.deepEqual(detectFormats('{"long":"'+'x'.repeat(9000)+'"}'),['json','yaml','json-tree'])
  assert.deepEqual(detectFormats('x'.repeat(8192)+'\nSELECT id FROM t'),[])
  assert.deepEqual(detectFormats('color: blue\nspace: large'),['yaml','yaml-json'])
  assert.deepEqual(detectFormats('name;note\nBudi;"x;y"'),['csv','csv-json'])
  assert.deepEqual(detectFormats('{"count":}'),[])
  assert.equal(compareText('a\n=====\nb\n','a\n=====\nc\n'),'  a\n  =====\n- b\n+ c\n  ')
  assert.throws(()=>compareText('a\n'.repeat(2000),'b\n'.repeat(2000)),/Teks terlalu panjang/)
  const {shouldUseWorker,processInWorker}=await server.ssrLoadModule('/src/processing-client.ts')
  assert.equal(shouldUseWorker('json','x'.repeat(65535)),false)
  assert.equal(shouldUseWorker('json','x'.repeat(65536)),true)
  assert.equal(shouldUseWorker('case','x'.repeat(65536)),false)
  assert.equal(shouldUseWorker('diff','a\n=====\nb'),false)
  assert.equal(shouldUseWorker('clean','a'.repeat(65535)),false)
  assert.equal(shouldUseWorker('clean','a'.repeat(65536)),true)
  const costlyDiff=Array.from({length:250},(_,i)=>'a'+i).join('\n')+'\n=====\n'+Array.from({length:250},(_,i)=>'b'+i).join('\n')
  assert.equal(shouldUseWorker('diff',costlyDiff),true)
  const {tools}=await server.ssrLoadModule('/src/tools.ts')
  const tool=id=>tools.find(tool=>tool.id===id)
  const run=(id,input,settings={})=>processTool(tool(id),input,{...defaultSettings,...settings})
  const originalWorker=globalThis.Worker,workers=[]
  globalThis.Worker=class{
    onmessage=null
    onerror=null
    terminated=false
    request
    constructor(){workers.push(this)}
    postMessage(request){this.request=request}
    terminate(){this.terminated=true}
  }
  try{
    let warning
    const controller=new AbortController()
    const pending=processInWorker(tool('json'),'{}',defaultSettings,controller.signal,value=>{warning=value})
    const worker=workers.at(-1)
    assert.deepEqual(worker.request,{id:'json',input:'{}',settings:defaultSettings})
    worker.onmessage({data:{result:'{}',warning:'Kunci ganda'}})
    assert.equal(await pending,'{}');assert.equal(warning,'Kunci ganda');assert.equal(worker.terminated,true)
    const cancelled=new AbortController(),cancelledJob=processInWorker(tool('json'),'{}',defaultSettings,cancelled.signal)
    const cancelledWorker=workers.at(-1);cancelled.abort()
    await assert.rejects(cancelledJob,error=>error.name==='AbortError')
    assert.equal(cancelledWorker.terminated,true)
    const failed=processInWorker(tool('json'),'{}',defaultSettings,new AbortController().signal)
    workers.at(-1).onmessage({data:{error:{name:'SyntaxError',message:'ValueExpected',pos:4}}})
    await assert.rejects(failed,error=>error.name==='SyntaxError'&&error.pos===4)
  }finally{
    if(originalWorker)globalThis.Worker=originalWorker
    else delete globalThis.Worker
  }
  assert.equal(await run('diff','satu\ndua\n=====\nsatu\ntiga'),'  satu\n- dua\n+ tiga')
  for(const [left,right] of [['a\nb','a\nc'],['','x'],['x',''],['a\nb\na','b\na\nb']]){
    const input=left+'\n=====\n'+right
    assert.equal(await run('diff',input),tool('diff').run(input))
  }
  assert.equal(shouldUseWorker('diff','x'.repeat(64*1024)+'\n=====\ny'),true)
  await assert.rejects(run('diff','a\nb\n====\nc\nd'),/Pisahkan dua teks/)
  await assert.rejects(run('diff',Array.from({length:2001},(_,i)=>'a'+i).join('\n')+'\n=====\n'+Array.from({length:2000},(_,i)=>'b'+i).join('\n')),/Teks terlalu panjang/)
  const repeated=Array(200).fill('line').join('\n')+'\n=====\n'+Array(200).fill('line').join('\n')
  assert.equal(await run('diff',repeated),tool('diff').run(repeated))
  let csvWarning
  const csvInput='[{"nombre":"","id":9007199254740993,"flag":true},{"flag":false,"id":-0,"nombre":"linea\\r\\nnueva"}]'
  const csv=await processTool(tool('json-csv'),csvInput,defaultSettings,message=>{csvWarning=message})
  assert.match(csvWarning,/konversi/)
  assert.deepEqual(JSON.parse(await run('csv-json',csv)),[
    {nombre:'',id:'9007199254740993',flag:'true'},{nombre:'linea\r\nnueva',id:'-0',flag:'false'}
  ])
  assert.deepEqual(JSON.parse(await run('csv-json','head\r\n""\r\n')),[{head:''}])
  assert.deepEqual(JSON.parse(await run('csv-json','__proto__\tcount\nplain\t0012')),[{['__proto__']:'plain',count:'0012'}])
  for(const [input,message] of [['[{"k":null}]',/kehilangan tipe/],['[{"k":[1]}]',/kehilangan tipe/],['[{"k":1},{"lain":2}]',/harus sama/],['[{"k":1,"k":2}]',/duplikat/],['[{"k":" =2+2"}]',/formula spreadsheet/]]){
    await assert.rejects(run('json-csv',input),message)
  }
  await assert.rejects(run('csv-json','a,b\n'),/hanya berisi header/)
  await assert.rejects(run('csv-json','a,a\n1,2'),/duplikat/)
  await assert.rejects(run('csv-json','a,b\n1'),/Jumlah kolom/)
  await assert.rejects(run('csv-json','a\n"unfinished'),/CSV tidak valid/)
  await assert.rejects(run('csv-json','k'.repeat(800)+'\n'+'a\n'.repeat(7000)),/batas ukuran/)
  const yamlJson=await run('yaml-json','id: 9007199254740993\nprecise: 0.1234567890123456789\nexp: 1e400\nnegative: -0\nempty: ""\nfallback: null\nvalues:\n  - true\n  - 0x10\n  - +.5')
  assert.match(yamlJson,/"id": 9007199254740993/)
  assert.match(yamlJson,/"precise": 0\.1234567890123456789/)
  assert.match(yamlJson,/"exp": 1e400/)
  assert.match(yamlJson,/"negative": -0/)
  assert.deepEqual(JSON.parse(yamlJson).values,[true,16,0.5])
  assert.equal(JSON.parse(yamlJson).empty,'')
  assert.equal(JSON.parse(yamlJson).fallback,null)
  assert.equal(await run('yaml-json','""'),'""')
  for(const [input,message] of [['x: &value 1\ny: *value',/anchor|alias/i],['infinite: .inf',/Infinity/],['7: numeric key',/Kunci YAML/],['a: 1\n---\nb: 2',/multiple/i],['---\n',/kosong/]]){
    await assert.rejects(run('yaml-json',input),message)
  }
  const tree=await run('json-tree','{"x":9007199254740993,"x":"<b>literal</b>","nest":[-0]}')
  assert.match(tree,/9007199254740993/)
  assert.match(tree,/&lt;b&gt;literal&lt;\/b&gt;/)
  assert.equal(tree.match(/"x":/g)?.length,2)
  assert.doesNotMatch(tree,/<b>/)
  await assert.rejects(run('json-tree','['+'0,'.repeat(5000)+'0]'),/5\.000 simpul/)
  const schema=JSON.stringify({type:'object',required:['id'],properties:{id:{$ref:'#/definitions/id'}},definitions:{id:{type:'integer'}}})
  assert.equal(JSON.parse(await run('json-schema','{"id":1}',{schema})).valid,true)
  const schemaReport=JSON.parse(await run('json-schema','{"id":"1"}',{schema}))
  assert.equal(schemaReport.valid,false)
  assert.ok(schemaReport.kesalahan.some(item=>item.lokasi==='#/id'&&item.aturan==='type'))
  await assert.rejects(run('json-schema','{}',{schema:'{"type":"typo"}'}),/Schema tidak valid/)
  await assert.rejects(run('json-schema','{}',{schema:'{"$ref":"https://example.invalid/schema"}'}),/Referensi eksternal/)
  await assert.rejects(run('json-schema','{}',{schema:'{"definitions":{"unused":{"$ref":"#/missing"}}}'}),/tidak ditemukan/)
  await assert.rejects(run('json-schema','{"id":9007199254740993}',{schema}),/presisi/)
  await assert.rejects(run('json-schema','{"id":1,"id":2}',{schema}),/duplikat/)

  const pathInput=JSON.stringify({items:[{value:1},{value:5}],"a'b\\\n\"":true})
  const matches=JSON.parse(await run('json-path',pathInput,{jsonPath:'$.items[?@.value > 1].value'}))
  assert.deepEqual(matches,[{path:"$['items'][1]['value']",value:5}])
  const keyMatch=JSON.parse(await run('json-path',pathInput,{jsonPath:'$.*'})).find(match=>match.value===true)
  assert.equal(keyMatch.path,"$['a\\'b\\\\\\n\"']")
  assert.match(await run('json-path','{"big":9007199254740993}',{jsonPath:'$.big'}),/"value": 9007199254740993/)
  assert.equal(await run('json-path',pathInput,{jsonPath:'$.missing'}),'[]')
  await assert.rejects(run('json-path','{"items":[9007199254740993]}',{jsonPath:'$.items[?@ > 1]'}),/presisi/)
  await assert.rejects(run('json-path','[0'+',0'.repeat(5000)+']',{jsonPath:'$[*]'}),/5\.000 kecocokan/)
  await assert.rejects(run('json-path','{}',{jsonPath:'$['}))

  const {previewCron}=await server.ssrLoadModule('/src/cron-builder.ts')
  const friday=new Date('2026-12-25T02:00:00Z')
  const weekdays=await previewCron('0 8 * * 1-5','Asia/Jakarta',friday)
  assert.match(weekdays,/1\. .*2026-12-28T01:00:00\.000Z/)
  assert.match(weekdays,/5\. .*2027-01-01T01:00:00\.000Z/)
  const dst=await previewCron('0 8 * * *','America/New_York',new Date('2026-03-07T12:00:00Z'))
  assert.match(dst,/1\. .*2026-03-07T13:00:00\.000Z/)
  assert.match(dst,/2\. .*2026-03-08T12:00:00\.000Z/)
  await assert.rejects(previewCron('60 * * * *','UTC',friday),/rentang kolom/)
  await assert.rejects(previewCron('@daily','UTC',friday),/lima kolom/)
  await assert.rejects(previewCron('0 * * * *','Not/AZone',friday),/Zona waktu/)
  const diagnostic=async(id,input)=>{
    let caught
    try{await run(id,input)}catch(error){caught=error}
    assert.ok(caught,`${id} must reject invalid input`)
    return errorDetails(caught,input)
  }
  assert.deepEqual(defaultSettings,{indent:'2',minify:false,dialect:'postgresql',keywordCase:'upper',textCase:'all'})
  const base64='Halo 😀 東京'.repeat(30000),encoded=await tool('b64').run(base64)
  assert.equal(encoded.slice(8,encoded.indexOf('\n\nDecode:')),btoa(Array.from(new TextEncoder().encode(base64),byte=>String.fromCharCode(byte)).join('')))
  assert.equal(encoded.slice(encoded.indexOf('\n\nDecode:')+10),'(bukan Base64 teks)')
  const roundTrip=await tool('b64').run(encoded.slice(8,encoded.indexOf('\n\nDecode:')))
  assert.equal(roundTrip.slice(roundTrip.indexOf('\n\nDecode:')+10),base64)
  for(const size of [0x6000-1,0x6000,0x6000+1]){
    // Three bytes of BOM and four bytes of emoji, including a split across blocks.
    const original='\uFEFF'+'a'.repeat(size-7)+'😀'
    const payload=Buffer.from(original).toString('base64')
    assert.equal((await run('b64',original)).split('\n')[1],payload)
    assert.ok((await run('b64',payload)).endsWith('\n\nDecode:\n'+original))
  }
  const maxBase64='a'.repeat(MAX_FILE_BYTES),largeEncoded=await tool('b64').run(maxBase64)
  const largePayload=largeEncoded.slice(8,largeEncoded.indexOf('\n\nDecode:'))
  assert.equal(largePayload.length,Math.ceil(MAX_FILE_BYTES/3)*4)
  const largeRoundTrip=await tool('b64').run(largePayload)
  assert.equal(largeRoundTrip.slice(largeRoundTrip.indexOf('\n\nDecode:')+10).length,MAX_FILE_BYTES)
  assert.equal(await tool('b64').run(''),'Encode:\n\n\nDecode:\n')
  const json='{"nested":{"items":[1,true,null]},"é":"😀"}'
  for(const indent of ['2','4','tab']){
    const expected=indent==='2'?'{\n  "nested": {\n    "items": [\n      1,\n      true,\n      null\n    ]\n  },\n  "é": "😀"\n}':indent==='4'?'{\n    "nested": {\n        "items": [\n            1,\n            true,\n            null\n        ]\n    },\n    "é": "😀"\n}':'{\n\t"nested": {\n\t\t"items": [\n\t\t\t1,\n\t\t\ttrue,\n\t\t\tnull\n\t\t]\n\t},\n\t"é": "😀"\n}'
    assert.equal(await run('json',json,{indent}),expected)
    assert.equal(await run('json',json,{indent,minify:true}),'{"nested":{"items":[1,true,null]},"é":"😀"}')
    const yaml=await run('yaml','{"a":{"b":1}}',{indent})
    assert.equal(yaml,`a:\n${' '.repeat(indent==='4'?4:2)}b: 1\n`)
    assert.equal(await run('yaml','{"a":{"b":1}}',{indent,minify:true}),yaml)
  }
  const precise='{"id":9007199254740993,"large":1e400,"negativeZero":-0,"nested":{"id":9007199254740993}}'
  for(const indent of ['2','4','tab']){
    const formatted=await run('json',precise,{indent})
    assert.match(formatted,/9007199254740993/);assert.match(formatted,/1e400/);assert.match(formatted,/-0/)
    assert.equal(await run('json',formatted,{indent,minify:true}),precise)
  }
  for(const [input,expectedLines] of [[`{\n  "id": 1,\n  "id": 2\n}`,[3]],[`{"outer":{"x":1,"x":2},"x":3,"x":4}`,[1]],[`{"x":1,"nested":{"x":2}}`,[]]]) {
    let warning
    const formatted=await formatJsonText(input,'2',false,value=>{warning=value})
    if(expectedLines.length)assert.equal(warning,`Kunci duplikat pada baris ${expectedLines.join(', ')}. Semua pasangan tetap dipertahankan.`)
    else assert.equal(warning,undefined)
    assert.equal(formatted.match(/"x"/g)?.length,input.match(/"x"/g)?.length)
    if(input.includes('"id"')){assert.match(formatted,/"id": 1/);assert.match(formatted,/"id": 2/)}
  }
  await assert.rejects(formatJsonText('{"a":}'),/ValueExpected at position 5/)
  await assert.rejects(formatJsonText('//comment\n{}'),/Comments are not allowed/)
  await assert.rejects(formatJsonText(''),/document must not be empty/)
  assert.equal(await run('yaml','a: true\nitems:\n  - one\n  - two'), 'a: true\nitems:\n  - one\n  - two\n')
  assert.equal(await run('yaml','{"a":{"b":1}}'), 'a:\n  b: 1\n')
  assert.equal(await run('yaml','{"negative":-0,"exp":1e400,"decimal":0.1234567890123456789,"integer":9007199254740993}'),
    'negative: -0\nexp: 1e400\ndecimal: 0.1234567890123456789\ninteger: 9007199254740993\n')
  const yamlComment='# Konfigurasi\nmode: safe\nitems: [one, two]\nlarge: 9007199254740993\n'
  const yamlFormatted=await run('yaml',yamlComment,{indent:'4'})
  assert.match(yamlFormatted,/# Konfigurasi/);assert.match(yamlFormatted,/9007199254740993/)
  await assert.rejects(run('yaml','a: 1\na: 2'),error=>errorDetails(error,'a: 1\na: 2').line===2)
  assert.equal((await formatYamlText(yamlFormatted,'4')),yamlFormatted)
  assert.equal(await run('csv','nama,kota\nBudi,Jakarta'),'| nama | kota |\n| --- | --- |\n| Budi | Jakarta |')
  assert.equal(await run('csv','a,b\n"baris 1\nbaris 2|x&<",3'),'| a | b |\n| --- | --- |\n| baris 1<br>baris 2\\|x&amp;&lt; | 3 |')
  await assert.rejects(run('csv','a,b\n"kutip tidak ditutup,1'),/CSV tidak valid/)
  await assert.rejects(run('csv','a,b\n1,2,3'),/baris 2/)
  const {format}=await import('sql-formatter')
  for(const dialect of ['postgresql','mysql','sqlite','tsql','sql']){
    for(const keywordCase of ['upper','lower','preserve']){
      for(const indent of ['2','4','tab']){
        const input='select id, name from users where active = 1 order by name'
        assert.equal(await run('sql',input,{dialect,keywordCase,indent}),format(input,{language:dialect,keywordCase,tabWidth:indent==='4'?4:2,useTabs:indent==='tab'}))
      }
    }
  }
  assert.match(await run('sql','select id from users'),/SELECT/)
  assert.match(await run('sql','SELECT id FROM users',{keywordCase:'lower'}),/select/)
  assert.match(await run('sql','select id from users',{indent:'tab'}),/\n\t/)
  const text='helloWorld CAFÉ 東京 42_test'
  const cases={upper:'HELLOWORLD CAFÉ 東京 42_TEST',lower:'helloworld café 東京 42_test',title:'Hello World Café 東京 42 Test',camel:'helloWorldCafé東京42Test',snake:'hello_world_café_東京_42_test',kebab:'hello-world-café-東京-42-test'}
  for(const [textCase,expected] of Object.entries(cases))assert.equal(await run('case',text,{textCase}),expected)
  assert.equal(await run('case',text),await tool('case').run(text))
  for(const textCase of Object.keys(cases))assert.equal(await run('case','',{textCase}),'')
  assert.equal(await run('case','élanÜber 99Bottles',{textCase:'snake'}),'élanüber_99_bottles')
  for(const original of tools.filter(tool=>!['json','yaml','sql','case','csv','b64','diff','json-schema','json-path','cron-builder'].includes(tool.id))){
    let calls=0
    const input='unchanged\r\n😀'
    const result=await processTool({...original,run:value=>{calls++;assert.equal(value,input);return original.id==='html'?Promise.resolve('result'):'result'}},input,defaultSettings)
    assert.equal(result,'result');assert.equal(calls,1)
  }
  const rejected=new Error('original error')
  await assert.rejects(processTool({...tool('clean'),run:()=>{throw rejected}},'',defaultSettings),error=>error===rejected)

  for(const input of ['{\n  "a": }','{\r\n  "a": }','{\r  "a": }','{"😀": }']){
    const result=await diagnostic('json',input)
    const offset=input.indexOf('}')
    const prefix=input.slice(0,offset).split(/\r\n|\r|\n/)
    assert.equal(result.offset,offset)
    assert.equal(result.line,prefix.length)
    assert.equal(result.column,prefix.at(-1).length+1)
    assert.ok(result.message)
  }
  for(const input of [
    '{"prefix":"} repeated", "a": }',
    '{"nested":[{},[],{"a":true,"b":null}],"bad":}',
    '{"n":-1.2e+3,"bad":}',
    '{"escaped":"\\\" } \\\\ \\u1234","bad":}',
    ' '.repeat(40)+'{"a":}',
    '{"a":truX}',
    'undefined'
  ]){
    const result=await diagnostic('json',input)
    assert.equal(result.offset,input.includes('truX')?input.indexOf('truX'):input==='undefined'?0:input.lastIndexOf('}'))
  }
  assert.deepEqual(errorDetails(new SyntaxError('Unexpected token x, "not input" is not valid JSON'),'{}'),{message:'Unexpected token x, "not input" is not valid JSON'})
  for(const input of ['', '{', '{"a":', '{\r\n"a": 1,\r\n']){
    const result=await diagnostic('json',input)
    assert.equal(result.offset,input.length)
    const lines=input.split(/\r\n|\r|\n/)
    assert.equal(result.line,lines.length)
    assert.equal(result.column,lines.at(-1).length+1)
  }
  assert.deepEqual(errorDetails(new SyntaxError('Unexpected end of JSON input'),'{\r\n'),{message:'Unexpected end of JSON input',line:2,column:1,offset:3})
  assert.deepEqual(errorDetails(new SyntaxError('Invalid JSON (line 2 column 3)'),'{\r\n  }'),{message:'Invalid JSON (line 2 column 3)',line:2,column:3,offset:5})
  assert.deepEqual(errorDetails({message:'Bad value at position 5 (line 2 column 3)'},'{\r\n  }'),{message:'Bad value at position 5 (line 2 column 3)',line:2,column:3,offset:5})
  assert.deepEqual(errorDetails({message:'Bad',position:0},'x'),{message:'Bad',line:1,column:1,offset:0})
  for(const input of ['a: 1\nb: [2,\n','a: 1\r\nb: [2,\r\n']){
    const result=await diagnostic('yaml',input)
    assert.equal(result.line,3);assert.equal(result.column,1);assert.equal(result.offset,input.length)
    assert.match(result.message,/line 3, column 1/)
  }
  const duplicate=await diagnostic('yaml','a: 1\na: 2\n')
  assert.equal(duplicate.line,2);assert.equal(duplicate.column,1);assert.equal(duplicate.offset,5)
  assert.deepEqual(errorDetails({message:'YAML error',linePos:[{line:2,col:2}],pos:[999]},'a\r\nb'),{message:'YAML error',line:2,column:2,offset:4})
  assert.deepEqual(errorDetails({message:'Outside input',linePos:[{line:9,col:1}]},'x'),{message:'Outside input',line:9,column:1})
  for(const error of [new Error('Unknown failure'),new Error('Unexpected token x'),{message:'Bad',pos:[999]},'plain error',null,undefined]){
    const result=errorDetails(error,'x')
    assert.deepEqual(Object.keys(result),['message'])
  }

  for(const [kind,marker] of Object.entries({bold:'*',italic:'_',strike:'~',mono:'```'})){
    assert.deepEqual(formatSelection('before hello after',7,12,kind),{text:`before ${marker}hello${marker} after`,start:7+marker.length,end:12+marker.length})
    assert.deepEqual(formatSelection('ab',1,1,kind),{text:`a${marker}${marker}b`,start:1+marker.length,end:1+marker.length})
    assert.deepEqual(formatSelection('',0,0,kind),{text:marker+marker,start:marker.length,end:marker.length})
    for(const newline of ['\n','\r\n','\r']){
      const input=`pre A${newline}${newline}B post`
      const start=4,end=input.length-5
      const result=formatSelection(input,start,end,kind)
      assert.equal(result.text,`pre ${marker}A${marker}${newline}${newline}${marker}B${marker} post`)
      assert.equal(result.start,start+marker.length)
      assert.equal(result.end,result.text.length-5-marker.length)
      assert.equal(formatSelection(`A${newline}`,0,1+newline.length,kind).text,`${marker}A${marker}${newline}`)
    }
    assert.equal(formatSelection('😀!',0,2,kind).text,`${marker}😀${marker}!`)
  }
  assert.deepEqual(formatSelection('  hello  ',0,9,'bold'),{text:'  *hello*  ',start:3,end:8})
  assert.deepEqual(formatSelection('   ',0,3,'italic'),{text:'   ',start:0,end:3})
  assert.deepEqual(formatSelection('one\ntwo\nthree',5,6,'quote'),{text:'one\n> two\nthree',start:6,end:9})
  assert.deepEqual(formatSelection('one\ntwo',0,4,'quote'),{text:'> one\ntwo',start:2,end:5})
  assert.deepEqual(formatSelection('one\ntwo',4,4,'quote'),{text:'one\n> two',start:6,end:9})
  assert.deepEqual(formatSelection('',0,0,'quote'),{text:'> ',start:2,end:2})
  assert.deepEqual(formatSelection('one\n',4,4,'quote'),{text:'one\n> ',start:6,end:6})
  for(const newline of ['\n','\r\n','\r']){
    const input=`one${newline}${newline}two${newline}last`
    const end=input.indexOf('last')
    assert.equal(formatSelection(input,0,end,'quote').text,`> one${newline}> ${newline}> two${newline}last`)
  }
  for(const [start,end] of [[-1,0],[0,9],[2,1],[0.5,1],[NaN,1]])assert.throws(()=>formatSelection('abc',start,end,'bold'),RangeError)

  const encoder=new TextEncoder()
  assert.equal(MAX_FILE_BYTES,5*1024*1024)
  const content='héllo 😀 東京\tline\r\nnext'
  assert.equal(decodeTextFile(encoder.encode(content)),content)
  assert.equal(decodeTextFile(new Uint8Array([0xef,0xbb,0xbf,...encoder.encode(content)])),content)
  assert.equal(decodeTextFile(new Uint8Array()),'')
  assert.equal(decodeTextFile(new Uint8Array([0xef,0xbb,0xbf])),'')
  for(const bytes of [[0xff],[0xc0,0xaf],[0xe2,0x82],[0xed,0xa0,0x80],[0xf4,0x90,0x80,0x80],[0xff,0xfe,0x61,0]])assert.throws(()=>decodeTextFile(new Uint8Array(bytes)))
  for(let code=0;code<=0x9f;code++)if((code<0x20&&![9,10,13].includes(code))||code>=0x7f)assert.throws(()=>decodeTextFile(encoder.encode(String.fromCharCode(code))))
  assert.equal(decodeTextFile(encoder.encode('literal �')),'literal �')
  assert.equal(decodeTextFile(new Uint8Array(MAX_FILE_BYTES).fill(65)).length,MAX_FILE_BYTES)
  assert.throws(()=>decodeTextFile(new Uint8Array(MAX_FILE_BYTES+1).fill(65)),/5 MiB/)

  const metadata={'json-schema':['json','application/json'],'json-path':['json','application/json'],'json-tree':['json','application/json'],'json-csv':['csv','text/csv;charset=utf-8'],'csv-json':['json','application/json'],'yaml-json':['json','application/json'],json:['json','application/json'],jwt:['json','application/json'],invisible:['json','application/json'],yaml:['yaml','application/yaml'],sql:['sql','application/sql'],csv:['md','text/markdown'],wa:['txt','text/plain;charset=utf-8'],ts:['ts','text/plain;charset=utf-8'],md:['html','text/html;charset=utf-8'],html:['html','text/html;charset=utf-8'],latex:['html','text/html;charset=utf-8'],mermaid:['svg','image/svg+xml']}
  for(const id of [...tools.map(tool=>tool.id),'unknown','__proto__']){
    const [extension,mime]=Object.hasOwn(metadata,id)?metadata[id]:['txt','text/plain']
    assert.deepEqual(outputFile(id),{extension,mime})
  }
  console.log('PASS: settings, tool delegation, JSON/YAML diagnostics, selections, strict UTF-8/file limit, and output metadata.')
}finally{
  await server.close()
}
