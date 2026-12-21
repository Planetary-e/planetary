import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium,type Page } from 'playwright'
import { readFileSync } from 'node:fs'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstOwner } from '../scripts/first-owner.ts'
import { localChannel,resumePair,rehearsal } from '../scripts/objective-pair.ts'
import { countQuestion } from '../src/objective/contract.ts'

const deps=process.env.PLANETARY_PAIR_DEPS
const goal='Plan a community energy resilience workshop and collective purchasing of battery lamps for households'
const criterion='A report with an independent count and a host'
const press=(p:Page,name:string)=>p.getByRole('button',{name,exact:true}).click()
const seen=(p:Page,text:string)=>p.getByText(text,{exact:true}).waitFor()
test('Objective pair · mobile owner, test email and separate contributor over '+(deps?'local Resonance':'a transport double'),{timeout:205000},async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const app=await rehearsal(deps?localChannel('../resonance',deps):run=>run({
    until:Date.now()+600000,close(){},async send(_,packet){return structuredClone(packet)}
  }))
  try{
    const errors:string[]=[]
    async function open(url:string){
      const page=await browser.newPage({viewport:{width:375,height:790}})
      page.setDefaultTimeout(15000)
      page.on('pageerror',e=>errors.push(e.name))
      await page.route('**/*',r=>{
        if(new URL(r.request().url()).origin===new URL(url).origin)return r.continue()
        errors.push('nonlocal')
        return r.abort()
      })
      await page.goto(url)
      return page
    }
    const [a,b]=await Promise.all([open(app.owner.url),open(app.peer.url)])
    assert.notEqual(a.context(),b.context())
    const peerKey=new URL(app.peer.url).hash.slice(1)
    for(const url of [a.url(),b.url()]){
      for(const path of ['/api/first','/api/objectives']){
        const r=await fetch(new URL(path,url),{headers:{authorization:'Bearer '+peerKey}})
        assert.equal(r.status,403)
      }
    }
    await a.getByLabel('What would you like to accomplish?').fill(goal)
    await a.getByLabel('How will you know it worked?').fill(criterion)
    await press(a,'Start objective')
    if(process.env.PLANETARY_OBJECTIVE_LIVE==='1'){
      await a.getByText('Review local AI input',{exact:true}).click()
      const answer=a.waitForResponse(r=>r.url().endsWith('/api/objectives')&&r.request().method()==='POST',{timeout:125000})
      await press(a,'Ask Gemma once')
      const current=(await (await answer).json()).view?.current
      assert.equal(current?.usage?.calls,1)
      console.log('Offline Gemma usage',current.usage)
      assert(!current.grounding.blocked)
    }
    await press(a,'Simulate asking Noa')
    await seen(a,'Withdraw Noa')
    const start=performance.now()
    await Promise.all([press(a,'Allow this connection'),press(b,'Allow this connection')])
    await press(a,'Use household count question')
    const connected=performance.now()
    assert.equal(await a.getByLabel('Question to share').inputValue(),countQuestion)
    await press(a,'Send this question')
    await seen(b,countQuestion)
    const received=performance.now()
    const result=await fetch(new URL('/api/contribution',b.url()),{headers:{authorization:'Bearer '+peerKey}})
    const state=await result.json()
    assert.deepEqual(Object.keys(state).sort(),['now','phase','question','revision','until'])
    assert.equal(state.question,countQuestion)
    assert(!(await b.locator('body').innerText()).includes('Noa'))
    await b.getByLabel('Interested households').fill('9')
    await press(b,'Share this answer')
    await press(a,'Review contribution')
    await seen(a,'Hold the purchase. 3 more expressions of interest would be needed to reach 12.')
    const reviewed=performance.now()
    const download=a.waitForEvent('download')
    await press(a,'Download private report')
    const report=readFileSync(await (await download).path(),'utf8')
    assert(report.includes('45-minute')&&report.includes('€456'))
    assert(!report.includes(countQuestion)&&!report.includes('3 more expressions'))
    for(const page of [a,b])assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await press(b,'Withdraw from exchange')
    await Promise.all([a,b].map(p=>seen(p,'Exchange closed. Shared details removed.')))
    assert.equal(await a.getByText(/3 more expressions/).count(),0)
    assert.equal(await b.getByText(countQuestion).count(),0)
    await seen(a,'Withdraw Noa')
    console.log('Browser milestones in ms · allow, ask, reply and review, withdraw',
      [connected-start,received-connected,reviewed-received,performance.now()-reviewed].map(Math.round))
    assert.deepEqual(errors,[])
  }finally{await browser.close();await app.close()}
})

