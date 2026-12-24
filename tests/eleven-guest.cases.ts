import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {change,fresh} from '../src/objective/workspace.ts'
import {execution} from '../src/eight/execution.ts'
import {composed} from '../src/eight/related.ts'
import {preview} from '../src/tools/software.ts'
import {slots,type SoftwareAction} from '../src/eight/software.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import {mailbox} from '../src/mailbox.ts'
import {alexAddress,samAddress,mailboxWindow,sendLoopbackEmail} from '../src/mail.ts'

const spec={purpose:'Review replies',views:[{title:'By topic',show:['topic','note'],groupBy:'topic'}],guest:['note']}
const example={topic:'private',note:'private note'}
async function workspace(){
  let time=Date.now()
  const state=await change(fresh(time,true),{kind:'new',goal:'Arrange tool returns',criterion:''},time,new AbortController().signal)
  const project=state.selected!
  const queue=execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,storage:{read:()=>undefined,save(){}}})
  const view=queue.snapshot
  const send=async(software:SoftwareAction,token=view().token)=>queue.change({project,op:'software',token,approved:true,software})
  async function create(name:string,code=JSON.stringify(spec)){
    const turn:ProjectTurn={source:'chatgpt',message:'Make '+name,answer:'Review this example.',at:time,work:{kind:'answer',actions:['built','reviewed']}}
    ;(state.goals[0].thread??=[]).push(turn)
    queue.proposeTool(project,turn,await preview(code,name,example,undefined,'records-1'))
    const id=view().software!.offer?.id
    if(!id)return view().software!.active!.id
    await send({kind:'adopt',id})
    return id
  }
  const id=await create('Open questions')
  await send({kind:'run',id,input:example})
  const ask=async(blank=false)=>{
    await send({kind:'invite',id,to:samAddress,question:'Do you have the spare tools?',blank})
    return view().guest!
  }
  return {queue,state,view,send,id,ask,create,advance:()=>{time+=mailboxWindow}}
}

async function post(url:string,body:object,origin=new URL(url).origin){
  return fetch(url,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(body)})
}

test('Guest · forwarded URL alone reveals nothing, constrained reply awaits review, replay and stale grants fail',async()=>{
  const {queue,view,send,id,ask,advance}=await workspace()
  try{
    const {url,pin,email}=await ask(true)
    const key=url.split('#')[1]
    assert(!email.includes(pin)&&!email.includes('private note'))
    const page=await (await fetch(url)).text()
    assert(!page.includes('spare tools')&&!page.includes(pin)&&!page.includes(key))
    assert.equal((await post(url,{key,pin:'wrong'})).status,403)
    assert.equal((await post(url,{key,pin},'http://127.0.0.1:42')).status,403)
    const result=await (await post(url,{key,pin})).json()
    assert.deepEqual(result.fields,{note:'string'})
    assert(!JSON.stringify(result).includes('topic'))
    assert.equal((await post(url,{key,pin})).status,403)
    const proof=result.proof
    for(const input of [{},{note:' '},{note:7},{note:'yes',topic:'override'},{note:'\u202e'}]){
      assert.equal((await post(url,{key,proof,input})).status,403)
    }
    const token=view().token
    const input={note:'Only the spare handle.'}
    const receipt=await (await post(url,{key,proof,input})).json()
    assert.deepEqual(receipt,{received:true,sample:{field1:'string'}})
    assert.equal((await post(url,{key,proof,input})).status,403)
    assert.deepEqual(view().guest?.reply,input)
    assert.deepEqual(view().software?.active?.result?.state.rows,[example])
    await assert.rejects(send({kind:'run',id,input:example},token))
    await send({kind:'run',id,input:{topic:'Return',...input}})
    assert(!view().guest)
    const next=await ask()
    assert.equal((await post(next.url,{key,proof,input})).status,403)
    advance()
    assert.equal((await post(next.url,{key:next.url.split('#')[1],pin:next.pin})).status,403)
    assert(!view().guest)
    const third=await ask()
    await send({kind:'revoke',id})
    await assert.rejects(fetch(third.url))
  }finally{await queue.close()}
})

test('Guest · ordinary loopback SMTP reply changes the reviewed view without enrollment or inference',async()=>{
  const db=new DatabaseSync(':memory:'),secret=randomUUID(),incoming:Buffer[]=[]
  const box=await mailbox(db,0,secret,undefined,(raw,to)=>{if(to===alexAddress)incoming.push(raw)})
  const {queue,view,send,id,ask}=await workspace()
  try{
    const {email,url}=await ask()
    const thread=email.match(/Message-ID: <([^@]+)@/)![1]
    box.connection('invite',{thread,channel:'email',expires:Date.now()+mailboxWindow})
    box.decide(thread,'email','accept')
    await sendLoopbackEmail(box.smtpPort,secret,{id:thread,thread,channel:'email',from:alexAddress,to:samAddress,body:email.split('\r\n\r\n')[1]})
    assert(box.delivered(thread,'email'))
    await box.reply(thread,'email','I returned the handle on Monday.')
    const raw=incoming.shift()!
    await assert.rejects(send({kind:'reply',id,raw:Buffer.from(raw.toString().replace(samAddress,'other@example.test')).toString('base64')}))
    await send({kind:'reply',id,raw:raw.toString('base64')})
    assert.equal(view().guest?.body,'I returned the handle on Monday.')
    assert.equal((await fetch(url)).status,403)
    assert.equal(view().software!.active!.runs,1)
    await send({kind:'run',id,input:{topic:'Return',note:view().guest!.body!}})
    assert.equal(view().software!.active!.result!.text,'By topic · 2')
    assert(!view().guest)
  }finally{await queue.close();await box.close();db.close()}
})

