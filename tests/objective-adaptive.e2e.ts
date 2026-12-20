import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium,type Page } from 'playwright'
import { localChannel,rehearsal } from '../scripts/objective-pair.ts'
import type { ObjectiveView } from '../src/objective/contract.ts'
import { firstOwner } from '../scripts/first-owner.ts'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

const live=process.env.PLANETARY_OBJECTIVE_LIVE==='1'
const deps=process.env.PLANETARY_PAIR_DEPS
const press=(p:Page,name:string)=>p.getByRole('button',{name,exact:true}).click()
const visible=(p:Page,name:string)=>p.getByText(name,{exact:true}).waitFor()
const privateGoal='Build a European open-source research consortium for a decentralized network'
const privateCriterion='An independent pilot and a funded plan for project AZ349'

function controls(page:Page){
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const field=(name:string)=>page.getByLabel(name,{exact:true})
  const act=async(name:string|number)=>{
    const wait=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST',{timeout:125000})
    await (typeof name==='number'?page.locator('.ob-task input').nth(name).click():button(name).click())
    const response=await wait
    assert.equal(response.status(),200)
    await page.locator('fieldset.interaction:enabled').waitFor()
    return (await response.json()).view as ObjectiveView
  }
  async function start(goal:string,criterion:string){
    if(await button('New objective').count())await button('New objective').click()
    await field('What would you like to accomplish?').fill(goal)
    await field('How will you know it worked?').fill(criterion)
    return act('Start objective')
  }
  async function finish(v:ObjectiveView,success=true){
    if(success)for(const [i,t] of v.current!.tasks.entries())if(!t.done)v=await act(i)
    await field('What happened?').fill(success?'Reviewed the supplied evidence.':'The new evidence contradicts the plan.')
    return act(success?'Record success':'Record setback')
  }
  return {act,field,start,finish}
}

