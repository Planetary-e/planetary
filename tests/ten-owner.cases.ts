import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {firstOwner} from '../scripts/first-owner.ts'

test('Mac follow-ups · local questions, checked corrections, method revision and restart without inference',{timeout:45000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-ten-owner-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const launch=()=>firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'fixture',cpu:'fixture',ram:8,free:2,local:[],accelerator:'test'}
  },true)
  let app=await launch()
  try{
    const page=await browser.newPage({viewport:{width:1080,height:800}})
    page.setDefaultTimeout(5000)
    const faults:string[]=[]
    page.on('pageerror',e=>faults.push(e.name))
    await page.route('**/*',route=>{
      const r=route.request(),url=new URL(r.url())
      if(url.origin!==new URL(app.url).origin||r.method()==='POST'&&url.pathname==='/api/agent'){
        faults.push('unexpected provider or agent')
        return route.abort()
      }
      return route.continue()
    })
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    const field=page.locator('.compose textarea')
    const say=async(text:string)=>{
      await field.fill(text)
      await field.press('Enter')
    }
    const group=(title:string)=>page.getByRole('region',{name:title,exact:true})
    const row=(person:string)=>page.locator('.follow-entry').filter({hasText:person})
    const rule=page.locator('.follow-method > summary')
    const close=()=>press('Close actions')
    const ask=async()=>{
      await say('Who is waiting on me, and who am I waiting on?')
      await page.getByRole('dialog',{name:'Follow-ups'}).waitFor()
      await page.locator('.compose textarea:placeholder-shown').waitFor()
    }
    const record=async(text:string,signal?:string)=>{
      await say(text)
      if(signal)await page.getByLabel('Latest information').selectOption(signal)
      await press('Save follow-up')
      await page.getByRole('button',{name:'Add follow-up'}).waitFor()
    }
    await page.goto(app.url)
    await say('Organize a fictional workshop')
    await press('Project actions')
    await press('Follow-ups')
    await rule.click()
    await press('Learn from my past and future corrections')
    await page.locator('.follow-method > summary',{hasText:/Learning$/}).waitFor()
    await close()
    await record('I owe Ada the draft.')
    await group('Waiting on me').getByText('Ada',{exact:true}).waitFor()
    await close()
    await record('Ben owes me the budget')
    await group('I’m waiting on').getByText('Ben',{exact:true}).waitFor()
    for(const person of ['Ada','Ben']){
      const entry=row(person)
      await entry.getByRole('button',{name:'Update',exact:true}).click()
      await entry.getByRole('button',{name:'Progress update · Keep open'}).click()
      await entry.getByText(/Progress update/).waitFor()
    }
    await group('Suggested rule').getByText('Suggested rule · Version 1').waitFor()
    await press('Use in this project')
    await rule.filter({hasText:'Version 1'}).waitFor()
    await close()
    await record('Cy owes me a drawing','update')
    await group('I’m waiting on').getByText('Cy',{exact:true}).waitFor()
    await rule.click()
    const download=page.waitForEvent('download')
    await press('Save blank copy…')
    const file=await download
    const raw=await (await import('node:fs/promises')).readFile(await file.path())
    assert.equal(raw.toString(),'{"format":"planetary.case.1","rules":[{"signal":"update","label":"open"}]}')
    await press('Disable rule')
    await group('Needs review').getByText('Cy',{exact:true}).waitFor()
    await group('Waiting on me').getByText('Ada',{exact:true}).waitFor()
    await rule.click()
    await press('Enable rule')
    await group('I’m waiting on').getByText('Cy',{exact:true}).waitFor()
    await close()
    await say('Please review progress updates.')
    await press('Test change')
    await group('Suggested rule').getByText('Suggested rule · Version 2').waitFor()
    await press('Use in this project')
    await rule.filter({hasText:'Version 2'}).waitFor()
    await close()
    await page.goto('about:blank')
    await app.close()
    app=await launch()
    await page.goto(app.url)
    await ask()
    await group('Needs review').getByText('Cy',{exact:true}).waitFor()
    await group('I’m waiting on').getByText('Ben',{exact:true}).waitFor()
    await rule.click()
    await page.getByText('Create my own version',{exact:true}).click()
    await page.getByLabel('Test blank copy').setInputFiles({name:file.suggestedFilename(),mimeType:'application/json',buffer:raw})
    await group('Suggested rule').getByText('Blank copy reviewed here').waitFor()
    await group('Needs review').getByText('Cy',{exact:true}).waitFor()
    await press('Discard')
    await group('Suggested rule').waitFor({state:'detached'})
    await rule.click()
    await press('Restore version 1')
    await rule.filter({hasText:'Version 1'}).waitFor()
    await close()
    await ask()
    await group('I’m waiting on').getByText('Cy',{exact:true}).waitFor()
    await row('Cy').getByRole('button',{name:'Update'}).click()
    await press('Mark as delivered')
    await group('Done').getByText('Cy',{exact:true}).waitFor()
    await close()
    await press('Add context')
    await page.locator('dialog[open] input[type=file]').setInputFiles({name:'roster.md',mimeType:'text/markdown',buffer:Buffer.from('PRIVATE_SOURCE')})
    await page.getByText('roster.md',{exact:true}).waitFor()
    await press('Close')
    await page.setViewportSize({width:390,height:780})
    await say('I owe Dana a ticket')
    const source=page.getByLabel('Source',{exact:true})
    const key=await source.locator('option').filter({hasText:'roster.md'}).getAttribute('value')
    assert(key)
    await source.selectOption(key)
    await press('Save follow-up')
    await row('Dana').getByText(/roster.md/).waitFor()
    await row('Dana').getByRole('button',{name:'Review'}).click()
    await press('Confirm as open')
    await group('Waiting on me').getByText('Dana',{exact:true}).waitFor()
    assert(!await page.locator('.follow').getByText('PRIVATE_SOURCE').count())
    assert(await page.locator('.execution').evaluate(d=>d.scrollWidth<=d.clientWidth+1))
    await close()
    await page.setViewportSize({width:1080,height:800})
    await press('New project')
    await say('Publish a fictional catalogue')
    await ask()
    await page.getByText(/Try “I owe Ada/).waitFor()
    assert.equal(await page.locator('.follow-entry').count(),0)
    await close()
    await say('Can you draft a message about who is waiting on me?')
    assert(!await page.locator('dialog[open]').count())
    assert.deepEqual(faults,[])
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})
