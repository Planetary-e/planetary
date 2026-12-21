import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import type { DraftEngine } from '../scripts/seven-owner.ts'
import type { Job } from '../src/seven.ts'

for(const simulated of [true,false])test(simulated?'A separate reread binds the exact draft, source and expiry (synthetic engine)':
  'A private draft requires one current approval and leaves only usage counters',
  {timeout:280000,skip:process.env.PLANETARY_SEVEN!=='1'},async t=>{
  const runs:Job[][]=[]
  const original='Three 20-minute sessions.\nUse the donated paper and tape.'
  const fake:DraftEngine=async(model,_signal,meter)=>{
    assert.equal(model,'gemma')
    const jobs:Job[]=[]
    runs.push(jobs)
    return {
      async close(){},async count(){throw Error('Unexpected extra request')},
      async infer(job):Promise<Record<string,string>>{
        jobs.push(job)
        meter({input:10,output:8,ms:1,rssKiB:0,finish:'stop'})
        if(job.stage==='choose')return {plan:'Prepare three activities.',missing:'',next:'finish',why:'Enough to draft.'}
        if(job.stage==='deliver')return {artifact:original}
        assert.equal(job.stage,'review')
        return {verdict:'revise',issue:'The first agenda lasts 60 minutes.',artifact:'Use three 15-minute sessions.'}
      }
    }
  }
  const root=mkdtempSync(join(tmpdir(),'planetary-seven-')),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner(undefined,true,{},undefined,{},simulated?fake:undefined)
  try{
    const {origin,hash}=new URL(app.url)
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(12000)
    const sent:string[]=[]
    await page.route('**/*',route=>{
      const {origin:target,pathname}=new URL(route.request().url())
      if(target!==origin){sent.push('external');return route.abort()}
      if(route.request().method()==='POST')sent.push(pathname)
      return route.continue()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    await page.goto(app.url)
    const goal='Write a workshop agenda to introduce six volunteers to repairing paper books.'
    const criterion='Three short activities in exactly 45 minutes, using only donated paper and tape.'
    await page.getByLabel('What would you like to accomplish?').fill(goal)
    await page.getByLabel('How will you know it worked?').fill(criterion)
    const summary=page.getByText('Prepare a private draft',{exact:true})
    await button('Start objective').click()
    const note='The workshop volunteers can use a table for repairing paper books.'
    await page.getByText('Private memory',{exact:true}).click()
    await page.getByLabel('New private note').fill(note)
    await button('Save note').click()
    await page.getByText(note,{exact:true}).first().waitFor({state:'attached'})
    await summary.click()
    assert(await page.getByRole('radio',{name:'No record'}).isChecked())
    await page.getByRole('radio',{name:/workshop volunteers/}).check()
    const headers={authorization:'Bearer '+hash.slice(1),origin,'content-type':'application/json'}
    const read=async()=>await (await fetch(origin+'/api/objectives',{headers})).json()
    const post=(body:object,auth=headers)=>fetch(origin+'/api/reasoning',{headers:auth,method:'POST',body:JSON.stringify(body)})
    const {view,revision,canThink,draftSources}=await read()
    const source=draftSources.find((n:{text:string})=>n.text===note)
    assert(source)
    assert(canThink&&view.notes.length>0)
    const command={kind:'think',project:view.current.id,criterion,goal,source,approved:true,until:Date.now()+90000}
    const request={revision,expires:view.expires??null,command}
    for(const override of [{approved:false},{goal:'Different'},{criterion:'Different'},{project:'other'},
      {notes:[]},{source:{...source,id:'other'}},{source:{...source,text:'Changed'}},{until:Date.now()-1},{until:Date.now()+300000}]){
      assert.equal((await post({...request,command:{...command,...override}})).status,403)
    }
    assert.equal((await post(request,{...headers,authorization:''})).status,403)
    assert.equal((await post({...request,expires:0})).status,403)
    assert.equal((await post({...request,revision:'old'})).status,403)
    assert.equal((await read()).revision,revision)
    const response=page.waitForResponse(r=>r.url().endsWith('/api/reasoning'),{timeout:125000})
    await button('Draft once on this device').click()
    if(!simulated)await button('Cancel').waitFor()
    const delivery=await response
    assert.equal(delivery.status(),200)
    const actual=delivery.request().postDataJSON()
    assert.deepEqual(actual,{...request,command:{...command,until:actual.command.until}})
    const {result}=await delivery.json()
    assert(result.calls===2&&result.input>0&&result.output>0&&result.artifact.trim()&&result.plan.trim())
    const draft=page.getByRole('region',{name:'Private draft'})
    await draft.waitFor()
    assert((await draft.textContent())?.includes(result.artifact.split('\n')[0]))
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    assert.equal((await post(actual)).status,403)
    const checking=simulated||process.env.PLANETARY_REREAD==='1'
    await button('Check this draft').waitFor()
    if(checking){
      const latest=await read()
      const check={...request,revision:latest.revision,command:{...command,kind:'reread',artifact:result.artifact,
        until:Date.now()+90000,challenge:result.challenge}}
      assert.equal(result.source.text,note)
      assert(result.expiresAt>Date.now()&&result.expiresAt<=Date.now()+300000)
      assert(!JSON.stringify(latest).includes(result.challenge))
      for(const override of [{source:null},{source:{...source,text:'Changed'}},{project:'other'},{approved:false},
        {artifact:result.artifact+' '},{challenge:'replacement'},{goal:'Different'},{until:Date.now()-1},{notes:[]}]){
        assert.equal((await post({...check,command:{...check.command,...override}})).status,403)
      }
      assert.equal((await post({...check,revision})).status,403)
      if(simulated){
        const clock=t.mock.method(Date,'now',()=>result.expiresAt)
        try{
          assert.equal((await post({...check,command:{...check.command,until:result.expiresAt+60000}})).status,403)
        }finally{clock.mock.restore()}
        assert.equal(runs.length,1)
      }
      const second=page.waitForResponse(r=>r.url().endsWith('/api/reasoning'),{timeout:125000})
      await button('Check this draft').click()
      const reply=await second
      assert.equal(reply.status(),200)
      const posted=reply.request().postDataJSON()
      assert.deepEqual(posted,{...check,command:{...check.command,until:posted.command.until}})
      assert(posted.command.until<=result.expiresAt)
      const {rereading,revision:current}=await reply.json()
      assert(rereading.calls===1&&rereading.issue.trim()&&rereading.artifact.trim())
      await page.getByRole('region',{name:'Second reading'}).waitFor()
      assert((await draft.textContent())?.includes(result.artifact))
      assert((await draft.textContent())?.includes(rereading.issue))
      assert.equal(await button('Check this draft').count(),0)
      assert.equal((await post(posted)).status,403)
      assert.equal((await post({...posted,revision:current})).status,403)
      if(simulated){
        assert.equal(runs.length,2)
        assert.deepEqual(runs[1],[{stage:'review',input:{objective:goal,documents:[criterion,note],received:[],artifact:original}}])
        assert((await draft.textContent())?.includes(rereading.artifact))
        assert(!JSON.stringify(await read()).includes(original.split('\n')[0]))
      }
    }
    const additional:string[]=[]
    async function fresh(){
      await summary.click()
      const response=page.waitForResponse(r=>r.url().endsWith('/api/reasoning'))
      await button('Draft once on this device').click()
      const {result,revision}=await (await response).json()
      await button('Check this draft').waitFor()
      additional.push('/api/reasoning','/api/reasoning')
      return {revision,expires:view.expires??null,command:{...command,kind:'reread',source:null,
        challenge:result.challenge,artifact:result.artifact,until:Date.now()+90000}}
    }
    await button('Dismiss draft').waitFor()
    let unseen
    if(simulated){
      await button('Dismiss draft').click()
      const dismissed=await fresh()
      const discarded=page.waitForResponse(r=>r.url().endsWith('/api/reasoning'))
      await button('Dismiss draft').click()
      assert.equal((await discarded).status(),204)
      assert.equal((await post(dismissed)).status,403)
      unseen=await fresh()
    }
    const removed=simulated||!checking?page.waitForResponse(r=>r.url().endsWith('/api/reasoning')):undefined
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await draft.waitFor({state:'detached'})
    if(removed){
      const response=await removed
      assert.equal(response.status(),204)
      assert.deepEqual(Object.keys(response.request().postDataJSON().command).sort(),['challenge','kind'])
      if(unseen)assert.equal((await post(unseen)).status,403)
    }
    const after=await read()
    assert(!after.result&&!after.rereading&&after.view.spent.calls===(simulated?7:checking?3:2))
    assert.deepEqual(after.view.current,view.current)
    assert.deepEqual(sent,['/api/objectives','/api/objectives','/api/reasoning','/api/reasoning',...additional])
  }finally{
    await browser.close()
    await app.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
