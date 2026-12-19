import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'
import { rehearse } from '../scripts/workshop-learning.ts'
import { manual, reply } from './workshop-mail.ts'
import { inferenceAction } from '../src/workspace.ts'
import { resultRequest } from '../src/result-mail.ts'

const profile=['reference','candidate'].includes(process.env.PLANETARY_LATENCY??'')
let commands:number[][]=[]
async function relayMetrics(url:string){
  const [origin,token]=url.split('/#')
  const response=await fetch(origin+'/api',{headers:{authorization:'Bearer '+token,origin}})
  const {metrics}=(await response.json()).channel
  assert(metrics)
  for(const [offsets,limit] of [[metrics.sendOffsets,5],[metrics.readOffsets,15]] as const){
    // Offsets are measured immediately after the reservation and rounded.
    for(let i=limit;i<offsets.length;i++)assert(offsets[i]-offsets[i-limit]>=60_000)
  }
  return metrics
}
const button=(p:Page,name:string)=>p.getByRole('button',{name,exact:true})
async function submit(p:Page,name:string) {
  const start=Date.now(),b=button(p,name)
  await b.waitFor()
  const visible=Date.now()
  const posted=p.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api'),{timeout:105000})
  await b.click()
  const clicked=Date.now()
  const response=await posted
  if(profile)commands.push([visible-start,clicked-visible,Date.now()-clicked])
  if(!response.ok())throw Error(name+' · '+(await response.json()).error)
}
async function memory(url:string,command:object){
  const [origin,token]=url.split('/#')
  const headers={authorization:'Bearer '+token,origin,'Planetary-Peer':'default','Content-Type':'application/json'}
  const {scope}=await (await fetch(origin+'/api',{headers})).json()
  return fetch(origin+'/api/memory',{method:'POST',headers,body:JSON.stringify({scope,command})})
}
async function support(p:Page,labels:string[],limit:boolean){
  for(const name of labels)await p.getByRole('checkbox',{name:new RegExp('^[AB] · '+name)}).check()
  if(limit)for(const [i,name] of labels.entries())await p.getByLabel('Verified for '+name).fill(String(40+i*10))
  await p.getByRole('checkbox',{name:/I checked that every selected/}).check()
}
const skill='I can check volunteer schedules.'
const secret='PRIVATE_OWNER_NOTE'
const cap='I can spend up to €55'
test('Alpha 2 · one decision, a requested receipt and a new goal with renewed authority',{timeout:360000},async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    await rehearse(15640,async(round,root,network)=>{
      commands=[]
      const polls=[0,0]
      let modelRequests=0
      const start=Date.now(),first=round==='workshop'
      const goal=first?'Choose our repair workshop time':'Choose a volunteer briefing format'
      const labels=first?['Saturday morning','Sunday afternoon']:['Phone call','Printed guide']
      const id=first?'B':'A'
      const errors:string[]=[],actions=[0,0]
      const [a,b]=await Promise.all([network.alex,network.lee].map(async(url,k)=>{
        const page=await browser.newPage({viewport:{width:k?390:1190,height:850}})
        page.setDefaultTimeout(75000)
        page.on('pageerror',e=>errors.push(e.name))
        page.on('request',req=>{
          if(!req.url().startsWith('http://127.0.0.1:'))errors.push('external')
          if(req.method()!=='POST'){if(req.url().endsWith('/api'))polls[k]++;return}
          const body=req.postDataJSON()
          if(req.url().endsWith('/api/memory')){
            if(inferenceAction(body.command.action))modelRequests++
            if(!['read','capabilities'].includes(body.command.action))actions[k]++
            if(JSON.stringify(body).includes(cap))errors.push('requirement copied')
          }else{
            actions[k]++
            if(JSON.stringify(body).includes(secret))errors.push('note copied')
          }
        })
        await page.goto(url)
        await page.getByText('Alpha 2',{exact:true}).waitFor()
        return page
      }))
      try{
        for(const p of [a,b])assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        assert(!(await memory(network.alex,{action:'history'})).ok)
        if(first){
          for(const p of [a,b]){
            await button(p,'My assistant').click()
            await button(p,'Your private agent').click()
          }
          await button(a,'Write my own note').click()
          await a.getByLabel('What to remember').fill(secret)
          await button(a,'Remember this').click()
          await a.getByText('What I remember · 1').waitFor()
          await a.locator('#private-thought').fill(goal)
          await button(a,'Copy only this message to my goal').click()
          assert.equal(await a.getByLabel('Shared goal',{exact:true}).inputValue(),goal)
          await button(b,'My capabilities').click()
          await b.getByLabel(/What do people ask/).fill(skill)
          await button(b,'Save private observation').click()
          await button(b,'Confirm privately').click()
          await button(b,'Copy confirmed wording to offer').click()
          await b.locator('dialog').waitFor({state:'hidden'})
          await button(b,'Shared goal').click()
          assert.equal(await b.getByLabel('Offer for Alex').inputValue(),skill)
        }else{
          const notes=await (await memory(network.alex,{action:'read'})).json()
          assert.equal(notes.notes[0].text,secret)
          assert(!(JSON.stringify(await (await memory(network.lee,{action:'read'})).json()).includes(secret)))
          for(const p of [a,b])await button(p,'Shared goal').click()
          await a.getByLabel('Shared goal',{exact:true}).fill(goal)
          await b.getByLabel('Offer for Alex').fill('I can check which formats our volunteers can use.')
          assert.equal(await button(a,'Check earlier reviewer note').count(),0)
        }
        await submit(a,'My private requirement')
        if(first){
          await a.getByLabel('What do you need to check?').fill(cap)
          await submit(a,'Save on my node')
        }else await a.getByText(/not in use/).waitFor()
        await submit(a,'Use for this goal only')
        for(const [i,v] of labels.entries())await a.getByLabel('Alternative '+'AB'[i],{exact:true}).fill(v)
        await support(a,labels,true)
        const marks=[Date.now()]
        await submit(a,'Save privately')
        await submit(b,'Publish availability')
        for(const url of [network.alex,network.lee])assert(!(await memory(url,{action:'read'})).ok)
        for(const [p,name] of [[a,'Find a contributor'],[a,'Request private channel'],[b,'Allow private channel'],
          [a,'Verify and read offer'],[a,'Invite and ask about role history'],[b,'Accept and allow role history']] as const)
          {await submit(p,name);marks.push(Date.now())}
        if(!first){
          await submit(a,'Check earlier reviewer note')
          await a.getByText(/Lee previously reviewed/).waitFor()
        }
        await submit(a,'Send question');marks.push(Date.now())
        await b.getByText(goal,{exact:true}).waitFor()
        await support(b,labels,false)
        if(first)await b.getByRole('checkbox',{name:/Let Alex email Sam/}).check()
        await submit(b,'Send my choices');marks.push(Date.now())
        await submit(a,'Send one email');marks.push(Date.now())
        assert.equal(await a.getByRole('button',{name:/Confirm and share/}).count(),0)
        await reply(join(root,'venue'),network.mail,'I checked and support '+id+'. You may share the choice.'+(first?resultRequest:''))
        await submit(a,'Check test email')
        marks.push(Date.now())
        const named=id+' · '+labels['AB'.indexOf(id)]
        await submit(a,'Confirm and share '+named);marks.push(Date.now())
        await b.getByText('Supported proposal '+named,{exact:true}).waitFor()
        const elapsed=Date.now()-start
        assert.equal(modelRequests,0)
        if(profile){
          marks.push(start+elapsed)
          const stages=marks.map((t,i)=>t-(i?marks[i-1]:start))
          const automation=[0,1,2].map(i=>commands.reduce((n,x)=>n+x[i],0))
          const relay=await Promise.all([network.alex,network.lee].map(relayMetrics))
          console.log(JSON.stringify({round,elapsed,stages,automation,polls,modelRequests,relay}))
        }
        if(first){
          await submit(a,'Email result to Sam')
          await a.getByText(/Result sent to the test mailbox/).waitFor()
          assert(network.mail.box.inbox().at(-1)?.body.includes('option B'))
          await submit(a,'Remember Lee reviewed alternatives')
          await a.getByText(/Lee previously reviewed/).waitFor()
        }else{
          assert.equal(await button(a,'Email result to Sam').count(),0)
          await button(a,'My sovereignty').click()
          await submit(a,'Forget any reviewer note')
          await submit(b,'Withdraw and close')
          await a.getByText('Closed',{exact:false}).first().waitFor()
        }
        for(const m of [secret,skill,cap])assert(!JSON.stringify(network.mail.box.inbox()).includes(m))
        for(const m of [secret,cap])assert(!JSON.stringify(network.logs).includes(m))
        assert.deepEqual(errors,[])
        const email=await manual(join(root,'manual'),'AB','AB',id,false,{goal,labels})
        assert.equal(email.result,id)
        console.log(JSON.stringify({round,elapsed,actions,email:email.elapsed,manualActions:email.actions}))
      }finally{await a.close();await b.close()}
      return true
    },true,true)
  }finally{await browser.close()}
})