test('Records · sibling tools, source loss, paused use and unsafe layouts',async()=>{
  const {queue,view,send,id,create}=await workspace()
  try{
    assert.equal(await create('Identical copy'),id)
    assert.equal(queue.library().length,1)
    assert.equal(queue.findPrograms(view().project!)[0].name,'Open questions')
    const other=await create('Other work',JSON.stringify({...spec,purpose:'Track an independent group'}))
    assert.equal(queue.library().length,2)
    await send({kind:'toggle',id:other})
    await assert.rejects(send({kind:'run',id:other,input:example}))
    assert.equal(slots(view().software).find(s=>s.active!.id===id)!.active!.runs,1)
    await send({kind:'forget',id})
    assert.equal(view().software!.active!.id,other)
    assert(!view().software!.active!.result)
    for(const invalid of [{...spec,send:true},{...spec,guest:['unknown']},{...spec,views:[{title:'Fake',show:['topic'],html:'x'}]}]){
      await assert.rejects(preview(JSON.stringify(invalid),'Bad',example,undefined,'records-1'))
    }
  }finally{await queue.close()}
})

test('Composition · two checked views without authority or data transfer, no cycles, stale versions rejected',async()=>{
  const {queue,view,send,id,create}=await workspace()
  try{
    const query=await create('Find needs',JSON.stringify({...spec,views:[{title:'Matching',show:['note'],where:{field:'topic',op:'is',value:'private'}}]}))
    await send({kind:'run',id:query,input:{topic:'other',note:'not visible'}})
    await assert.rejects(send({kind:'link',id,query,first:1,second:0}))
    await send({kind:'link',id,query,first:0,second:0})
    const get=(key:string)=>slots(view().software).find(s=>s.active!.id===key)!.active!
    const source=get(id),target=get(query)
    assert.deepEqual(composed(source,target,source.link!).rows,[{note:'private note'}])
    await assert.rejects(send({kind:'link',id:query,query:id,first:0,second:0}))
    await send({kind:'toggle',id:query})
    assert.throws(()=>composed(source,get(query),source.link!))
    await send({kind:'forget',id:query})
    assert(!view().software!.active!.link)
    assert.equal(view().software!.active!.runs,1)
  }finally{await queue.close()}
})

test('Reuse · separately approved project copy strips guest surface and data, cannot outlive source',async()=>{
  const {queue,state,view,send,id}=await workspace()
  try{
    const second=await change(state,{kind:'new',goal:'Arrange delivery',criterion:''},Date.now(),new AbortController().signal)
    state.goals.push(second.goals.at(-1)!)
    const project=second.selected!
    await assert.rejects(send({kind:'reuse',id,target:'unknown'}))
    await send({kind:'reuse',id,target:project})
    state.selected=project
    const copy=view().software!.offer!
    assert(!JSON.stringify(copy).includes('private note'))
    assert(!JSON.parse(copy.program.code).guest)
    const apply=async(software:SoftwareAction)=>queue.change({project,token:view().token,op:'software',software,approved:true})
    await assert.rejects(apply({kind:'run',id:copy.id,input:example}))
    await apply({kind:'adopt',id:copy.id})
    assert(!view().software!.active!.result)
    await apply({kind:'run',id:copy.id,input:{topic:'target',note:'separate'}})
    state.selected=state.goals[0].id
    assert.deepEqual(view().software!.active!.result!.state.rows,[example])
    await send({kind:'forget',id})
    state.selected=project
    assert(!view().software)
  }finally{await queue.close()}
})

test('Guest · switching away and back without loading the panel cannot restore a request',async()=>{
  const {queue,view,state,ask}=await workspace()
  try{
    const grant=await ask()
    const old=state.selected
    state.selected='elsewhere'
    queue.reconcile()
    state.selected=old
    queue.reconcile()
    assert(!view().guest)
    await assert.rejects(fetch(grant.url))
  }finally{await queue.close()}
})

test('Reuse · a forward revision keeps a copy, undo past the released revision permanently withdraws it',async()=>{
  const {queue,state,view,send,create}=await workspace()
  try{
    const other=await change(state,{kind:'new',goal:'Arrange delivery',criterion:''},Date.now(),new AbortController().signal)
    state.goals.push(other.goals.at(-1)!)
    const project=other.selected!
    const second=await create('Open questions',JSON.stringify({...spec,purpose:'Second revision'}))
    await send({kind:'reuse',id:second,target:project})
    state.selected=project
    const copy=view().software!.offer!.id
    await queue.change({project,token:view().token,op:'software',software:{kind:'adopt',id:copy},approved:true})
    state.selected=state.goals[0].id
    await send({kind:'undo',id:second})
    state.goals[0].thread!.pop()
    assert(!queue.library().some(t=>t.id===copy))
    const first=view().software!.active!.id
    await send({kind:'reuse',id:first,target:project})
    await create('Open questions',JSON.stringify({...spec,purpose:'Another revision'}))
    assert(queue.library().some(t=>t.project===project&&t.review))
  }finally{await queue.close()}
})
