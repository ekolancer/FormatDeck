import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const server=await createServer({root:fileURLToPath(new URL('..',import.meta.url)),configFile:false,logLevel:'error',server:{middlewareMode:true}})
try{
  const {defaultSettings,processTool,errorDetails,formatSelection,decodeTextFile,MAX_FILE_BYTES,outputFile}=await server.ssrLoadModule('/src/processing.ts')
  const {tools}=await server.ssrLoadModule('/src/tools.ts')
  const tool=id=>tools.find(tool=>tool.id===id)
  const run=(id,input,settings={})=>processTool(tool(id),input,{...defaultSettings,...settings})
  const diagnostic=async(id,input)=>{
    let caught
    try{await run(id,input)}catch(error){caught=error}
    assert.ok(caught,`${id} must reject invalid input`)
    return errorDetails(caught,input)
  }
  assert.deepEqual(defaultSettings,{indent:'2',minify:false,dialect:'postgresql',keywordCase:'upper',textCase:'all'})
  const json='{"nested":{"items":[1,true,null]},"é":"😀"}'
  for(const indent of ['2','4','tab']){
    for(const minify of [false,true])assert.equal(await run('json',json,{indent,minify}),JSON.stringify(JSON.parse(json),null,minify?undefined:indent==='tab'?'\t':Number(indent)))
    const yaml=await run('yaml','{"a":{"b":1}}',{indent})
    assert.equal(yaml,`a:\n${' '.repeat(indent==='4'?4:2)}b: 1\n`)
    assert.equal(await run('yaml','{"a":{"b":1}}',{indent,minify:true}),yaml)
  }
  assert.equal(await run('yaml','a: true\nitems:\n  - one\n  - two'), 'a: true\nitems:\n  - one\n  - two\n')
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
  for(const original of tools.filter(tool=>!['json','yaml','sql','case'].includes(tool.id))){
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
    assert.equal(result.offset,input.includes('truX')?input.indexOf('X'):input==='undefined'?0:input.lastIndexOf('}'))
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

  const metadata={json:['json','application/json'],jwt:['json','application/json'],invisible:['json','application/json'],yaml:['yaml','application/yaml'],sql:['sql','application/sql'],csv:['md','text/markdown'],wa:['txt','text/plain;charset=utf-8'],ts:['ts','text/plain;charset=utf-8'],md:['html','text/html;charset=utf-8'],html:['html','text/html;charset=utf-8'],latex:['html','text/html;charset=utf-8'],mermaid:['svg','image/svg+xml']}
  for(const id of [...tools.map(tool=>tool.id),'unknown','__proto__']){
    const [extension,mime]=Object.hasOwn(metadata,id)?metadata[id]:['txt','text/plain']
    assert.deepEqual(outputFile(id),{extension,mime})
  }
  console.log('PASS: settings, tool delegation, JSON/YAML diagnostics, selections, strict UTF-8/file limit, and output metadata.')
}finally{
  await server.close()
}
