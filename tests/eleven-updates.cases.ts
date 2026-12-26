import test from 'node:test'
import assert from 'node:assert/strict'
import {specialists} from '../src/eight/specialists.ts'
import {nodeAgent} from '../src/eight/node-agent.ts'
import {display,change,fresh} from '../src/objective/workspace.ts'
import {execution} from '../src/eight/execution.ts'
import {allRoles,type ProjectTurn} from '../src/eight/mac-roles.ts'
import {preview} from '../src/tools/software.ts'
import {records,projectRows} from '../src/tools/record-view.ts'
import {candidate} from '../src/eight/conversation-update.ts'
import type {SoftwareAction} from '../src/eight/software.ts'
import {hour} from '../src/policy.ts'

const fields={item:'string',team:'string',included:'boolean'}
async function scenario(){
  let time=Date.now(),route='account-a'
  const state=await change(fresh(time,true),{kind:'new',goal:'Arrange a fictional review',criterion:''},time,new AbortController().signal)
  const project=state.selected!
  let stored:ReturnType<Parameters<typeof execution>[0]['storage']['read']>
  const start=()=>execution({state:()=>state,roles:()=>allRoles(route),available:()=>true,clock:()=>time,storage:{read:()=>structuredClone(stored),save(value){stored=structuredClone(value)}}})
  const q=start()
  const view=q.snapshot
  const send=async(software:SoftwareAction,token=view().token)=>q.change({project,op:'software',token,approved:true,software})
  const spec={purpose:'Private demonstration',views:[{title:'Red',show:Object.keys(fields),where:{field:'team',op:'is',value:'Red'}}]}
  const tool=await preview(JSON.stringify(spec),'Private review',{item:'Example',team:'Red',included:true},undefined,'records-1')
  const turn:ProjectTurn={source:'chatgpt',route,message:'Create a view',answer:'Check this',at:time,work:{kind:'answer',actions:['built','reviewed']}}
  const thread=state.goals[0].thread=[turn]
  q.proposeTool(project,turn,tool)
  const id=view().software!.offer!.id
  await send({kind:'adopt',id})
  const active=()=>view().software!.active!
  function answer(message:string,patch:object,current=true){
    const channel=q.chatChannel(project,route)!
    channel.updates.receive(JSON.stringify({patch,current}))
    const t:ProjectTurn={source:'chatgpt',route,message,answer:'Check this',at:++time,work:{kind:'answer',actions:['reviewed']}}
    thread.push(t)
    channel.finish(t)
  }
  return {start,q,view,send,id,project,active,thread,answer,route,changeRoute:()=>{route='account-b'},expire:()=>{time+=169*hour}}
}

test('Chat edits require an exact source, isolated opt-in, current token and separate repair approval',async()=>{
  const {q,view,send,id,project,active,answer,route}=await scenario()
  assert(!q.chatChannel(project,route))
  await send({kind:'run',id,input:{item:'PrivateEntry',team:'Red',included:true}})
  await send({kind:'watch',id})
  assert(!q.chatChannel('other',route))
  assert(!q.chatChannel(project,'account-b'))
  const schema=q.chatChannel(project,route)!.updates.fields()
  assert.deepEqual(schema,fields)
  assert(!JSON.stringify(schema).includes('PrivateEntry'))
  answer('Add Chalk to Red.',{item:'Chalk',team:'Red',included:true})
  const token=view().token
  assert(view().software?.chat?.pending)
  await send({kind:'ignoreUpdate',id})
  await assert.rejects(send({kind:'applyUpdate',id},token))
  assert.equal(active().runs,1)
  answer('Add Chalk to Red.',{item:'Chalk',team:'Red',included:true})
  await send({kind:'applyUpdate',id})
  assert.equal(active().runs,2)
  answer('Chalk has withdrawn.',{item:'Chalk',included:false},false)
  const pending=view().software!.chat!.pending!
  assert.equal(pending.visible,true)
  assert.equal(pending.current,false)
  assert.equal(pending.index,1)
  const visible=()=>projectRows(active().program,active().result!.state)[0].rows.length
  await send({kind:'applyUpdate',id})
  assert.equal(visible(),2)
  assert.equal(records(active().program,active().result!.state).length,2)
  const offer=view().software!.offer!
  assert(offer)
  assert.equal(active().id,id)
  await send({kind:'adopt',id:offer.id})
  assert.equal(visible(),1)
  assert(!view().software!.chat?.id)
  await send({kind:'undo',id:offer.id})
  assert.equal(visible(),2)
  assert.equal(records(active().program,active().result!.state).length,2)
  await q.close()
})

