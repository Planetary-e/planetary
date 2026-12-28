import test from 'node:test'
import assert from 'node:assert/strict'
import {execution} from '../src/eight/execution.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import type {SoftwareAction} from '../src/eight/software.ts'
import {preview} from '../src/tools/software.ts'
import {hour} from '../src/policy.ts'
import {matchRoutine} from '../src/tools/repeat.ts'

async function scenario(){
  let time=Date.now()
  const state=await change(fresh(time,true),{kind:'new',goal:'Review public figures',criterion:''},time,new AbortController().signal)
  const project=state.selected!
  const thread:ProjectTurn[]=[]
  state.goals[0].thread=thread
  let stored:ReturnType<Parameters<typeof execution>[0]['storage']['read']>
  function start(){
    return execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,
      storage:{read:()=>structuredClone(stored),save:value=>{stored=structuredClone(value)}}})
  }
  let q=start()
  async function turn(message:string,answer:string,route='fictional'){
    const item:ProjectTurn={source:'chatgpt',route,message,answer,at:++time}
    thread.push(item)
    await q.observe(project,item)
  }
  const get=()=>q.snapshot()
  const send=async(software:SoftwareAction,token=get().token,approved=true)=>q.change({project,token,op:'software',software,approved:approved?true:undefined})
  async function add(tool:Awaited<ReturnType<typeof preview>>){
    const item:ProjectTurn={source:'chatgpt',route:'fictional',message:'Make '+tool.program.name,answer:'Check the example',at:++time,work:{kind:'answer',actions:['built','reviewed']}}
    thread.push(item)
    q.proposeTool(project,item,tool)
    const id=get().software!.offer!.id
    await send({kind:'adopt',id})
    return id
  }
  return {turn,send,get,thread,state,add,queue:()=>q,tick:()=>q.tick(),reopen:()=>{q=start()},advance:()=>{time+=169*hour}}
}

test('Mac · infer a formula, approve local use, revise, preserve state across restart and undo',async()=>{
  const {turn,get,send,reopen,thread}=await scenario()
  const ask=(n:number)=>'Cost for '+n+' participants?'
  await turn(ask(2),'11')
  await turn(ask(5),'23')
  assert(!get().software)
  await turn(ask(8),'35')
  const offer=get().software!.offer!
  assert.equal(offer.routine?.formula,'x × 4 + 3')
  assert(!get().software!.active)
  const {id}=offer
  const run={kind:'repeat',message:ask(17),id} as const
  await assert.rejects(send(run))
  await send({kind:'adopt',id})
  await assert.rejects(send(run))
  const stale=get().token
  await send({kind:'automate',id})
  reopen()
  await assert.rejects(send(run,stale))
  await assert.rejects(send(run,get().token,false))
  await assert.rejects(send({...run,message:'Cost for 17 participants? Email it'}))
  const answer=await send(run)
  assert('localResult' in answer&&answer.localResult==='71')
  assert('outside' in answer&&answer.outside)
  assert.equal(thread.length,3)
  assert.equal(get().software!.active?.runs,1)
  await turn(ask(3),'17')
  assert(get().software!.active?.conflict)
  await assert.rejects(send(run))
  await turn(ask(6),'32')
  await turn(ask(9),'47')
  const revision=get().software!.offer!
  assert.equal(revision.routine?.formula,'x × 5 + 2')
  assert(revision.repairOf)
  assert.equal(revision.routine?.changed,3)
  await assert.rejects(send(run))
  await send({kind:'adopt',id:revision.id})
  await send({kind:'automate',id:revision.id})
  const revised=await send({...run,id:revision.id})
  assert('localResult' in revised&&revised.localResult==='87')
  await send({kind:'undo',id:revision.id})
  assert.equal(get().software!.active?.id,id)
  await assert.rejects(send(run))
  await send({kind:'automate',id})
  const restored=await send(run)
  assert('localResult' in restored&&restored.localResult==='71')
  thread.shift()
  assert(!get().software)
  await assert.rejects(send(run))
})

test('Mac · reject a failed prediction, route change, unsafe literal and ambiguous binding',async()=>{
  for(const [request,answer,route] of [['Cost for 8?','38','fictional'],['Cost for 8?','35','other'],['Cost for -8?','35','fictional']]){
    const {turn,get}=await scenario()
    await turn('Cost for 2?','11')
    await turn('Cost for 5?','23')
    await turn(request,answer,route)
    assert(!get().software)
  }
  const rule={id:'a',name:'Fee',pattern:{keys:['x'],parts:['Cost for ','?']},until:5}
  assert(!matchRoutine([rule,rule],'Cost for 8?',1))
  assert(!matchRoutine([rule],'Cost for 8?',5))
})

