import { gemmaId } from '../src/effort.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { applyMessage,decide,projectMessage,type Work } from '../src/collaboration.ts'
import { topMatches } from '../src/match-priority.ts'
import { assessOffer,weakMatch,teamInputs,strongMatch,combine,type Selection } from '../src/team.ts'

function example(i:number):Work{
  return {id:randomUUID(),objective:'Pick a dye',criteria:'One that passes both',expires:Date.now()+100000+i,
    offer:{id:randomUUID(),model:false,text:'OFFER_'+i},invitation:randomUUID(),decision:'accepted',
    task:randomUUID(),request:{text:'PRIVATE_QUESTION_'+i,model:false},
    response:{text:'ANSWER_'+i,source:'SOURCE_'+i,model:gemmaId,team:true}}
}
function setup(){
  const rows=[0,1,2].map(i=>({work:example(i),revision:10,available:true}))
  const selected:Selection[]=rows.map(({work:w,revision},i)=>({peer:'peer'+i,scope:randomUUID(),revision,work:w.id,task:w.task!}))
  const events:string[]=[]
  const members=new Map(selected.map(({peer,scope},i)=>[peer,{scope,evidence:()=>rows[i],async refresh(){events.push(peer)}}]))
  const data={approved:true as const,selected:selected.slice(0,2)}
  return {rows,selected,events,members,data}
}
test('candidate threshold withholds absent, invalid and weak signed scores',()=>{
  for(const s of [-1,0,383/512,'0.8',undefined,NaN,Infinity,1.1])assert(!strongMatch(s))
  for(const s of [384/512,0.82,1])assert(strongMatch(s))
})
test('the contributor must intentionally grant joint processing as well as local inference',()=>{
  for(const allow of [false,true]){
    const b=example(0)
    delete b.response
    const a=structuredClone(b)
    const cmd={action:'replyWork' as const,text:'response',source:'log',model:true}
    assert.throws(()=>decide(b,'b',{...cmd,team:true,model:false},Date.now()))
    assert.equal(b.response,undefined)
    decide(b,'b',allow?{...cmd,team:true}:cmd,Date.now())
    const body=projectMessage(b,'b','result',randomUUID(),Date.now())
    assert.equal(JSON.stringify(body).includes('"team"'),allow)
    applyMessage(a,'a',body,Date.now())
    assert.equal(a.response?.team,allow?true:undefined)
    assert.throws(()=>applyMessage(a,'a',body,Date.now()))
  }
})
test('synthesis fetches only approved answers and sources for one objective and uses the earliest expiry',()=>{
  const {selected,members,rows}=setup()
  const {data,expires}=teamInputs([selected[1],selected[0]],members,Date.now())
  assert.equal(expires,rows[0].work.expires)
  assert.deepEqual(JSON.parse(data),{goal:'Pick a dye',criterion:'One that passes both',
    contributions:[{answer:'ANSWER_1',evidence:'SOURCE_1'},{answer:'ANSWER_0',evidence:'SOURCE_0'}]})
  assert.equal(JSON.parse(teamInputs(selected,members,Date.now()).data).contributions.length,3)
  assert.throws(()=>teamInputs(selected,members,expires))
  for(const refs of [[selected[0]],[selected[1],selected[1]],selected.concat(selected[0])]){
    assert.throws(()=>teamInputs(refs,members,Date.now()))
  }
  for(const change of [{revision:3},{peer:'other'},{work:randomUUID()},{task:randomUUID()},{scope:selected[1].scope},{team:true},{source:'fake'}]){
    assert.throws(()=>teamInputs([{...selected[0],...change},selected[1]],members,Date.now()))
  }
  for(const change of [{closed:'withdrawn'},{outcome:'accepted'},{decision:'declined'},{criteria:'other'},{objective:'other'},
    {human:{}},{declined:true},{clarification:{}},{response:{model:true}},{response:{team:true,model:false}},
    {response:{...rows[1].work.response,model:true}}]){
    const old=rows[1].work
    rows[1].work={...old,...change} as Work
    assert.throws(()=>teamInputs(selected,members,Date.now()))
    rows[1].work=old
  }
  rows[0].available=false
  assert.throws(()=>teamInputs(selected,members,Date.now()))
})
test('a late draft cannot outlive edits, cancellation, outages, withdrawal or loss of enrollment',async()=>{
  for(const fault of ['edit','revision','offline','revoke','timeout','late','none']){
    const {events,rows,members,data}=setup()
    const control=new AbortController()
    const start=async()=>({
      closed:false,async close(){events.push('closed')},async choose(){
        events.push('draft')
        if(fault==='edit')rows[0].work.response!.text='Changed'
        if(fault==='revision')rows[0].revision++
        if(fault==='offline')rows[1].available=false
        if(fault==='revoke')rows[1].work.closed='withdrawn'
        if(fault==='timeout')control.abort()
        if(fault==='late')members.get('peer0')!.refresh=async()=>{rows[0].available=false}
        return JSON.stringify({proposal:'Jade',evidence:'Both',question:'None'})
      }
    })
    const pending=combine(data,members,control.signal,start)
    if(fault==='none'){
      assert.equal((await pending).answer.proposal,'Jade')
      assert.deepEqual(events,['peer0','peer1','draft','closed','peer0','peer1'])
    }else await assert.rejects(pending)
    assert(events.includes('closed'))
  }
})

