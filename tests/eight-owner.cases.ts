import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {firstOwner} from '../scripts/first-owner.ts'
import type {ChatGPTStatus} from '../src/eight/chatgpt.ts'
import type {Setup} from '../src/eight/assistant.ts'

test('No weights · official connection double, owner draft, exhaustion, disconnect and offline restart',{timeout:45000},async t=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-eight-owner-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const auth:ChatGPTStatus={state:'disconnected',models:[],displayNames:{}}
  const calls:string[]=[]
  const setup:Setup={device:{os:'darwin',arch:'x64',cpu:'Intel',ram:8,free:2,local:[],accelerator:'Unknown'},
    chat:{status:()=>auth,async start(){auth.state='pending';return 'https://auth.openai.com/synthetic'},
      async discover(){auth.models=['fixture-1'];auth.displayNames={'fixture-1':'Synthetic'};return auth.models},
      async generate(input){
        assert.equal(input.profile,'fictional')
        calls.push(input.text)
        if(calls.length>2){auth.state='exhausted';throw Error('limit')}
        return {text:calls.length===1?'{"answer":"10:20","evidence":["A","B","C"]}':'Use existing shelving.\nCount the free shelves by Friday.',input:20,output:12}
      },async disconnect(){auth.state='disconnected';auth.profile=undefined;auth.models=[];return true},close(){}}}
  const open=()=>firstOwner(undefined,true,{},undefined,{},undefined,setup)
  let app=await open()
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.name))
    let handoffs=0
    await page.context().route('**/*',r=>{
      if(r.request().url()==='https://auth.openai.com/synthetic'){
        assert.equal(r.request().headers().referer,undefined)
        assert.equal(r.request().headers().authorization,undefined)
        handoffs++
        return r.fulfill({contentType:'text/html',body:'Fictional provider'})
      }
      if(new URL(r.request().url()).origin===new URL(app.url).origin)return r.continue()
      errors.push('external')
      return r.abort()
    })
    page.setDefaultTimeout(4500)
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const press=async(name:string)=>{await button(name).click();await page.locator('fieldset.interaction:enabled').waitFor()}
    const width=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const start=performance.now()
    await page.goto(app.url)
    await press('Other services')
    await page.getByText(/Claude, Gemini, Antigravity, Grok/).waitFor()
    assert.equal(calls.length,0)
    await press('I use ChatGPT')
    await width()
    const opened=page.context().waitForEvent('page',{timeout:4500})
    await press('Sign in with ChatGPT')
    const tab=await opened
    await tab.waitForURL('https://auth.openai.com/synthetic',{timeout:4500})
    assert(await tab.evaluate(()=>window.opener===null))
    await tab.goto(new URL('/objectives',app.url).href)
    assert(await tab.evaluate(()=>!sessionStorage.getItem('planetary.first-owner')))
    assert(await page.evaluate(()=>!!sessionStorage.getItem('planetary.first-owner')))
    await tab.close()
    await page.bringToFront()
    assert.equal(handoffs,1)
    await page.getByText('OpenAI showed an error or blocked access?').click()
    await page.getByText(/administrator controls which apps/).waitFor()
    await press('Cancel sign-in')
    assert.equal(calls.length,0)
    await page.evaluate(()=>{window.open=()=>null})
    await press('Sign in with ChatGPT')
    await press('Check sign-in')
    assert.equal(handoffs,1)
    assert.equal(await page.getByRole('link',{name:'Continue with ChatGPT'}).getAttribute('href'),'https://auth.openai.com/synthetic')
    const readRevision=()=>page.evaluate(async()=>{
      const read=await fetch('/api/objectives',{headers:{authorization:'Bearer '+sessionStorage.getItem('planetary.first-owner')}})
      return (await read.json()).revision
    })
    const revision=await readRevision()
    assert.ok(revision)
    auth.state='authorized';auth.profile='fictional'
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await page.getByText(/ChatGPT connected/).waitFor()
    assert.equal(await page.getByRole('link',{name:'Continue with ChatGPT'}).count(),0)
    assert.equal(await button('Check sign-in').count(),0)
    assert.equal(auth.models.length,0)
    assert.equal(calls.length,0)
    await page.reload()
    await page.getByText(/ChatGPT connected/).waitFor()
    assert.equal(await readRevision(),revision)
    await press('Check available options')
    await page.getByText(/1 model available/).waitFor()
    assert(await button('Preview a short test').isDisabled())
    await page.getByLabel('What may leave this computer?').selectOption('each')
    await press('Save preferences')
    await press('Preview a short test')
    assert(await button('Approve once').isDisabled())
    await page.getByLabel(/I use a personal plan/).check()
    await press('Approve once')
    await press('Accept recommendation')
    const goal='Prepare a synthetic neighbourhood library plan.'
    await page.getByLabel('What would you like to accomplish?').fill(goal)
    await page.getByLabel('How will you know it worked?').fill('Private criterion for the inventory plan.')
    await press('Start objective')
    const request=async()=>{
      await page.getByLabel('Brief for this request').fill('Plan a library inventory.')
      await press('Review my request')
      await page.getByLabel(/I use a personal plan/).check()
      assert(await button('Approve once').isDisabled())
      await page.getByLabel(/This is my own/).check()
      await press('Approve once')
    }
    await request()
    await width()
    await press('Add to my tasks')
    t.diagnostic('Scripted first saved task including provider double in '+Math.round(performance.now()-start)+' ms')
    assert.equal(calls.length,2)
    assert(calls[1].includes('Plan a library inventory.'))
    assert(!calls.join('').match(/criterion|neighbourhood|Inés|fictional@/))
    await request()
    await page.getByText(/No usable reply/).waitFor()
    await press('Assistance & privacy')
    await page.getByText(/Allowance exhausted/).waitFor()
    await press('Disconnect ChatGPT')
    await press('Continue without AI')
    await app.close()
    app=await open()
    await page.goto(app.url)
    await page.getByRole('heading',{name:goal}).waitFor()
    assert((await page.locator('body').innerText()).includes('Count the free shelves by Friday.'))
    assert.deepEqual(errors,[])
    const u=new URL(app.url)
    const headers={authorization:'Bearer '+u.hash.slice(1),origin:u.origin,'content-type':'application/json'}
    const get=async()=>await (await fetch(u.origin+'/api/objectives',{headers})).json()
    const state=await get()
    assert.deepEqual(state.eight.config.routes,{})
    assert.equal(state.eight.config.log.length,3)
    assert(!JSON.stringify(state.eight).includes('inventory'))
    assert.deepEqual(state.view.resources,{draft:'rules',dependency:'rules',memory:'rules'})
    const body=JSON.stringify({revision:state.revision,expires:state.view.expires??null,command:{kind:'assist',request:{op:'manual'}}})
    for(const [i,override] of [{authorization:''},{origin:'https://example.invalid'},{},{}].entries()){
      const res=await fetch(u.origin+'/api/assist',{headers:{...headers,...override},method:'POST',body})
      assert.equal(res.status,i===2?200:403)
      assert.equal(res.headers.get('cache-control'),'no-store')
    }
    assert.equal(calls.length,3)
    await page.reload()
    await page.getByRole('heading',{name:goal}).waitFor()
    const tasks=page.locator('.ob-list .ob-task input')
    assert((await tasks.count())>0)
    for(let i=0;i<await tasks.count();i++){
      const save=page.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST')
      await tasks.nth(i).click()
      assert.equal((await save).status(),200)
      await page.locator('fieldset.interaction:enabled').waitFor()
    }
    await page.getByLabel('What happened?').fill('Reviewed the inventory plan and the Friday shelf count.')
    await press('Record success')
    await page.getByText('Reviewed the inventory plan and the Friday shelf count.',{exact:false}).first().waitFor()
    assert.equal((await get()).view.current.closed.success,true)
    assert.equal(calls.length,3)
  }finally{
    await app.close()
    await browser.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})
