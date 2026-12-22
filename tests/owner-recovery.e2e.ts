import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {firstOwner} from '../scripts/first-owner.ts'

test('Recovery · the owner can download, revoke, move and resume in the browser without inference',{timeout:60000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-browser-recovery-')))
  const before={...process.env}
  if(process.env.PLANETARY_TEST_STATION)process.env.PLANETARY_RECOVERY_STATION=process.env.PLANETARY_TEST_STATION
  else delete process.env.PLANETARY_RECOVERY_STATION
  process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,'witness')
  process.env.PLANETARY_RECOVERY_DIR=join(root,'separate')
  process.env.PLANETARY_SEVEN='1'
  let attempts=0
  const forbid=async():Promise<never>=>{attempts++;throw new Error('Inference is disabled')}
  async function launch(id:string){
    process.env.PLANETARY_RUNTIME=join(root,id)
    return firstOwner(undefined,true,{reason:forbid,inspect:forbid,readMemory:forbid,reviewNeed:forbid,proposeClaim:forbid},undefined,{})
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let app=await launch('original')
  try{
    const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(5000)
    let decline=false,question=''
    page.on('dialog',d=>{
      question=d.message()
      void (decline?d.dismiss():d.accept())
    })
    await page.route('**/*',r=>{
      if(new URL(r.request().url()).origin===new URL(app.url).origin)return r.continue()
      attempts++
      return r.abort()
    })
    const button=(name:string)=>page.getByRole('button',{name,exact:true})
    const open=()=>page.getByText('Back up or restore',{exact:true}).click()
    const field=(name:string)=>page.getByLabel(name,{exact:true})
    const ready=()=>page.locator('fieldset.interaction:enabled').waitFor()
    const size=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    async function post(name:string,status=200){
      const response=page.waitForResponse(r=>r.url().endsWith('/api/recovery')&&r.request().method()==='POST')
      await button(name).click()
      const res=await response
      assert.equal(res.status(),status)
      assert.equal(res.headers()['cache-control'],'no-store')
      await ready()
    }
    const credentials=()=>{
      const u=new URL(app.url)
      return {authorization:'Bearer '+u.hash.slice(1),origin:u.origin,'content-type':'application/json'}
    }
    const get=async()=>await (await fetch(new URL('/api/objectives',app.url),{headers:credentials()})).json()
    const call=(path:string,data:unknown,headers=credentials())=>fetch(new URL('/api/'+path,app.url),
      {method:'POST',headers,body:JSON.stringify(data)})
    const initial=await get()
    const setup=await call('objectives',{revision:initial.revision,expires:initial.view.expires,
      command:{kind:'resources',selection:{draft:'rules',dependency:'rules',memory:'rules'}}})
    assert.equal(setup.status,200)
    await page.goto(app.url)
    const goal='Prepare a synthetic neighbourhood library plan.'
    await field('What would you like to accomplish?').fill(goal)
    await field('How will you know it worked?').fill('Review the opening hours.')
    await button('Start objective').click()
    await page.getByRole('heading',{name:goal}).waitFor()
    await open()
    const prior=await get()
    assert.equal(prior.recovery.hardware,!!process.env.PLANETARY_TEST_STATION)
    if(prior.recovery.hardware)await page.getByText('Hardware recovery station',{exact:true}).waitFor()
    const station=prior.recovery.hardware?{station:true}:{}
    const request={...station,revision:prior.revision,expires:prior.view.expires,command:{kind:'createBackup',excluded:[],approved:true}}
    if(prior.recovery.hardware){
      assert.equal((await call('recovery',{...request,station:undefined})).status,403)
      assert.equal((await call('recovery',{...request,station:false})).status,403)
    }
    for(const headers of [{...credentials(),authorization:''},{...credentials(),origin:'https://example.invalid'}])
      assert.equal((await call('recovery',request,headers)).status,403)
    assert.equal((await call('recovery',{...request,command:{kind:'createBackup',excluded:[],approved:false}})).status,403)
    assert.equal((await call('recovery',{...request,expires:0})).status,403)
    async function download(){
      await post('Create encrypted backup')
      await size()
      const code=await page.locator('code[aria-label="Recovery code"]').innerText()
      assert.equal(code.length,32)
      const pending=page.waitForEvent('download')
      await button('Download encrypted backup').click()
      const file=await pending
      const bytes=readFileSync(await file.path())
      assert(!bytes.includes(goal)&&!bytes.includes(code))
      const visible=JSON.stringify(await get())
      assert(!visible.includes(code)&&!visible.includes(bytes.toString()))
      return {code,bytes}
    }
    const omitted=prior.view.notes[0]
    await page.locator('summary').filter({hasText:'Choose notes'}).click()
    await page.getByRole('checkbox',{name:omitted.text,exact:true}).uncheck()
    await page.locator('summary').filter({hasText:'Choose notes'}).click()
    const old=await download()
    assert.equal((await call('recovery',request)).status,403)
    await post('Revoke backup')
    const follow=page.getByRole('checkbox',{name:'Keep task updates for currently open projects'})
    assert(!await follow.isChecked())
    await follow.check()
    const current=await download()
    assert.equal((await get()).view.notes.length,prior.view.notes.length)
    await button('Hide backup details').click()
    assert.equal(await page.locator('code[aria-label="Recovery code"]').count(),0)
    const extra='Check the side entrance.'
    await field('New task').fill(extra)
    await button('Add task').click()
    const task=page.getByRole('checkbox',{name:extra})
    await task.click()
    await page.locator('.ob-task input:checked').first().waitFor()
    assert(await task.isChecked())
    await page.getByText('You have made changes since then.',{exact:false}).waitFor()
    await ready()
    const saved=await get()
    assert(saved.recovery.edited&&saved.recovery.follow&&saved.recovery.issued)
    await app.close()
    app=await launch('destination')
    await page.goto(app.url)
    await open()
    const restore=async({code,bytes}:typeof current,status:number)=>{
      await field('Backup file').setInputFiles({name:'owner.planetary',mimeType:'application/octet-stream',buffer:bytes})
      await field('Recovery code').fill(code)
      await size()
      await post('Review backup',status)
    }
    await restore(old,403)
    await page.getByRole('alert').waitFor()
    assert.equal((await get()).view.goals.length,0)
    const empty=await get()
    const direct={kind:'restoreBackup',approved:true,archive:current.bytes.toString(),code:current.code}
    for(const command of [direct,{...direct,review:'outdated'}])
      assert.equal((await call('recovery',{...station,revision:empty.revision,expires:empty.view.expires,command})).status,403)
    decline=true
    await restore(current,200)
    assert.match(question,/Later notes and projects will be left behind/)
    assert.match(question,/Task updates through/)
    assert(!question.includes(current.code)&&!question.includes(omitted.text))
    assert.equal((await get()).view.goals.length,0)
    decline=false
    await restore(current,200)
    await page.getByRole('heading',{name:goal}).waitFor()
    const recovered=await get()
    assert.equal(recovered.view.current.id,prior.view.current.id)
    assert.equal(recovered.view.spent.calls,0)
    assert(await page.getByRole('checkbox',{name:extra}).isChecked())
    assert.equal(recovered.view.notes.length,prior.view.notes.length-1)
    assert(!recovered.view.notes.some((n:{id:string})=>n.id===omitted.id))
    assert.equal(recovered.connections.mode,'off')
    assert.deepEqual(recovered.view.resources,{draft:'rules',dependency:'rules',memory:'rules'})
    await app.close()
    app=await launch('destination')
    await page.goto(app.url)
    await page.getByRole('heading',{name:goal}).waitFor()
    await size()
    assert.equal(attempts,0)
  }finally{
    await browser.close()
    await app.close()
    for(const key of ['PLANETARY_RUNTIME','PLANETARY_RECOVERY_STATION','PLANETARY_RECOVERY_DIR','PLANETARY_RECOVERY_WITNESS_DIR','PLANETARY_SEVEN'])
      if(before[key]===undefined)delete process.env[key]
      else process.env[key]=before[key]
    rmSync(root,{recursive:true,force:true})
  }
})
