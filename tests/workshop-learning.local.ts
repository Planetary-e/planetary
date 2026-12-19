import { test } from 'node:test'
import assert from 'node:assert/strict'
import { manual, reply } from './workshop-mail.ts'
import { tmpdir } from 'node:os'
import { existsSync, readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Page } from 'playwright'
import { rehearse } from '../scripts/workshop-learning.ts'

async function press(p:Page,name:string) {
  const button=p.getByRole('button',{name,exact:true})
  await button.waitFor()
  const response=p.waitForResponse(r=>r.request().method()==='POST')
  await button.click()
  const r=await response
  if(!r.ok())throw Error(name+' · '+(await r.json()).error)
}
async function inspect(url:string){
  const [origin,token]=url.split('/#')
  const headers={authorization:'Bearer '+token,origin,'content-type':'application/json'}
  const endpoint=origin+'/api'
  const state=await (await fetch(endpoint,{headers})).json()
  const {revision,scope}=state
  return {state,post:async(command:object)=>fetch(endpoint,{method:'POST',headers,body:JSON.stringify({revision,scope,command})})}
}
async function mark(p:Page,ids:string){
  for(const id of ids)await p.getByLabel('Slot '+id,{exact:true}).check()
}
const control=process.env.PLANETARY_LEARNING_CONTROL==='1'
const disjoint=process.env.PLANETARY_NO_OVERLAP==='1'
assert(!(control&&disjoint))
test(control?'same goals without learning':'two separate goals with one voluntary lesson of each kind',{timeout:440000},async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const roots:string[]=[],errors:string[]=[]
  let oldScope='',oldThread='',oldTask=''
  try{
    await rehearse(disjoint?5050:control?5030:5010,async(round,root,session)=>{
      const start=Date.now(),first=round==='workshop'
      roots.push(root)
      const actions=[0,0]
      const [a,b]=await Promise.all([session.alex,session.lee].map(async (url,index)=>{
        const p=await browser.newPage({viewport:{width:390,height:844}})
        p.on('request',req=>{if(req.method()==='POST')actions[index]++})
        p.on('pageerror',err=>errors.push(err.name))
        p.setDefaultTimeout(105000)
        await p.goto(url)
        return p
      }))
      const fresh=await inspect(session.alex)
      assert(!fresh.state.view.work && fresh.state.channel.stage==='idle')
      assert.notEqual(fresh.state.scope,oldScope)
      assert.notEqual(session.mail.thread,oldThread)
      oldScope=fresh.state.scope
      oldThread=session.mail.thread
      assert.equal(session.mail.box.inbox().length,0)
      assert.equal((await fresh.post({action:'workshopLesson',choice:'reviewRoles'})).status,400)
      if(!first&&!control){
        assert(!existsSync(roots[0]))
        const m=fresh.state.trial.learning
        assert(m.enabled && m.limit===70 && !m.roles && m.affordable==='ACD')
        await press(a,'Correct my limit to €50')
        await a.getByText(/Corrected limit €50 · Within budget today CD/).waitFor()
        assert.equal((await fresh.post({action:'workshopLesson',choice:'forgetLimit'})).status,400)
      }
      if(control)assert(!fresh.state.trial.learning.enabled&&!fresh.state.trial.learning.limit)
      await mark(a,first?'ABC':'CD')
      await press(a,'Save my checks')
      await press(b,'Publish availability')
      await press(a,'Find a contributor')
      await press(a,'Request private channel')
      await press(b,'Allow private channel')
      await press(a,'Verify and read offer')
      await press(a,control?'Invite Lee':'Invite and ask about role history')
      const pending=await inspect(session.alex)
      assert.equal((await pending.post({action:'workshopLesson',choice:'reviewRoles'})).status,400)
      await press(b,control?'Accept invitation':'Accept and allow role history')
      if(!first&&!control){
        await press(a,'Review earlier responsibilities')
        await a.getByText(/Lee now checks the van only/).waitFor()
        await press(a,'Clear any role note')
        await press(a,'Forget my limit')
      }
      await press(a,'Send question')
      await mark(b,first?'ABD':disjoint?'AB':'ACD')
      await press(b,'Send my checks')
      if(!first&&!control){
        if(disjoint){
          await a.getByText(/No common slot/).waitFor()
          const stop=await inspect(session.alex)
          const prevented=await stop.post({action:'askVenue'})
          assert.equal(prevented.status,400)
          assert.match((await prevented.json()).error,/No common slot/)
          assert.equal(session.mail.box.inbox().length,0)
          await press(a,'Restore manual review')
          await a.getByRole('button',{name:'Send one email'}).waitFor()
          assert.equal(session.mail.box.inbox().length,0)
          await a.close()
          await b.close()
          console.log({round,disjoint,emails:0,elapsed:Date.now()-start})
          return true
        }
        await a.getByText('Common slots · CD',{exact:true}).waitFor()
        await press(a,'Restore manual review')
        const s=(await inspect(session.alex)).state
        assert(!s.trial.learning.roles&&!s.trial.learning.limit&&!s.trial.learning.enabled)
        assert(!s.trial.learning.overlap)
      }
      await press(a,'Send one email')
      const [mail]=session.mail.box.inbox()
      assert.equal(mail.body.includes('loading access and a volunteer'),!first)
      const body=first?'Available A, C, D. You may share the choice.':'Available B, D. You may share the choice.'
      await reply(join(root,'venue'),session.mail,body)
      await press(a,'Check test email')
      const choice=first?'A':'D'
      await press(a,'Confirm and share '+choice)
      await b.getByText('Selected slot '+choice,{exact:true}).waitFor()
      const elapsed=Date.now()-start
      const peer=(await inspect(session.lee)).state
      assert.equal(peer.view.work.mutual,!control)
      assert.equal(peer.trial.learning,undefined)
      assert.equal(peer.view.work.request.text.includes('van'),!first)
      assert(!JSON.stringify(peer).includes(body))
      assert.notEqual(peer.view.work.task,oldTask)
      oldTask=peer.view.work.task
      if(first&&!control){
        await press(a,'Remember my €70 limit')
        await press(a,'Check for overlap before email')
        await press(a,'Remember Lee checked equipment and shifts')
        await a.getByText(/Lee checked equipment and volunteer shifts/).waitFor()
      }
      for(const file of ['workshop.sqlite','roles.sqlite']){
        const db=readFileSync(join(root,'organizer/node-a',file))
        for(const marker of [body,mail.body,oldTask,oldThread,'Lee checked equipment','Check for a common slot'])assert(!db.includes(marker))
      }
      for(const p of [a,b]){
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        await p.close()
      }
      console.log(JSON.stringify({control,round,choice,elapsed,actions,includingReview:Date.now()-start}))
      return true
    })
    assert.equal(roots.length,2)
    assert(roots.every(root=>!existsSync(root)))
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})

test('email checklist on the same two goals',async()=>{
  for(const pickup of [false,true]){
    const root=mkdtempSync(join(tmpdir(),'planetary-checklist-'))
    try{
      const result=pickup?await manual(root,'CD','ACD','BD',true):await manual(root,'ABC','ABD','ACD')
      assert.equal(result.result,pickup?'D':'A')
      assert(result.onTime)
      console.log({pickup,...result})
    }finally{rmSync(root,{recursive:true,force:true})}
  }
})