test('Alpha 2 · optional local reasoning before publication', {timeout:110000,skip:process.env.PLANETARY_TEST_MODEL!=='1'},async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    await rehearse(15660,async(_round,_root,network)=>{
      const p=await browser.newPage({viewport:{width:1250,height:890}})
      await p.goto(network.alex)
      await p.getByText('Alpha 2',{exact:true}).waitFor()
      if(process.env.ALPHA_PREVIEW)await p.screenshot({path:join(process.env.ALPHA_PREVIEW,'alpha.png')})
      await button(p,'My network').click()
      await p.getByText('Sam · test email').waitFor()
      await button(p,'My assistant').click()
      await button(p,'Your private agent').click()
      await p.locator('#private-thought').fill('Suggest two ways to teach bicycle repair at a fictional workshop.')
      await button(p,'Think it through').click()
      await p.getByText('Plan privately with Gemma').click()
      const result=p.waitForResponse(r=>r.url().endsWith('/api/memory')&&r.request().postDataJSON().command.action==='privatePlan',{timeout:60000})
      await button(p,'Draft a private plan').click()
      const response=await result
      if(!response.ok())throw Error((await response.json()).error)
      await p.getByText('Private Gemma suggestion').waitFor()
      await button(p,'Close private agent').click()
      await button(p,'Shared goal').click()
      assert.equal(await p.getByLabel('Shared goal',{exact:true}).inputValue(),'')
      assert.equal(network.mail.box.inbox().length,0)
      await p.close()
      return false
    },true,true)
  }finally{await browser.close()}
})