test('Uncertain matches, invalid types, and unknown authority are refused without writing',async()=>{
  const {active,send,id,q}=await scenario()
  const input={item:'Deck',team:'Blue',included:true}
  for(const [text,patch] of [['Deck-2',input],['Deck',{item:'Deck',team:'Blue'}],['Deck',{...input,send:true}],
    ['Deck',{...input,included:'false'}],['HighDeck',input],['Deck',{...input,item:'Other'}]]){
    assert(!candidate(active(),String(text),JSON.stringify({patch,current:true})))
  }
  await send({kind:'run',id,input})
  await send({kind:'run',id,input})
  assert(!candidate(active(),'Drop Deck',JSON.stringify({patch:{item:'Deck',included:false},current:false})))
  await q.close()
})

test('Revocation, stale review, competing edits, pause, lost evidence and expiry invalidate suggestions',async()=>{
  for(const cause of ['stop','route','message','manual','pause','erase','expiry']){
    const {q,send,id,answer,view,changeRoute,thread,expire,project,route}=await scenario()
    await send({kind:'watch',id})
    answer('Add Chalk to Red.',{item:'Chalk',team:'Red',included:true})
    const token=view().token
    const channel=q.chatChannel(project,route)!
    if(cause==='stop')await send({kind:'unwatch',id})
    if(cause==='route')changeRoute()
    if(cause==='message')thread.push({...thread[0],message:'Ignore that.'})
    if(cause==='manual')await send({kind:'run',id,input:{item:'Other',team:'Green',included:true}})
    if(cause==='pause')await send({kind:'toggle',id})
    if(cause==='erase')thread.length=0
    if(cause==='expiry')expire()
    await assert.rejects(send({kind:'applyUpdate',id},token))
    assert(!view().software?.chat?.pending)
    if(cause!=='message')assert(!channel.updates.fields())
    await q.close()
  }
})

test('A repair is void after an intervening edit, reset, pause or removal, even with a new token',async()=>{
  for(const kind of ['reset','remove','toggle','undo'] as const){
    const {q,send,id,answer,view}=await scenario()
    await send({kind:'run',id,input:{item:'Deck',team:'Red',included:true}})
    await send({kind:'watch',id})
    answer('Add Chalk to Red.',{item:'Chalk',team:'Red',included:true})
    await send({kind:'applyUpdate',id})
    answer('Chalk has withdrawn.',{item:'Chalk',included:false},false)
    await send({kind:'applyUpdate',id})
    const offer=view().software!.offer!
    assert(offer.repairOf)
    await send(kind==='remove'?{kind,id,index:0}:{kind,id})
    assert(!view().software?.offer)
    await assert.rejects(send({kind:'adopt',id:offer.id}))
    await q.close()
  }
})