test('Mac · infer a records view, route an unseen range privately, fail closed after pause or expiry',async()=>{
  const {turn,get,send,reopen,advance}=await scenario()
  await turn('Find delayed item,late A,true B,false','A')
  await turn('Find delayed item,late C,false D,true','D')
  await turn('Find delayed item,late E,true F,false','E')
  const {id}=get().software!.offer!
  await send({kind:'adopt',id})
  const action={kind:'range',id,message:'item\tlate\nPrivate-A\tfalse\nPrivate-B\ttrue'} as const
  const result=await send(action)
  assert('localResult' in result&&typeof result.localResult==='string'&&result.localResult.includes('Private-B')&&!result.localResult.includes('Private-A'))
  assert(!JSON.stringify(get()).includes('Private-'))
  await assert.rejects(send({...action,message:'wrong\tlate\nA\ttrue'}))
  await send({kind:'toggle',id})
  await assert.rejects(send(action))
  await send({kind:'toggle',id})
  reopen()
  assert.equal(get().software!.active!.runs,1)
  advance()
  await assert.rejects(send(action))
  assert(!get().software)
})

test('Mac · grant one projection, refresh only on changes, restart, revoke and stop on failure',async()=>{
  const {add,get,tick,send,reopen}=await scenario()
  const source=await add(await preview(JSON.stringify({purpose:'Open items',views:[{title:'Visible',show:['amount'],where:{field:'open',op:'is',value:true}}]}),
    'Quotes',{amount:2,open:true,note:'Example'},undefined,'records-1'))
  const id=await add(await preview('(data,state)=>({text:JSON.stringify(JSON.parse(data.items)),state:{}})','Report',{items:'[]'}))
  const service=()=>get().software?.active?.service
  const grant={kind:'connectView',id,source,view:0} as const
  await assert.rejects(send({...grant,view:1}))
  await assert.rejects(send(grant,get().token,false))
  await send(grant)
  await tick()
  assert.equal(service()?.last?.text,'[]')
  const insert=(open:boolean)=>send({kind:'run',id:source,input:{open,amount:7,note:'Must stay private'}})
  await insert(false)
  await tick()
  assert.equal(service()?.runs,1)
  await insert(true)
  assert(!service()?.last)
  reopen()
  await tick()
  assert.equal(service()?.last?.text,'[{"amount":7}]')
  await tick()
  assert.equal(service()?.runs,2)
  await send({kind:'remove',id:source,index:1})
  assert(!service()?.last)
  await send({kind:'disconnectView',id})
  await tick()
  assert(!service())
  await send(grant)
  await send({kind:'toggle',id:source})
  await tick()
  assert(!service())
  await send({kind:'toggle',id:source})
  const bad=await add(await preview('(data,state)=>({text:data.items,state:{retained:true}})','Stateful',{items:'[]'}))
  await send({...grant,id:bad})
  await tick()
  await tick()
  assert(service()?.failed)
  assert.equal(service()?.runs,1)
  assert(!service()?.last)
  await send({kind:'forget',id:source})
  assert(!service())
})

test('Mac · bind an existing numeric tool by example, no result retention, no competing routes',async()=>{
  const {add,get,send,reopen}=await scenario()
  const tool=await preview('(data,state)=>({text:String(data.units*data.rate),state:{}})','Invoice',{units:1,rate:2})
  const id=await add(tool)
  const message='Price 24 items at 3 each'
  await assert.rejects(send({kind:'bind',id,message:'Price 24 items'}))
  await send({kind:'bind',id,message})
  await send({kind:'automate',id})
  reopen()
  const answer=await send({kind:'repeat',id,message:'Price 11 items at 9 each'})
  assert('localResult' in answer&&answer.localResult==='99')
  assert(!get().software?.active?.result)
  await assert.rejects(send({kind:'repeat',id,message:'Price 11 items at 9.5 each'}))
  const other=await add({...tool,program:{...tool.program,name:'Second'}})
  await send({kind:'bind',id:other,message})
  await assert.rejects(send({kind:'automate',id:other}))
  await send({kind:'manual',id})
  await send({kind:'automate',id:other})
})

