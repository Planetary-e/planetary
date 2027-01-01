import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {crc32,deflateRawSync} from 'node:zlib'
import {chromium} from 'playwright'
import {firstOwner} from '../scripts/first-owner.ts'

// Minimal Office XML containers, built offline without opening real documents.
function office(parts:Record<string,string>){
  const files:Buffer[]=[],directory:Buffer[]=[]
  let offset=0
  for(const [name,xml] of Object.entries(parts)){
    const compressed=deflateRawSync(xml),file=Buffer.alloc(30),row=Buffer.alloc(46)
    file.writeUInt32LE(0x04034b50)
    file.writeUInt16LE(20,4)
    file.writeUInt16LE(8,8)
    file.writeUInt32LE(crc32(xml),14)
    file.writeUInt32LE(compressed.length,18)
    file.writeUInt32LE(Buffer.byteLength(xml),22)
    file.writeUInt16LE(name.length,26)
    row.writeUInt32LE(0x02014b50)
    file.copy(row,6,4)
    row.writeUInt32LE(offset,42)
    files.push(file,Buffer.from(name),compressed)
    directory.push(row,Buffer.from(name))
    offset+=file.length+name.length+compressed.length
  }
  const end=Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(directory.length/2,8)
  end.writeUInt16LE(directory.length/2,10)
  end.writeUInt32LE(Buffer.concat(directory).length,12)
  end.writeUInt32LE(offset,16)
  return Buffer.concat([...files,...directory,end])
}