test('Stopping updates during specialist consultation prevents a second disclosure',{timeout:5000},async()=>{
  const {q,send,id,project,route}=await scenario()
  await send({kind:'watch',id})
  const {updates}=q.chatChannel(project,route)!
  const now=Date.now()
  const state=await change(fresh(now,true),{kind:'new',goal:'Arrange a fictional review',criterion:''},now,new AbortController().signal)
  const replies=[
    {mode:'delegate',reply:'Checking.'},{route:'local',question:''},
    {proposal:'Set aside a red desk.',evidence:'Owner request',question:'none'},
    {decision:'consult',feedback:'Check the draft.'},{finding:'Suitable.'},{decision:'accept',feedback:'none'}
  ]
  const calls:string[]=[]
  const worker=nodeAgent(async()=>({async close(){},async choose(job){
    calls.push(JSON.stringify(job))
    if(calls.length===5)await send({kind:'unwatch',id})
    return JSON.stringify(replies[calls.length-1])
  }}))
  worker.submit({kind:'ask',project:state.selected!,message:'Help me arrange the desks.',previous:null,approved:true},
    display(state,now),()=>true,undefined,undefined,undefined,undefined,'project',false,[],updates)
  await worker.whenIdle()
  assert.equal(calls.length,5)
  assert.equal(calls.filter(s=>s.includes('Fields in order')).length,1)
  assert(updates.signal?.aborted)
  assert(!worker.status()?.outcome)
  await worker.close()
  await q.close()
})

test('Restart restores approved records without the pending change or disclosure grant',async()=>{
  const {start,q,send,id,answer,view,thread,project,route}=await scenario()
  await send({kind:'watch',id})
  await assert.rejects(send({kind:'invite',id,to:'guest@example.test',question:'Update?',blank:false}),/Stop chat/)
  answer('Add Chalk to Red.',{item:'Chalk',team:'Red',included:true})
  await send({kind:'applyUpdate',id})
  answer('Chalk has withdrawn.',{item:'Chalk',included:false},false)
  assert(view().software?.chat?.pending)
  await q.close()
  const restored=start()
  const book=restored.snapshot().software!
  assert(!book.chat?.pending&&!book.chat?.id&&!restored.chatChannel(project,route))
  assert.deepEqual(records(book.active!.program,book.active!.result!.state),[{item:'Chalk',team:'Red',included:true}])
  thread.splice(1,1)
  assert.deepEqual(restored.snapshot().software!.active!.result!.state,{rows:[]})
  await restored.close()
})

test('A reviewer patch cannot become a specialist brief or consultation history',async()=>{
  let calls=0
  const loop=specialists(()=>({async choose(){
    calls++
    return JSON.stringify({decision:'consult',feedback:JSON.stringify({patch:{item:'Deck'},current:true})})
  }}),()=>{},()=>assert.fail('Consultation disclosed'))
  await assert.rejects(loop.engine('reviewer').choose({instructions:'Review',data:'{}'},new AbortController().signal),/specialist brief/)
  assert.equal(calls,1)
  assert.deepEqual(loop.done,[])
})

test('Removing a chat source withdraws only dependent rows after manual changes and a rule rollback',async()=>{
  const {q,send,id,answer,view,thread,active,project,route}=await scenario()
  const manual={item:'Manual',team:'Red',included:true}
  await send({kind:'run',id,input:manual})
  await send({kind:'watch',id})
  answer('Add Chalk to Red.',{item:'Chalk',team:'Red',included:true})
  await send({kind:'applyUpdate',id})
  answer('Add Book to Red.',{item:'Book',team:'Red',included:true})
  await send({kind:'applyUpdate',id})
  answer('Chalk has withdrawn.',{item:'Chalk',included:false},false)
  await send({kind:'applyUpdate',id})
  const repair=view().software!.offer!.id
  await send({kind:'adopt',id:repair})
  await send({kind:'undo',id:repair})
  await send({kind:'run',id,input:{...manual,item:'Extra'}})
  await send({kind:'remove',id,index:0})
  await send({kind:'watch',id})
  const inFlight=q.chatChannel(project,route)!
  assert(inFlight.updates.fields())
  thread.splice(1,1)
  const items=()=>records(active().program,active().result!.state).map(r=>r.item)
  assert.deepEqual(items(),['Book','Extra'])
  assert(!inFlight.updates.fields())
  thread.splice(1,1)
  assert.deepEqual(items(),['Extra'])
  await send({kind:'reset',id})
  assert(!active().rowSources)
  await q.close()
})
