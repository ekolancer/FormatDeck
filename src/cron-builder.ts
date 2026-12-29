import {loadModule} from './load-module'

export async function previewCron(input:string,zone='Asia/Jakarta',now=new Date()):Promise<string>{
  const expression=input.trim().split(/\s+/).join(' ')
  const fields=expression.split(' ')
  if(fields.length!==5||expression.length>256||!fields.every(field=>/^[\d*,/-]+$/.test(field)))throw Error('Gunakan lima kolom cron numerik: menit, jam, tanggal, bulan, hari. Operator: *, koma, -, /.')
  if(!Number.isFinite(+now))throw Error('Waktu acuan tidak valid.')
  let dateTime:Intl.DateTimeFormat
  try{dateTime=new Intl.DateTimeFormat('id-ID',{timeZone:zone,dateStyle:'full',timeStyle:'long',hourCycle:'h23'})}catch{throw Error('Zona waktu IANA tidak valid.')}
  const {CronExpressionParser}=await loadModule(()=>import('cron-parser'))
  const end=new Date(now)
  end.setUTCFullYear(end.getUTCFullYear()+8)
  let iterator:ReturnType<typeof CronExpressionParser.parse>
  try{iterator=CronExpressionParser.parse('0 '+expression,{tz:zone,currentDate:now,endDate:end})}catch{throw Error('Nilai atau rentang kolom cron tidak valid.')}
  const dates=iterator.take(5)
  const dayNote=!iterator.fields.dayOfMonth.isWildcard&&!iterator.fields.dayOfWeek.isWildcard?'\nTanggal dan hari dalam minggu menggunakan aturan OR.':''
  const heading=`Ekspresi: ${expression}\nZona waktu: ${dateTime.resolvedOptions().timeZone}\nAcuan: ${dateTime.format(now)}${dayNote}\n\nJadwal berikutnya:`
  return heading+(dates.length?'\n'+dates.map((date,index)=>`${index+1}. ${dateTime.format(date.toDate())} (${date.toISOString()})`).join('\n'):'\nTidak ada jadwal dalam 8 tahun ke depan.')
}
