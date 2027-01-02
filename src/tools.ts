import {jsonPathSample,schemaSample} from './analysis-options'
import {loadModule} from './load-module'
import {formatTextDiff} from './text-diff'

export type Tool={id:string;cat:string;name:string;sample:string;view?:'html';run:(s:string,onWarning?:(message:string)=>void)=>string|Promise<string>}
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!))
const ip=(n:number)=>[24,16,8,0].map(b=>(n>>>b)&255).join('.')
const unb64=(s:string)=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)))

export const tools:Tool[]=[
{id:'wa',cat:'Chat',name:'WhatsApp Formatter',view:'html',sample:'*Pengumuman*\n_Rapat_ pukul ~09.00~ 10.00\n> Harap hadir',
run:s=>`<div style="background:#d9fdd3;padding:12px;border-radius:8px;white-space:pre-wrap;font-family:sans-serif">${esc(s)
.replace(/```([\s\S]+?)```/g,'<code>$1</code>').replace(/(^|\W)\*(\S(?:.*?\S)?)\*(?!\w)/g,'$1<b>$2</b>')
.replace(/(^|\W)_(\S(?:.*?\S)?)_(?!\w)/g,'$1<i>$2</i>').replace(/(^|\W)~(\S(?:.*?\S)?)~(?!\w)/g,'$1<s>$2</s>')
.replace(/^&gt; (.*)$/gm,'<blockquote style="border-left:3px solid #25a366;margin:0;padding-left:8px">$1</blockquote>')}</div>`},
{id:'md',cat:'Dokumen',name:'Markdown Viewer',view:'html',sample:'# Judul\n\n| A | B |\n|---|---|\n| 1 | 2 |',
run:async s=>(await loadModule(()=>import('dompurify'))).default.sanitize(await (await loadModule(()=>import('marked'))).marked.parse(s))},
{id:'html',cat:'Dokumen',name:'HTML Sandbox',view:'html',sample:'<h1 style="color:teal">Halo</h1>',run:s=>s},
{id:'csv',cat:'Dokumen',name:'CSV / Excel ke Markdown',sample:'nama,kota\nBudi,Jakarta',
run:async s=>(await loadModule(()=>import('./data-formatters'))).formatCsvMarkdown(s)},
{id:'clean',cat:'Dokumen',name:'Text Cleaner',sample:'b  baris\n\na baris\na baris',
run:s=>[...new Set(s.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b)).join('\n')},
{id:'json',cat:'Dev',name:'JSON Formatter',sample:'{"app":"FormatDeck","ok":true}',run:async s=>(await loadModule(()=>import('./data-formatters'))).formatJsonText(s)},
{id:'yaml',cat:'Dev',name:'YAML / JSON ke YAML',sample:'{"a":{"b":[1,2]}}',run:async s=>(await loadModule(()=>import('./data-formatters'))).formatYamlText(s)},
{id:'sql',cat:'Dev',name:'SQL Formatter',sample:'select id,name from users where active=1 order by name',
run:async s=>(await loadModule(()=>import('sql-formatter'))).format(s,{language:'postgresql',keywordCase:'upper'})},
{id:'jwt',cat:'Dev',name:'JWT Decoder',sample:'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIiwiZXhwIjoxODkzNDU2MDAwfQ.x',
run:s=>{const[h,p]=s.trim().split('.');const b=JSON.parse(unb64(p));return JSON.stringify({header:JSON.parse(unb64(h)),payload:b,expired:b.exp?b.exp*1000<Date.now():'tanpa exp',catatan:'Signature tidak diverifikasi'},null,2)}},
{id:'b64',cat:'Dev',name:'Base64 Encode / Decode',sample:'Halo dunia',
run:s=>{let d='(bukan Base64 teks)';try{const value=s.trim().replace(/-/g,'+').replace(/_/g,'/'),bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));d=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}catch{}const bytes=new TextEncoder().encode(s),encoded:string[]=[];for(let i=0;i<bytes.length;i+=0x6000)encoded.push(btoa(String.fromCharCode(...bytes.subarray(i,i+0x6000))));return 'Encode:\n'+encoded.join('')+'\n\nDecode:\n'+d}},
{id:'time',cat:'Dev',name:'Unix Timestamp',sample:'1798070400',
run:s=>{const n=Number(s.trim()),d=new Date(Number.isFinite(n)?(n<1e11?n*1000:n):s.trim());return ['UTC','Asia/Jakarta','Asia/Makassar','Asia/Jayapura'].map(z=>`${z}: ${d.toLocaleString('id-ID',{timeZone:z,dateStyle:'full',timeStyle:'long'})}`).join('\n')+`\nISO: ${d.toISOString()}\nDetik: ${Math.floor(+d/1000)}`}},
{id:'hash',cat:'Dev',name:'Hash & UUID',sample:'FormatDeck',
run:async s=>{const h=await Promise.all(['SHA-256','SHA-512'].map(async a=>a+':\n'+[...new Uint8Array(await crypto.subtle.digest(a,new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('')));return h.join('\n\n')+'\n\nUUID v4: '+crypto.randomUUID()}},
{id:'cron',cat:'Ops',name:'Cron Explainer',sample:'0 8 * * 1-5',run:async s=>(await loadModule(()=>import('cronstrue/i18n'))).default.toString(s.trim(),{locale:'id'})},
{id:'chmod',cat:'Ops',name:'chmod Calculator',sample:'755',
run:s=>{const o=s.trim();if(!/^[0-7]{3}$/.test(o))throw Error('Masukkan 3 digit oktal, mis. 644');return [...o].map(d=>['r','w','x'].map((c,i)=>+d&(4>>i)?c:'-').join('')).join('')+`\nchmod ${o} nama_file`}},
{id:'cidr',cat:'Jaringan',name:'IPv4 Subnet (CIDR)',sample:'192.168.10.0/24',
run:s=>{const m=s.trim().match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/);if(!m||m.slice(1,5).some(x=>+x>255)||+m[5]>32)throw Error('Format: a.b.c.d/0-32')
const p=+m[5],a=m.slice(1,5).reduce((n,x)=>n*256+ +x,0),mask=p?(~0<<(32-p))>>>0:0,net=(a&mask)>>>0,bc=(net|~mask)>>>0,edge=p>=31
return `Netmask: ${ip(mask)}\nWildcard: ${ip(~mask>>>0)}\nNetwork: ${ip(net)}\nBroadcast: ${p>=31?'-':ip(bc)}\nRentang host: ${ip(edge?net:net+1)} - ${ip(edge?bc:bc-1)}\nJumlah host: ${edge?2**(32-p):2**(32-p)-2}`}},
]

const add=(id:string,cat:string,name:string,sample:string,run:Tool['run'],view?:'html')=>tools.push({id,cat,name,sample,run,view})
add('json-tree','Dev','JSON Tree Viewer','{"nama":"FormatDeck","tool":{"format":["JSON","YAML"]}}',async s=>(await loadModule(()=>import('./data-converters'))).renderJsonTree(s),'html')
add('json-csv','Dokumen','JSON ke CSV','[{"nama":"Budi","aktif":true},{"nama":"Sari","aktif":false}]',async(s,onWarning)=>(await loadModule(()=>import('./data-converters'))).jsonToCsv(s,onWarning))
add('csv-json','Dokumen','CSV ke JSON','nama,kota\nBudi,Jakarta',async s=>(await loadModule(()=>import('./data-converters'))).csvToJson(s))
add('yaml-json','Dev','YAML ke JSON','nama: FormatDeck\nformat:\n  - JSON\n  - YAML',async s=>(await loadModule(()=>import('./data-converters'))).yamlToJson(s))

add('json-schema','Dev','JSON Schema Validator','{"id":1}',async s=>(await loadModule(()=>import('./json-analysis'))).validateJsonSchema(s,schemaSample))
add('json-path','Dev','JSONPath Explorer','{"items":[{"nama":"Budi"},{"nama":"Sari"}]}',async s=>(await loadModule(()=>import('./json-analysis'))).exploreJsonPath(s,jsonPathSample))
add('cron-builder','Ops','Cron Builder','0 8 * * 1-5',async s=>(await loadModule(()=>import('./cron-builder'))).previewCron(s))

const words=(s:string)=>s.replace(/([a-z0-9])([A-Z])/g,'$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(w=>w.toLowerCase())
const cap=(w:string)=>w.charAt(0).toUpperCase()+w.slice(1)

add('case','Dokumen','Case Converter','format deck tools',s=>{const w=words(s),p=w.map(cap).join('');return `UPPER: ${s.toUpperCase()}\nTitle: ${w.map(cap).join(' ')}\ncamelCase: ${p.charAt(0).toLowerCase()+p.slice(1)}\nsnake_case: ${w.join('_')}\nkebab-case: ${w.join('-')}\n\nKata: ${s.split(/\s+/).filter(Boolean).length}, karakter: ${s.length}`})
add('diff','Dokumen','Text Diff','satu\ndua\n=====\nsatu\ntiga',formatTextDiff)
add('latex','Dokumen','LaTeX Renderer','\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}',async s=>(await loadModule(()=>import('katex'))).default.renderToString(s,{displayMode:true,output:'mathml'}),'html')
add('mermaid','Dokumen','Mermaid Diagram','graph LR\n  A[Input] --> B[Parser] --> C[Preview]',async s=>{const m=(await loadModule(()=>import('mermaid'))).default;m.initialize({startOnLoad:false,securityLevel:'strict'});return (await m.render('m'+Date.now(),s)).svg},'html')
add('regex','Dev','Regex Tester','/(\\w+)@(\\w+)/g\nbudi@contoh sari@kantor',s=>{const [head,...rest]=s.split('\n');const m=head.match(/^\/(.*)\/([a-z]*)$/);if(!m)throw Error('Baris pertama: /pola/flag')
return new Promise<string>((ok,no)=>{const url=URL.createObjectURL(new Blob(['onmessage=e=>{const [p,f,t]=e.data;try{const r=new RegExp(p,f.includes("g")?f:f+"g");postMessage({v:[...t.matchAll(r)].map((x,i)=>i+1+". "+x[0]+" (posisi "+x.index+") grup: "+JSON.stringify(x.slice(1))).join("\\n")||"Tidak ada yang cocok"})}catch(err){postMessage({e:err.message})}}']))
const w=new Worker(url),done=()=>{clearTimeout(t);w.terminate();URL.revokeObjectURL(url)},t=setTimeout(()=>{done();no(Error('Regex terlalu lama (>1 detik), periksa backtracking'))},1000)
w.onmessage=e=>{done();e.data.e?no(Error(e.data.e)):ok(e.data.v)};w.postMessage([m[1],m[2],rest.join('\n')])})})
add('ts','Dev','JSON ke TypeScript','{"id":1,"user":{"name":"Budi"},"tags":["a"]}',s=>{const type=(v:unknown):string=>v===null?'null':Array.isArray(v)?`(${[...new Set(v.map(type))].join(' | ')||'unknown'})[]`:typeof v==='object'?`{ ${Object.entries(v).map(([k,x])=>`${JSON.stringify(k)}: ${type(x)}`).join('; ')} }`:typeof v;return 'type Root = '+type(JSON.parse(s))})
add('url','Dev','URL & HTML Entities','a=1&b=<halo dunia>',s=>{let d='(tidak valid)';try{d=decodeURIComponent(s)}catch{}return `URL encode:\n${encodeURIComponent(s)}\n\nURL decode:\n${d}\n\nHTML entities:\n${esc(s)}`})
add('invisible','Dev','Karakter Tersembunyi','halo\u200b dunia\t!',s=>JSON.stringify(s).replace(/[\u00a0\u200b-\u200f\u2028\u2029\ufeff]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')))
add('color','Dev','Kontras Warna','#18B879\n#08140F',s=>{const c=s.match(/#[0-9a-f]{6}\b/gi);if(!c||c.length<2)throw Error('Masukkan dua warna #RRGGBB')
const lum=(h:string)=>[1,3,5].reduce((t,i,k)=>{const v=parseInt(h.slice(i,i+2),16)/255;return t+[.2126,.7152,.0722][k]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)},0)
const [x,y]=[lum(c[0]),lum(c[1])].sort((a,b)=>b-a),r=(x+.05)/(y+.05);return `Rasio: ${r.toFixed(2)}:1\nAA teks normal: ${r>=4.5?'lolos':'gagal'}\nAAA teks normal: ${r>=7?'lolos':'gagal'}`})
add('env','Ops','.env ke .env.example','DB_HOST=localhost\nDB_PASSWORD=rahasia\nDB_HOST=db',s=>{const keys=new Set<string>(),duplicates=new Set<string>();for(const line of s.split('\n')){const key=line.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=/)?.[1];if(!key)continue;if(keys.has(key))duplicates.add(key);keys.add(key)}return [...keys].sort().map(key=>key+'=').join('\n')+(duplicates.size?`\n\n# Duplikat: ${[...duplicates].join(', ')}`:'')})
add('spf','Jaringan','SPF / DMARC Explainer','v=spf1 include:_spf.google.com ip4:192.0.2.1 ~all',s=>{const t=s.trim();if(/^v=DMARC1/i.test(t))return t.split(';').map(x=>x.trim()).filter(Boolean).join('\n')
if(!/^v=spf1/i.test(t))throw Error('Awali dengan v=spf1 atau v=DMARC1');const p=t.split(/\s+/).slice(1),n=p.filter(x=>/^[+~?-]?(include:|a\b|mx\b|ptr\b|exists:)|^redirect=/.test(x)).length
const q:Record<string,string>={'-':'tolak','~':'softfail','?':'netral','+':'izinkan'};return p.map(x=>`${x}  →  ${q[x[0]]??'izinkan'}`).join('\n')+`\n\nDNS lookup langsung: ${n} (batas 10, include bersarang belum dihitung)`})
