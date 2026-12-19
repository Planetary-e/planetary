import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp,readFile,readdir,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium,type Page,type Locator } from 'playwright'

import { ambiguous, offers as freshOffers, requests as fresh } from '../scripts/precontact-bank.ts'
import { requests as sample, offers as skills } from '../scripts/team-bank.ts'

const click=(p:Page|Locator,name:string)=>p.getByRole('button',{name,exact:true}).click({timeout:95000})
const names=['lee','mina','noa']
const scenarios={
  ranges:{
    offers:['I test print paper stock for ink adhesion.',
      'I track print paper stock and check available quantities.',
      'I calibrate espresso grinders in coffee shops.'],
    need:'Print paper stock selection',
    answers:['Between 7 and 15 sheets inclusive.','Between 9 and 19 sheets inclusive.'],
    questions:['How many sheets can pass the ink test?','How many sheets are available?'],
    sources:['Ink log','Inventory'],
    goal:'Find the common range of eligible sheets.',
    criterion:'Give both endpoints.',expected:/\S/,port:'6290'
  },
  precontact:{
    offers:[freshOffers[2],freshOffers[3],freshOffers[9]],need:ambiguous[1][2]!,
    answers:[],questions:[],sources:[],goal:'Plan a music rehearsal.',criterion:'An instrument in tune.',
    expected:/unused/,port:'6280'
  },
  fit:{
    offers:[skills[5],skills[2],skills[0]],need:sample[9][1],
    answers:[],questions:[],sources:[],goal:'Check museum services.',criterion:'Verify each role.',
    expected:/unused/,port:'6260'
  },
  dye:{
    offers:['I test textile dye samples for resistance to sunlight.',
      'I test textile dye samples for resistance to washing.',
      'I can help with badminton racket restringing and string tension.'],
    need:'Testing textile dye samples for durability',
    answers:['The sunlight test passed for Elm and Jade only.','The wash test passed for Ash and Jade only.'],
    questions:['Which dyes passed sunlight testing?','Which dyes passed wash testing?'],
    sources:['Sunlight log','Wash log'],
    goal:'Choose the only dye passing both sunlight and wash tests.',
    criterion:'Give the name of the dye that passed both.',expected:/Jade/i,port:'6200'
  },
  paper:{
    offers:['I test print paper stock for ink adhesion.',
      'I track print paper stock and check available quantities.',
      'I calibrate espresso grinders in coffee shops.'],
    need:'Print paper stock selection',
    answers:['Only Cobalt and Maple paper passed the ink test.','Only Tulip and Maple paper are available in stock.'],
    questions:['Which two paper stocks passed the ink test? Name both.','Which two paper stocks are available? Name both.'],
    sources:['Ink log','Inventory'],
    goal:'Choose the one paper in stock that passed ink testing.',
    criterion:'Name the only paper meeting both conditions.',expected:/Maple/i,port:'6220'
  },
  festival:{
    offers:['I coordinate festival performer availability for sound checks.',
      'I coordinate festival sound check times with the technicians.',
      'I coordinate festival stage availability for sound checks.'],
    need:'Coordinating festival sound check availability',
    answers:['Performers can only attend Monday, Tuesday or Wednesday.',
      'The crew can only attend Tuesday, Wednesday or Thursday.',
      'The stage is only free Monday, Wednesday or Thursday.'],
    questions:['Which days work for the performers?','Which days work for the crew?','Which days work for the stage?'],
    sources:['Performer calendar','Crew log','Stage bookings'],
    goal:'Choose the only day the crew, performers and stage are all available.',
    criterion:'Give the one common weekday.',expected:/Wednesday/i,port:'6240'
  }
}
const recovery=process.env.PLANETARY_TEAM_CASE==='recovery'
const backup=process.env.PLANETARY_TEAM_CASE==='backup'
const availability=process.env.PLANETARY_TEAM_CASE==='availability'
const readiness=process.env.PLANETARY_TEAM_CASE==='readiness'
const profile=backup?'team-backup':'team'
const scenario=backup||availability?'festival':recovery||readiness?'precontact':process.env.PLANETARY_TEAM_CASE??'dye'
assert(Object.hasOwn(scenarios,scenario))
const {offers,need,questions,answers,sources,goal,criterion,expected,port}=scenarios[scenario as keyof typeof scenarios]
const agents=scenario==='paper'
const compare=scenario==='fit'
const assessing=scenario==='precontact'
const needs=assessing?[need,need,fresh[59][1]]:compare?[need,sample[18][1],sample[1][1]]:names.map(()=>need)

