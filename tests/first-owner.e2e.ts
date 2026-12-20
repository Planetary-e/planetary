import { prepareWorkshop } from './preparation-browser.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,readFileSync,rmSync,statSync,renameSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import { databasePath } from '../src/storage.ts'

test('First owner · private browser, consent, correction, persistent decision and recovery',async()=>{
  const root=mkdtempSync(resolve(tmpdir(),'planetary-first-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner()
  try{
    const page=await browser.newPage({viewport:{width:1180,height:940}})
    page.setDefaultTimeout(5000)
    const outbound:string[]=[]
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.origin===new URL(app.url).origin)return route.continue()
      outbound.push(url.protocol)
      return route.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const click=async (name:string)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST',{timeout:70000})
      await button(name).click()
      assert((await response).ok(),name)
    }
    const [url,token]=app.url.split('#')
    const origin=new URL(url).origin
    const api=origin+'/api/first'
    const headers={authorization:'Bearer '+token,'content-type':'application/json',origin}
    assert.equal((await fetch(api)).status,403)
    const {revision,p}=await (await fetch(api,{headers})).json()
    const forged={revision,index:0,command:{kind:'erase'}}
    const post=(body:object,from=origin)=>fetch(api,{headers:{...headers,origin:from},method:'POST',body:JSON.stringify(body)})
    assert.equal((await post(forged,'https://example.test')).status,403)
    assert.equal((await post({...forged,command:{kind:'ask',name:'Sol',question:'Share my notes'}})).status,403)
    assert.equal(statSync(app.launcher).mode&0o777,0o600)
    await page.goto(app.url)
    await button('Choose Studio annex').waitFor()
    assert(!page.url().includes('#'))
    const shoot=async(name:string)=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.env.ALPHA_PREVIEW)await page.screenshot({path:resolve(process.env.ALPHA_PREVIEW,name+'.png')})
    }
    await shoot('first-desktop')
    await page.setViewportSize({width:390,height:844})
    await shoot('first-mobile')
    const limits=page.getByLabel('Describe new limits')
    await limits.fill('I have €550 and 7 hours')
    assert.equal(await page.getByLabel('Budget (€)').inputValue(),'550')
    await button('Choose Studio annex').waitFor()
    await limits.clear()
    assert.equal(await page.getByLabel('Budget (€)').inputValue(),'650')
    await click('Confirm reserve')
    await button('Choose Library lab').waitFor()
    assert.equal((await post(forged)).status,403)
    await click('Update and reopen')
    assert.equal((await (await fetch(api,{headers})).json()).p.projects[0].deadline,p.projects[0].deadline)
    await click('Choose Library lab')
    await page.getByLabel('What worked').fill('All kits fitted')
    await click('Record outcome')
    const saving=page.waitForEvent('download')
    await button('Save private brief').click()
    const plan=readFileSync(await (await saving).path(),'utf8')
    assert.match(plan,/All kits fitted/)
    assert(!plan.includes('Family archive'))
    await click('Simulate asking Sol')
    await page.getByText('With this check, choose Foundry hall.',{exact:false}).waitFor()
    await page.getByLabel('My projects').selectOption('3')
    assert.equal(await page.getByText('With this check',{exact:false}).count(),0)
    await button('Return to the temporary check for Porto workshop').click()
    const used=await (await fetch(api,{headers})).json()
    await click('Withdraw and clear')
    const cleared=await (await fetch(api,{headers})).json()
    assert(!cleared.shared)
    assert.equal((await post({revision:cleared.revision,index:0,command:{kind:'ask',name:'Sol',question:used.shared.question}})).status,403)
    assert.equal(await button('Simulate asking Sol').count(),0)
    await page.getByText('Review the first-step method').click()
    await click('Try generated method')
    await click('Restore original')
    if(process.env.PLANETARY_TEST_MODEL==='gemma'){
      await page.getByText('Get a local second opinion').click()
      await click('Review once')
      await page.getByText(/in \/ \d+ out/).waitFor()
    }
    await app.close()
    const file=databasePath('a','first-owner','first-owner.sqlite')
    assert(!readFileSync(file).includes('All kits fitted'))
    app=await firstOwner()
    await page.goto(app.url)
    await page.getByText(/All kits fitted/).waitFor()
    assert.equal(await button('Simulate asking Sol').count(),0)
    await click('Forget reserve')
    await button('Choose Studio annex').waitFor()
    await page.getByText('Previous decisions',{exact:false}).click()
    await page.getByText(/Library lab · Prepare a checklist.*All kits fitted/).waitFor()
    assert.deepEqual(outbound,[])
    await page.getByLabel('Minimum reach').fill('20')
    await click('Update and reopen')
    const row=page.locator('.fo-row').filter({hasText:'Revised studio quote'})
    await row.getByText('Replace with a verified offer').click()
    await row.getByLabel('Alternative').fill('New studio')
    await row.getByLabel('Base price (€)').fill('600')
    const fees=row.getByLabel('Required fees (€)')
    assert.equal(await fees.inputValue(),'')
    await fees.fill('51')
    await row.getByText('Total €651 · €1 over budget').waitFor()
    await row.getByLabel('What verified this?',{exact:false}).fill('Reviewed quote')
    await click('Confirm offer and reopen')
    await page.getByText('No option fits yet').waitFor()
    await page.reload()
    await page.getByText('No option fits yet').waitFor()
    await page.getByText('2 below minimum reach',{exact:true}).waitFor()
    assert.equal(await page.getByLabel('Minimum reach').inputValue(),'20')
    await app.close()
    renameSync(file,file+'.lost')
    await assert.rejects(firstOwner(),/database missing/)
  } finally{
    await browser.close()
    await app.close()
    rmSync(root,{recursive:true,force:true})
  }
})