function offerSetup(){
  const {members,events,rows,selected}=setup()
  const row=rows[0]
  const {peer,scope,work,revision}=selected[0]
  const offer=randomUUID()
  row.work={id:work,objective:'PRIVATE',criteria:'OTHER',expires:Date.now()+100000,
    offer:{id:offer,text:'Released service',model:gemmaId}}
  const data={peer,scope,work,revision,offer,approved:true as const,need:'One service'}
  return {members,events,row,data}
}
test('weak match review is confined to the relay band',()=>{
  for(const s of [-1,0,0.699,'0.73',0.75,1,1.1,null,undefined,NaN])assert(!weakMatch(s))
  for(const s of [0.7,359/512,383/512])assert(weakMatch(s)&&!strongMatch(s))
})
test('offer assessment requires both grants and the exact live verified workspace',async()=>{
  for(const change of [{approved:false},{scope:'elsewhere'},{work:randomUUID()},{offer:randomUUID()},
    {peer:'peer1'},{revision:9},{model:true},{effort:'high'},{text:'injected'},{need:''},{need:'x'.repeat(241)}]){
    const {members,data,events}=offerSetup()
    await assert.rejects(assessOffer({...data,...change} as typeof data,members,new AbortController().signal,
      async()=>{events.push('started');throw Error()}))
    assert.deepEqual(events,[])
  }
  for(const fault of ['expired','closed','invited','unavailable','unapproved']){
    const {members,data,row,events}=offerSetup()
    if(fault==='expired')row.work.expires=Date.now()
    if(fault==='closed')row.work.closed='withdrawn'
    if(fault==='invited')row.work.invitation=randomUUID()
    if(fault==='unavailable')row.available=false
    if(fault==='unapproved')row.work.offer!.model=false
    await assert.rejects(assessOffer(data,members,new AbortController().signal,
      async()=>{events.push('started');throw Error()}))
    assert.deepEqual(events,[])
  }
})
test('offer assessment releases only a current bounded suggestion and never invites',async()=>{
  for(const fault of ['none','changed','withdrawal','offline','cancel','invalid','extra']){
    const {members,data,row,events}=offerSetup()
    const control=new AbortController()
    const result={comparison:'The requested service is offered.',verdict:'supported'}
    let job:any
    const pending=assessOffer(data,members,control.signal,async()=>({
      closed:false,async close(){events.push('close')},async choose(input){
        job=input
        if(fault==='changed')row.work.offer!.text='Changed'
        if(fault==='withdrawal')members.get(data.peer)!.refresh=async()=>{row.work.offer!.model=false}
        if(fault==='offline')row.available=false
        if(fault==='cancel')control.abort()
        if(fault==='invalid')return JSON.stringify({...result,verdict:'invite'})
        if(fault==='extra')return JSON.stringify({...result,invite:true})
        return JSON.stringify(result)
      }
    }))
    if(fault==='none'){
      assert.deepEqual((await pending).answer,result)
      assert.deepEqual(events,['peer0','close','peer0'])
    }else await assert.rejects(pending)
    assert(events.includes('close'))
    assert.equal(job.applicability,true)
    assert.deepEqual(JSON.parse(job.data),{need:data.need,offer:'Released service'})
    assert(!row.work.invitation)
  }
})
test('top scores include ties and never compete across private descriptions',()=>{
  const results=topMatches([
    {id:'a',score:0.73,need:'one'},{id:'b',score:0.73,need:'one'},{id:'c',score:0.72,need:'one'},
    {id:'d',score:0.95,need:'two'},{id:'e',score:0.91,need:'two'},{id:'f',score:0.99,need:''},
    {id:'g',score:NaN,need:'three'},{id:'h',score:1.2,need:'one'}])
  assert.deepEqual([...results],['a','b','d'])
})
test('a pending relay allowance cannot outlive owner cancellation or start a model',async()=>{
  const {members,data,events}=offerSetup()
  const controller=new AbortController()
  let ready!:()=>void
  const waiting=new Promise<void>(resolve=>{ready=resolve})
  members.get(data.peer)!.refresh=async(signal?:AbortSignal)=>{
    assert(signal)
    ready()
    await new Promise<void>((_,reject)=>signal.addEventListener('abort',()=>reject(signal.reason),{once:true}))
  }
  const pending=assessOffer(data,members,controller.signal,async()=>{events.push('started');throw Error()})
  await waiting
  controller.abort()
  await assert.rejects(pending,{name:'AbortError'})
  assert.deepEqual(events,[])
})

