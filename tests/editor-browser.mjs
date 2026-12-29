import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

export async function checkEditor(browser,origin){
  const context=await browser.newContext({viewport:{width:1280,height:850}})
  try{
    const page=await context.newPage()
    page.setDefaultTimeout(10000)
    let leave=false,prompts=0
    page.on('dialog',dialog=>{
      if(dialog.type()==='confirm'||dialog.type()==='beforeunload')prompts++
      return leave?dialog.accept():dialog.dismiss()
    })
    const input=page.getByRole('textbox',{name:'Input',exact:true})
    const palette=page.getByRole('dialog',{name:'Palet perintah'})
    const search=palette.getByRole('textbox',{name:'Cari tool atau aksi'})
    const find=page.getByRole('dialog',{name:'Cari dan ganti'})
    const command=async text=>{
      await input.focus()
      await input.press('ControlOrMeta+k')
      await search.fill(text)
      await search.press('Enter')
    }
    await page.goto(`${origin}/#yaml`)
    await page.getByRole('navigation',{name:'Daftar tool'}).getByRole('link',{name:'JSON Formatter'}).click()
    const original='{"café":"😀","a":"😀"}'
    await input.fill(original)
    assert.equal(await page.getByText(`1 baris, ${Buffer.byteLength(original)} byte`,{exact:true}).count(),1)

    await command('find replace')
    await find.getByRole('textbox',{name:'Cari teks'}).fill('😀')
    await find.getByRole('button',{name:'Cari berikutnya'}).click()
    await find.getByText('Ditemukan di baris 1.').waitFor()
    await find.getByRole('textbox',{name:'Ganti dengan'}).fill('$&')
    await find.getByRole('button',{name:'Ganti satu'}).click()
    assert.equal(await input.inputValue(),original.replace('😀',()=>'$&'))
    await find.getByRole('textbox',{name:'Ganti dengan'}).fill('⭐')
    await find.getByRole('button',{name:'Ganti semua'}).click()
    const edited=original.replace('😀',()=>'$&').replace('😀','⭐')
    await page.keyboard.press('Escape')
    await palette.waitFor({state:'hidden'})
    await find.waitFor({state:'hidden'})
    await input.evaluate(element=>{if(document.activeElement!==element)throw Error('Editor focus was not restored')})
    assert.equal(await input.inputValue(),edited)
    await input.press('ControlOrMeta+z')
    assert.equal(await input.inputValue(),original.replace('😀',()=>'$&'))
    await input.press('ControlOrMeta+Shift+z')
    assert.equal(await input.inputValue(),edited)
    await page.getByRole('button',{name:'Bungkus baris'}).click()
    assert.equal(await input.getAttribute('wrap'),'soft')
    const split=page.getByRole('slider',{name:'Lebar panel input'})
    const panels=page.locator('.workspace-panes')
    const before=await panels.evaluate(element=>getComputedStyle(element).gridTemplateColumns)
    await split.press('ArrowRight')
    assert.equal(await split.inputValue(),'55')
    assert.notEqual(await panels.evaluate(element=>getComputedStyle(element).gridTemplateColumns),before)
    await page.getByRole('button',{name:'Layar penuh',exact:true}).click()
    await page.getByRole('button',{name:'Keluar layar penuh',exact:true}).waitFor()
    await command('fullscreen')
    await page.getByRole('button',{name:'Layar penuh',exact:true}).waitFor()

    await page.getByRole('navigation',{name:'Daftar tool'}).getByRole('link',{name:'SQL Formatter'}).click()
    assert.equal(prompts,1)
    await command('epoch')
    assert.equal(prompts,2)
    assert.equal(new URL(page.url()).hash,'#json')
    assert.equal(await input.inputValue(),edited)
    await search.press('Escape')
    const back=page.waitForEvent('dialog')
    await page.goBack()
    await back
    await page.waitForURL('**/#json')
    assert.equal(await input.inputValue(),edited)
    assert.equal(prompts,3)

    leave=true
    await page.goBack()
    await page.getByRole('heading',{name:'YAML / JSON ke YAML'}).waitFor()
    await input.fill('a: perubahan')
    leave=false
    await page.goForward()
    await page.waitForURL('**/#yaml')
    assert.equal(await input.inputValue(),'a: perubahan')
    assert.equal(prompts,5)

    await input.fill('a'.repeat(2000))
    await page.getByRole('button',{name:'Cari dan ganti',exact:true}).click()
    await find.getByRole('textbox',{name:'Cari teks'}).fill('a')
    await find.getByRole('textbox',{name:'Ganti dengan'}).fill('b'.repeat(3000))
    await find.getByRole('button',{name:'Ganti semua'}).click()
    await find.getByText('Hasil melebihi batas 5 MiB. Input tidak diubah.').waitFor()
    assert.equal(await input.inputValue(),'a'.repeat(2000))
  }finally{await context.close()}

  const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true})
  try{
    const page=await mobile.newPage()
    let prompts=0
    page.on('dialog',dialog=>{prompts++;return dialog.dismiss()})
    await page.goto(`${origin}/#json`)
    const input=page.getByRole('textbox',{name:'Input',exact:true}),picker=page.locator('input[type=file]')
    const fixture='{"isi":"👋"}'
    await picker.setInputFiles({name:'contoh.json',mimeType:'application/json',buffer:Buffer.from(fixture)})
    await page.getByText('File contoh.json dibuka.').waitFor()
    assert.equal(await input.inputValue(),fixture)
    const edited=fixture.replace('👋','👋🏽')
    await input.fill(edited)
    const select=page.getByRole('combobox',{name:'Pilih tool'})
    await select.selectOption('yaml')
    assert.equal(prompts,1)
    assert.equal(await select.inputValue(),'json')
    assert.equal(await input.inputValue(),edited)
    const download=page.waitForEvent('download')
    await page.getByRole('button',{name:'Unduh hasil'}).click()
    assert.deepEqual(JSON.parse(await readFile(await (await download).path(),'utf8')),JSON.parse(edited))
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[])
  }finally{await mobile.close()}
  console.log('PASS: editor actions, guarded history navigation, and mobile import and download.')
}