test('Mac · reuse a derived calculation without project wording, inputs or permission',async()=>{
  const {turn,get,send,state,queue}=await scenario()
  await turn('Sensitive 3 units','14')
  await turn('Summarize this project','Ready for a trial')
  await turn('Sensitive 6 units','26')
  await turn('Sensitive 9 units','38')
  const {id}=get().software!.offer!
  await send({kind:'adopt',id})
  await send({kind:'automate',id})
  const second=await change(state,{kind:'new',goal:'Public exercise',criterion:''},Date.now()+100,new AbortController().signal)
  state.goals.push(second.goals.at(-1)!)
  const project=second.selected!
  await send({kind:'reuse',id,target:project})
  state.selected=project
  const copy=get().software!.offer!
  assert(!JSON.stringify(copy).includes('Sensitive'))
  assert(!copy.automatic&&!copy.routine&&!copy.result)
  assert.deepEqual(copy.example,{x:1})
  const apply=async(software:SoftwareAction)=>queue().change({project,token:get().token,op:'software',software,approved:true})
  const run={kind:'run',id:copy.id,input:{x:12}} as const
  await assert.rejects(apply(run))
  await apply({kind:'adopt',id:copy.id})
  await apply(run)
  assert.equal(get().software?.active?.result?.text,'50')
  state.selected=state.goals[0].id
  await send({kind:'forget',id})
  state.selected=project
  assert(!get().software)
})

test('Mac · blank form can carry only approved public captions and selected guest types',async()=>{
  const {add,get,send}=await scenario()
  const id=await add(await preview(JSON.stringify({purpose:'Secret',views:[{title:'Secret',show:['hidden']}],guest:['answer']}),
    'Secret',{hidden:'Secret',answer:'Example'},undefined,'records-1'))
  const blank={kind:'blankForm',id,labels:['Answer']} as const
  const request={...blank,labels:['Answer']}
  await assert.rejects(send(request,get().token,false))
  await assert.rejects(send({...request,labels:['Secret']}))
  await assert.rejects(send({...request,labels:['Answer','Comment']}))
  const result=await send(request)
  assert('blank' in result&&result.blank==='[{"type":"string","label":"Answer"}]')
  await send({kind:'toggle',id})
  await assert.rejects(send(request))
})

test('Mac · reject a result with an executable UI field and preserve the last valid state',async()=>{
  const {add,get,send}=await scenario()
  const tool=await preview(`(data,state)=>({text:'Local',state:{planetaryView:{
    rows:[{count:data.count}],views:[{title:'History',show:['count'],...(data.count<0?{callback:'run'}:{})}]
  }}})`,'Local history',{count:2})
  const id=await add(tool)
  await send({kind:'run',id,input:{count:11}})
  const prior=get().software!.active
  await assert.rejects(send({kind:'run',id,input:{count:-1}}))
  assert.deepEqual(get().software!.active,prior)
})

test('Mac · a second operation can be discovered beside an approved program',async()=>{
  const {add,get,turn,send,queue,state}=await scenario()
  const first=await add(await preview('(input,state)=>({text:String(input.x),state})','First',{x:1}))
  assert(!queue().occupied(state.selected!))
  for(const [x,y] of [[4,15],[5,18],[6,21]])await turn('How much for '+x+' units?',String(y))
  const offer=get().software!.offer!
  assert.equal(offer.routine?.formula,'x × 3 + 3')
  assert(!offer.year)
  await assert.rejects(send({kind:'keepYear',id:offer.id}))
  await send({kind:'adopt',id:offer.id})
  assert.equal(get().software?.others?.[0].active?.id,first)
  await turn('How much for 7 units?','24')
  assert(!get().software?.offer)
})

test('Mac · a new price band must preserve older answers, refuse the gap and roll back',async()=>{
  const {turn,get,send,reopen}=await scenario()
  const message=(x:number)=>'Quote for '+x+' seats?'
  const quote=(x:number)=>3+4*Math.min(10,x)+3*Math.max(0,x-10)
  const example=(x:number)=>turn(message(x),String(quote(x)))
  async function adopt(){
    const id=get().software!.offer!.id
    await send({kind:'adopt',id})
    await send({kind:'automate',id})
    return id
  }
  const run=(id:string,x:number)=>send({kind:'repeat',id,message:message(x)})
  for(const x of [2,5,8])await example(x)
  const before=await adopt()
  const missed=await run(before,17)
  assert('outside' in missed&&missed.outside&&'localResult' in missed&&missed.localResult!==String(quote(17)))
  for(const x of [12,15,19])await example(x)
  assert(get().software!.offer!.routine?.combined)
  const after=await adopt()
  reopen()
  for(const x of [3,5,7,13,17,18]){
    const answer=await run(after,x)
    assert('localResult' in answer&&answer.localResult===String(quote(x)))
  }
  for(const x of [1,9,10,11,20])await assert.rejects(run(after,x))
  await send({kind:'undo',id:after})
  assert.equal(get().software!.active?.id,before)
  await assert.rejects(run(before,5))
})
