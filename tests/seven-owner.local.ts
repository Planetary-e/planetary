import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'

test('A private draft requires one current approval and leaves only usage counters',
  {timeout:160000,skip:process.env.PLANETARY_SEVEN!=='1'},async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-seven-')),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await firstOwner(undefined,true,{},undefined,{})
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
    await button('Cancel').waitFor()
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
    await button('Dismiss draft').waitFor()
    await page.evaluate(()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await draft.waitFor({state:'detached'})
    const after=await read()
    assert(!after.result&&after.view.spent.calls===2)
    assert.deepEqual(after.view.current,view.current)
    assert.deepEqual(sent,['/api/objectives','/api/objectives','/api/reasoning'])
  }finally{
    await browser.close()
    await app.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