import { teamProgress } from '../src/team-progress.ts'

test('alpha groups only matching live objectives and counts reviews separately from delivery',()=>{
  const now=Date.now(),a=example(0),b=example(1),c=example(2)
  const rows=[a,b,c].map((work,i)=>({peer:'peer'+i,scope:randomUUID(),revision:0,view:{work}}))
  delete c.response
  c.decision='declined'
  b.outcome='rejected'
  const first=teamProgress(rows,now)
  assert.deepEqual([first.replies,first.reviewed,first.declined],[2,1,1])
  assert(!first.key?.includes(a.objective!))
  for(const field of ['criteria','objective'] as const){
    const changed=structuredClone(rows)
    changed[1].view.work[field]='Unrelated'
    assert.deepEqual(teamProgress(changed,now),{mixed:true})
  }
  rows[0].revision++
  assert.notEqual(teamProgress(rows,now).key,first.key)
  a.closed='withdrawn'
  assert.equal(teamProgress(rows,now).replies,1)
  b.expires=now
  assert.equal(teamProgress(rows,now).replies,0)
  c.closed='expired'
  assert.equal(teamProgress(rows,now).goal,undefined)
})

test('alpha never counts a mailbox connection as a model contribution',()=>{
  const w:Work={id:randomUUID(),objective:'Something private',criteria:'One answer',expires:Date.now()+10000,
    human:{body:'Only Sam',link:{channel:'email',expires:Date.now()+5000,thread:randomUUID(),status:'declined'}}}
  const result=teamProgress([{view:{work:w},revision:1,scope:randomUUID(),peer:'mina'}],Date.now())
  assert.deepEqual([result.replies,result.mail,result.declined],[0,1,1])
  assert(!result.key?.includes('Only Sam'))
})

test('objective review compares the previous first-open rule and live group rule on paired snapshots',async()=>{
  const {paired}=await import('../scripts/intelligence/compare.ts')
  const now=Date.now(),a=example(0),b=example(1)
  const snapshots:[Work[],string|undefined][]=[
    [[a,b],a.id],[[{...a,closed:'withdrawn'},b],b.id],
    [[a,{...b,objective:'A different task'}],undefined],
    [[a,{...b,criteria:'A different criterion'}],undefined],
    [[{...a,expires:now},b],b.id],[[{...a,closed:'expired'}],undefined]
  ]
  const baseline=snapshots.map(([ws,id])=>ws.find(w=>!w.closed)?.id===id)
  const alpha=snapshots.map(([ws,id])=>teamProgress(ws.map((work,i)=>({
    peer:'peer'+i,scope:'scope'+i,revision:0,view:{work}
  })),now).goal?.id===id)
  assert.deepEqual(paired(baseline,alpha),{total:6,baseline:3,current:6,gained:3,lost:0})
})

