import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

export async function checkAnalysis(browser,origin){
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true})
  try{
    const page=await context.newPage()
    page.setDefaultTimeout(10000)
    let navigate=false
    page.on('dialog',dialog=>navigate?dialog.accept():dialog.dismiss())
    const input=page.getByRole('textbox',{name:'Input',exact:true})
    const output=page.getByLabel('Hasil teks')
    const status=page.locator('.workspace-status')
    const waitForError=text=>page.locator('#input-error').getByText(text).waitFor()

    await page.goto(`${origin}/#json-schema`)
    await output.getByText(/"valid": true/).waitFor()
    const schema=page.getByRole('textbox',{name:'Schema JSON'})
    const definition='{"type":"object","properties":{"id":{"type":"string"}}}'
    await page.locator('.analysis-settings input[type=file]').setInputFiles({name:'schema.json',mimeType:'application/json',buffer:Buffer.from(definition)})
    await output.getByText(/"valid": false/).waitFor()
    assert.equal(await schema.inputValue(),definition)
    assert.ok(JSON.parse(await output.textContent()).kesalahan.some(error=>error.lokasi==='#/id'))
    await page.getByRole('combobox',{name:'Pilih tool'}).selectOption('json')
    assert.equal(new URL(page.url()).hash,'#json-schema')
    assert.equal(await schema.inputValue(),definition)
    await schema.fill('{"$ref":"https://example.invalid/schema"}')
    await waitForError(/Referensi eksternal/)
    await schema.fill(definition)
    await input.fill('{"id":"valid"}')
    await output.getByText(/"valid": true/).waitFor()

    navigate=true
    await page.goto(`${origin}/#json-path`)
    const expression=page.getByRole('textbox',{name:'Ekspresi JSONPath'})
    await input.fill('{"items":[{"id":1},{"id":2}]}')
    await expression.fill('$.items[?@.id > 1].id')
    await status.getByText('Siap',{exact:true}).waitFor()
    assert.deepEqual(JSON.parse(await output.textContent()),[{path:"$['items'][1]['id']",value:2}])
    const download=page.waitForEvent('download')
    await page.getByRole('button',{name:'Unduh hasil'}).click()
    const file=await download
    assert.equal(file.suggestedFilename(),'formatdeck-json-path.json')
    assert.match(await readFile(await file.path(),'utf8'),/"value": 2/)

    await page.goto(`${origin}/#cron-builder`)
    await output.getByText(/Zona waktu: Asia\/Jakarta/).waitFor()
    await page.getByRole('combobox',{name:'Preset'}).selectOption('0 8 * * *')
    await page.getByRole('textbox',{name:'Menit',exact:true}).fill('30')
    assert.equal(await input.inputValue(),'30 8 * * *')
    await page.getByRole('combobox',{name:'Zona waktu'}).selectOption('UTC')
    await output.getByText(/Zona waktu: UTC/).waitFor()
    const schedule=await output.textContent()
    assert.match(schedule,/Ekspresi: 30 8 \* \* \*/)
    assert.equal(schedule.match(/T08:30:00\.000Z/g)?.length,5)
    await page.getByRole('textbox',{name:'Menit',exact:true}).fill('60')
    await waitForError(/rentang kolom cron tidak valid/)
  }finally{await context.close()}
  console.log('PASS: Draft-07 schema, JSONPath download, and Cron Builder timezone preview.')
}
