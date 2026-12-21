import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync,mkdtempSync,readFileSync,realpathSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium,type Page } from 'playwright'
import { firstOwner } from '../scripts/first-owner.ts'
import { localOptions,type Options } from '../scripts/owner-connections.ts'
import { beginCompanion } from '../scripts/live-companion.ts'
import { countQuestion } from '../src/objective/contract.ts'

const goal='Plan a community energy resilience workshop and collective purchasing of battery lamps for households'
const criterion='A report with an independent count and a host'
const task='Check the temporary hall quote with Inés'
const live=!!process.env.PLANETARY_PAIR_DEPS
const press=(p:Page,name:string)=>p.getByRole('button',{name,exact:true}).click()
const seen=(p:Page,text:string)=>p.getByText(text,{exact:true}).first().waitFor()
const expand=(p:Page,text:string)=>p.locator('summary').filter({hasText:text}).first().click()
function api(url:string){
  const {origin,hash}=new URL(url)
  const headers={authorization:'Bearer '+hash.slice(1),origin,'content-type':'application/json'}
  return (path:string,body?:object)=>fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers,body:body&&JSON.stringify(body)})
}
async function owner(options:Options){
  const previous=process.env.PLANETARY_RUNTIME
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-service-')))
  process.env.PLANETARY_RUNTIME=root
  const app=await firstOwner(undefined,true,{},undefined,options)
  const request=api(app.url)
  return {app,request,root,async close(){
    await app.close()
    if(previous===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=previous
    rmSync(root,{recursive:true,force:true})
  }}
}

test('One service · paired edit, test email, consultation, withdrawal and restart · '+(live?'Resonance':'channel double'),
  {timeout:160000},async()=>{
  let mobile!:Page
  const options:Options=live?localOptions():{
    connect:run=>run({until:Date.now()+600000,close(){},async send(_,packet){return structuredClone(packet)}})
  }
  assert(options.connect)
  options.companion=async(book,project)=>{
    const session=await beginCompanion(book,project,true)
    mobile=session.page
    return session
  }
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const {app,request,root,close}=await owner(options)
  const launcher=join(root,'contributor.html')
  const state=async()=>await (await request('objectives')).json()
  const errors:string[]=[]
  try{
    const desktop=await browser.newPage({viewport:{width:375,height:812}})
    desktop.setDefaultTimeout(20000)
    desktop.on('pageerror',e=>errors.push(e.name))
    await desktop.goto(app.url)
    await desktop.getByLabel('What would you like to accomplish?').fill(goal)
    await desktop.getByLabel('How will you know it worked?').fill(criterion)
    await press(desktop,'Start objective')
    await expand(desktop,'Connect to this project')
    await expand(desktop,'Review tasks on a companion')
    await press(desktop,'Open companion')
    await seen(desktop,'Check the companion')
    assert(!await mobile.getByText(goal).count())
    const code=await mobile.locator('output').innerText()
    assert.deepEqual(Object.keys((await state()).connections).sort(),['grant','mode','peer','workshop'])
    await desktop.getByLabel('Pairing code').fill(code)
    await press(desktop,'Allow companion')
    await seen(desktop,'Companion connected')
    const old=await state()
    await press(mobile,'Open project')
    await seen(mobile,goal)
    await mobile.getByLabel('Add a personal task').fill(task)
    await press(mobile,'Add task')
    await seen(mobile,'Saved on your node.')
    await seen(desktop,task)
    assert.equal((await request('objectives',{revision:old.revision,expires:old.view.expires??null,
      command:{kind:'erase'}})).status,403)
    await press(desktop,'Revoke companion')
    await seen(desktop,'Connect to this project')
    assert(mobile.isClosed()&&!existsSync(launcher))
    await expand(desktop,'Ask a guest by test email')
    await desktop.getByLabel('Question for Mira').fill('Can you discuss a public pilot this week?')
    await press(desktop,'Send this test email')
    await seen(desktop,'Mira’s reply')
    assert(!JSON.stringify(await state()).includes('20 minutes on Friday'))
    await expand(desktop,'Connect to this project')
    await expand(desktop,'Ask a contributor on Resonance')
    await press(desktop,'Prepare contributor view')
    await seen(desktop,'Contributor session')
    const url=readFileSync(launcher,'utf8').match(/href="([^"]+)"/)![1]
    const withdrawal={kind:'disconnect',project:old.view.current.id,grant:old.connections.grant}
    assert.equal((await request('connections',{revision:old.revision,expires:old.view.expires??null,command:withdrawal})).status,403)
    const exchange=await (await request('contribution')).json()
    assert.equal((await request('contribution',{workspace:old.revision,revision:exchange.revision,action:{kind:'withdraw'}})).status,403)
    assert.equal((await (await request('contribution')).json()).phase,'invitation')
    const peer=await browser.newPage()
    await peer.goto(url)
    assert.equal((await fetch(new URL('/api/connections',app.url),{headers:{authorization:'Bearer '+new URL(url).hash.slice(1)}})).status,403)
    await Promise.all([desktop,peer].map(p=>press(p,'Allow this connection')))
    await press(desktop,'Use household count question')
    await press(desktop,'Send this question')
    await seen(peer,countQuestion)
    assert(!/Inés|Friday|resilience workshop/.test(await peer.locator('body').innerText()))
    await peer.getByLabel('Interested households').fill('9')
    await press(peer,'Share this answer')
    await press(desktop,'Review contribution')
    await seen(desktop,'Hold the purchase. 3 more expressions of interest would be needed to reach 12.')
    assert(await desktop.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await press(peer,'Withdraw from exchange')
    await seen(desktop,'Exchange closed. Shared details removed.')
    await new Promise(resolve=>setTimeout(resolve,1700))
    assert(!existsSync(launcher))
    await assert.rejects(api(url)('contribution'))
    await press(desktop,'End session')
    await seen(desktop,'Connect to this project')
    assert(!existsSync(launcher))
    assert.equal((await request('contribution')).status,403)
    if(options.workshop){
      await expand(desktop,'Connect to this project')
      await expand(desktop,'Plan a workshop with a team and an email guest')
      await press(desktop,'Copy goal and open workshop')
      await seen(desktop,'Workshop in progress')
      assert(existsSync(join(root,'workshop/organizer/open.html')))
      await press(desktop,'End session')
      await seen(desktop,'Connect to this project')
      assert(!existsSync(join(root,'workshop')))
    }
    await app.close()
    const again=await firstOwner(undefined,true,{},undefined,options)
    try{
      const data=await (await api(again.url)('objectives')).json()
      assert.equal(data.view.current.id,old.view.current.id)
      assert(data.view.current.tasks.some((t:{text:string})=>t.text===task))
      assert(!JSON.stringify(data).includes(countQuestion)&&!JSON.stringify(data).includes('20 minutes on Friday'))
      assert.equal(data.connections.mode,'off')
      assert.deepEqual(errors,[])
    }finally{await again.close()}
  }finally{await browser.close();await close()}
})

test('One service · private work, solo overrides and altered approvals cannot start an external session',async()=>{
  let opened=0
  const unavailable=async()=>{opened++;throw Error('unexpected launch')}
  const {request,root,close}=await owner({connect:unavailable,workshop:unavailable})
  async function send(command:object,path='objectives'){
    const {view,revision}=await (await request('objectives')).json()
    return request(path,{command,revision,expires:view.expires??null})
  }
  try{
    for(const text of ['Keep this private. '+goal,goal]){
      const current=(await (await send({kind:'new',goal:text,criterion})).json()).view.current
      const project=current.id
      const cmd={kind:'connect',project,via:'workshop',approved:true,goal:text}
      if(text===goal){
        for(const patch of [{goal:'A replacement'},{approved:false},{project:'stale'},{extra:true}]){
          assert.equal((await send({...cmd,...patch},'connections')).status,403)
        }
        assert.equal((await send({kind:'need',need:'solo'})).status,200)
      }
      assert.equal((await send(cmd,'connections')).status,403)
      assert.equal((await send({kind:'connect',project,via:'contributor',approved:true},'connections')).status,403)
      assert(!existsSync(join(root,'contributor.html')))
    }
    assert.equal(opened,0)
  }finally{await close()}
})
