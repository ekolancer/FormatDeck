export type Tool={id:string;cat:string;name:string;sample:string;view?:'html';run:(s:string)=>string|Promise<string>}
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
run:async s=>(await import('dompurify')).default.sanitize(await (await import('marked')).marked.parse(s))},
{id:'html',cat:'Dokumen',name:'HTML Sandbox',view:'html',sample:'<h1 style="color:teal">Halo</h1>',run:s=>s},
{id:'csv',cat:'Dokumen',name:'CSV / Excel ke Markdown',sample:'nama,kota\nBudi,Jakarta',
run:async s=>{const P=(await import('papaparse')).default;const r=P.parse<string[]>(s.trim(),{skipEmptyLines:true}).data
const row=(x:string[])=>'| '+x.map(c=>c.replace(/\|/g,'\\|')).join(' | ')+' |'
return r.length?[row(r[0]),row(r[0].map(()=>'---')),...r.slice(1).map(row)].join('\n'):''}},
{id:'clean',cat:'Dokumen',name:'Text Cleaner',sample:'b  baris\n\na baris\na baris',
run:s=>[...new Set(s.split('\n').map(l=>l.replace(/\s+/g,' ').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b)).join('\n')},
{id:'json',cat:'Dev',name:'JSON Formatter',sample:'{"app":"FormatDeck","ok":true}',run:s=>JSON.stringify(JSON.parse(s),null,2)},
{id:'yaml',cat:'Dev',name:'YAML / JSON ke YAML',sample:'{"a":{"b":[1,2]}}',run:async s=>{const Y=await import('yaml');return Y.stringify(Y.parse(s))}},
{id:'sql',cat:'Dev',name:'SQL Formatter',sample:'select id,name from users where active=1 order by name',
run:async s=>(await import('sql-formatter')).format(s,{language:'postgresql',keywordCase:'upper'})},
{id:'jwt',cat:'Dev',name:'JWT Decoder',sample:'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIiwiZXhwIjoxODkzNDU2MDAwfQ.x',
run:s=>{const[h,p]=s.trim().split('.');const b=JSON.parse(unb64(p));return JSON.stringify({header:JSON.parse(unb64(h)),payload:b,expired:b.exp?b.exp*1000<Date.now():'tanpa exp',catatan:'Signature tidak diverifikasi'},null,2)}},
{id:'b64',cat:'Dev',name:'Base64 Encode / Decode',sample:'Halo dunia',
run:s=>{let d='(bukan Base64 teks)';try{d=unb64(s.trim())}catch{}return 'Encode:\n'+btoa(String.fromCharCode(...new TextEncoder().encode(s)))+'\n\nDecode:\n'+d}},
{id:'time',cat:'Dev',name:'Unix Timestamp',sample:'1798070400',
run:s=>{const n=Number(s.trim()),d=new Date(Number.isFinite(n)?(n<1e11?n*1000:n):s.trim());return ['UTC','Asia/Jakarta','Asia/Makassar','Asia/Jayapura'].map(z=>`${z}: ${d.toLocaleString('id-ID',{timeZone:z,dateStyle:'full',timeStyle:'long'})}`).join('\n')+`\nISO: ${d.toISOString()}\nDetik: ${Math.floor(+d/1000)}`}},
{id:'hash',cat:'Dev',name:'Hash & UUID',sample:'FormatDeck',
run:async s=>{const h=await Promise.all(['SHA-256','SHA-512'].map(async a=>a+':\n'+[...new Uint8Array(await crypto.subtle.digest(a,new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('')));return h.join('\n\n')+'\n\nUUID v4: '+crypto.randomUUID()}},
{id:'cron',cat:'Ops',name:'Cron Explainer',sample:'0 8 * * 1-5',run:async s=>(await import('cronstrue/i18n')).default.toString(s.trim(),{locale:'id'})},
{id:'chmod',cat:'Ops',name:'chmod Calculator',sample:'755',
run:s=>{const o=s.trim();if(!/^[0-7]{3}$/.test(o))throw Error('Masukkan 3 digit oktal, mis. 644');return [...o].map(d=>['r','w','x'].map((c,i)=>+d&(4>>i)?c:'-').join('')).join('')+`\nchmod ${o} nama_file`}},
{id:'cidr',cat:'Jaringan',name:'IPv4 Subnet (CIDR)',sample:'192.168.10.0/24',
run:s=>{const m=s.trim().match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/);if(!m||m.slice(1,5).some(x=>+x>255)||+m[5]>32)throw Error('Format: a.b.c.d/0-32')
const p=+m[5],a=m.slice(1,5).reduce((n,x)=>n*256+ +x,0),mask=p?(~0<<(32-p))>>>0:0,net=(a&mask)>>>0,bc=(net|~mask)>>>0,edge=p>=31
return `Netmask: ${ip(mask)}\nWildcard: ${ip(~mask>>>0)}\nNetwork: ${ip(net)}\nBroadcast: ${p>=31?'-':ip(bc)}\nRentang host: ${ip(edge?net:net+1)} - ${ip(edge?bc:bc-1)}\nJumlah host: ${edge?2**(32-p):2**(32-p)-2}`}},
]