import {canWithdrawSearch,reviewSearches,trackSearch,type Search} from '../src/search-review.ts'
import {attentionToday,availableToday,configureAttention,countInvitation,recommendRetry} from '../src/availability.ts'
import type {ChannelView,Organizer} from '../src/contracts.ts'

test('search review groups alternatives and reevaluates only current routes',()=>{
  const now=1000
  function row(peer:string,fit:number){
    const channel:ChannelView={stage:'matched',fit,team:peer,expires:1100,verified:false,unavailable:false,closing:false,pending:false}
    const view:Organizer={role:'a',work:{id:peer,objective:'Goal',criteria:'One',expires:1100}}
    return {peer,channel,scope:peer,view}
  }
  const rows=[row('a',.9),row('b',.81),row('c',.71)]
  const searches=Object.fromEntries(rows.map(({peer})=>[peer,{scope:peer,work:peer,need:peer==='c'?'room':'sound'}]))
  const review=()=>reviewSearches(rows,searches,now)
  const solo=()=>reviewSearches([rows[1]],searches,now).refine
  rows[1].channel.fit=.79
  assert.equal(solo(),'b')
  assert.equal(review().refine,undefined)
  for(const flags of [{fit:.8},{pending:true},{reserve:true},{unavailable:true},{paused:true},{closing:true},{expires:1000}]){
    const alt={...rows[1],channel:{...rows[1].channel,...flags}}
    assert.equal(reviewSearches([alt],searches,now).refine,undefined)
  }
  assert.equal(reviewSearches([rows[1]],{},now).refine,undefined)
  rows[1].channel.fit=.81
  assert.equal(review().distinct,2)
  assert.deepEqual(review().missing,['c'])
  assert.equal(review().advice.get('b'),'wait')
  rows[0].view.work!.decision='declined'
  assert.equal(review().advice.get('b'),'review')
  rows[0].view.work!.decision=undefined
  rows[0].view.work!.criteria='Other'
  assert.equal(review().advice.get('b'),'review')
  rows[1].scope='replaced'
  assert(!review().advice.has('b'))
  rows[0].channel.unavailable=true
  assert.deepEqual(review().missing,['a','c'])
  assert.equal(reviewSearches(rows,searches,1100).distinct,0)
})

test('a search can be withdrawn only before contact on the original live route',()=>{
  const work={id:'a',expires:500}
  const channel:ChannelView={stage:'listing',team:'a',expires:500,verified:false,unavailable:false,closing:false,pending:false}
  assert(canWithdrawSearch(work,channel,499))
  assert(canWithdrawSearch(work,{...channel,stage:'matched'},499))
  assert(!canWithdrawSearch(work,channel,500))
  for(const patch of [{stage:'requested'},{stage:'active'},{closing:true},{pending:true},{expires:501},{team:undefined}] as const)
    assert(!canWithdrawSearch(work,{...channel,...patch},499))
  assert(!canWithdrawSearch({...work,closed:'withdrawn'},channel,499))
  assert(!canWithdrawSearch({...work,invitation:'sent'},channel,499))
})

import {backupObjective,reserveOnce,type PrepareBackup} from '../src/backup.ts'
import {DatabaseSync} from 'node:sqlite'
import {Blocked} from '../src/policy.ts'

