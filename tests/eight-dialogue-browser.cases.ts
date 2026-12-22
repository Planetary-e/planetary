import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {fileURLToPath} from 'node:url'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,readFileSync,realpathSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium,type Page } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import { localOptions,type Options } from '../scripts/owner-connections.ts'
import { goal,criterion,question,partial,response,offer,blocked,feasible } from './eight-dialogue-fixture.ts'

const press=(p:Page,name:string)=>p.getByRole('button',{name,exact:true}).click()
const seen=(p:Page,text:string)=>p.getByText(text,{exact:true}).first().waitFor()
const expand=(p:Page,text:string)=>p.locator('summary').filter({hasText:text}).first().click()
const live=!!(process.env.RESONANCE_CHECKOUT||process.env.RESONANCE_DEPENDENCIES)

const mac=process.env.PLANETARY_TEST_MAC==='1'
test('Marine pilot · test SMTP, one counterproposal and withdrawal · '+(live?'Resonance':'channel double')+(mac?' · Mac layout':''),
  {timeout:160000},async()=>{
  const options:Options=live?localOptions():{
    connect:run=>run({until:Date.now()+600000,close(){},async send(_,packet){return structuredClone(packet)}})
  }
  assert(options.connect,'Supply both local Resonance paths or neither')
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const previous=process.env.PLANETARY_RUNTIME
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-dialogue-')))
  const second=realpathSync(mkdtempSync(join(tmpdir(),'planetary-technician-')))
  process.env.PLANETARY_RUNTIME=root
  let app:Awaited<ReturnType<typeof firstOwner>>|undefined
  try{
    app=await firstOwner(undefined,true,{},undefined,options,undefined,{})
    const {origin,hash}=new URL(app.url)
    const headers={authorization:'Bearer '+hash.slice(1),origin,'content-type':'application/json'}
    const read=async(route='objectives')=>(await fetch(origin+'/api/'+route,{headers})).json()
    const initial=await read()
    const selection={draft:'rules',dependency:'rules',memory:'rules'}
    const setup=await fetch(origin+'/api/assist',{headers,method:'POST',body:JSON.stringify({
      revision:initial.revision,expires:initial.view.expires??null,command:{kind:'assist',request:{op:'manual'}}})})
    assert.equal(setup.status,200)
    const owner=await browser.newPage({viewport:mac?{width:1120,height:800}:{width:375,height:812}})
    if(mac)await owner.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    const peer=await browser.newPage({viewport:{width:375,height:812}})
    const errors:string[]=[]
    for(const page of [owner,peer]){
      page.setDefaultTimeout(12000)
      page.on('pageerror',e=>errors.push(e.name))
    }
    await owner.goto(app.url)
    if(mac){
      await owner.getByLabel('Start a new project').fill(goal)
      await press(owner,'Start project')
      await owner.getByLabel('Project message').fill(criterion)
      await press(owner,'Continue')
      await press(owner,'Use as target')
      await press(owner,'Ask a guest')
    }else{
      await owner.getByLabel('What would you like to accomplish?').fill(goal)
      await owner.getByLabel('How will you know it worked?').fill(criterion)
      await press(owner,'Start objective')
      await expand(owner,'Ask a guest by test email')
    }
    await owner.getByLabel('Question for Mira').fill('Can you discuss a public pilot this week?')
    if(mac)await press(owner,'Review email')
    await press(owner,'Send this test email')
    await seen(owner,'Mira’s reply')
    const guest=await owner.locator('section').filter({has:owner.getByRole('heading',{name:'Mira’s reply'})})
      .last().locator('blockquote').innerText()
    assert.deepEqual(feasible(blocked,guest),[])
    if(mac){
      await press(owner,'Dismiss reply')
      await press(owner,'Project people')
    }
    await expand(owner,'Connect to this project')
    await expand(owner,'Ask a contributor on Resonance')
    await press(owner,'Prepare contributor view')
    await seen(owner,'Contributor session')
    const url=readFileSync(join(root,'contributor.html'),'utf8').match(/href="([^"]+)"/)![1]
    await peer.goto(url)
    const active=await read()
    const body=JSON.stringify({revision:active.revision,expires:active.view.expires??null,
      command:{kind:'assist',request:{op:'configure',prefs:{priority:'quality',share:'each',categories:[],euros:1}}}})
    // Neither the contributor token nor the owner's active session opens an inference path.
    for(const authorization of ['Bearer '+new URL(url).hash.slice(1),headers.authorization]){
      const denied=await fetch(origin+'/api/assist',{headers:{...headers,authorization},method:'POST',body})
      assert.equal(denied.status,403)
    }
    assert.deepEqual((await read()).eight.config,active.eight.config)
    await Promise.all([owner,peer].map(p=>press(p,'Allow this connection')))
    await owner.getByLabel('Question to share').fill(question)
    await owner.getByLabel('Allow one clarification before the answer').check()
    await press(owner,'Send this question')
    await seen(peer,question)
    await peer.getByLabel('Ask for one clarification first').check()
    await peer.getByLabel('Partial answer, question or counterproposal').fill(partial)
    await press(peer,'Send clarification request')
    await seen(owner,partial)
    assert.equal(await owner.getByRole('button',{name:'Review contribution'}).count(),0)
    await owner.getByLabel('Your clarification').fill(response)
    await press(owner,'Send clarification')
    await seen(peer,response)
    assert.doesNotMatch(await peer.locator('body').innerText(),/Mira|Friday|tidal archive/)
    assert.equal(await peer.getByLabel('Ask for one clarification first').count(),0)
    const clarified=await peer.getByText(response,{exact:true}).innerText()
    assert.equal(clarified,response)
    // The test driver simulates the technician's decision to draft. No other
    // participant's message or launcher is supplied to that owner's node.
    const {stdout}=await promisify(execFile)(process.execPath,[fileURLToPath(new URL('./eight-technician.ts',import.meta.url))],{
      env:{PLANETARY_RUNTIME:second,HOME:second},timeout:15000})
    assert.equal(stdout,offer)
    await peer.getByLabel('Your answer',{exact:true}).fill(stdout)
    await press(peer,'Share this answer')
    // Normal relay quotas can require a new proof after the third frame.
    await owner.getByRole('button',{name:'Review contribution'}).click({timeout:80000})
    await seen(owner,'Temporary assessment')
    const exchange=await read('contribution')
    assert.equal(exchange.phase,'reviewed')
    assert.deepEqual(feasible(exchange.answer,''),[])
    assert.deepEqual(feasible(exchange.answer,guest),['Friday 15 minutes'])
    const review=await read()
    assert.deepEqual(review.view.resources,selection)
    assert.deepEqual(review.eight.config.log,[])
    assert.deepEqual(review.eight.config.routes,{})
    for(const page of [owner,peer])assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await press(peer,'Withdraw from exchange')
    await seen(owner,'Exchange closed. Shared details removed.')
    assert.equal((await read('contribution')).answer,undefined)
    const saved=JSON.stringify(await read())
    for(const text of [question,partial,response,offer,guest])assert(!saved.includes(text))
    assert.deepEqual(errors,[])
  }finally{
    await app?.close()
    await browser.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
    rmSync(second,{recursive:true,force:true})
  }
})
