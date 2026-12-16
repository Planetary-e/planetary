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
    response:{text:'ANSWER_'+i,source:'SOURCE_'+i,model:true,team:true}}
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
    {human:{}},{declined:true},{clarification:{}},{response:{model:true}},{response:{team:true,model:false}}]){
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
    offer:{id:offer,text:'Released service',model:true}}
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