test('private invitation limits count once per review, never replenish on rollback and clear on opt-out',()=>{
  const midnight=86400000
  assert.equal(countInvitation(undefined,0),undefined)
  for(const n of [-1,.5,4,NaN])assert.throws(()=>configureAttention(undefined,n,0),Blocked)
  const used=countInvitation(configureAttention(undefined,1,midnight),midnight)
  assert.deepEqual(used,{day:1,used:1,limit:1})
  assert.throws(()=>countInvitation(used,midnight-1),Blocked)
  assert(!availableToday(used,2*midnight-1))
  const raised=configureAttention(used,2,midnight)
  assert(availableToday(raised,midnight))
  assert(!availableToday(configureAttention(countInvitation(raised,midnight),1,midnight),midnight))
  assert.deepEqual(attentionToday(used,2*midnight),{day:2,used:0,limit:1})
  assert.equal(configureAttention(used,0,midnight),undefined)
})
test('retry advice is local to an explicit refusal and live alternatives for the same wording',()=>{
  assert(!recommendRetry(.78,.78,1,30))
  assert(recommendRetry(.78,.78,1,31))
  assert(!recommendRetry(.78,.78,2,31))
  assert(recommendRetry(.8,.85,2,12))
  const searches:Record<string,Search>={}
  const expires=3600000
  const rows=['one','two','three'].map((peer,i)=>{
    trackSearch(searches,peer,{work:peer,scope:peer,need:i===2?'other':'same'})
    const channel:ChannelView={stage:i?'matched':'active',team:peer,expires,fit:i?.77:.81,
      verified:false,closing:false,pending:false,unavailable:false}
    const view:Organizer={role:'a',work:{id:peer,objective:'Goal',criteria:'One',expires}}
    return {peer,channel,scope:peer,view}
  })
  searches.one.need=''
  const warnings=(now=0)=>[...reviewSearches(rows,searches,now).caution]
  assert.deepEqual(warnings(),[])
  rows[0].view.work!.decision='declined'
  assert.deepEqual(warnings(),['two'])
  assert.deepEqual(warnings(expires),[])
  rows[0].channel.paused=true
  assert.deepEqual(warnings(),[])
  rows[0].channel.paused=false
  rows[1].view.work!.criteria='Other'
  assert.deepEqual(warnings(),[])
  rows[1].view.work!.criteria='One'
  rows[0].scope='replaced'
  assert.deepEqual(warnings(),[])
})

test('one refused route can be replaced without inheriting messages, authority or extra time',()=>{
  const {selected,members,rows}=setup()
  const sources=selected.map(({task,...ref})=>ref)
  const cmd:PrepareBackup={action:'prepareBackup',approved:true,sources}
  const run=(input=cmd,now=Date.now())=>backupObjective(input,'reserve',p=>members.get(p),now)
  assert.throws(()=>run(),Blocked)
  const refused=rows[2].work
  delete refused.response
  assert.throws(()=>run(),Blocked) // silence does not count
  refused.declined=true
  const {work,refusal}=run()
  assert.equal(refusal,refused.id)
  assert(!sources.some(ref=>ref.work===work.id))
  assert.deepEqual(work,{id:work.id,objective:refused.objective,criteria:refused.criteria,
    expires:Math.min(...rows.map(r=>r.work.expires))})
  assert.throws(()=>run(cmd,work.expires),Blocked)
  assert.throws(()=>run({...cmd,approved:false} as unknown as PrepareBackup),Blocked)
  assert.throws(()=>run({...cmd,expires:Date.now()+1000} as PrepareBackup),Blocked)
  assert.throws(()=>run({...cmd,sources:[sources[0],sources[0],sources[2]]}),Blocked)
  for(const patch of [{peer:'reserve'},{scope:'old'},{revision:9},{work:randomUUID()}]){
    assert.throws(()=>run({...cmd,sources:[{...sources[0],...patch},...sources.slice(1)]}),Blocked)
  }
  rows[0].available=false
  assert.throws(()=>run(),Blocked)
  rows[0].available=true
  const saved=rows[0].work
  for(const patch of [{criteria:'different'},{objective:'other'},{closed:'withdrawn' as const},
    {outcome:'accepted' as const},{response:undefined},{expires:0}]){
    rows[0].work={...saved,...patch}
    assert.throws(()=>run(),Blocked)
  }
  rows[0].work=saved
  delete refused.declined
  delete refused.request
  delete refused.task
  refused.decision='declined'
  assert.equal(run().refusal,refused.id)
})

test('one-use refusal markers survive a shorter reply and roll back failed preparation',()=>{
  const db=new DatabaseSync(':memory:')
  const record={work:{id:randomUUID(),expires:150},refusal:randomUUID(),refusalExpires:200}
  try{
    assert.throws(()=>reserveOnce(db,record,100,()=>{throw Error('interrupted')}),/interrupted/)
    reserveOnce(db,record,100,()=>{})
    const stored=db.prepare('SELECT * FROM backup_used').get()!
    assert.notEqual(stored.id,record.refusal)
    assert.equal(stored.expires,200)
    const later={...record,work:{id:randomUUID(),expires:200}}
    assert.throws(()=>reserveOnce(db,later,160,()=>assert.fail()),Blocked)
    assert.throws(()=>reserveOnce(db,later,200,()=>assert.fail()),Blocked)
  }finally{db.close()}
})