test('Objective adaptation · learn from the owner, confirm on a later project, restart, transfer and retire on mobile',{timeout:55000},async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-adapt-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await firstOwner(undefined,true)
  try{
    const page=await browser.newPage({viewport:{width:375,height:815}})
    page.setDefaultTimeout(7500)
    const {act,field,start,finish}=controls(page)
    await page.goto(app.url)
    const toggle=()=>page.getByText('Learn a verification step',{exact:true}).click()
    await toggle()
    await act('Learn from checks I add')
    for(const [goal,criterion] of [
      ['Audit my travel claims','the travel expense total'],
      ['Draft a family history','the birth dates'],
      ['Calculate the greenhouse yield','the harvest weight']
    ]){
      await start(goal,criterion)
      await field('New task').fill('Verify '+criterion+' with a second source.')
      await finish(await act('Add task'))
    }
    const approved=await act('Approve verification step')
    assert(approved.procedure?.candidate?.active)
    await app.close()
    app=await firstOwner(undefined,true)
    await page.goto(app.url)
    await visible(page,'New objective')
    const joint=await start('Recruit a volunteer for a beach survey','a signed agreement')
    assert.equal(joint.current?.dependency.need,'outside')
    assert(!joint.current?.suggestedTask)
    const novel=await start('Review the cost of a new rehearsal studio','the rental estimate')
    assert.equal(novel.current?.suggestedTask,'Verify the rental estimate with a second source.')
    assert(!novel.current?.report.includes('harvest weight'))
    const added=await act('Add this check')
    assert(added.current?.report.includes(novel.current.suggestedTask))
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.equal((await finish(added)).procedure?.candidate?.accepted,1)
    const next=await start('Audit my studio receipts','the invoice total')
    assert(next.current?.suggestedTask)
    const failed=await finish(next,false)
    assert.equal(failed.procedure?.lastFailure?.active,true)
    await toggle()
    assert(!(await act('Forget verification learning')).procedure)
  }finally{
    await browser.close()
    await app.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Objective adaptation · new contribution revises a private task after a refusal and an email offer',{timeout:215000},async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await rehearsal(deps?localChannel('../resonance',deps):run=>run({
    until:Date.now()+600000,close(){},async send(_,data){return structuredClone(data)}
  }))
  try{
    const options={viewport:{width:375,height:815}}
    const a=await browser.newPage(options),b=await browser.newPage(options)
    a.setDefaultTimeout(12000)
    b.setDefaultTimeout(12000)
    await Promise.all([a.goto(app.owner.url),b.goto(app.peer.url)])
    const {start,act}=controls(a)
    await start(privateGoal,privateCriterion)
    if(live){
      await a.getByText('Check with local AI',{exact:true}).click()
      const reviewed=(await act('Check who is needed')).current!.dependency
      assert.equal(reviewed.need,'outside')
      const {input,output,ms}=reviewed.assessment!
      console.log('Offline dependency check',{input,output,ms})
    }
    const changed=await act('Simulate asking Alva')
    assert(changed.current?.plan.strategy.includes('Ivo'))
    await act('Simulate asking Ivo')
    const host=await act('Simulate asking Bea')
    assert(host.current?.report.includes('third test site'))
    await Promise.all([press(a,'Allow this connection'),press(b,'Allow this connection')])
    const question='Can the committee review the public test plan before Friday?'
    await a.getByLabel('Question to share').fill(question)
    await a.getByLabel('Which step could this change?',{exact:false}).selectOption('0')
    await press(a,'Send this question')
    await visible(b,question)
    const text=await b.locator('body').innerText()
    assert(!text.includes('AZ349')&&!text.includes('Ivo')&&!text.includes(host.current!.tasks[0].text))
    await b.getByLabel('Your answer',{exact:true}).fill('The review panel only meets next month.')
    await b.getByLabel('What does your answer add?').selectOption('obstacle')
    await press(b,'Share this answer')
    await press(a,'Review contribution')
    await visible(a,'Temporary assessment')
    const decision=await a.locator('.ob-pair .ob-tint').innerText()
    assert(decision.includes('prepare a fallback')&&decision.includes(host.current!.tasks[0].text))
    for(const p of [a,b])assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await press(b,'Withdraw from exchange')
    await visible(a,'Exchange closed. Shared details removed.')
    assert(!(await a.locator('body').innerText()).includes('review panel only'))
    await visible(a,'Withdraw Bea')
  }finally{await browser.close();await app.close()}
})

test('Objective adaptation · one private example from owner evidence, no second person or provider required',{timeout:150000},async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-example-'))
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner(undefined,true,live?{}:{reason:async(request,_signal,_start,kind)=>{
    assert.equal(kind,'example')
    return {draft:{mode:'proceed',criterion:request.criterion,strategy:'Take the Otter to Lime Island, then the Finch to Orchard Wharf.',
      tasks:['Check the transfer against the map.'],question:'',gap:''},calls:1,input:30,output:21,ms:25}
  }})
  try{
    const page=await browser.newPage({viewport:{width:375,height:815}})
    page.setDefaultTimeout(7500)
    await page.goto(app.url)
    const {act,start,field}=controls(page)
    await page.getByText('Private memory',{exact:true}).click()
    const note='Ferry guide. The Otter sails from Market Pier to Lime Island. The Finch sails from Lime Island to Orchard Wharf.'
    await field('New private note').fill(note)
    await act('Save note')
    const plan=await start('Make a pocket ferry guide. Write the actual card text.',
      'Give first-time passengers the boat names and transfer stop from Market Pier to Orchard Wharf.')
    assert(plan.current?.context.includes(note))
    await page.getByText('Review local AI input',{exact:true}).click()
    const result=(await act('Draft an example')).current!
    assert(result.example&&result.usage?.calls===1)
    if(live)console.log('Offline example',result.usage,result.plan.strategy)
    assert.match(result.plan.strategy,/Otter.*Lime Island.*Finch/i)
    assert(!result.grounding?.blocked&&!result.replies.length)
    assert(result.report.includes(result.plan.strategy))
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    page.once('dialog',d=>d.accept())
    assert(!(await act('Restore local outline')).current?.example)
  }finally{
    await browser.close()
    await app.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
