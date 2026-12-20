import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync,readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import type { ObjectiveView } from '../src/objective/contract.ts'
import { databasePath } from '../src/storage.ts'

const consortium='I want to establish a European consortium to develop an open-source decentralized AI network. Help me identify appropriate research partners, complementary capabilities, funding opportunities and a realistic execution strategy. I have limited time and financial resources.'
const energy='I want to organize a community initiative to improve energy resilience through collective purchasing, shared knowledge and cooperation between households.'

test('Objectives · one mobile owner, changed plan, private learning, SMTP and transfer after restart',{timeout:320000},async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-objective-'))
  process.env.PLANETARY_RUNTIME=root
  const live=process.env.PLANETARY_OBJECTIVE_LIVE==='1'
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const start=()=>firstOwner(undefined,true)
  let app=await start()
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(5000)
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.name))
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===new URL(app.url).origin)return route.continue()
      errors.push('nonlocal')
      return route.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const toggle=async(name:string)=>{
      const summary=page.getByText(name,{exact:true})
      if(!await summary.evaluate(x=>x.parentElement?.hasAttribute('open')))await summary.click()
    }
    const label=(name:string)=>page.getByLabel(name,{exact:true})
    const act=async(name:string|number)=>{
      const response=page.waitForResponse(r=>r.request().method()==='POST',{timeout:126000})
      const [res]=await Promise.all([response,typeof name==='string'?button(name).click():page.locator('.ob-task input').nth(name).click()])
      const data=await res.json()
      assert.equal(res.status(),200,data.error)
      assert(!('p' in data))
      await page.locator('fieldset.interaction:enabled').waitFor()
      return data.view as ObjectiveView
    }
    const draft=async(goal:string,criterion:string)=>{
      if(await button('New objective').count())await button('New objective').click()
      await label('What would you like to accomplish?').fill(goal)
      await label('How will you know it worked?').fill(criterion)
      const result=await act('Start objective')
      await page.getByRole('heading',{name:goal,exact:true}).waitFor()
      return result
    }
    const submit=async(v:ObjectiveView,correct=true)=>{
      if(correct)for(let i=0;i<3;i++)v=await act('Move Prepare a fallback up')
      for(const [i,t] of v.current!.tasks.entries())if(!t.done)v=await act(i)
      assert(v.current?.canFinish)
      await label('What happened?').fill('Reviewed the draft and assigned checks. No external commitment.')
      return act('Record success')
    }
    const improve=async(v:ObjectiveView)=>{
      if(!live)return v
      await toggle('Review local AI input')
      const next=await act('Ask Gemma once')
      assert.equal(next.current?.usage?.calls,1)
      console.log('Offline draft',next.current?.usage,next.current?.plan)
      return next
    }
    await page.goto(app.url)
    await toggle('Learn from outcomes')
    await act('Enable learning for 7 days')
    for(const goal of ['Prepare a repair workshop access checklist','Plan a Linux sensor release review']){
      const v=await draft(goal,'A private readiness brief with checks for a backup contributor')
      await submit(v)
    }
    let v=await draft(consortium,'')
    assert(v.current?.report.includes('€2800 above'))
    assert(v.current?.report.includes('Cedar Commons'))
    assert(v.current?.contacts.some(p=>p.name==='Alva'))
    assert(await button('Simulate asking Alva').isDisabled())
    v=await improve(v)
    v=await act('Confirm criterion')
    v=await act('Simulate asking Alva')
    assert.equal(v.current?.replies[0].status,'declined')
    assert.equal(v.current?.contacts[0].name,'Ivo')
    assert(v.current?.plan.strategy.includes('Ivo'))
    await act('Simulate asking Ivo')
    v=await act('Simulate asking Bea')
    assert(v.current?.report.includes('third test site'))
    assert(v.current?.replies[2].status==='committed')
    assert(!v.current.context.join(' ').includes('board has not signed'))
    v=await act('Remember Bea')
    assert.equal(v.relationships.length,1)
    v=await submit(v)
    assert(v.learning?.candidate?.ready)
    await toggle('Learn from outcomes')
    await act('Use version 1')
    assert(!readFileSync(databasePath('a','first-owner','first-owner.sqlite')).includes(consortium))
    await app.close()
    app=await start()
    await page.goto(app.url)
    await button('New objective').waitFor()
    v=await draft(energy,'')
    assert.deepEqual(v.current?.checks.slice(0,2),['fallback','source'])
    assert(!v.current?.report.includes('Cedar Commons'))
    v=await improve(v)
    await act('Confirm criterion')
    await act('Simulate asking Joel')
    v=await act('Simulate asking Noa')
    assert(v.current?.report.includes('3 more expressions'))
    assert(v.current?.report.includes('45-minute'))
    assert(v.current?.report.includes('€456'))
    const download=page.waitForEvent('download')
    await button('Download private report').click()
    const file=await download
    assert.equal(readFileSync(await file.path(),'utf8'),v.current?.report)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    v=await act('Withdraw Noa')
    assert(!v.current?.report.includes('45-minute'))
    assert(!v.current?.canFinish)
    await label('What happened?').fill('The proposed host is unavailable.')
    v=await act('Record setback')
    assert(v.learning?.lastFailure?.active)
    assert.equal(v.current?.checks[0],'source')
    await toggle('Learn from outcomes')
    await act('Forget learning')
    page.once('dialog',d=>d.accept())
    const erased=await act('Erase workspace')
    assert(!erased.current&&!erased.goals.length&&!erased.relationships.length&&!erased.learning)
    assert.deepEqual(errors,[])
  }finally{
    await app.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Objectives · stale tabs, unknown scopes, failed inference and cross-session separation',async()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(resolve(tmpdir(),'planetary-objective-http-'))
  process.env.PLANETARY_RUNTIME=root
  let calls=0
  const app=await firstOwner(undefined,true,{reason:async()=>{calls++;throw Error('private worker information')}})
  try{
    const [url,token]=app.url.split('#')
    const origin=new URL(url).origin
    const api=origin+'/api/objectives'
    const headers={authorization:'Bearer '+token,'content-type':'application/json',origin}
    const status=async()=>await (await fetch(api,{headers})).json()
    const first=await status()
    const post=async(state:typeof first,command:object,status=200)=>{
      const response=await fetch(api,{headers,method:'POST',
        body:JSON.stringify({revision:state.revision,expires:state.view.expires??null,command})})
      assert.equal(response.status,status)
      return response.json()
    }
    assert.equal((await fetch(api)).status,403)
    const second=await post(first,{kind:'new',goal:consortium,criterion:''})
    await post(first,{kind:'erase'},403)
    const request={kind:'reason',approved:true,context:second.view.current.context}
    await post(second,{...request,provider:'external'},403)
    assert.equal(calls,0)
    const retry=await status()
    assert.notEqual(retry.revision,second.revision)
    const failed=await post(retry,request,403)
    assert(!JSON.stringify(failed).includes('private worker information'))
    await post(retry,request,403)
    assert.equal(calls,1)
    const after=await status()
    assert.equal(after.view.current.goal,consortium)
    assert(!after.view.current.usage)
    const legacy=await (await fetch(origin+'/api/first',{headers})).json()
    assert(!JSON.stringify(legacy).includes(consortium))
    const third=await post(after,{kind:'erase'})
    assert(!third.view.current)
    assert(!third.view.goals.length)
  }finally{
    await app.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