test(readiness?'private draft hold, consent reset and one uncertain search':availability?'private invitation limit, offer pause, fresh publication and expiry':assessing?'private clarification, competing offers and one explicit channel request':scenario+' · independent offers, parallel private requests, combined evidence and withdrawal',{timeout:440000},async t=>{
  const root=await mkdtemp(join(tmpdir(),'planetary-team-'))
  const demo=spawn(process.execPath,['--experimental-transform-types','scripts/team.ts',
    process.env.RESONANCE_CHECKOUT!,process.env.RESONANCE_DEPENDENCIES!],{
    env:{...process.env,PLANETARY_BACKUP:backup?'1':'0',PLANETARY_PORT:port,PLANETARY_RUNTIME:root},stdio:['ignore','pipe','pipe']})
  const done=once(demo,'close')
  t.after(async()=>{demo.kill();await done;await rm(root,{recursive:true,force:true})})
  demo.stderr.on('data',d=>{if(!String(d).includes('ExperimentalWarning'))console.error(String(d).slice(0,200))})
  await new Promise<void>((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Launcher unavailable')),32000)
    demo.stdout.on('data',d=>{if(String(d).includes('private team launcher')){clearTimeout(timer);resolve()}})
    demo.once('exit',()=>{clearTimeout(timer);reject(Error('Launcher exited'))})
  })
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  t.after(()=>browser.close())
  async function open(who:string){
    const p=await browser.newPage({viewport:{width:who==='alex'?1300:390,height:860}})
    await p.goto(pathToFileURL(join(root,profile,'planetary-team.html')).href)
    const popup=p.waitForEvent('popup')
    await p.getByRole('link',{name:new RegExp(who)}).click()
    const page=await popup
    page.setDefaultTimeout(28000)
    page.on('pageerror',err=>console.error(err.message))
    page.on('response',async r=>{if(!r.ok())console.log(who,r.status(),(await r.json().catch(()=>({}))).error)})
    return page
  }
  const [a,...people]=await Promise.all(['alex',...names].map(open))
  const deadlines=new Map<string,number>()
  if(backup)a.on('response',async r=>{
    if(r.url().endsWith('/api')&&r.ok()){
      const state=await r.json().catch(()=>null)
      if(state?.view?.work?.expires)deadlines.set(state.peer,state.view.work.expires)
    }
  })
  const lanes=names.map(n=>a.getByRole('region',{name:new RegExp(n+' workspace','i')}))
  if(readiness){
    const p=people[1],lane=lanes[1]
    await p.getByLabel('Daily invitation limit').selectOption('1')
    await click(p,'Save private limit')
    await p.getByText(/One invitation left today/).waitFor()
    let writes=0
    p.on('request',r=>{if(r.method()==='POST')writes++})
    const offer=p.getByLabel('What could you contribute?')
    const approval=p.getByLabel(/Publish a capability fingerprint/)
    const model=p.getByLabel(/Allow the recipient/)
    await offer.fill('OUTDATED_PRIVATE')
    await approval.check()
    await model.check()
    await click(p,'Hold draft privately')
    await p.getByText(/Draft held in this tab/).waitFor()
    assert.equal(await p.getByRole('button',{name:'Publish availability'}).count(),0)
    await offer.fill(offers[1])
    await click(p,'Review draft again')
    assert.equal(await offer.inputValue(),offers[1])
    assert(!await approval.isChecked()&&!await model.isChecked())
    assert.equal(writes,0)
    await approval.check()
    await click(p,'Publish availability')
    await p.getByText('Matching',{exact:true}).waitFor()
    await a.getByLabel('Private team objective').fill('PRIVATE_LINEN')
    await a.getByLabel('Success criterion').fill(criterion)
    await a.getByLabel('Discovery wording for Mina').fill(need)
    await click(a,'Search selected routes')
    await lane.getByText(/What specific result do you need/).waitFor({timeout:60000})
    assert.equal(await p.getByRole('button',{name:'Allow private channel'}).count(),0)
    const expires=await lane.getByText(/^Expires /).innerText()
    await click(lane,'Withdraw this search')
    await lane.getByLabel(/Discovery wording for/).waitFor()
    assert.equal(await lane.getByText(/^Expires /).innerText(),expires)
    assert.equal(await lane.getByText(/What specific result do you need/).count(),0)
    assert(!/OUTDATED_PRIVATE/.test(await a.locator('body').innerText()))
    assert(!/PRIVATE_LINEN/.test(await p.locator('body').innerText()))
    return
  }
  if(availability){
    const p=people[0],lane=lanes[0]
    const expiration:number[]=[]
    p.on('response',async r=>{
      if(r.url().endsWith('/api')&&r.ok()){
        const s=await r.json().catch(()=>null)
        if(s?.view?.work?.expires)expiration.push(s.view.work.expires)
      }
    })
    await p.getByLabel('Daily invitation limit').selectOption('1')
    await click(p,'Save private limit')
    await p.getByText('Invitations today · 0 of 1').waitFor()
    await p.getByLabel('What could you contribute?').fill(offers[0])
    await p.getByLabel(/Publish a capability fingerprint/).check()
    await click(p,'Publish availability')
    await click(p,'Pause availability')
    const reopen='Publish again until original expiry'
    await p.getByRole('button',{name:reopen}).waitFor()
    await p.reload()
    await p.getByRole('button',{name:reopen}).waitFor()
    await a.getByLabel('Private team objective').fill('PRIVATE_LINEN')
    await a.getByLabel('Success criterion').fill(criterion)
    await a.getByLabel('Discovery wording for Lee').fill(need)
    await click(a,'Search selected routes')
    await lane.getByText('Waiting for a relevant offer.').waitFor()
    assert.equal(await lane.getByText(/Invitations today/).count(),0)
    assert.equal(await lane.getByRole('button',{name:'Request private channel'}).count(),0)
    await click(p,reopen)
    await click(lane,'Request private channel')
    await p.getByText('Invitations today · 1 of 1').waitFor({timeout:85000})
    assert.equal(await p.getByText('Pause availability').count(),0)
    assert(expiration.length>=3&&new Set(expiration).size===1)
    await click(p,'Pass silently')
    await click(p,'Clear workspace')
    await p.reload()
    await p.getByText('Daily limit reached',{exact:true}).waitFor()
    assert.equal(await p.getByRole('button',{name:'Publish availability'}).count(),0)
    // Send an otherwise valid publication through the local form to check
    // the server enforces the limit independently of hidden UI controls.
    await p.route('**/api',route=>{
      if(route.request().method()!=='POST')return route.continue()
      const payload=route.request().postDataJSON()
      payload.command={action:'offerSkill',text:offers[0],model:false,approved:true}
      return route.continue({postData:JSON.stringify(payload)})
    })
    const denied=p.waitForResponse(r=>r.url().endsWith('/api')&&r.request().method()==='POST')
    await click(p,'Save private limit')
    assert.equal((await (await denied).json()).error,'Your invitation limit has been reached.')
    await p.unroute('**/api')
    await p.getByLabel('Daily invitation limit').selectOption('2')
    await click(p,'Save private limit')
    await p.getByText('Invitations today · 1 of 2').waitFor()
    assert.equal(await p.getByLabel('What could you contribute?').inputValue(),'')
    assert(!(await p.locator('body').innerText()).includes('PRIVATE_LINEN'))
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    return
  }
  if(scenario==='ranges'){
    const sam=await open('sam')
    const workspace=a.getByLabel('Private workspace',{exact:true})
    await workspace.selectOption('noa')
    await click(a,'Your private agent')
    await a.getByLabel('What matters to you?').fill('ALPHA_NOTE')
    await click(a,'Review as knowledge')
    await click(a,'Remember this')
    await a.getByText('Remembered in this workspace.').waitFor()
    await click(a,'Close private agent')
    await workspace.selectOption('mina')
    await click(a,'Your private agent')
    await a.getByText('What I remember · 0').waitFor()
    assert(!(await a.getByRole('dialog').innerText()).includes('ALPHA_NOTE'))
    await a.getByLabel('What matters to you?').fill('Review the final cut. ALPHA_GOAL')
    await click(a,'Copy this message to my private objective')
    assert.equal(await a.getByLabel('Private team objective').inputValue(),'Review the final cut. ALPHA_GOAL')
    await a.getByLabel('Success criterion').fill('A listener can understand the ending.')
    await click(a,'Save privately in Mina workspace')
    await a.getByLabel('Your email to Sam').fill('Is the final line clear?')
    await click(a,'Invite Sam to connect')
    await sam.getByRole('button',{name:'Accept mailbox connection'}).waitFor()
    assert(!/ALPHA_|Is the final line clear/.test(await sam.locator('body').innerText()))
    await click(sam,'Accept mailbox connection')
    await click(a,'Check consent')
    await click(a,'Send reviewed email')
    await sam.getByLabel('Reply',{exact:true}).fill('The last line is clear. ALPHA_MAIL')
    await click(sam,'Send reply')
    await click(a,'Check for replies')
    await a.getByText(/ALPHA_MAIL/).waitFor()
    await click(a,'Close email thread')
    await click(a,'Back to team')
    await click(lanes[1],'Clear workspace')
    await a.getByLabel('Private team objective').waitFor()
    assert(!/ALPHA_MAIL/.test(await a.locator('body').innerText()))
    for(const p of people)assert(!/ALPHA_/.test(await p.locator('body').innerText()))
    console.log('Private handoff, scoped notes and test mail complete')
  }
  for(const [i,p] of people.entries()){
    if(agents&&i<2){
      await click(p,'Your private agent')
      await p.getByLabel('What matters to you?').fill(answers[i])
      await click(p,'Review as knowledge')
      await click(p,'Remember this')
      await p.getByText('Remembered in this workspace.').waitFor()
      await click(p,'Close private agent')
    }
    await p.getByLabel('What could you contribute?').fill(offers[i])
    if(compare&&i<2)await p.getByLabel(/Allow the recipient/).check()
    await p.getByLabel(/Publish a capability fingerprint/).check()
    await click(p,'Publish availability')
    await p.getByText('Matching',{exact:true}).waitFor()
  }
  await a.getByLabel('Private team objective').fill(goal+' PRIVATE_LINEN')
  await a.getByLabel('Success criterion').fill(criterion)
  if(assessing&&!recovery){
    const checked:string[]=[]
    a.on('request',req=>{if(req.method()==='POST')checked.push(req.postData()!)})
    const field=a.getByLabel('Discovery wording for Lee')
    await field.fill(ambiguous[1][1])
    await click(a,'Check wording privately')
    await a.getByText('What specific result would you like someone to help you achieve?').waitFor({timeout:90000})
    assert.equal(await field.inputValue(),ambiguous[1][1])
    await click(a,'Search selected routes')
    assert.deepEqual(checked.map(v=>JSON.parse(v)),[{action:'checkWording',approved:true,wording:ambiguous[1][1]}])
    assert.equal(await field.evaluate((el:HTMLInputElement)=>el.validity.valid),false)
  }
  for(const [i,name] of names.entries())await a.getByLabel(new RegExp('Discovery wording for '+name,'i')).fill(needs[i])
  await click(a,'Search selected routes')
  console.log('discovering')
  if(assessing){
    await lanes[0].getByText(/Worth reviewing first/).waitFor({timeout:85000})
    await lanes[1].getByText(/Another match currently ranks higher/).waitFor({timeout:85000})
    await lanes[2].getByText(/Hold off for now/).waitFor({timeout:85000})
    if(recovery){
      const lane=lanes[2]
      await a.getByText(/No clear match yet on Noa/).waitFor()
      const expires=await lane.getByText(/^Expires /).innerText()
      await click(lane,'Withdraw this search')
      const field=lane.getByLabel(/Discovery wording for/)
      await field.waitFor()
      assert.equal(await field.inputValue(),'')
      assert.equal(await lane.getByText(/^Expires /).innerText(),expires)
      assert.equal(await lane.getByRole('button',{name:'Request channel for weak match'}).count(),0)
      assert((await a.locator('body').innerText()).includes('PRIVATE_LINEN'))
      await lanes[0].getByText(/Worth reviewing first/).waitFor()
      await field.fill(fresh.find(([i])=>i===9)![1])
      await click(lane,'Search this route')
      await lane.getByText(/Worth reviewing first/).waitFor({timeout:85000})
      assert.equal(await a.getByText(/No clear match yet/).count(),0)
      assert.equal(await lane.getByText(/^Expires /).innerText(),expires)
    }
    for(const p of people)assert.equal(await p.getByRole('button',{name:'Allow private channel'}).count(),0)
    await click(lanes[0],'Request private channel')
    await click(people[0],'Allow private channel')
    await click(lanes[0],'Verify and read offer')
    await lanes[0].getByText(offers[0],{exact:true}).waitFor({timeout:85000})
    assert.equal(await a.getByText(offers[1],{exact:true}).count(),0)
    await click(lanes[0],'Invite to collaborate')
    await click(people[0],'Decline connection')
    await lanes[0].getByText('Declined.',{exact:true}).waitFor({timeout:85000})
    if(recovery){
      await a.getByText(/A contributor declined/).waitFor()
      assert.equal(await lanes[0].getByRole('button',{name:'Withdraw this search'}).count(),0)
      assert.equal(await lanes[1].getByText(/Another match currently ranks higher/).count(),0)
      await lanes[1].getByText(/A similar request was declined/).waitFor({timeout:5000})
      assert.equal(await lanes[2].getByText(/A similar request was declined/).count(),0)
    }
    assert.equal(await lanes[0].getByLabel(/Question for/).count(),0)
    assert.equal(await people[0].getByLabel('Exact answer for Alex').count(),0)
    for(const p of people.slice(1))assert.equal(await p.getByRole('button',{name:'Allow private channel'}).count(),0)
    for(const p of people){
      const body=await p.locator('body').innerText()
      for(const value of [...needs,ambiguous[1][1],'PRIVATE_LINEN'])assert(!body.includes(value))
    }
    await a.setViewportSize({width:390,height:844})
    assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }else if(compare){
    const first=lanes[0]
    await first.getByText('Weak match withheld',{exact:true}).click({timeout:80000})
    assert.equal(await first.getByRole('button',{name:'Request private channel',exact:true}).count(),0)
    assert.equal(await people[0].getByRole('button',{name:'Allow private channel'}).count(),0)
    await click(first,'Request channel for weak match')
    for(const lane of lanes.slice(1))await click(lane,'Request private channel')
    await Promise.all(people.map(p=>click(p,'Allow private channel')))
    for(const lane of lanes)await click(lane,'Verify and read offer')
    for(const [i,lane] of lanes.entries()){
      await lane.getByText(offers[i],{exact:true}).waitFor({timeout:80000})
      if(i===2){
        await lane.getByText(/Manual review only/).waitFor()
        assert.equal(await lane.getByText('Check fit with Gemma').count(),0)
        continue
      }
      const input=lane.getByLabel('Need to compare privately')
      assert.equal(await input.inputValue(),needs[i])
      // Start immediately. Capacity for the two live consent checks may
      // change during inference. The server must wait within the grant.
      const reply=a.waitForResponse(r=>r.url().endsWith('/api/team'),{timeout:165000})
      await click(lane,'Check fit with Gemma')
      const response=await reply
      assert(response.ok())
      const verdict=lane.getByText(i===0?'Likely fit':'Different work',{exact:true})
      await verdict.waitFor()
      console.log('verified assessment',i)
      if(i===0){
        await input.fill('Changed locally')
        assert.equal(await verdict.count(),0)
      }else{
        const recheck=a.waitForResponse(r=>r.url().endsWith('/api/team'),{timeout:165000})
        await click(lane,'Recheck with medium thinking')
        assert((await recheck).ok())
        await lane.getByText(/Second opinion/).waitFor()
      }
      assert.equal(await lane.getByText('Invite to collaborate').count(),1)
    }
    for(const p of people){
      const body=await p.locator('body').innerText()
      for(const value of [...needs,'PRIVATE_LINEN','Changed locally'])assert(!body.includes(value))
    }
    await click(people[1],'Close collaboration')
    await lanes[1].getByText(/Closed ·/).waitFor({timeout:85000})
    assert.equal(await lanes[1].getByText('Different work',{exact:true}).count(),0)
    assert.equal(await lanes[1].getByText(/Second opinion/).count(),0)
  }else{
    const pair=people.slice(0,answers.length)
    // Each requester gesture completes before the next uses the same pointer.
    // The channels, participant decisions and relay deliveries proceed in parallel.
    const relevant=lanes.slice(0,answers.length)
    for(const lane of relevant)await click(lane,'Request private channel')
    await Promise.all(pair.map(p=>click(p,'Allow private channel')))
    for(const lane of relevant)await click(lane,'Verify and read offer')
    for(const [i,lane] of relevant.entries()){
      await lane.getByText(offers[i],{exact:true}).waitFor({timeout:85000})
      if(scenario==='ranges'&&i===1){
        const opt=lane.getByLabel(/Ask to keep private/)
        assert(!await opt.isChecked())
        await opt.check()
      }
      await click(lane,'Invite to collaborate')
    }
    if(scenario==='ranges')await pair[1].getByLabel(/Allow each of us/).check({timeout:85000})
    if(backup){
      await click(pair.pop()!,'Decline connection')
      await relevant.pop()!.getByText('Declined.',{exact:true}).waitFor({timeout:85000})
      assert.equal(await a.getByText('Prepare backup privately').count(),0)
    }
    await Promise.all(pair.map(p=>click(p,'Accept connection')))
    for(const [i,lane] of relevant.entries()){
      if(scenario==='ranges'&&i===1){
        await lane.getByLabel(/Question for/).waitFor({timeout:85000})
        await lane.getByText('Private source history').click()
        await lane.getByLabel('Topic',{exact:true}).fill('PRIVATE_STOCK')
        await click(lane,'Check previous availability')
        await lane.getByText(/No recent observations/).waitFor()
      }
      await lane.getByLabel(/Question for/).fill(questions[i])
      if(agents)await lane.getByLabel(/Allow their local/).check()
      await click(lane,'Queue question')
    }
    await Promise.all(pair.map(async(p,i)=>{
      await p.getByLabel('Exact answer for Alex').waitFor({timeout:85000})
      console.log('question received',i)
    }))
    if(answers.length===2)assert.equal(await lanes[2].getByRole('button',{name:'Request private channel'}).count(),0)
    if(answers.length===2)assert.equal(await people[2].getByRole('button',{name:'Allow private channel'}).count(),0)
    if(agents)for(const [i,p] of pair.entries()){
      await click(p,'Review private inputs')
      await p.getByLabel(answers[i],{exact:true}).check()
      await p.getByText('Peer verified',{exact:true}).waitFor({timeout:85000})
      await click(p,'Suggest an answer')
      await click(p,'Copy proposal into draft')
      const proposed=await p.getByLabel('Exact answer for Alex').inputValue()
      assert.match(proposed,/Maple/i)
      assert.match(proposed,i===0?/Cobalt/i:/Tulip/i)
    }
    await Promise.all(pair.map(async(p,i)=>{
      if(!agents)await p.getByLabel('Exact answer for Alex').fill(answers[i])
      await p.getByLabel('Supporting evidence or limitation').fill(sources[i])
      await p.getByLabel(/Allow Alex’s local/).check()
      const grant=p.getByLabel(/Also allow Alex/)
      assert(!await grant.isChecked())
      await grant.check()
      await click(p,'Queue contribution')
      const check=lanes[i].getByLabel(/Include .* in private synthesis/)
      await check.waitFor({timeout:100000})
      assert(!await check.isChecked())

      console.log('reply received',i)
    }))
    if(backup){
      const lane=a.getByRole('region',{name:'Ravi workspace'})
      const replacement=await open('ravi')
      const wording='Coordinate festival stage availability for sound checks.'
      await replacement.getByLabel('What could you contribute?').fill(offers[2])
      await replacement.getByLabel(/Publish a capability fingerprint/).check()
      await click(replacement,'Publish availability')
      const approval=lane.getByLabel(/I approve looking/)
      await approval.waitFor({timeout:85000})
      assert(!await approval.isChecked())
      await click(lane,'Prepare backup privately')
      assert.equal(await lane.getByLabel(/Discovery wording/).count(),0)
      await approval.check()
      await click(lane,'Prepare backup privately')
      const field=lane.getByLabel(/Discovery wording/)
      await field.waitFor()
      assert.equal(await field.inputValue(),'')
      assert.equal(deadlines.get('ravi'),Math.min(...names.map(n=>deadlines.get(n)!)))
      await field.fill(wording)
      await click(lane,'Search this route')
      await lane.getByRole('button',{name:'Request private channel'}).waitFor({timeout:85000})
      assert.equal(await replacement.getByRole('button',{name:'Allow private channel'}).count(),0)
      await click(lane,'Request private channel')
      await click(replacement,'Allow private channel')
      await click(lane,'Verify and read offer')
      await click(lane,'Invite to collaborate')
      await click(replacement,'Accept connection')
      const question=lane.getByLabel(/Question for/)
      await question.waitFor({timeout:85000})
      assert.equal(await question.inputValue(),'')
      await question.fill(questions[2])
      await click(lane,'Queue question')
      await replacement.getByLabel('Exact answer for Alex').fill(answers[2],{timeout:85000})
      await replacement.getByLabel('Supporting evidence or limitation').fill(sources[2])
      await replacement.getByLabel(/Allow Alex’s local/).check()
      await replacement.getByLabel(/Also allow Alex/).check()
      await click(replacement,'Queue contribution')
      await lane.getByLabel(/Include .* in private synthesis/).waitFor({timeout:85000})
      const body=await replacement.locator('body').innerText()
      for(const value of [...answers.slice(0,2),...questions.slice(0,2),'PRIVATE_LINEN',wording])assert(!body.includes(value))
      assert(!(await people[2].locator('body').innerText()).includes(questions[2]))
      lanes[2]=lane
      console.log('Replacement verified with the original deadline and fresh consent')
    }
    // The requester has a single pointer, even when both replies arrive together.
    for(const lane of lanes.slice(0,answers.length))await lane.getByLabel(/Include .* in private synthesis/).check()
    for(const [i,p] of people.entries()){
      const text=await p.locator('body').innerText()
      assert(!text.includes('PRIVATE_LINEN'))
      for(const j of answers.keys())if(i!==j)assert(!text.includes(answers[j])&&!text.includes(questions[j]))
    }
    await a.getByText('Waiting for relay quota',{exact:true}).first().waitFor({state:'hidden',timeout:85000})
    const reply=a.waitForResponse(r=>r.url().endsWith('/api/team'),{timeout:165000})
    await click(a,'Combine selected replies with Gemma')
    const r=await reply
    assert(r.ok())
    const {answer}=await r.json()
    assert.match(answer.proposal,expected)
    await a.getByText('Private team draft').waitFor()
    await a.getByText('Assess the whole objective').click()
    await a.getByLabel(/Was your goal achieved/).selectOption('Needs more work')
    await a.getByLabel(/Who contributed to the result/).selectOption('Only people I already knew')
    await click(a,'Confirm in this view')
    await a.getByText('Needs more work · Only people I already knew').waitFor()
    if(scenario==='ranges')await a.getByText(/Common range from 9 to 15 sheets/).waitFor()
    await a.setViewportSize({width:390,height:844})
    assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await click(pair[0],'Revoke contribution')
    await lanes[0].getByText(/Closed ·/).waitFor({timeout:85000})
    assert.equal(await a.getByText('Private team draft').count(),0)
    assert.equal(await a.getByText('Needs more work · Only people I already knew').count(),0)
    assert.equal(await lanes[1].getByLabel(/Include .* in private synthesis/).count(),1)
    assert.equal(await a.getByRole('button',{name:'Combine selected replies with Gemma'}).isDisabled(),answers.length===2)
    if(scenario==='ranges'){
      assert.equal(await a.getByText('Check the stated ranges').count(),0)
      const lane=lanes[1]
      await click(lane,'Review with my agent')
      await a.getByLabel('Exact follow-up for Mina').waitFor()
      assert.equal(await a.getByLabel('Exact follow-up for Lee').count(),0)
      assert(!(await a.locator('body').innerText()).includes(answers[0]))
      await click(a,'Review private inputs')
      await a.getByText(/Choose private inputs/).waitFor()
      await click(a,'Back to team')
      await lane.getByText('Review this contribution').click()
      await lane.getByLabel('Assessment').fill('Stock verified')
      await lane.locator('select[name=decision]').selectOption('accept')
      await click(lane,'Record private decision')
      await lane.getByText(/Reviewed · accepted/).waitFor()
      await lane.getByText('Private source history').click()
      await lane.getByLabel('Topic',{exact:true}).fill('PRIVATE_STOCK')
      await lane.getByLabel(/Did they have/).selectOption('yes')
      await click(lane,'Save this observation for 24 hours')
      await lane.getByText(/Saved privately/).waitFor()
      await click(lane,'Manage saved observations')
      await click(lane,'Forget observation')
      await lane.getByText('No saved observations.').waitFor()
      assert(!(await pair[1].locator('body').innerText()).includes('PRIVATE_STOCK'))
    }
  }
  demo.kill()
  await done
  for(const name of backup?[...names,'ravi']:names)for(const e of await readdir(join(root,profile,name,'relay'),{recursive:true,withFileTypes:true})){
    if(e.isFile()){
      const data=await readFile(join(e.parentPath,e.name))
      for(const value of [...offers,...needs,...answers,...questions,fresh.find(([i])=>i===9)![1],ambiguous[1][1],'PRIVATE_LINEN','PRIVATE_STOCK','ALPHA_'])assert(!data.includes(value))
    }
  }
})