test('Objective pair · a second tab cannot open a connection against an obsolete plan during inference',{timeout:15000},async()=>{
  let notify!:()=>void,release!:()=>void
  const ready=new Promise<void>(r=>{notify=r}),stop=new Promise<void>(r=>{release=r})
  let started=false
  const app=await rehearsal(async()=>{started=true},{
    reason:async()=>{notify();await stop;throw Error('offline')}
  })
  try{
    function client(url:string){
      const {origin,hash}=new URL(url)
      const headers={authorization:'Bearer '+hash.slice(1),'content-type':'application/json',origin}
      return (route:string,data?:object)=>fetch(origin+'/api/'+route,{headers,
        method:data?'POST':'GET',body:data?JSON.stringify(data):undefined})
    }
    const a=client(app.owner.url),b=client(app.peer.url)
    const get=async()=>await (await a('objectives')).json()
    const first=await get()
    const state=await (await a('objectives',{revision:first.revision,expires:first.view.expires,
      command:{kind:'new',goal,criterion}})).json()
    const revision=(await (await b('contribution')).json()).revision
    const action={kind:'allow',approved:true}
    assert.equal((await b('contribution',{revision,action})).status,200)
    const pending=a('objectives',{revision:state.revision,expires:state.view.expires,
      command:{kind:'reason',approved:true,context:state.view.current.context}})
    await ready
    const second=await get()
    assert.equal((await a('contribution',{workspace:second.revision,revision,action})).status,403)
    assert.equal((await a('contribution',{workspace:state.revision,revision,action:{kind:'withdraw'}})).status,200)
    release()
    assert.equal((await pending).status,403)
    assert(!started)
  }finally{release();await app.close()}
})

test('Alpha 6 · take a saved project into a paired session, keep the reply out of persistent memory',
  {timeout:140000},async()=>{
  const base=mkdtempSync(join(tmpdir(),'six-pair-')),prior=process.env.PLANETARY_RUNTIME
  const root=join(base,'alpha-six')
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  let solo:Awaited<ReturnType<typeof firstOwner>>|undefined
  let pair:Awaited<ReturnType<typeof resumePair>>|undefined
  try{
    process.env.PLANETARY_RUNTIME=root
    solo=await firstOwner(undefined,true)
    const page=await browser.newPage({viewport:{width:375,height:812}})
    page.setDefaultTimeout(15000)
    const objective='Find research partners and a host for a repair workshop.'
    await page.goto(solo.url)
    await page.getByLabel('What would you like to accomplish?').fill(objective)
    await page.getByLabel('How will you know it worked?').fill('Confirm a workshop facilitator. Internal reference AX-419.')
    await press(page,'Start objective')
    await seen(page,'New objective')
    await press(page,'Simulate asking Noa')
    await seen(page,'Withdraw Noa')
    await solo.close()
    solo=undefined
    process.env.PLANETARY_RUNTIME=base
    pair=await resumePair(deps?localChannel('../resonance',deps):run=>run({
      until:Date.now()+600000,close(){},async send(_,packet){return structuredClone(packet)}
    }))
    await page.goto(pair.owner.url)
    await seen(page,'Withdraw Noa')
    const peer=await browser.newPage()
    page.setDefaultTimeout(20000)
    peer.setDefaultTimeout(20000)
    await peer.goto(pair.peer.url)
    await Promise.all([press(page,'Allow this connection'),press(peer,'Allow this connection')])
    const question='Is the workshop ramp accessible?'
    const answer='The ramp is closed for repair. Ask the venue about another entrance.'
    await page.getByLabel('Question to share').fill(question)
    await press(page,'Send this question')
    await seen(peer,question)
    assert(!/AX-419|Noa|independent partner/.test(await peer.locator('body').innerText()))
    await peer.getByLabel('Your answer',{exact:true}).fill(answer)
    await press(peer,'Share this answer')
    await press(page,'Review contribution')
    await page.getByText(answer,{exact:false}).first().waitFor()
    await press(peer,'Withdraw from exchange')
    await seen(page,'Exchange closed. Shared details removed.')
    await pair.close()
    pair=undefined
    process.env.PLANETARY_RUNTIME=root
    solo=await firstOwner(undefined,true)
    await page.goto(solo.url)
    await seen(page,'Withdraw Noa')
    const current=await page.locator('body').innerText()
    assert(current.includes(objective))
    assert(!current.includes(answer)&&!current.includes(question))
    const {origin,hash}=new URL(solo.url)
    const saved=await fetch(origin+'/api/objectives',{headers:{authorization:'Bearer '+hash.slice(1)}})
    assert(saved.ok)
    const stored=await saved.json()
    assert.equal(stored.view.current.goal,objective)
    assert(!stored.paired&&!JSON.stringify(stored).includes(answer)&&!JSON.stringify(stored).includes(question))
  }finally{
    await pair?.close()
    await solo?.close()
    await browser.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(base,{recursive:true,force:true})
  }
})
