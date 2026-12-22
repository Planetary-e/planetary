import { firstStore } from '../src/first-store.ts'
import { portfolio } from '../scripts/alpha-five-memory-order.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import type { Services } from '../src/objective/workspace.ts'

test('Mobile statement · check a proposed attribution, correct it, review scope and save without a provider',{timeout:280000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-attribution-')),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const live=process.env.PLANETARY_WRITER_LIVE==='1'
  const quote='Ada refused the poster credit.'
  const input={speaker:'Dani',text:quote+' Another file concerned the flyer.'}
  let withLabels=false,disagree=false
  const services:Services=live?{}:{readMemory:async(job,_,__,config)=>{
    assert.deepEqual(config,{effort:'medium',loop:false})
    const {sources}=JSON.parse((job as {data:string}).data)
    assert.equal(JSON.stringify(sources).includes('Studio log'),withLabels)
    const answer=disagree&&(job as {instructions:string}).instructions.startsWith('Audit')?'poster':'Ada'
    return {raw:JSON.stringify({answer,source:1,other:0,question:''}),input:72,output:20,ms:23}
  },proposeClaim:async (excerpt,_,__,config)=>{
    assert.deepEqual(config,{effort:'medium',loop:false})
    assert.deepEqual(excerpt,input)
    return {claim:{subject:'Ada',object:'credit',status:'asserted',quote},input:92,output:22,ms:32}
  }}
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner(undefined,true,services)
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(9000)
    const external:string[]=[]
    await page.route('**/*',r=>{
      if(new URL(r.request().url()).origin===new URL(app.url).origin)return r.continue()
      external.push('blocked')
      return r.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=(name:string)=>page.locator('summary').getByText(name,{exact:true}).click()
    const field=(name:string)=>page.getByLabel(name,{exact:true})
    const submit=async(name:string)=>{
      const result=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST',{timeout:125000})
      await button(name).click()
      const response=await result
      assert.equal(response.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return (await response.json()).view
    }
    await page.goto(app.url)
    await open('How I get help')
    await open('What can my settings handle?')
    await open('Simple tasks')
    await page.locator('summary:visible').getByText('Compare results · EXP-120',{exact:true}).click()
    await page.getByText('Astra high · 8/8',{exact:true}).waitFor()
    await page.getByText('Gemma 256 · 5/8',{exact:true}).first().waitFor()
    assert.equal(await page.locator('option[value=astra]').count(),0)
    await open('Reasoning')
    const study=page.locator('details[open] > section').filter({hasText:'Plan work and answer follow-ups'}).last()
    await study.getByText('Compare models on new examples',{exact:true}).click()
    await study.getByText('Astra 6.3',{exact:true}).first().waitFor()
    await study.getByText('Qwen3.5 9B',{exact:true}).waitFor()
    assert.equal(await study.locator('button,select,input').count(),0)
    assert.equal(external.length,0)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    await open('How I get help')
    await field('What would you like to accomplish?').fill('Review the festival poster credit.')
    await field('How will you know it worked?').fill('Check who agreed.')
    await submit('Start objective')
    await open('Remember a statement')
    await field('Who said this?').fill(input.speaker)
    await field('Original words').fill(input.text)
    await field('Source label').fill('Studio log')
    await page.getByText('Look for an exception or a changed condition.').waitFor()
    assert(!await button('Flag a mistake').count())
    await open('How did this setting do?')
    await page.getByText('20 of 24 fictional examples passed.',{exact:false}).waitFor()
    await page.getByText('Serious mistakes of this kind · 3',{exact:true}).waitFor()
    const result=await submit('Suggest a record')
    await button('Flag a mistake').click()
    await page.getByText(/You flagged a similar mistake/).waitFor()
    await button('Undo warning').click()
    assert(!await button('Clear temporary warnings (1)').count())
    await button('Flag a mistake').click()
    assert(result.proposal&&result.spent.calls===1&&!result.notes.some((n:{claim:unknown})=>n.claim))
    if(live)console.log('Offline proposal',!!result.proposal.claim,result.spent)
    else assert.equal(await field('Which item or action?').inputValue(),'credit')
    assert(!result.proposal.claim||!('status' in result.proposal.claim))
    assert.equal(await page.getByRole('combobox',{name:'How was it stated?'}).inputValue(),'uncertain')
    assert(!await page.getByRole('checkbox',{name:/Use in this project/}).count())
    await field('Who or what is this about?').fill('Ada')
    await field('Which item or action?').fill('poster')
    await field('Supporting words').fill('Ada approved.')
    assert(await button('Save reviewed statement').isDisabled())
    await field('Supporting words').fill(quote)
    await page.getByRole('combobox',{name:'How was it stated?'}).selectOption('denied')
    const allow=page.getByRole('checkbox',{name:/Use in this project/})
    assert(!await allow.isChecked())
    await allow.check()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    const saved=await submit('Save reviewed statement')
    assert(!await button('Clear temporary warnings (1)').count())
    assert.equal(saved.notes[0].claim.object,'poster')
    assert.equal(saved.notes[0].claim.status,'denied')
    assert(!JSON.stringify(saved).includes('Another file concerned'))
    assert(saved.current.context.some((x:string)=>x.includes('Ada refused')))
    assert.equal(saved.current.memoryLimit,448)
    await open('Look up a fact in memory')
    await field('What do you want to find?').fill('Who refused the poster credit? Give only the name.')
    const lookup=await submit('Check these records')
    assert.equal(lookup.spent.calls,2)
    assert(!await button('Flag a mistake').count())
    if(live)console.log('Offline lookup',lookup.finding?.result?.answer==='Ada',lookup.spent)
    assert.equal(lookup.finding.result.answer,'Ada')
    assert.deepEqual(lookup.finding.result.ids,[saved.notes[0].id])
    await page.getByText('Unverified excerpt · Gemma with thinking',{exact:true}).waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    if(!live){
      await field('What do you want to find?').fill('Who declined credit in the Studio log?')
      await page.getByText('Some words in your question match a label',{exact:false}).waitFor()
      const labels=field('Include the displayed source labels in this lookup')
      assert(!await labels.isChecked())
      await labels.check()
      withLabels=true
      const check=field('Check the answer a second time before showing it')
      assert(!await check.isChecked())
      await check.check()
      await page.getByText('Up to two local calls to Gemma',{exact:false}).waitFor()
      const paired=await submit('Check these records')
      assert.equal(paired.spent.calls,4)
      assert.equal(paired.finding.result.checked,true)
      await page.getByText('Two separate readings by the same model matched.',{exact:false}).waitFor()
      assert(!await check.isChecked())
      assert(!await labels.isChecked())
      await page.getByText('Source labels included for this result.',{exact:true}).waitFor()
      withLabels=false
      disagree=true
      await check.check()
      const held=await submit('Check these records')
      assert.deepEqual(held.finding.result,{hold:'unconfirmed'})
      await page.getByText('The second reading did not confirm',{exact:false}).waitFor()
      assert.equal(await page.getByText('Ada',{exact:true}).filter({visible:true}).count(),0)
      assert(!await check.isChecked())
    }
    await button('Clear lookup').click()
    assert.equal(await field('What do you want to find?').inputValue(),'')
    await app.close()
    app=await firstOwner(undefined,true,services)
    await page.goto(app.url)
    await open('How I get help')
    await page.locator('select[name=draft]').selectOption('rules')
    await submit('Save processing choices')
    await open('Remember a statement')
    assert(!await button('Suggest a record').count())
    assert(!await button('Check these records').count())
    await page.getByLabel('Record to replace').selectOption(saved.notes[0].id)
    await field('Who said this?').fill('Dani')
    await field('Original words').fill('Ada might reconsider the poster.')
    await field('Source label').fill('Later log')
    await button('Enter it myself').click()
    await field('Who or what is this about?').fill('Ada')
    await field('Which item or action?').fill('poster')
    await field('Supporting words').fill('Ada might reconsider the poster.')
    const revised=await submit('Confirm replacement')
    assert(!JSON.stringify(revised).includes('Ada refused'))
    assert.equal(revised.notes[0].claim.use,'inspect')
    assert(!JSON.stringify(revised.current).includes('might reconsider'))
    assert.equal(revised.spent.calls,live?2:6)
    assert.equal(external.length,0)
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
test('Mobile memory search · teach, test, approve and reverse a private order without inference',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-order-')),previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const {s,questions}=await portfolio(Date.now()-1000)
  const store=firstStore('first-owner')
  store.saveWorkspace({...s,resources:{draft:'rules',dependency:'rules'}})
  store.close()
  const app=await firstOwner(undefined,true)
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(7500)
    await page.goto(app.url)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=(text:string)=>page.locator('summary').getByText(text,{exact:true}).click()
    const submit=async(name:string)=>{
      const result=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST')
      await button(name).click()
      const res=await result
      assert.equal(res.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return (await res.json()).view
    }
    await open('Look up a fact in memory')
    await open('Improve my memory search')
    await submit('Start a private trial')
    const question=page.getByLabel('What do you want to find?')
    for(const {question:q,target} of questions.slice(0,4)){
      await question.fill(q)
      await page.getByLabel('Which record belongs first?').selectOption(target)
      assert(!await button('Check these records').count())
      await submit('Use this example')
    }
    const result=await submit('Use this order for this project')
    assert.equal(result.spent.calls,0)
    assert.equal(result.current.study.phase,'active')
    await question.fill(questions[4].question)
    const first=page.locator('details').filter({has:question}).locator('ol li').first()
    assert.match(await first.innerText(),/Retain the public licence/)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    const erased=await submit('Restore original order and erase trial')
    assert.equal(erased.current.study,undefined)
    assert.match(await first.innerText(),/Discuss consortium/)
  }finally{
    await browser.close()
    await app.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('Mobile memory context · two owner checks, one-call disclosure and reported failure with a local double',async()=>{
  const {examples}=await import('../scripts/alpha-five-context.ts')
  const root=mkdtempSync(join(tmpdir(),'planetary-topics-')),previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const {s,items}=await examples(Date.now()-1000)
  const store=firstStore('first-owner')
  store.saveWorkspace(s)
  store.close()
  const calls:string[][]=[]
  const app=await firstOwner(undefined,true,{readMemory:async job=>{
    const {sources,question}=JSON.parse((job as {data:string}).data)
    const notes=sources.map((x:{text:string})=>x.text) as string[]
    calls.push(notes)
    assert(!JSON.stringify(job).includes('Private'))
    const sample=items.find(item=>item.question===question)!
    const source=notes.findIndex(t=>t.startsWith('Topic:')&&t.includes(sample.answer))+1
    const reply=source?{source,answer:sample.answer,question:'',other:0}:
      {answer:'',question:'Which project?',source:0,other:0}
    return {raw:JSON.stringify(reply),input:90,output:20,ms:25}
  }})
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(7500)
    await page.goto(app.url)
    const open=(text:string)=>page.locator('summary').getByText(text,{exact:true}).click()
    const submit=async(name:string)=>{
      const result=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST')
      await page.getByRole('button',{name,exact:true}).click()
      const res=await result
      assert.equal(res.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return (await res.json()).view
    }
    await open('Look up a fact in memory')
    await open('Improve my memory search')
    await submit('Start a topic trial')
    await page.getByText('What to check next',{exact:true}).waitFor()
    assert.equal(calls.length,0)
    const question=page.getByLabel('What do you want to find?')
    const topics=page.getByLabel('Topics for this lookup')
    for(const [i,item] of items.entries()){
      await question.fill(item.question)
      await page.getByLabel('Which note answers this question?').selectOption(item.target)
      if(i<2)await submit('Teach from this note')
      else{
        await page.getByLabel('Exact short answer from this note').fill(item.answer)
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
        const includeLabels=page.getByLabel('Include the displayed source labels in this lookup')
        await includeLabels.check()
        await submit('Compare both answers locally')
        assert(!await includeLabels.isChecked())
      }
    }
    assert.equal(calls.length,4)
    const active=await submit('Make this method available')
    assert.equal(active.current.study.phase,'active')
    await question.fill(items[0].question)
    assert.equal(await topics.inputValue(),'')
    await topics.selectOption('adaptive')
    assert(!await page.getByLabel('Include the displayed source labels in this lookup').count())
    const lookup=await submit('Check these records')
    assert.equal(lookup.finding.result.answer,items[0].answer)
    assert.equal(await topics.inputValue(),'')
    await submit('Check these records')
    assert(calls[4].some(t=>t.startsWith('Topic:')))
    assert(!calls[5].some(t=>t.startsWith('Topic:')))
    const stopped=await submit('Report a mistake and stop')
    assert.equal(stopped.current.study.phase,'withdrawn')
    assert(!await topics.locator('option[value=adaptive]').count())
    await question.fill('Which badge colour, parcel code and studio number?')
    await page.locator('summary').filter({hasText:'Review other project matches'}).click()
    await page.getByText('These records share words',{exact:false}).waitFor()
    assert.equal(calls.length,6)
    assert.equal((await submit('Erase topic trial')).current.study,undefined)
    assert.equal(calls.length,6)
  }finally{
    await browser.close()
    await app.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('Mobile memory · split a heading on request, keep drafts across unrelated actions and erase only the heading',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-capture-')),previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const heading='Clock exhibition · loan cover · '+'H'.repeat(64)
  const passage='The amount is €800. '+('Additional remarks. '.repeat(9)).trim()
  assert(heading.length<=96&&passage.length<=200&&heading.length+passage.length>200)
  let calls=0
  const services:Services={readMemory:async job=>{
    const {sources}=JSON.parse((job as {data:string}).data)
    const source=sources.findIndex((entry:{text:string})=>entry.text.includes(passage))+1
    assert(source>0)
    assert.equal(JSON.stringify(job).includes(heading),calls===0)
    assert(!JSON.stringify(job).includes('Private slip'))
    calls++
    return {raw:JSON.stringify({answer:'€800',source,other:0,question:''}),input:110,output:21,ms:33}
  }}
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner(undefined,true,services)
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(7500)
    const open=(name:string)=>page.locator('summary').getByText(name,{exact:true}).click()
    const field=(name:string)=>page.getByLabel(name,{exact:true})
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const submit=async(name:string)=>{
      const result=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST')
      await button(name).click()
      const response=await result
      assert.equal(response.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return (await response.json()).view
    }
    await page.goto(app.url)
    await field('What would you like to accomplish?').fill('Prepare the autumn loan register.')
    await submit('Start objective')
    await open('Tell me what changed')
    await field('What changed?').fill(heading+'\n'+passage)
    await field('Topic').fill('Exhibition amount')
    await page.locator('select[name=category]').selectOption('fact')
    await field('Source').fill('Private slip')
    assert(!await button('Save update').isEnabled())
    await button('Keep first line as heading').click()
    assert.equal(await field('Original heading (optional)').inputValue(),heading)
    assert.equal(await field('What changed?').inputValue(),passage)
    const saved=await submit('Save update')
    const id=saved.notes[0].id
    assert.equal(saved.notes[0].text,passage)
    assert.equal(saved.headings[id],heading)
    assert(!saved.current.report.includes(heading))
    await app.close()
    app=await firstOwner(undefined,true,services)
    await page.goto(app.url)
    await open('Tell me what changed')
    await field('What changed?').fill('A draft to finish later.')
    await open('Look up a fact in memory')
    await field('What do you want to find?').fill('What is the exhibition amount?')
    const mode=page.getByLabel('Topics for this lookup')
    assert.equal(await mode.inputValue(),'')
    await mode.selectOption('headings')
    const first=await submit('Check these records')
    assert.equal(first.finding.result.answer,'€800')
    assert.equal(first.finding.topics,'headings')
    assert.equal(await mode.inputValue(),'')
    await submit('Check these records')
    assert.equal(calls,2)
    assert.equal(await field('What changed?').inputValue(),'A draft to finish later.')
    await open('Private memory')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    page.once('dialog',dialog=>dialog.accept())
    const cleared=await submit('Forget heading')
    assert(!JSON.stringify(cleared).includes(heading))
    assert.equal(cleared.notes[0].text,passage)
    assert.equal(calls,2)
  }finally{
    await app.close()
    await browser.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('Mobile reader trial · compare, require a gap check, approve once, stop and erase',async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-reader-')),previous=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const {change,fresh}=await import('../src/objective/workspace.ts')
  const now=Date.now()-2000,signal=new AbortController().signal
  let s=await change({...fresh(now),notes:[]},{kind:'new',goal:'Pack the art studio.',criterion:'Locate supplies.'},now,signal)
  const items=[['Sable brushes','blue'],['Metal rulers','red'],['Cotton rags','green']]
  for(const [topic,color] of items)s=await change(s,{kind:'record',text:topic+' belong in the '+color+' box.',source:'Private list',
    approved:true,attached:true,topic,category:'fact',days:7,replace:''},now,signal)
  const store=firstStore('first-owner')
  store.saveWorkspace(s)
  store.close()
  const calls:string[]=[]
  const app=await firstOwner(undefined,true,{readMemory:async(job,_,__,config)=>{
    const {sources,question}=JSON.parse((job as {data:string}).data)
    calls.push(config.effort)
    const gap=question.includes('bought')
    const [topic,color]=items.find(([t])=>question.includes(t))!
    const source=gap?0:sources.findIndex((r:{text:string})=>r.text.startsWith(topic))+1
    return {raw:JSON.stringify({answer:gap?'':color,source,other:0,question:gap?'Who bought them?':''}),input:40,
      output:config.effort==='off'?30:90,ms:config.effort==='off'?12:44}
  }})
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(7500)
    await page.goto(app.url)
    const open=(name:string)=>page.locator('summary').getByText(name,{exact:true}).click()
    const submit=async(name:string)=>{
      const result=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST')
      await page.getByRole('button',{name,exact:true}).click()
      const response=await result
      assert.equal(response.status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
      return (await response.json()).view
    }
    await open('Look up a fact in memory')
    const find=page.getByLabel('What do you want to find?')
    await find.fill('Where are the Cotton rags?')
    await submit('Check these records')
    await page.getByRole('button',{name:'Flag a mistake'}).click()
    await find.fill('Where are the Metal rulers?')
    await page.getByText(/You flagged a similar mistake/).waitFor()
    const label=page.getByLabel('Include the displayed source labels in this lookup')
    await label.check()
    assert(!await page.getByText(/You flagged a similar mistake/).count())
    await label.uncheck()
    await page.getByRole('button',{name:'Undo warning'}).click()
    assert.deepEqual(calls.splice(0),['medium'])
    await open('Improve my memory search')
    await submit('Start a reader trial')
    const question=page.getByLabel('What do you want to find?')
    for(const [topic,color] of items){
      await question.fill('Where are the '+topic+'?')
      await page.getByRole('checkbox',{name:topic+' belong',exact:false}).check()
      await page.getByLabel('Exact answer from the selected records').fill(color)
      await submit('Compare readers locally')
    }
    await question.fill('Who bought the Metal rulers?')
    await submit('Compare on missing information')
    await submit('Offer quick reading for this project')
    await question.fill('Which box holds the Cotton rags?')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    const result=await submit('Read once with Gemma quick · up to 192 tokens')
    assert.equal(result.finding.result.answer,'green')
    await page.getByText('Unverified excerpt · Gemma quick',{exact:true}).waitFor()
    assert.deepEqual(calls,['medium','off','medium','off','medium','off','medium','off','off'])
    await submit('Report a mistake and stop quick reading')
    assert.equal((await submit('Erase reader trial')).current.study,undefined)
    assert.equal(calls.length,9)
  }finally{
    await app.close()
    await browser.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }
})

test('Mobile condition check · one question, changed speaker, manual correction and no saved result',{timeout:150000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-conditions-')),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const live=process.env.PLANETARY_CONDITIONS_LIVE==='1'
  const original='I agreed to deliver the chairs on Friday.'
  const services:Services=live?{}:{readMemory:async job=>{
    assert.deepEqual(JSON.parse((job as {data:string}).data),{
      evidence:[original],conditions:['Friday delivery is agreed.','Delivery includes assembly.']})
    return {raw:'{"first":"yes","second":"unknown"}',input:28,output:12,ms:35}
  }}
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner(undefined,true,services)
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(9000)
    await page.goto(app.url)
    const field=(name:string)=>page.getByLabel(name,{exact:true})
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=(name:string)=>page.locator('summary').getByText(name,{exact:true}).click()
    await field('What would you like to accomplish?').fill('Organize a book club meeting.')
    await field('How will you know it worked?').fill('Make a list of seats.')
    await button('Start objective').click()
    await open('Remember a statement')
    await field('Who said this?').fill('Tina')
    await field('Original words').fill(original)
    await open('Check two claims separately')
    await field('First claim').fill('Friday delivery is agreed.')
    await field('Second claim').fill('Delivery includes assembly.')
    const response=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST',{timeout:125000})
    await button('Compare both claims locally').click()
    const {view}=await (await response).json()
    assert.equal(view.spent.calls,1)
    assert.equal(view.conditionCheck.result.length,2)
    assert(!view.notes.some((n:{text:string})=>n.text===original))
    if(live)console.log('Live local condition check',view.conditionCheck.result,view.spent)
    else await page.getByText('Can you confirm this from another source? “Delivery includes assembly.”').waitFor()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    await field('Who said this?').fill('Sia')
    assert(!await page.getByText(/Can you confirm this from another source/).count())
    await field('Who said this?').fill('Tina')
    await open('Check two claims separately')
    assert.equal(await field('First claim').inputValue(),'')
    await button('Enter it myself').click()
    assert(!await button('Compare both claims locally').count())
    await page.reload()
    await open('Remember a statement')
    assert.equal(await field('Original words').inputValue(),'')
    assert(!await page.getByText(/Delivery includes assembly/).count())
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