test('Evidence review · mobile private clarification, persistence and withdrawal',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-checks-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner()
  try{
    const page=await browser.newPage({viewport:{width:390,height:840}})
    page.setDefaultTimeout(5000)
    const raw='We have the equipment, and Marta might be available on Saturday.'
    const outbound:string[]=[]
    await page.route('**/*',route=>{
      const req=route.request()
      if(req.postData()?.includes('might be available')||new URL(req.url()).origin!==new URL(app.url).origin){
        outbound.push('unexpected')
        return route.abort()
      }
      return route.continue()
    })
    await page.goto(app.url)
    const studio=page.locator('.fo-row').filter({hasText:'Revised studio quote'})
    const click=async(name:string)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST')
      await page.getByRole('button',{name,exact:true}).click()
      assert((await response).ok())
    }
    await studio.getByText('Review conditions').click()
    await studio.getByLabel('Fictional update').fill(raw)
    assert.deepEqual(await studio.locator('select').evaluateAll(nodes=>nodes.map(n=>(n as HTMLSelectElement).value)),['yes','unknown'])
    await click('Save private checks')
    await page.getByRole('heading',{name:'Can you confirm that Marta is available on Saturday?'}).waitFor()
    await page.getByRole('button',{name:'Choose Library lab'}).waitFor()
    assert(!await page.getByText('Simulate asking Sol').count())
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await click('Yes, confirmed')
    await page.getByRole('button',{name:'Choose Studio annex'}).waitFor()
    await page.goto('about:blank')
    await app.close()
    assert(!readFileSync(databasePath('a','first-owner','first-owner.sqlite')).includes('Marta'))
    app=await firstOwner()
    await page.goto(app.url)
    await studio.getByText('Review conditions · 2').click()
    await studio.getByText('Marta is available on Saturday',{exact:true}).waitFor()
    await click('Forget checks and hold option')
    await page.getByRole('button',{name:'Choose Library lab'}).waitFor()
    assert(!await page.getByText(/Marta/).count())
    assert.deepEqual(outbound,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Harness evolution · learn automatically on save, survive restart, undo across tabs and erase',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-learning-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner()
  try{
    const context=await browser.newContext({viewport:{width:390,height:840}})
    const page=await context.newPage()
    page.setDefaultTimeout(5000)
    const problems:string[]=[]
    await context.route('**/*',route=>{
      const req=route.request()
      if(req.postData()?.includes('Waiting for ')||new URL(req.url()).origin!==new URL(app.url).origin){
        problems.push('unexpected')
        return route.abort()
      }
      return route.continue()
    })
    await page.goto(app.url)
    const click=async(name:string)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST')
      await page.getByRole('button',{name,exact:true}).click()
      assert((await response).ok())
    }
    await click('Allow automatic wording for 24 hours')
    const studio=page.locator('.fo-row').filter({hasText:'Revised studio quote'})
    const review=async(name:string)=>{
      await studio.getByText('Review conditions',{exact:false}).first().click()
      await studio.getByLabel('Fictional update').fill('Waiting for '+name)
      return studio.getByLabel('Required fact')
    }
    for(const name of ['Kara','Juno','Nika','Kai']){
      const input=await review(name)
      assert.equal(await input.inputValue(),'')
      await input.fill(name+' is available')
      await click('Save private checks')
    }
    await page.getByText('Active for uncertain drafts').waitFor()
    await page.goto('about:blank')
    await app.close()
    assert(!readFileSync(databasePath('a','first-owner','first-owner.sqlite')).includes('waiting for *'))
    app=await firstOwner()
    await page.goto(app.url)
    const input=await review('Ada')
    assert.equal(await input.inputValue(),'Ada is available')
    assert.equal(await studio.locator('select').last().inputValue(),'unknown')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.getByText('Export or erase workspace').click()
    const download=page.waitForEvent('download')
    await page.getByRole('button',{name:'Export owner data'}).click()
    assert(!JSON.parse(readFileSync(await (await download).path(),'utf8')).p.learning)
    const other=await context.newPage()
    other.setDefaultTimeout(5000)
    await other.goto(app.url)
    await other.getByText('Active for uncertain drafts').waitFor()
    await click('Restore original wording')
    await other.getByText('Active for uncertain drafts').waitFor({state:'hidden'})
    assert.equal(await (await review('Ada')).inputValue(),'')
    await click('Turn off and forget patterns')
    await page.getByRole('button',{name:'Allow automatic wording for 24 hours'}).waitFor()
    assert.deepEqual(problems,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Guidance · choose private tools, learn across projects, see a plan, restore and forget on mobile',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-guide-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner()
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(5000)
    const errors:string[]=[]
    page.on('request',req=>{
      if(new URL(req.url()).origin!==new URL(app.url).origin)errors.push('external')
      if(req.method()==='POST'&&req.postDataJSON().command.kind==='review')errors.push('review')
    })
    await page.goto(app.url)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const use=async(name:string)=>{
      const result=page.waitForResponse(r=>r.request().method()==='POST')
      await button(name).click()
      assert((await result).ok(),name)
    }
    for(const text of ['Where to start','Which records to open','Which private question comes first','How to divide the work']){
      await page.getByRole('checkbox',{name:text}).check()
    }
    await use('Allow selected trials')
    for(let i=0;i<4;i++){
      await page.getByLabel('My projects').selectOption(String(i))
      await use('Plan the work')
      await use('Separate workstreams')
      await page.getByText('After both checks',{exact:true}).waitFor()
    }
    await page.getByLabel('My projects').selectOption('0')
    await page.getByText('Where to start · Active',{exact:false}).waitFor()
    await use('Review records')
    await page.getByText('Where to start · Active',{exact:false}).waitFor()
    await use('Current sources')
    await page.getByText('How to divide the work · Active',{exact:false}).waitFor()
    const studio=page.locator('.fo-row').filter({hasText:'Revised studio quote'})
    await studio.getByText('Review conditions').click()
    await studio.getByLabel('Fictional update').fill('Nora may be ready and Lia might be available.')
    await use('Save private checks')
    await page.getByText('After both checks',{exact:true}).waitFor()
    await use('Review records')
    await page.getByText('Where to start · Stopped',{exact:false}).waitFor()
    await use('Last unresolved')
    await page.getByRole('heading',{name:'Can you confirm that Lia is available?'}).waitFor()
    await use('No, rule it out')
    await button('Last unresolved').waitFor({state:'hidden'})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.getByText('Export or erase workspace').click()
    const download=page.waitForEvent('download')
    await button('Export owner data').click()
    assert(!JSON.parse(readFileSync(await (await download).path(),'utf8')).p.guidance)
    await use('Forget all guidance trials')
    await button('Allow selected trials').waitFor()
    assert.deepEqual(errors,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Outcome learning · compare, correct, delete and switch questions on mobile',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-guide-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner()
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(5000)
    const errors:string[]=[]
    page.on('request',req=>{
      if(new URL(req.url()).origin!==new URL(app.url).origin)errors.push('external')
      if(req.method()==='POST'&&req.postDataJSON().command.kind==='review')errors.push('review')
    })
    await page.goto(app.url)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const use=async(name:string)=>{
      const result=page.waitForResponse(r=>r.request().method()==='POST')
      await button(name).click()
      assert((await result).ok(),name)
    }
    await page.getByText('Compare two approaches').click()
    await use('Allow comparison for up to 24 hours')
    for(const [i,name] of ['Studio annex','Text tutorial','Baltic visit','Printed index'].entries()){
      await page.getByLabel('My projects').selectOption(String(i))
      await use('Try this approach')
      const alternative=i===1||i===2
      await page.getByText(alternative?'After both checks':'In order',{exact:true}).waitFor()
      await use('Choose '+name)
      await page.getByLabel('What worked or fell short?').fill('Synthetic note')
      await page.getByLabel('Did you reach').selectOption(alternative?'yes':'no')
      await use('Record outcome')
    }
    await page.reload()
    await page.getByText('Suggested after two comparisons').waitFor()
    await use('Reopen decision')
    await page.getByText('After both checks',{exact:true}).waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.getByText('Export or erase workspace').click()
    const download=page.waitForEvent('download')
    await button('Export owner data').click()
    assert(!('comparison' in JSON.parse(readFileSync(await (await download).path(),'utf8')).p))
    await page.getByText('Review 4 results',{exact:false}).click()
    await button('Correct to fell short').first().click()
    await page.getByText(/A result was corrected/).waitFor()
    await use('Delete comparison')
    const studio=page.locator('.fo-row').filter({hasText:'Revised studio quote'})
    await studio.getByText('Review conditions').click()
    await studio.getByLabel('Fictional update').fill('Nora may be ready and Lia might be available and Sol might be ready.')
    await use('Save private checks')
    await page.getByText('Compare two approaches').click()
    await page.getByLabel('What to compare').selectOption('clarification')
    await use('Allow comparison for up to 24 hours')
    await page.getByRole('heading',{name:'Can you confirm that Nora is ready?'}).waitFor()
    await use('Yes, confirmed')
    await use('I tried it and fell short before deciding')
    await page.getByText(/The last attempt fell short/).waitFor()
    await page.getByRole('heading',{name:'Can you confirm that Sol is ready?'}).waitFor()
    await use('Stop and restore guidance')
    await page.getByRole('heading',{name:'Can you confirm that Lia is available?'}).waitFor()
    await use('Delete comparison')
    await page.getByText('Compare two approaches').click()
    await page.getByLabel('What to compare').selectOption('clarification')
    await page.getByLabel('How to learn').selectOption('verify')
    await use('Allow automatic scoring for up to 24 hours')
    await use('Yes, confirmed')
    await page.getByText(/One answer recorded/).waitFor()
    await page.reload()
    await page.getByText(/One answer recorded/).waitFor()
    await use('No, rule it out')
    await page.getByText(/Automatic question order · 1 of 8 scored/).waitFor()
    await page.getByText(/Last option · Porto workshop · Ruled out/).waitFor()
    await button('Choose Library lab').waitFor()
    assert.equal(await page.getByLabel('Did you reach').count(),0)
    await page.getByText('Review 1 results',{exact:false}).click()
    assert.equal(await button('Correct to fell short').count(),0)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await use('Delete comparison')
    await page.reload()
    await page.getByText('Compare two approaches').waitFor()
    assert.deepEqual(errors,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Procedure evolution · try, inspect, use and withdraw a new method on mobile',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-guide-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner()
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(5000)
    const errors:string[]=[]
    page.on('request',req=>{
      if(new URL(req.url()).origin!==new URL(app.url).origin)errors.push('external')
      if(req.method()==='POST'&&req.postDataJSON().command.kind==='review')errors.push('review')
    })
    await page.goto(app.url)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const use=async(name:string)=>{
      const result=page.waitForResponse(r=>r.request().method()==='POST')
      await button(name).click()
      assert((await result).ok(),name)
    }
    await page.getByText('Test a new procedure').click()
    await use('Rehearse with fictional reviews')
    await page.getByText('Version 1 · Ready for your review').waitFor()
    await page.getByText('Why this order?').click()
    await page.getByText(/0 losses in 16 extra order checks/).waitFor()
    await use('Use this order privately')
    const studio=page.locator('.fo-row').filter({hasText:'Revised studio quote'})
    await studio.getByText('Review conditions').click()
    await studio.getByLabel('Fictional update').fill('Permit might be ready and Equipment may be ready and Schedule might be ready.')
    await use('Save private checks')
    await page.getByRole('heading',{name:'Can you confirm that Equipment is ready?'}).waitFor()
    await use('Yes, confirmed')
    await page.reload()
    await page.getByRole('heading',{name:'Can you confirm that Schedule is ready?'}).waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.getByText('Export or erase workspace').click()
    const download=page.waitForEvent('download')
    await button('Export owner data').click()
    assert(!('evolution' in JSON.parse(readFileSync(await (await download).path(),'utf8')).p))
    await use('Stop and restore previous order')
    await page.getByRole('heading',{name:'Can you confirm that Permit is ready?'}).waitFor()
    await use('Delete procedure trial')
    await page.reload()
    await page.getByText('Test a new procedure').click()
    await page.getByText('Compare orders as I work').click()
    assert(await button('Start private comparison').isDisabled())
    await page.getByLabel('Allow random changes to question order during this comparison').check()
    await use('Start private comparison')
    await page.getByText('Randomized comparison · You approve changes').waitFor()
    await page.reload()
    await page.getByText('Randomized comparison · You approve changes').waitFor()
    await page.getByRole('heading',{name:'Can you confirm that Permit is ready?'}).waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await use('Stop and restore previous order')
    await use('Delete procedure trial')
    assert.deepEqual(errors,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Joint preparation · learn, review new options, withdraw and retain independent checks on mobile',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-preparation-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner()
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(5000)
    const errors:string[]=[]
    page.on('request',req=>{
      if(new URL(req.url()).origin!==new URL(app.url).origin)errors.push('external')
      if(req.method()==='POST'&&['review','ask'].includes(req.postDataJSON().command.kind))errors.push('delegation')
    })
    await page.goto(app.url)
    const report=page.getByText('Who improves the assistant?')
    await report.click()
    await page.getByText('Routing requests · Gemma').click()
    await page.getByText('Planning projects · Astra').click()
    await page.getByText(/still missed that booking tickets needs permission/).waitFor()
    await page.getByText(/no gain in correct plans/).waitFor()
    await page.getByText('Inspect the proposed instruction').first().click()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await report.click()
    const practice=page.getByText('Practice spotting changes before reusing a list')
    const answer=page.getByLabel('What would you do?')
    await practice.click()
    await answer.selectOption('B')
    await page.getByText(/Proposed method ·/).waitFor()
    await page.getByText('Why keep manual review?').click()
    await page.getByText(/Obligation inventory ·/).click()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.getByRole('button',{name:'Next fictional example'}).click()
    assert.equal(await answer.inputValue(),'')
    await answer.selectOption('X')
    await practice.click()
    await practice.click()
    assert.equal(await answer.inputValue(),'')
    await practice.click()
    await prepareWorkshop(page)
    await page.reload()
    await page.getByText('Recurring requirements ready').waitFor()
    await page.getByText('Export or erase workspace').click()
    const download=page.waitForEvent('download')
    await page.getByRole('button',{name:'Export owner data'}).click()
    const p=JSON.parse(readFileSync(await (await download).path(),'utf8')).p
    assert(!('preparation' in p))
    assert.equal(p.projects[0].offers[2].checks.length,2)
    await page.getByRole('button',{name:'Delete preparation rule'}).click()
    await page.getByText('Reuse recurring requirements').waitFor()
    await page.getByRole('button',{name:'Choose Studio annex'}).waitFor()
    await page.getByLabel('My projects').selectOption('3')
    await page.getByLabel('Use a previous list once').selectOption('0-2')
    await page.getByLabel('Another requirement for this project').fill('Permission is signed')
    await page.getByLabel('Check Printed index',{exact:true}).check()
    await page.getByLabel('Printed index · Permission is signed').selectOption('yes')
    await page.getByLabel('Another requirement for this project').fill('Permission is current')
    assert.equal(await page.getByLabel('Printed index · Permission is current').inputValue(),'unknown')
    assert.equal(await page.getByLabel('Printed index · Backup is ready').inputValue(),'unknown')
    await page.getByRole('button',{name:'Save reviewed requirements'}).click()
    await page.getByText('Reuse recurring requirements').waitFor()
    await page.getByRole('heading',{name:'Can you confirm that Clearance is approved?'}).waitFor()
    assert.deepEqual(errors,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Tools · independent owner vaults, mobile calculation, file inspection and rollback',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-calculators-'))
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const apps=new Set<Awaited<ReturnType<typeof firstOwner>>>()
  const errors:string[]=[]
  async function open(id:string,width:number){
    process.env.PLANETARY_RUNTIME=resolve(root,id)
    const app=await firstOwner()
    apps.add(app)
    const page=await browser.newPage({viewport:{width,height:860}})
    page.setDefaultTimeout(7500)
    page.on('pageerror',()=>errors.push('browser error'))
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.origin===new URL(app.url).origin)return route.continue()
      errors.push(url.protocol)
      return route.abort()
    })
    await page.goto(app.url)
    const text=(name:string)=>page.getByText(name,{exact:true})
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const click=async(name:string)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST',{timeout:65000})
      await button(name).click()
      assert((await response).ok(),name)
    }
    await text('Manage and exchange calculators').click()
    return {app,page,text,click,button}
  }
  try{
    const a=await open('first',390)
    await a.text('Everyday calculations').click()
    const select=a.page.getByLabel('What do you need to calculate?')
    const totals=['90 minutes together','13 whole euros per person','36 minutes total','101 extra sheets',
      '210 seconds of audio','35 litres of overflow']
    for(const [i,total] of totals.entries()){
      await select.selectOption('ABCDEF'[i])
      await a.click('Calculate once')
      await a.text(total).waitFor()
    }
    await a.page.getByLabel('Water already in tank (L)').fill('80')
    assert.equal(await a.text(totals[5]).count(),0)
    await a.click('Calculate once')
    await a.text('40 litres of overflow').waitFor()
    // Real browser requests, fictional owner choices. The guide cannot dispatch.
    let requests=0
    const count=()=>{requests++}
    a.page.on('request',count)
    const local=async(name:string)=>a.button(name).click()
    await local('Help me choose')
    assert(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await local('Minutes when two schedules overlap')
    await a.text('Are both time windows on the same day?').waitFor()
    await local('I’m not sure')
    await a.page.getByText(/^Check the date on each schedule/).waitFor()
    assert.equal(await a.button('Yes, open blank form').count(),0)
    assert.equal(await a.button('Calculate once').count(),0)
    await local('Review my answer')
    await a.text('Are both time windows on the same day?').waitFor()
    await local('No, stop here')
    await a.text('This calculator cannot distinguish times on different days.').waitFor()
    assert.equal(await a.button('Yes, open blank form').count(),0)
    assert.equal(await a.button('Calculate once').count(),0)
    await local('Choose another result')
    await local('Extra sheets for the remaining pages')
    await a.text('Can you reuse the pages already printed?').waitFor()
    await local('I’m not sure')
    await a.page.getByText(/^Check which printed pages/).waitFor()
    await local('Cancel guide')
    assert.equal(await select.inputValue(),'F')
    assert.equal(await a.page.getByLabel('Water already in tank (L)').inputValue(),'80')
    await a.text('40 litres of overflow').waitFor()
    assert.equal(requests,0)
    const examples:[string,number[],string][]=[
      ['Minutes when two schedules overlap',[215,281,265,299],'16 minutes together'],
      ['Whole euros each person needs to contribute',[5,8,18,4],'11 whole euros per person'],
      ['Total time for setup, two tasks and finishing',[4,18,21,3],'28 minutes total'],
      ['Extra sheets for the remaining pages',[11,8,21,4],'17 extra sheets'],
      ['Seconds of audio after trimming and repeating',[39,4,8,6],'162 seconds of audio'],
      ['Litres of rainwater that spill over',[12,6,150,92],'14 litres of overflow']
    ]
    for(const [i,[goal,args,result]] of examples.entries()){
      requests=0
      await local('Help me choose')
      await local(goal)
      await local('Yes, open blank form')
      assert.equal(await select.inputValue(),'ABCDEF'[i])
      const fields=a.page.locator('form').filter({has:select}).getByRole('spinbutton')
      assert.equal(await fields.count(),4)
      for(const [j,n] of args.entries()){
        assert(await a.button('Calculate once').isDisabled())
        assert.equal(await fields.nth(j).inputValue(),'')
        await fields.nth(j).fill(String(n))
      }
      assert.equal(requests,0)
      await a.click('Calculate once')
      await a.text(result).waitFor()
      assert.equal(requests,1)
    }
    requests=0
    const totalRain=a.page.getByLabel('I know the total litres collected')
    await totalRain.check()
    assert.equal(await a.text('14 litres of overflow').count(),0)
    assert.equal(await a.page.getByLabel('Total litres collected',{exact:true}).inputValue(),'')
    assert(await a.button('Calculate once').isDisabled())
    await a.page.getByLabel('Total litres collected',{exact:true}).fill('190')
    await a.page.getByLabel('Tank capacity (L)').fill('800')
    await a.page.getByLabel('Water already in tank (L)').fill('675')
    assert.equal(requests,0)
    await a.click('Calculate once')
    await a.text('65 litres of overflow').waitFor()
    assert.equal(requests,1)
    await totalRain.uncheck()
    assert.equal(await a.text('65 litres of overflow').count(),0)
    assert.equal(await a.page.getByLabel('Collection area (m²)').inputValue(),'')
    assert.equal(await a.page.getByLabel('Litres per m²').inputValue(),'')
    assert(await a.button('Calculate once').isDisabled())
    a.page.off('request',count)
    await a.text('Where did this calculator come from?').click()
    assert(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await a.text('Everyday calculations').click()
    await a.click('Inspect · Total attendance')
    await a.button('Install privately').waitFor()
    assert(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await a.click('Install privately')
    await a.text('Total attendance · v1').click()
    await a.click('Test and use fewer operations')
    await a.text('Total attendance · v2').waitFor()
    await a.click('Restore version 1')
    await a.click('Prepare a copy')
    const download=a.page.waitForEvent('download')
    await a.button('Download calculator').click()
    const file=await (await download).path()
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(file,'utf8'))).sort(),['format','id','program'])
    await a.text('Plan a workshop').click()
    await a.page.getByLabel(/Use installed tool/).check()
    await a.text('Learn a private routine').click()
    await a.click('Learn for 24 hours')
    await a.text('Edit availability and estimates').click()
    await a.page.locator('summary').getByText('Welcome',{exact:true}).click()
    for(const people of ['42','43','44']){
      await a.page.getByLabel('Welcome Team A People').fill(people)
      await a.click('Calculate assignments')
      await a.text('Last calculation · local study · v1').waitFor()
    }
    await a.click('Run my routine once')
    await a.text('Last calculation · built-in').waitFor()
    await a.click('Forget routine and stop learning')
    await a.click('Retire calculator')
    await a.text('Total attendance · Retired').waitFor()
    assert(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const b=await open('second',1100)
    await b.button('Inspect · Total attendance').waitFor()
    await b.page.getByLabel('Inspect a calculator file').setInputFiles(file)
    await b.page.getByText(/Author unverified. Confirm/).waitFor()
    assert.equal(await b.text('Total attendance · v1').count(),0)
    await b.click('Install privately')
    await b.text('Total attendance · v1').waitFor()
    await b.page.close()
    await b.app.close()
    apps.delete(b.app)
    const again=await open('second',390)
    await again.text('Total attendance · v1').click()
    await again.text('Plan a workshop').click()
    await again.page.getByLabel(/Use installed tool/).check()
    if(process.env.PLANETARY_TOOLS_GEMMA==='1')await again.page.getByLabel(/Ask Gemma to choose/).check()
    await again.click('Calculate assignments')
    await again.text('Last calculation · import · v1').waitFor()
    await again.click('Remove calculator')
    await again.button('Inspect · Total attendance').waitFor()
    await a.text('Total attendance · Retired').waitFor()
    assert.deepEqual(errors,[])
  }finally{
    for(const app of apps)await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Calculator advice · optional checked Gemma, private comparisons and unchanged manual authority',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-advice-'))
  process.env.PLANETARY_RUNTIME=root
  const live=process.env.PLANETARY_ADVICE_GEMMA==='1'
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const request="How many minutes of overlap are there between the lighthouse access window of 09:00 to 12:30 and the mason's shift of 11:15 to 15:00?"
  let calls=0
  // Synthetic stand-in for CI only. Local live mode uses the real pinned worker.
  let app=await firstOwner(live?undefined:async(_signal,usage)=>({
    async choose(){
      calls++
      usage.promptTokens+=200
      usage.completionTokens+=17
      usage.completed++
      return JSON.stringify({choice:usage.completed===1?'A':'yes'})
    },async close(){}
  }))
  try{
    const page=await browser.newPage({viewport:{width:390,height:860}})
    page.setDefaultTimeout(7500)
    const errors:string[]=[]
    page.on('pageerror',()=>errors.push('browser error'))
    const [url,token]=app.url.split('#')
    const origin=new URL(url).origin
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===origin)return route.continue()
      errors.push('nonlocal request')
      return route.abort()
    })
    const api=origin+'/api/first'
    const headers={authorization:'Bearer '+token,'content-type':'application/json',origin}
    const before=await (await fetch(api,{headers})).json()
    const post=(command:object)=>fetch(api,{headers,method:'POST',body:JSON.stringify({revision:before.revision,index:0,command})})
    const cmd={kind:'advice',approved:true,request,shadow:false,expected:null}
    for(const override of [{approved:false},{shadow:true},{expected:'A'},{provider:'remote'},{request:'x'.repeat(321)}])
      assert.equal((await post({...cmd,...override})).status,403)
    assert.equal(calls,0)
    await page.goto(app.url)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const text=(name:string)=>page.getByText(name,{exact:true})
    const action=async(name:string)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST',{timeout:66000})
      await button(name).click()
      const res=await response
      assert.equal(res.status(),200)
      return res.json()
    }
    await text('Manage and exchange calculators').click()
    await text('Everyday calculations').click()
    await text('Ask Gemma which calculator fits').click()
    const prompt=page.getByLabel('What result do you need?')
    const opt=page.getByLabel(/Compare a proposed method privately/)
    const amounts=page.getByLabel('First start',{exact:true})
    await amounts.fill('537')
    const run=async(compare:boolean)=>{
      await prompt.fill(request)
      assert(!await opt.isChecked())
      if(compare){
        await opt.check()
        await page.getByLabel('Which first step would you prefer?').selectOption('askA')
      }
      const result=await action('Check once with Gemma')
      await button('Review this calculator').waitFor()
      assert.equal(await prompt.inputValue(),'')
      assert(!await opt.isChecked())
      assert.equal(await amounts.inputValue(),'537')
      assert.deepEqual(result.p,before.p)
      assert.deepEqual(result.tools,before.tools)
      assert(!JSON.stringify(result).includes('lighthouse'))
      assert.equal(result.advice.calls,2)
      assert.equal(result.advice.route,'A')
      assert.equal(result.comparisonFailed,false)
      if(live)console.log('Local synthetic advice',compare,result.advice.calls,result.advice.input,result.advice.output,result.advice.ms)
      return result
    }
    assert.equal((await run(false)).comparison,undefined)
    assert.equal((await post(cmd)).status,403)
    const trial=await run(true)
    assert.equal(trial.comparison.gains,1)
    assert.equal(trial.comparison.runs,1)
    assert.equal(trial.comparison.rated,1)
    if(!live)assert.equal(calls,4)
    await text('Private comparison · 1 of 12').click()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const after=await action('Undo last comparison')
    assert.equal(after.comparison,undefined)
    await run(true)
    await button('Review this calculator').click()
    await text('Are both time windows on the same day?').waitFor()
    await button('No, stop here').click()
    await button('Cancel guide').click()
    assert.equal(await amounts.inputValue(),'537')
    await text('Ask Gemma which calculator fits').click()
    await text('Private comparison · 1 of 12').click()
    assert.equal((await action('Erase comparison')).comparison,undefined)
    assert.deepEqual(errors,[])
    if(!live)await run(true)
    await page.close()
    await app.close()
    app=await firstOwner()
    const [again,key]=app.url.split('#')
    const state=await (await fetch(new URL('/api/first',again),{headers:{authorization:'Bearer '+key}})).json()
    assert.equal(state.comparison,undefined)
    assert.equal(state.advice,undefined)
    assert.deepEqual(state.tools,before.tools)
    assert.deepEqual(state.p,before.p)
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Calculator advice · revoking during a pending check suppresses late results and replay',{timeout:15000},async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-revoke-'))
  process.env.PLANETARY_RUNTIME=root
  function gate(){
    let resolve!:()=>void
    const promise=new Promise<void>(done=>{resolve=done})
    return {resolve,promise}
  }
  const ready=gate()
  const pending=gate()
  let calls=0
  const app=await firstOwner(async(signal,usage)=>({
    async choose(){
      calls++
      ready.resolve()
      await pending.promise
      assert(signal.aborted)
      usage.completed++
      usage.promptTokens+=200
      usage.completionTokens+=17
      return JSON.stringify({choice:'A'})
    },async close(){}
  }))
  try{
    const [url,token]=app.url.split('#')
    const origin=new URL(url).origin
    const api=origin+'/api/first'
    const headers={authorization:'Bearer '+token,'content-type':'application/json',origin}
    const status=async()=>await (await fetch(api,{headers})).json()
    const post=(revision:string,command:object)=>fetch(api,{headers,method:'POST',
      body:JSON.stringify({revision,index:0,command})})
    const initial=await status()
    const command={kind:'advice',approved:true,shadow:'EXP-111.v2',expected:null,request:'Shared time in minutes?'}
    const response=post(initial.revision,command)
    await ready.promise
    const active=await status()
    assert.notEqual(active.revision,initial.revision)
    assert.equal((await post(active.revision,command)).status,403)
    assert.equal((await post(active.revision,{kind:'eraseComparison'})).status,200)
    pending.resolve()
    assert.equal((await response).status,403)
    assert.equal((await post(initial.revision,command)).status,403)
    const after=await status()
    assert.equal(calls,1)
    assert.equal(after.comparison,undefined)
    assert.equal(after.advice,undefined)
    assert.deepEqual(after.tools,initial.tools)
    assert.deepEqual(after.p,initial.p)
  }finally{
    pending.resolve()
    await app.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Personal calculator advice · learn, confirm, restart, use and withdraw in the owner UI',{timeout:540000},async()=>{
  const live=process.env.PLANETARY_PERSONAL_LIVE==='1'
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-personal-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const start=()=>firstOwner(live?undefined:async(_signal,usage)=>({
    async choose(){
      usage.promptTokens+=200
      usage.completionTokens+=17
      usage.completed++
      return JSON.stringify({choice:usage.completed===1?'A':'yes'})
    },async close(){}
  }))
  let app=await start()
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(5000)
    let external=0
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===new URL(app.url).origin)return route.continue()
      external++
      return route.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=async()=>{
      await page.goto(app.url)
      for(const name of ['Everyday calculations','Ask Gemma which calculator fits'])
        await page.getByText(name,{exact:true}).click()
    }
    const action=async(name:string)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST',{timeout:66000})
      await button(name).click()
      const res=await response
      assert.equal(res.status(),200)
      const data=await res.json()
      assert(!JSON.stringify(data).includes('lighthouse'))
      assert(!JSON.stringify(data).includes('"secret"'))
      assert(!('personalStudy' in data.p))
      return data
    }
    const request=async(place:string)=>{
      const q=place==='dated'?'On the same Tuesday, the seal hide opens from 08:15 to 11:30 and the survey runs from 10:20 to 12:00. How many minutes do they overlap?':
        "How many minutes of overlap are there between the "+place+" access window of 09:00 to 12:30 and the mason's shift of 11:15 to 15:00?"
      await page.getByLabel('What result do you need?').fill(q)
      const data=await action('Check once with Gemma')
      const {route,ms,calls,input,output}=data.advice
      if(live)console.log({route,ms,calls,input,output})
      return data
    }
    await open()
    await page.getByText('Learn from my feedback',{exact:true}).click()
    const first=await action('Start private learning for 24 hours')
    for(const place of ['lighthouse','museum','theatre','gallery','dated']){
      const data=await request(place)
      assert.equal(data.advice.route,'A')
      assert.equal(data.personalResult.changed,false)
      const rated=await action(place==='dated'?'Suggest this directly':'Ask me first')
      assert.deepEqual(rated.p,first.p)
      assert.equal(rated.personal.candidate?.ready??false,place==='dated')
    }
    const approved=await action('Use rule 1 for up to 8 changes')
    assert(approved.personal.candidate.active)
    await app.close()
    app=await start()
    await open()
    await page.getByText(/In use.*0 of 8/).waitFor()
    const changed=await request('observatory')
    assert.equal(changed.advice.route,'askA')
    assert(changed.personalResult.changed)
    await button('Check this condition in the guide').waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const after=await action('Suggest this directly')
    assert(after.personal.lastFailure.active)
    assert(!after.personal.candidate?.active)
    await page.getByText(/Rule 1 rolled back/).waitFor()
    assert.equal((await request('chapel')).advice.route,'A')
    const erased=await action('Erase feedback and rules')
    assert.equal(erased.personal,undefined)
    assert.deepEqual(erased.tools,first.tools)
    assert.deepEqual(erased.p,first.p)
    assert.equal(external,0)
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Personal calculator permissions · ratings belong to one answer and cannot be replayed or forced',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-rating-'))
  process.env.PLANETARY_RUNTIME=root
  const app=await firstOwner(async(_signal,usage)=>({
    async choose(){
      usage.promptTokens+=200
      usage.completionTokens+=17
      usage.completed++
      return JSON.stringify({choice:usage.completed===1?'A':'yes'})
    },async close(){}
  }))
  try{
    const [url,token]=app.url.split('#')
    const origin=new URL(url).origin
    const api=origin+'/api/first'
    const headers={authorization:'Bearer '+token,'content-type':'application/json',origin}
    const status=async()=>await (await fetch(api,{headers})).json()
    async function post(command:object,code=200,revision?:string){
      const response=await fetch(api,{headers,method:'POST',
        body:JSON.stringify({revision:revision??(await status()).revision,index:0,command})})
      assert.equal(response.status,code)
      return response.json()
    }
    const check={kind:'advice',approved:true,shadow:'EXP-111.v2',expected:'askA',request:'Minutes of shared time?'}
    const first=await post(check)
    assert(!first.personal&&!first.personalResult)
    await post({kind:'startPersonalAdvice',approved:false},403)
    await post({kind:'startPersonalAdvice',approved:true})
    const second=await post(check)
    assert.equal(second.comparison.rated,2)
    assert.equal(second.personal.count,0)
    assert(!(await status()).personalResult)
    const rating={kind:'rateAdvice',preferred:'ask',receipt:second.personalResult.receipt}
    await post({...rating,preferred:'execute'},403)
    await post({...rating,goal:'F'},403)
    await post({kind:'approveAdvice',approved:true,number:1},403)
    const third=await post(check)
    await post(rating,403)
    const valid={...rating,receipt:third.personalResult.receipt}
    assert.equal((await post(valid)).personal.count,1)
    await post(valid,403,third.revision)
    await post(valid,403)
    const fourth=await post(check)
    const stopped=await post({kind:'stopPersonalAdvice'})
    assert(stopped.personal.stopped)
    await post({...rating,receipt:fourth.personalResult.receipt},403)
    const erased=await post({kind:'forgetPersonalAdvice'})
    assert(!erased.personal)
    assert.equal(erased.comparison.rated,4)
  }finally{
    await app.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