test('Public Mac workspace · add selected sources, verify a download, lose the installation and resume',{timeout:50000},async t=>{
  const before={...process.env}
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'planetary-public-day-')))
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let origin='',stop=async()=>{}
  t.after(async()=>{
    await browser.close()
    await stop()
    process.env=before
    rmSync(dir,{recursive:true,force:true})
  })
  const errors:string[]=[]
  async function launch(id:string){
    const root=join(dir,id)
    process.env.PLANETARY_RUNTIME=join(root,'node')
    process.env.PLANETARY_RECOVERY_DIR=join(root,'recovery')
    process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,'witness')
    delete process.env.PLANETARY_RECOVERY_STATION
    const app=await firstOwner(undefined,true,{},undefined,{disableCompanion:true},undefined,{
      device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:[]}
    },true,{daily:true})
    stop=()=>app.close()
    const url=new URL(app.url)
    origin=url.origin
    const page=await browser.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror',e=>errors.push(e.name))
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    await page.goto(app.url)
    await page.getByText('Public workspace',{exact:true}).waitFor()
    const headers={authorization:'Bearer '+url.hash.slice(1),origin,'content-type':'application/json'}
    const {revision}=await (await fetch(origin+'/api/objectives',{headers})).json()
    const denied=await fetch(origin+'/api/project-change',{headers,method:'POST',
      body:JSON.stringify({command:{op:'prepare',approved:true},revision,expires:null})})
    assert.equal(denied.status,403)
    for(const [api,command] of Object.entries({
      connections:{kind:'connect'},execution:{op:'add',task:{kind:'research'}},
      objectives:{kind:'letter'},assist:{kind:'assist',request:{op:'server'}}
    })){
      const response=await fetch(origin+'/api/'+api,{headers,method:'POST',body:JSON.stringify({command,revision})})
      assert.equal(response.status,403)
      assert.match((await response.json()).error,/public workspace/)
    }
    return page
  }
  let page=await launch('first')
  const click=(name:string)=>page.getByRole('button',{name,exact:true}).click()
  const summary=(name:string)=>page.locator('summary').filter({hasText:name}).click()
  const goal='Review public changes to Planetary'
  await page.getByLabel('Start a new project').fill(goal)
  await click('Start project')
  await page.getByLabel('Project message').fill('Compare the next release to the mission.')
  await click('Save update')
  await page.getByText('Compare the next release to the mission.',{exact:true}).waitFor()
  await page.getByLabel('Project message').fill('Revisit public release notes on Friday')
  await click('Add next step')
  await page.getByRole('region',{name:'Project steps'}).getByText(/Friday/).waitFor()
  await click('Add context')
  const file=page.locator('input[type=file]').first()
  const upload=(name:string,buffer:Buffer)=>file.setInputFiles({name,buffer,mimeType:'application/octet-stream'})
  const doc=(xml:string)=>office({'word/document.xml':xml})
  const sheet=(text:string)=>office({'xl/workbook.xml':'<workbook><sheets><sheet name="Funding"/></sheets></workbook>',
    'xl/worksheets/sheet1.xml':'<worksheet><row><c r="B2">'+text+'</c></row></worksheet>'})
  for(const invalid of [doc('<!DOCTYPE doc><doc/>'),sheet('<f>SUM(1,2)</f>'),Buffer.from('not a zip')]){
    await upload('invalid.docx',invalid)
    await page.getByText(/Cannot read this file/).waitFor()
  }
  await upload('formula.xlsx',sheet('<f>SUM(1,2)</f>'))
  await page.getByText(/Cannot read this file/).waitFor()
  for(const [name,data,text] of [
    ['facts.docx',doc('<w:document xmlns:w="urn:test"><w:p><w:r><w:t>Stage A only</w:t></w:r></w:p></w:document>'),'Stage A only'],
    ['values.xlsx',sheet('<v>42</v>'),'B2 42'],
    ['notes.csv',Buffer.from('name,version\nTest,12'),'name,version\nTest,12']
  ] as const){
    await upload(name,data)
    await page.getByLabel('Text to keep').waitFor()
    assert.equal(await page.getByLabel('Text to keep').inputValue(),text)
    await click('Save project copy')
    await page.getByText(name+'.txt',{exact:true}).waitFor()
    if(await page.getByLabel('Text to keep').count())await click('Cancel')
  }
  await click('Close')
  await click('Backup & recovery')
  await summary('Back up or restore')
  await click('Create encrypted backup')
  const code=await page.locator('code[aria-label="Recovery code"]').innerText()
  assert.equal(code.length,43)
  const download=page.waitForEvent('download')
  await click('Download encrypted backup')
  const copy=join(dir,'copy.planetary')
  await (await download).saveAs(copy)
  assert(!readFileSync(copy,'utf8').includes(goal))
  const supply=async()=>{
    await page.locator('input[name=file]').setInputFiles(copy)
    await page.locator('input[name=code]').fill(code)
  }
  await summary('Verify a saved file')
  await supply()
  await click('Verify backup')
  await page.getByText(/Backup verified/).first().waitFor()
  await page.close()
  await stop()
  rmSync(join(dir,'first'),{recursive:true})
  page=await launch('second')
  await click('Backup & recovery')
  await summary('Back up or restore')
  await supply()
  let reviewed=false
  page.once('dialog',async dialog=>{
    reviewed=dialog.message().includes('Documents: 3')
    await dialog.accept()
  })
  await click('Review backup')
  await page.getByText(/Public workspace restored/).first().waitFor()
  assert(reviewed)
  await click('Close')
  await page.getByRole('region',{name:'Your next steps'}).getByText(/Friday/).waitFor()
  await page.locator('#rail').getByTitle(goal).click()
  await page.getByText('Compare the next release to the mission.',{exact:true}).waitFor()
  await click('Add context')
  await summary('facts.docx.txt')
  assert.equal(await page.getByLabel('facts.docx.txt').inputValue(),'Stage A only')
  await click('Close')
  const ask=async(query:string)=>{
    const box=page.getByLabel('Project message')
    await box.fill(query)
    await click('Search this project')
    await page.getByText(query,{exact:true}).waitFor()
  }
  const matches=page.getByRole('region',{name:'Project matches'})
  await ask('Compare mission?')
  await matches.getByText(/Project conversation · unverified/).waitFor()
  await ask('Stage?')
  await matches.getByText('Stage A only',{exact:true}).waitFor()
  await matches.getByText('facts.docx.txt · unverified',{exact:true}).waitFor()
  await click('New project')
  await page.getByLabel('Start a new project').fill('Review new public research')
  await click('Start project')
  await ask('Stage?')
  assert.equal(await matches.count(),0)
  assert.equal(await page.getByRole('region',{name:'Project steps'}).count(),0)
  await page.getByRole('button',{name:/Today/}).click()
  await page.getByRole('region',{name:'Your next steps'}).getByText(/Friday/).click()
  await page.getByRole('region',{name:'Project steps'}).getByText(/Friday/).waitFor()
  assert.deepEqual(errors,[])
})
