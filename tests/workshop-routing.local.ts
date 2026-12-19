import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFile} from 'node:child_process'
import {chromium,type Page} from 'playwright'
import {launch} from '../scripts/shared-goal.ts'

async function press(p:Page,name:string) {
  const button=p.getByRole('button',{name,exact:true})
  await button.waitFor()
  const response=p.waitForResponse(r=>r.request().method()==='POST')
  await button.click()
  const r=await response
  if(!r.ok())throw Error(name+' · '+(await r.json()).error)
}
async function inspect(url:string,peer:string){
  const [origin,token]=url.split('/#')
  const headers={authorization:'Bearer '+token,'planetary-peer':peer,origin,'content-type':'application/json'}
  const endpoint=origin+'/api'
  const state=await (await fetch(endpoint,{headers})).json()
  const {revision,scope}=state
  return {state,post:async(command:object)=>fetch(endpoint,{method:'POST',headers,body:JSON.stringify({revision,scope,command})})}
}
async function offer(p:Page,minutes:string) {
  await p.getByLabel('I can check the equipment list').check()
  assert(await p.getByRole('button',{name:'Offer to check both'}).isDisabled())
  await p.getByLabel('I can check volunteer shifts').check()
  await p.getByRole('combobox').selectOption(minutes)
  await press(p,'Offer to check both')
}
test('one live contact, refusal, a fresh newcomer and one private venue reply',{timeout:260000},async()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-routing-'))
  const start=Date.now(),deadline=start+600000
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try {
    const run=await launch(root,4990,deadline,true)
    try{
      const names=['lee','mina','noa']
      const errors:string[]=[]
      async function open(url:string){
        const p=await browser.newPage({viewport:{width:390,height:844}})
        p.on('pageerror',err=>errors.push(err.name))
        p.setDefaultTimeout(92000)
        await p.goto(url)
        return p
      }
      const [alex,lee,mina,noa]=await Promise.all([run.alex,...names.map(n=>run.contributors[n])].map(open))
      for(const name of names) {
        const {post}=await inspect(run.contributors[name],name)
        assert.equal((await post({action:'publishHelp'})).status,400)
        assert.equal((await post({action:'openWindow',minutes:1,tools:true,roster:false})).status,400)
      }
      await offer(lee,'1')
      await offer(mina,'5')
      await offer(noa,'5')
      const select=(name:string)=>alex.getByLabel('Peer workspace',{exact:true}).selectOption(name)
      for(const id of 'ABC')await alex.getByLabel('Slot '+id,{exact:true}).check()
      await press(alex,'Save my checks')
      await press(alex,'Find a contributor')
      await alex.getByRole('button',{name:'Request private channel'}).waitFor()
      for(const name of ['noa','mina']){
        await select(name)
        await press(alex,'Use my checks for this route')
        await press(alex,'Find a contributor')
        await alex.getByRole('button',{name:'Request private channel'}).waitFor()
      }
      const leeMatch=await inspect(run.alex,'lee')
      assert.equal(leeMatch.state.channel.matchUntil,(await inspect(run.contributors.lee,'lee')).state.channel.receiveUntil)
      assert(leeMatch.state.channel.matchUntil>Date.now())
      await press(alex,'Request private channel')
      const blocked=await inspect(run.alex,'noa')
      assert.equal((await blocked.post({action:'requestChannel'})).status,400)
      assert.equal((await inspect(run.contributors.noa,'noa')).state.channel.stage,'listing')
      await press(mina,'Allow private channel')
      await press(alex,'Verify and read offer')
      await press(alex,'Invite Mina')
      await press(mina,'Decline invitation')
      await alex.getByText(/Declined. The goal/).waitFor()
      assert.equal((await (await inspect(run.alex,'mina')).post({action:'offerInvitation'})).status,400)
      await lee.getByText(/Closed. Past recipients/).waitFor()
      const expired=await inspect(run.alex,'lee')
      assert.equal(expired.state.trial.routes.current,undefined)
      assert(expired.state.channel.matchUntil<=Date.now())
      assert.equal(expired.state.trial.routes.choices.find((c:{name:string})=>c.name==='lee').status,'Match expired')
      assert.equal((await expired.post({action:'requestChannel'})).status,400)
      await select('noa')
      await press(alex,'Request private channel')
      await press(noa,'Allow private channel')
      await press(alex,'Verify and read offer')
      await press(alex,'Invite Noa')
      await press(noa,'Accept invitation')
      await press(alex,'Send question')
      for(const id of 'ABD')await noa.getByLabel('Slot '+id,{exact:true}).check()
      await press(noa,'Send my checks')
      await press(alex,'Send one email')
      const [request]=run.mail.box.inbox()
      assert(request.body.includes('go to Noa.')&&!/Mina|Lee/.test(request.body))
      const active=await inspect(run.alex,'noa')
      const cutoff=active.state.view.work.expires
      assert(cutoff<deadline && cutoff===active.state.channel.expires)
      assert(request.body.includes(new Date(cutoff).toISOString()))
      const body='Available B, C, D. You may share the choice.'
      await new Promise<void>((ok,fail)=>{
        const child=execFile('python3',['tests/ordinary-mail.py'],e=>e?fail(Error('Mail failed')):ok())
        child.stdin!.end(JSON.stringify({...run.mail.account,inbox:join(root,'venue','inbox'),body}))
      })
      await press(alex,'Check test email')
      await press(alex,'Confirm and share B')
      await noa.getByText('Selected slot B',{exact:true}).waitFor()
      const elapsed=Date.now()-start
      for(const name of names){
        const {state}=await inspect(run.contributors[name],name)
        assert(!JSON.stringify(state).includes(body))
        const w=state.view.work
        if(name==='lee')assert(w.closed&&!w.task&&!w.selection)
        if(name==='mina')assert(w.decision==='declined'&&!w.request&&!w.selection)
        if(name==='noa')assert(w.selection==='B'&&w.request.model===false)
      }
      assert.equal(run.mail.box.inbox().length,2)
      assert.deepEqual(errors,[])
      console.log({elapsed,owners:4,invited:2,tasks:1,venueRequests:1,selected:'B'})
    }finally{await run.close()}
  }finally{await browser.close();rmSync(root,{recursive:true,force:true})}
})
