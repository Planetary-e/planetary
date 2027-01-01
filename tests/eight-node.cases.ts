import {compareOffers,method,reserve} from '../src/eight/negotiation.ts'
import {formatJob} from '../src/qwen.ts'
import type {TestContext} from 'node:test'
import {allRoles,conversationText} from '../src/eight/mac-roles.ts'
import {assistant,type Command} from '../src/eight/assistant.ts'
import {budget} from '../src/eight/project-budget.ts'
import {macPlan} from '../src/eight/mac-plan.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setImmediate,setTimeout as delay} from 'node:timers/promises'
import {firstOwner} from '../scripts/first-owner.ts'
import {nodeAgent} from '../src/eight/node-agent.ts'
import {fresh,change,display,forBackup} from '../src/objective/workspace.ts'

const goal='Develop an open-source European consortium with a commercial partner'
const now=Date.now()
const signal=new AbortController().signal
async function settled(node:ReturnType<typeof nodeAgent>){
  for(let i=0;i<500;i++){
    const job=node.status()
    if(job&&(job.waiting||job.ms!==undefined)){
      assert.equal(job.error,undefined)
      return job
    }
    await delay(10)
  }
  assert.fail('Node did not finish its step')
}
const project=()=>change(fresh(now,true),{kind:'new',goal,criterion:'Review the first draft.'},now,signal)
const ask=(project:string,message:string)=>({kind:'ask',project,message,previous:null,approved:true as const})

test('personal node starts empty, has no pretend recipients and invalidates drafts with their sources',async()=>{
  const state=await project()
  const id=state.selected!
  const note={text:'Meeting at noon.',source:'Owner',id:'one',project:id,until:now+60000,state:'confirmed' as const}
  state.notes.push(note,{...note,id:'other',text:'Exclude other project.',project:'another'})
  const view=display(state,now).current!
  assert(!view.contacts.length&&!view.canAskGuest)
  assert(!view.report.includes('FICTIONAL'))
  const saved=await change(state,{kind:'keepLocalDraft',project:id,text:'Meet before lunch.',approved:true},now,signal)
  assert.deepEqual(display(saved,now).current?.localDraft?.sources,['one'])
  saved.goals[0].thread=[{at:now,source:'local',sources:['one'],message:'When?',answer:'Noon.'}]
  assert(!forBackup(saved,['one']).goals[0].thread)
  assert(!display(saved,now+60001).current?.localDraft)
  assert(!display(forBackup(saved,['one']),now).current?.localDraft)
  const removed=await change(saved,{kind:'forgetNote',id:'one'},now,signal)
  assert(!display(removed,now).current?.localDraft)
  assert.deepEqual(await change(saved,{kind:'erase'},now,signal),fresh(now,true))
})

test('real dispatcher limits both initial and follow-up context, rejects replays, clears on invalidation',async()=>{
  const state=await project()
  const id=state.selected!
  const note={text:'Tuesday',source:'Owner',id:'one',project:id,until:now+60000,state:'confirmed' as const}
  state.notes.push(note,{...note,id:'two',text:'Secret A',project:'elsewhere'},
    {...note,id:'three',text:'Secret B',state:'unverified'},{...note,id:'four',text:'Secret C',until:now-1})
  const view=display(state,now)
  const inputs:string[]=[]
  let valid=true
  // Only the model is a double in this boundary test.
  const worker=nodeAgent(async()=>({async close(){},async choose(input){
    inputs.push(JSON.stringify(input))
    return 'greeting' in (input as object)?'{"mode":"delegate","reply":""}':'{"route":"owner","question":"Which format?"}'
  }}))
  const cmd=ask(id,'Prepare a draft')
  worker.submit(cmd,view,()=>valid)
  assert.throws(()=>worker.submit(cmd,view,()=>valid))
  await setImmediate()
  const prior=worker.status()!
  assert.equal(prior.outcome?.route,'owner')
  assert.throws(()=>worker.submit(cmd,view,()=>valid))
  worker.submit({...ask(id,'Short briefing'),previous:prior.id},view,()=>valid)
  await setImmediate()
  assert.equal(inputs.length,4)
  assert.match(inputs[3],/Tuesday/)
  assert.match(inputs[3],/Which format/)
  assert(!inputs.join().includes('Secret'))
  assert.equal(worker.status()?.until,prior.until)
  valid=false
  assert(!worker.status())
  await worker.close()
})

test('late inference after cancel cannot post results',async()=>{
  const view=display(await project(),now)
  let finish!:(value:string)=>void
  const deferred=new Promise<string>(resolve=>{finish=resolve})
  let closed=false
  const node=nodeAgent(async()=>({async close(){closed=true},async choose(){return deferred}}))
  node.submit(ask(view.current!.id,goal),view,()=>true)
  await setImmediate()
  node.discard()
  finish('{"mode":"chat","reply":"Late result"}')
  await node.close()
  assert(closed&&!node.status())
})

test('local HTTP job requires owner, origin, revision, explicit local mode and exact project',async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'node-owner-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const app=await firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:['gemma']}
  },true)
  try{
    const {origin,hash}=new URL(app.url)
    const headers={authorization:'Bearer '+hash.slice(1),origin,'content-type':'application/json'}
    const get=async()=>await (await fetch(origin+'/api/objectives',{headers})).json()
    let state=await get()
    const post=(path:string,command:unknown,revision=state.revision,from=origin)=>fetch(origin+'/api/'+path,{
      headers:{...headers,origin:from},method:'POST',body:JSON.stringify({revision,expires:null,command})})
    assert.equal(state.view.notes.length,0)
    const initial=state.revision
    assert((await post('objectives',{kind:'new',goal:'17 * 23',criterion:''})).ok)
    state=await get()
    const cmd=ask(state.view.current.id,'17 * 23')
    assert(!(await fetch(origin+'/api/agent')).ok)
    assert(!(await post('agent',cmd,initial)).ok)
    assert(!(await post('agent',cmd,state.revision,'https://example.invalid')).ok)
    assert(!(await post('agent',{...cmd,approved:false})).ok)
    assert(!(await post('agent',{...cmd,project:'other'})).ok)
    assert(!(await post('agent',{...cmd,provider:'external'})).ok)
    assert((await post('agent',cmd)).ok)
    const job=(await get()).node.job
    assert.equal(job.outcome.text,'391')
    assert.equal(job.usage.completed,0)
    assert(!(await post('agent',cmd)).ok)
    assert(!(await post('agent',{kind:'cancel',id:'wrong'})).ok)
    assert((await post('agent',{kind:'cancel',id:job.id})).ok)
    assert((await post('assist',{kind:'assist',request:{op:'manual'}})).ok)
    state=await get()
    assert(!state.node.enabled&&!state.node.job)
    assert.equal(state.view.current.thread[0].answer,'391')
    assert.equal(state.view.current.thread[0].source,'local')
    assert(!(await post('agent',cmd)).ok)
  }finally{
    await app.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})

test('Talker returns before blocked reasoning, answers concurrently and cannot change the active job',async()=>{
  const view=display(await project(),now)
  let finish!:(s:string)=>void
  const judge=new Promise<string>(resolve=>{finish=resolve})
  let starts=0,stops=0
  const node=nodeAgent(async()=>{
    starts++
    return {async close(){stops++},async choose(input){
      const request=input as {greeting?:boolean,data:string}
      if(!request.greeting)return judge
      const {stage}=JSON.parse(request.data)
      return stage?'{"mode":"chat","reply":"Still checking."}':'{"mode":"delegate","reply":"I will check the timing."}'
    }}
  })
  node.prewarm()
  node.prewarm()
  await setImmediate()
  node.submit(ask(view.current!.id,goal),view,()=>true)
  const initial=node.status()!
  assert.equal(initial.ms,undefined)
  await setImmediate()
  assert.equal(initial.talker,'I will check the timing.')
  assert.equal(initial.stage,'judgment')
  const question={kind:'aside',approved:true,id:initial.id,message:'How is it going?'} as Parameters<typeof node.submit>[0]
  assert.throws(()=>node.submit({...question,id:'stale'},view,()=>true))
  for(let i=0;i<5;i++){
    node.submit(question,view,()=>true)
    assert.throws(()=>node.submit(question,view,()=>true))
    await setImmediate()
    assert.equal(initial.aside?.reply,'Still checking.')
  }
  assert.equal(initial.earlier?.length,4)
  assert.equal(initial.message,goal)
  assert.equal(initial.outcome,undefined)
  finish('{"route":"owner","question":"Which format?"}')
  await setImmediate()
  assert.equal(node.status()?.outcome?.route,'owner')
  assert.throws(()=>node.submit(question,view,()=>true))
  await node.close()
  assert.deepEqual([starts,stops],[1,1])
})

test('the same installation cannot open two simultaneous Mac plan writers',()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'node-plan-')))
  try{
    const first=macPlan(root)
    try{assert.throws(()=>macPlan(root))}finally{first.close()}
    macPlan(root).close()
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('Custom executes the four assigned roles and releases a model before loading the next one',async()=>{
  const view=display(await project(),now)
  const stages:string[]=[]
  let loaded=false
  const fake=(name:string)=>async()=>{
    assert(!loaded)
    loaded=true
    return {async close(){loaded=false},async choose(input:unknown){
      const job=input as Record<string,unknown>
      if(job.greeting){stages.push(name+' talk');return '{"mode":"delegate","reply":"Let me plan."}'}
      if(job.triage){stages.push(name+' judge');return '{"route":"local","question":""}'}
      if(job.reflection){stages.push(name+' review');return '{"decision":"accept","feedback":"none"}'}
      stages.push(name+' draft')
      return '{"proposal":"Start on Friday.","evidence":"Proposed schedule","question":"none"}'
    }}
  }
  const node=nodeAgent(fake('a'),fake('b'))
  node.submit(ask(view.current!.id,goal),view,()=>true,{talker:'gemma',judge:'qwen',doer:'qwen',reviewer:'gemma'})
  await settled(node)
  assert.equal(node.status()?.outcome?.text,'Start on Friday.')
  await node.close()
  assert(!loaded)
  assert.deepEqual(stages,['a talk','b judge','b draft','a review'])
})

test('Custom binds every release to a role, approved payload, project and live permission',async t=>{
  const state=await project(),projectId=state.selected!
  state.notes.push({text:'Private note.',source:'Owner',id:'n',project:projectId,until:now+60000,state:'confirmed'})
  const view=display(state,now)
  const sent:string[]=[]
  const router=assistant('fixture',{readChoices:()=>undefined,saveChoices(){}},{
    device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:['gemma']},
    chat:{status:()=>({state:'authorized',profile:'a',models:['mock'],displayNames:{mock:'Test'}}),
      async start(){throw Error()},async discover(){return ['mock']},async disconnect(){return true},close(){},
      async generate(input){
        sent.push(input.text)
        return {input:20,output:12,text:sent.length===1?'{"answer":"10:20","evidence":["A","B","C"]}':
          '{"proposal":"Start on Friday.","evidence":"Proposed schedule","question":"none"}'}
      }}
  })
  const run=(cmd:Command)=>router.run(cmd,view,signal)
  const node=nodeAgent(async()=>({async close(){},async choose(input){
    const job=input as Record<string,unknown>
    if(job.greeting)return '{"mode":"delegate","reply":"Let me plan."}'
    if(job.triage)return '{"route":"local","question":""}'
    return '{"decision":"accept","feedback":"none"}'
  }}),undefined,router.agentRequest)
  t.after(async()=>{await node.close();router.close()})
  const id=router.status().candidates[0].id
  const roles={talker:'gemma',judge:'gemma',doer:id,reviewer:'gemma'}
  const assign=(assignments=roles)=>run({op:'custom',approved:true,assignments})
  await assert.rejects(assign())
  const test=(await run({op:'checkRole',role:'planning',id})).preview!
  await run({op:'approve',ticket:test.ticket,approved:true,allowance:true})
  await assert.rejects(assign({...roles,talker:id}))
  await assert.rejects(assign({...roles,reviewer:id}))
  await assign()
  let valid=true
  const submit=(cmd:object)=>node.submit(cmd as Parameters<typeof node.submit>[0],view,()=>valid,roles)
  const start=async()=>{
    submit(ask(projectId,'Prepare a draft schedule'))
    const job=await settled(node)
    const preview=job.waiting!.preview
    assert(!preview.text.includes('Private note.')&&!preview.text.includes(goal))
    assert(preview.text.includes('Prepare a draft schedule'))
    return {kind:'release',id:job.id,approval:{op:'approve',ticket:preview.ticket,approved:true,allowance:true,own:true}}
  }
  const first=await start()
  for(const wrong of [{ticket:'other'},{own:false},{allowance:false}]){
    assert.throws(()=>submit({...first,approval:{...first.approval,...wrong}}))
  }
  submit({kind:'cancel',id:first.id})
  await node.whenIdle()
  const second=await start()
  assert.throws(()=>submit({...first,id:second.id}))
  valid=false
  assert.throws(()=>submit(second))
  valid=true
  await node.whenIdle()
  const third=await start()
  assert.equal(sent.length,1)
  const text=node.status()!.waiting!.preview.text
  submit(third)
  assert.throws(()=>submit(third))
  await settled(node)
  assert.equal(node.status()?.outcome?.text,'Start on Friday.')
  assert.deepEqual(sent.slice(1),[text])
  assert(!JSON.stringify(router.status().config).includes('draft schedule'))
  await run({op:'configure',prefs:{...router.status().config.prefs,share:'nothing'}})
  assert(!router.status().config.custom&&!router.status().config.localAgent)
})

test('Local AI and ChatGPT hand the same goal, drafts and revisions to the same dispatcher',async t=>{
  // Equal authorized context. A private target would be local-only.
  const state=await change(fresh(now,true),{kind:'new',goal,criterion:''},now,signal)
  const view=display(state,now)
  view.current!.thread=[]
  const responses=[
    {mode:'consult',reply:'Check the audience for the introduction.'},
    {finding:'The audience includes external research partners.'},
    {mode:'delegate',reply:'Checking the options.'},
    {route:'consult',question:'Which constraints should I consider?'},
    {finding:'Draft only.'},
    {route:'local',question:''},
    {action:'consult',proposal:'What makes a useful invitation?'},
    {finding:'Ask for one concrete contribution.'},
    {proposal:'Try an introduction.',evidence:'A possible start.',question:'none'},
    {decision:'consult',feedback:'Does the text stand alone?'},
    {finding:'A reader still needs an introduction.'},
    {decision:'revise',feedback:'Write the actual introduction.'},
    {proposal:'Join our open collaboration.',evidence:'Proposed wording.',question:'none'},
    {decision:'revise',feedback:'Ask one specific question.'},
    ...Array.from({length:46},(_,i)=>[
      {proposal:'Explore opportunity number '+i+' with our group.',evidence:'Suggested wording.',question:'none'},
      {decision:'revise',feedback:'Clarify the contribution for opportunity '+i}
    ]).flat(),
    {proposal:'Which research problem could we solve together?',evidence:'Proposed wording.',question:'none'},
    {decision:'accept',feedback:'none'}
  ]
  const {localInputs,remoteInputs,resources,router,local,remote,run,id}=await scriptedPair(t,view,responses)
  const cmd=ask(state.selected!,goal)
  const chat={id,project:cmd.project,brief:goal,text:conversationText(goal,id,[]).text,
    mode:'enable',approved:true,own:true,allowance:true} as const
  local.submit(cmd,view,()=>true)
  remote.submit({...cmd,chat},view,()=>true,allRoles(id))
  await Promise.all([settled(local),settled(remote)])
  assert.equal(remoteInputs.length,108)
  assert.equal(localInputs.length,108)
  for(const [index,input] of localInputs.entries()){
    assert(remoteInputs[index].startsWith(input.instructions+'\n'))
    assert.equal(remoteInputs[index].split('\n').at(-1),input.data)
  }
  assert.equal(remote.status()?.outcome?.text,'Which research problem could we solve together?')
  assert.deepEqual(remote.status()?.outcome?.work?.consultations?.map(c=>c.role),['talker','judge','doer','reviewer'])
  for(const index of [1,4,7,10])assert.deepEqual(Object.keys(JSON.parse(remoteInputs[index].split('\n').at(-1)!)),['goal'])
  for(const node of [local,remote])for(const c of node.status()!.outcome!.work!.consultations!)c.id='ignore-uuid'
  assert.equal(remote.status()?.externalCalls,108)
  assert.deepEqual(remote.status()?.outcome,local.status()?.outcome)
  assert.deepEqual(Object.keys(remote.status()!.steps!),Object.keys(local.status()!.steps!))
  assert.equal(resources.status(cmd.project).usage.calls,108)
  assert.equal(resources.status(cmd.project).usage.tokens,108*32)
  resources.configure(cmd.project,{calls:108})
  remote.submit({...cmd,previous:remote.status()!.id,chat},view,()=>true,allRoles(id))
  await remote.whenIdle()
  assert.equal(remoteInputs.length,108)
  assert.equal(remote.status()?.limited,true)
  assert.match(remote.status()!.error!,/call limit/)
  const pending=(await run({op:'preview',role:'planning',phase:'project',id,brief:goal})).preview!
  const other={...view,current:{...view.current!,id:'unlimited-project'}}
  await assert.rejects(router.run({op:'approve',ticket:pending.ticket,approved:true,allowance:true,own:true},other,signal),/original project/)
  assert.equal(remoteInputs.length,108)
})

test('Pi and DeepSeek use real operations, validate revisions and preserve a private deliverable',async t=>{
  const state=await project(),id=state.selected!
  for(const [i,text] of ['One','Two','Three','Ferry dock changed to Mica'].entries())
    state.notes.push({text,id:'n'+i,project:id,source:'Owner',state:'confirmed',until:now+60000})
  const view=display(state,now)
  const messages=[
    {mode:'delegate',reply:'Checking the handover.'},{route:'local',question:''},
    {action:'read',proposal:'Ferry dock',question:'',evidence:'',next:''},
    {action:'calculate',proposal:'731 * 54',question:'',evidence:'',next:''},
    {action:'draft',proposal:'Meet at the old dock.',evidence:'Unknown',question:'',next:'Check arrival.'},
    {decision:'revise',feedback:'Use the current dock and total.'},
    {action:'draft',proposal:'Hello crew,\nMeet at Mica. Total 39474.',evidence:'Updated dock and calculation',question:'',next:'Confirm the arrival.'},
    {decision:'accept',feedback:'none'}
  ]
  const requests:string[]=[]
  const turns:import('../src/eight/mac-roles.ts').ProjectTurn[]=[]
  const node=nodeAgent(async()=>({async close(){},async choose(input){
    requests.push((input as {data:string}).data)
    return JSON.stringify(messages[requests.length-1])
  }}))
  t.after(()=>node.close())
  node.submit(ask(id,'Prepare a crew memo'),view,()=>true,undefined,(_,turn)=>turns.push(turn))
  await node.whenIdle()
  assert.equal(node.status()?.error,undefined)
  assert.equal(requests.length,8)
  assert(!requests[2].includes('Mica'))
  assert(requests[3].includes('Mica'))
  assert.equal(JSON.parse(requests[4]).calculations[0].result,'39474')
  assert.equal(JSON.parse(requests[6]).feedback,'Use the current dock and total.')
  assert.equal(turns.length,1)
  assert.equal(turns[0].answer,messages[6].proposal)
  assert.equal(turns[0].work?.next,'Confirm the arrival.')
  assert.deepEqual(turns[0].work?.actions,['searched','calculated','reviewed','reviewed'])
  assert(turns[0].sources?.includes('n3'))
  state.goals[0].thread=turns
  const edited=await change(state,{kind:'keepLocalDraft',project:id,text:'Meet at Mica.',approved:true},now,signal)
  assert(edited.goals[0].localDraft?.sources.includes('n3'))
  const updated=await change(edited,{kind:'forgetNote',id:'n3'},now,signal)
  assert(!updated.goals[0].localDraft)
  assert(!updated.goals[0].thread?.length)
})

test('Untrusted tool names, repeated calls, stale state and cancellation cannot produce a draft',async()=>{
  for(const fault of ['publish','repeat','expired','cancel']){
    const state=await project(),id=state.selected!
    const view=display(state,now)
    let valid=true,calls=0,saved=false
    const node=nodeAgent(async()=>({async close(){},async choose(){
      calls++
      if(calls===1)return '{"mode":"delegate","reply":"Working."}'
      if(calls===2)return '{"route":"local","question":""}'
      if(fault==='expired')valid=false
      if(fault==='cancel')node.discard()
      return JSON.stringify({action:fault==='publish'?'publish':'calculate',proposal:'2 * 3',next:'',evidence:'',question:''})
    }}))
    node.submit(ask(id,'Prepare a memo'),view,()=>valid,undefined,(_,turn)=>{saved=!!turn.work})
    await node.whenIdle()
    assert(!node.status()?.outcome?.work)
    assert(!saved)
    assert.equal(calls,fault==='repeat'?5:3)
    await node.close()
  }
})

test('A follow-up is checked against the current request even when its wording comes from the earlier plan',async t=>{
  const state=await project(),id=state.selected!
  const edited=await change(state,{kind:'keepLocalDraft',project:id,approved:true,
    text:'Welcome everyone to our Bluebell workshop!\n'+'Long agenda entry. '.repeat(40)},now,signal)
  const view=display(edited,now)
  assert(view.current!.localDraft!.text.includes('\n'))
  const answers=[
    {mode:'delegate',reply:'Checking the wording.'},{route:'local',question:''},
    {action:'draft',proposal:'Welcome everyone to our Bluebell workshop!',evidence:'Saved agenda',question:'',next:''},
    {decision:'accept',feedback:'none'}
  ]
  const node=nodeAgent(async()=>({async close(){},async choose(){return JSON.stringify(answers.shift())}}))
  t.after(()=>node.close())
  node.submit(ask(id,'Write a one sentence welcome using the room name.'),view,()=>true)
  await node.whenIdle()
  assert.equal(node.status()?.outcome?.text,'Welcome everyone to our Bluebell workshop!')
  assert.equal(answers.length,0)
})

test('Progress can outlive the old turn timeout and cannot extend source expiry',async t=>{
  const state=await project()
  let clock=now
  t.mock.method(Date,'now',()=>clock)
  for(const expired of [false,true]){
    clock=now
    const view=display(state,now)
    view.expires=now+(expired?15:45)*60000
    const responses=[
      {mode:'delegate',reply:'Checking.'},
      {route:'local',question:''},
      {proposal:'Try an introduction.',evidence:'A possible start.',question:'none'},
      {decision:'accept',feedback:'none'}
    ]
    const agent=nodeAgent(async()=>({async close(){},async choose(){
      clock+=8*60000
      return JSON.stringify(responses.shift())
    }}))
    try{
      agent.submit(ask(state.selected!,goal),view,()=>true)
      await agent.whenIdle()
      if(expired){
        assert.equal(responses.length,2)
        assert.equal(agent.status(),undefined)
      }else{
        assert.equal(agent.status()?.outcome?.text,'Try an introduction.')
        assert.equal(agent.status()?.until,view.expires)
      }
    }finally{await agent.close()}
  }
})

// These fixtures compare matched, explicitly staged four-role transcripts.
async function scriptedPair(t:TestContext,view:ReturnType<typeof display>,responses:unknown[],flow:'staged'|'single'='staged'){
  const localInputs:{instructions:string,data:string}[]=[],remoteInputs:string[]=[]
  const resources=budget({},Date.now,()=>{})
  const local=nodeAgent(async()=>({async close(){},async choose(input){
    formatJob(input)
    localInputs.push(input as typeof localInputs[number])
    return JSON.stringify(responses[localInputs.length-1])
  }}))
  const checks=[
    '{"answer":"10:20","evidence":["A","B","C"]}','{"answer":"wording","evidence":["B"]}',
    '{"answer":"compare","evidence":["B"]}','{"answer":"contradicted","evidence":["A","C"]}'
  ]
  const router=assistant('fixture',{readChoices:()=>undefined,saveChoices(){}},{
    device:{os:'fixture',arch:'test',cpu:'fixture',ram:8,free:2,local:[],accelerator:'test'},
    chat:{status:()=>({state:'authorized',profile:'a',models:['mock'],displayNames:{mock:'Test'}}),
      async start(){throw Error()},async discover(){return ['mock']},async disconnect(){return true},close(){},
      async generate(input){
        assert(input.includedOnly)
        if(checks.length)return {text:checks.shift()!,input:20,output:12}
        remoteInputs.push(input.text)
        return {text:JSON.stringify(responses[remoteInputs.length-1]),input:20,output:12}
      }}
  },()=>resources.run)
  const remote=nodeAgent(async()=>{throw Error('Local fallback')},undefined,router.agentRequest,router.authorizeChat,flow)
  t.after(async()=>{await local.close();await remote.close();router.close()})
  const run=(cmd:Command)=>router.run(cmd,view,signal)
  const screen=(await run({op:'macChatGPT',approved:true})).preview!
  await run({op:'approve',ticket:screen.ticket,approved:true,allowance:true})
  const id=screen.resource.id
  for(const role of ['understanding','classification','verification'] as const){
    const test=(await run({op:'checkRole',role,id})).preview!
    await run({op:'approve',ticket:test.ticket,approved:true,allowance:true})
  }
  return {localInputs,remoteInputs,resources,router,local,remote,run,id}
}

test('Mac ChatGPT · an incomplete review of a broad request gets one check of the same draft',async t=>{
  const message='Help me promote the fictional Kite Club among developers.'
  const view=display(await change(fresh(now,true),{kind:'new',goal:message,criterion:''},now,signal),now)
  view.current!.thread=[]
  const proposal='Try this invitation: “Build a kite with us. Which design would you try first?”'
  const accepted={decision:'accept',feedback:'none'}
  for(const [first,second,expected] of [
    [{decision:'accept'},accepted,'ok'],
    [{decision:'accept',feedback:null},accepted,'ok'],
    [{feedback:'none'},{decision:'ask',feedback:'Which club?'},'ask'],
    [{},{},'blocked'],
    [{decision:'revise'},undefined,'blocked'],
    [{decision:'reject',feedback:'unsafe'},undefined,'blocked'],
    [{feedback:'missing evidence'},undefined,'blocked'],
    [{decision:'accept',extra:true},undefined,'blocked'],
    [{},{decision:'consult',feedback:'Try a different route.'},'blocked'],
    [accepted,undefined,'ok']
  ] as const){
    const {remote,remoteInputs,resources,id}=await scriptedPair(t,view,[
      {mode:'delegate',reply:''},{route:'local',question:''},
      {action:'draft',proposal,evidence:'Owner request',question:'none',next:'none'},first,second
    ])
    const cmd=ask(view.current!.id,message)
    const chat={id,project:cmd.project,brief:message,text:conversationText(message,id,[]).text,
      mode:'enable',approved:true,own:true,allowance:true} as const
    remote.submit({...cmd,chat},view,()=>true,allRoles(id))
    await remote.whenIdle()
    const result=remote.status()!
    assert.equal(remoteInputs.length,second?5:4,JSON.stringify(first))
    assert.equal(result.externalCalls,remoteInputs.length)
    assert.equal(resources.status(cmd.project).usage.calls,remoteInputs.length)
    if(second){
      assert.equal(remoteInputs[4].split('\n').at(-1),remoteInputs[3].split('\n').at(-1))
      assert(!remoteInputs[4].includes('distinct expert question'))
    }
    if(expected==='ok'){
      assert.equal(result.outcome?.text,proposal)
      assert.deepEqual(result.outcome?.work?.actions,['reviewed'])
    }else if(expected==='ask'){
      assert.equal(result.outcome?.question,'Which club?')
    }else{
      assert(result.error)
      assert(!result.outcome&&!result.uncheckedDraft)
    }
  }
})

test('A replacement review cannot extend a one-off message or exceed the project budget',async t=>{
  const view=display(await project(),now)
  view.current!.thread=[]
  for(const mode of ['once','enable'] as const){
    const {remote,remoteInputs,resources,id}=await scriptedPair(t,view,[
      {mode:'delegate',reply:''},{route:'local',question:''},
      {action:'draft',proposal:'Suggested announcement.',evidence:'Owner request',question:'none',next:'none'},
      {},{decision:'accept',feedback:'none'}
    ])
    const cmd=ask(view.current!.id,goal)
    if(mode==='enable')resources.configure(cmd.project,{calls:4})
    const chat={id,project:cmd.project,brief:goal,text:conversationText(goal,id,[]).text,
      mode,approved:true,own:true,allowance:true} as const
    remote.submit({...cmd,chat},view,()=>true,allRoles(id))
    await remote.whenIdle()
    const result=remote.status()!
    assert.equal(remoteInputs.length,4)
    assert(!result.outcome&&!result.uncheckedDraft)
    assert.match(result.error!,mode==='once'?/read the review/:/call limit/)
  }
})

const terms='[300,2,[[1,1,1,170,0],[1,1,2,150,0],[2,2,1,120,0],[2,2,2,160,0]]]'
test('Package estimates require distinct roles, compatible terms, budget and requests for current acceptance',()=>{
  const best=(text:string)=>compareOffers(text).result
  assert.deepEqual(best(terms),{pair:[1,3],total:290,cap:300,needed:2,remaining:2,status:'fits'})
  assert.equal(best(terms.replace('300,2','300,1')).status,'short')
  assert.equal(best(terms.replace('300','280')).status,'over')
  assert.equal(best('[300,2,[[1,1,1,100,1],[2,2,2,100,1]]]').status,'incompatible')
  assert.equal(best('[300,2,[[1,1,1,100,1],[2,1,1,100,1]]]').status,'incompatible')
  // An agreed package survives cheaper, unconfirmed alternatives.
  const tradeoff=compareOffers('[300,2,[[1,1,1,100,1],[2,2,1,100,1],[3,2,1,50,0]]]')
  assert.deepEqual(tradeoff.result.pair,[1,2])
  assert.equal(tradeoff.cheaper?.total,150)
  assert.equal(tradeoff.cheaper?.needed,1)
  for(const malformed of ['[]','bad',terms.replace('170','-1'),terms.replace('170','"recipient"'),
    terms.replace('170,0','170,2'),terms.replace('1,1,2','1,1,1'),terms.replace('1,1,2','1,2,2')]){
    assert.throws(()=>best(malformed))
  }
})

test('Both model routes use the host comparison and review before proposing an email',async t=>{
  const goal='Compare unconfirmed offers with €300 and two requests. Tutor €170 Tue or €150 Fri. Venue €120 Tue or €160 Fri. Draft a question.'
  const state=await change(fresh(now,true),{kind:'new',goal,criterion:''},now,signal)
  const view=display(state,now)
  view.current!.thread=[]
  const responses=[
    {mode:'delegate',reply:'Checking the terms.'},{route:'local',question:''},
    {action:'compare',proposal:terms,evidence:'',question:'',next:''},
    {action:'outreach',proposal:'Would you confirm Tuesday for €170?',evidence:'Tuesday totals €290. Neither offer is confirmed.',question:'none',next:'none'},
    {decision:'accept',feedback:'none'}
  ]
  const {localInputs,remoteInputs,local,remote,id}=await scriptedPair(t,view,responses)
  const cmd=ask(state.selected!,goal)
  const chat={id,project:cmd.project,brief:goal,text:conversationText(goal,id,[]).text,
    mode:'enable',approved:true,own:true,allowance:true} as const
  const counts:unknown[]=[]
  const learning={mode:'counts' as const,valid:()=>true,record:(value:unknown)=>counts.push(value)}
  local.submit(cmd,view,()=>true,undefined,undefined,undefined,learning)
  remote.submit({...cmd,chat},view,()=>true,allRoles(id),undefined,undefined,learning)
  const [a,b]=await Promise.all([settled(local),settled(remote)])
  assert.equal(localInputs.length,5)
  assert.equal(remoteInputs.length,5)
  for(const [index,input] of localInputs.entries()){
    assert(remoteInputs[index].startsWith(input.instructions+'\n'))
    assert.equal(input.instructions.includes(method),index>=3)
    assert(!input.instructions.includes(reserve))
    if(index>=3)assert.deepEqual(JSON.parse(input.data).comparison,compareOffers(terms))
  }
  assert.equal(a.outcome?.work?.propose,'outreach')
  assert.deepEqual(a.outcome,b.outcome)
  const receipt={mode:'counts',total:290,cap:300,needed:2,remaining:2,status:'fits'}
  assert.deepEqual(a.outcome?.work?.negotiation,receipt)
  assert.deepEqual(counts,[receipt,receipt])
})

test('Advice applies only after a valid check and a revoked trial cannot finish in flight',async()=>{
  for(const fault of ['ok','malformed','revoked','off']){
    const state=await project(),id=state.selected!
    for(const [i,text] of ['One','Two','Three','Four'].entries())
      state.notes.push({text,id:'n'+i,project:id,source:'Owner',state:'confirmed',until:now+60000})
    const replies=[
      {mode:'delegate',reply:'Checking the terms.'},{route:'local',question:''},
      {action:'compare',proposal:fault==='malformed'?'[1,2,[]]':terms,evidence:'',question:'',next:''},
      {action:'answer',proposal:'Please confirm the missing price.',evidence:'Pending.',question:'none',next:'none'},
      {decision:'accept',feedback:'none'}
    ]
    const instructions:string[]=[]
    let valid=true,records=0
    const node=nodeAgent(async()=>({async close(){},async choose(input){
      formatJob(input)
      instructions.push((input as {instructions:string}).instructions)
      if(instructions.length===4&&fault==='revoked')valid=false
      return JSON.stringify(replies.shift())
    }}))
    try{
      node.submit(ask(id,'Please compare the two days.'),display(state,now),()=>true,undefined,undefined,undefined,
        fault==='off'?undefined:{mode:'reserve',valid:()=>valid,record:()=>{records++}})
      await node.whenIdle()
      if(fault==='revoked'){
        assert.equal(node.status(),undefined)
        assert.equal(instructions.length,4)
        assert.equal(records,0)
        continue
      }
      assert.equal(node.status()?.error,undefined)
      assert.equal(instructions.length,5)
      assert.equal(instructions.filter(i=>i.includes(reserve)).length,fault==='ok'?2:0)
      assert.equal(!!node.status()?.outcome?.work?.negotiation,fault!=='malformed')
      assert.equal(records,fault==='ok'?1:0)
    }finally{await node.close()}
  }
})

test('Personal providers get the same build and review contract with synthetic model replies',async t=>{
  const goal='Make a reusable tool to count the letters in a word.'
  const state=await change(fresh(now,true),{kind:'new',goal,criterion:''},now,signal)
  const view=display(state,now)
  view.current!.thread=[]
  const responses=[
    {mode:'delegate',reply:'Checking.'},{route:'local',question:''},
    {action:'build',proposal:'({word},state)=>({text:String(word.length),state})',evidence:'{"word":"tree"}',question:'none',next:'Counter'},
    {action:'answer',proposal:'Review the example in Actions.',evidence:'Four letters.',question:'none',next:'none'},
    {decision:'accept',feedback:'none'}
  ]
  const {localInputs,remoteInputs,local,remote,id}=await scriptedPair(t,view,responses)
  const cmd=ask(state.selected!,goal)
  const chat={id,project:cmd.project,brief:goal,text:conversationText(goal,id,[]).text,
    mode:'enable',approved:true,own:true,allowance:true} as const
  local.submit(cmd,view,()=>true)
  remote.submit({...cmd,chat},view,()=>true,allRoles(id))
  const [a,b]=await Promise.all([settled(local),settled(remote)])
  assert.equal(a.outcome?.work?.software?.text,'4')
  assert.deepEqual(a.outcome,b.outcome)
  assert.equal(localInputs.length,5)
  assert(JSON.stringify(formatJob(localInputs[2]).response_format).includes('"build"'))
  for(const [index,input] of localInputs.entries()){
    assert(remoteInputs[index].startsWith(input.instructions+'\n'))
    assert.equal(remoteInputs[index].split('\n').at(-1),input.data)
  }
})

test('Both provider routes can repair a Python tool using a closed error category without guest details',async t=>{
  const goal='Make a reusable Python tool to find the difference between two amounts.'
  const state=await change(fresh(now,true),{kind:'new',goal,criterion:''},now,signal)
  const view=display(state,now)
  view.current!.thread=[]
  const build={action:'build',evidence:'{"a":8,"b":3}',question:'python',next:'Difference'}
  const responses=[
    {mode:'delegate',reply:'Checking.'},{route:'local',question:''},
    {...build,proposal:'def tool(data,state): raise ValueError("guest detail")'},
    {...build,proposal:'def tool(data,state): return {"text":str(data["a"]-data["b"]),"state":state}'},
    {action:'answer',proposal:'Review the difference tool in Actions.',evidence:'The difference is five.',question:'none',next:'none'},
    {decision:'accept',feedback:'none'}
  ]
  const {localInputs,remoteInputs,local,remote,id}=await scriptedPair(t,view,responses)
  const cmd=ask(state.selected!,goal)
  const chat={id,project:cmd.project,brief:goal,text:conversationText(goal,id,[]).text,
    mode:'enable',approved:true,own:true,allowance:true} as const
  local.submit(cmd,view,()=>true)
  remote.submit({...cmd,chat},view,()=>true,allRoles(id))
  const [a,b]=await Promise.all([settled(local),settled(remote)])
  assert.equal(a.outcome?.work?.software?.program.runtime,'monty-1')
  assert.equal(a.outcome?.work?.software?.text,'5')
  assert.deepEqual(a.outcome,b.outcome)
  assert.equal(remoteInputs.length,6)
  assert.match(JSON.parse(localInputs[3].data).feedback,/Check field names/)
  assert.match(remoteInputs[3],/Check field names/)
  assert(!JSON.stringify([localInputs,remoteInputs]).includes('guest detail'))
})

test('Repeated work uses the same checked proposal on either authorized route',async t=>{
  const goal='Review dispatch quantities'
  const state=await change(fresh(now,true),{kind:'new',goal,criterion:''},now,signal)
  const view=display(state,now)
  const at=Date.now()-100
  const history=[{message:'Double 21 units',answer:'42 units',at},{message:'Double 17 units',answer:'34 units',at:at+1}]
  const responses=[
    {mode:'delegate',reply:'Checking.'},{route:'local',question:''},
    {action:'build',question:'repeat',next:'Double',proposal:'({units})=>({text:2*units+" units",state:{}})',
      evidence:'[{"units":21},{"units":17},{"units":19}]'},
    {action:'answer',proposal:'38 units',evidence:'Double nineteen.',question:'none',next:'none'},
    {decision:'accept',feedback:'none'}
  ]
  const {localInputs,remoteInputs,local,remote,id}=await scriptedPair(t,view,responses)
  const cmd=ask(state.selected!,'Double 19 units')
  const other=structuredClone(view)
  view.current!.thread=history.map(t=>({...t,source:'local'}))
  other.current!.thread=history.map(t=>({...t,source:'chatgpt',route:id}))
  const chat={id,project:cmd.project,brief:cmd.message,text:conversationText(cmd.message,id,other.current!.thread).text,
    mode:'enable',approved:true,own:true,allowance:true} as const
  local.submit(cmd,view,()=>true)
  remote.submit({...cmd,chat},other,()=>true,allRoles(id))
  const [a,b]=await Promise.all([settled(local),settled(remote)])
  assert.match(localInputs[2].instructions,/proactively build/)
  assert.match(remoteInputs[2],/proactively build/)
  for(const item of [a,b]){
    assert.equal(item.outcome?.work?.software?.learnedFrom?.length,2)
    assert.equal(item.outcome?.work?.software?.text,'38 units')
  }
  assert.deepEqual(a.outcome?.work?.software?.program,b.outcome?.work?.software?.program)
})

test('Mac · optional application after answer review follows the same project and both provider contracts',async t=>{
  const {queueCode}=await import('./application-fixture.ts')
  const state=await change(fresh(now,true),{kind:'new',goal:'Review a queue',criterion:''},now,signal)
  const view=display(state,now)
  const at=Date.now()-100
  const history=[{message:'I have one draft. How many are pending?',answer:'One.',at},
    {message:'I confirmed the draft. How many are pending?',answer:'Zero.',at:at+1}]
  const responses=[
    {mode:'delegate',reply:'Checking.'},{route:'local',question:'none'},
    {action:'answer',proposal:'Two drafts.',evidence:'Two new entries.',question:'none',next:'none'},
    {decision:'accept',feedback:'{"app":true}'},
    {action:'build',question:'app',next:'Drafts',proposal:queueCode.replace('timed:true','timed:false'),
      evidence:'{"action":"start","values":"{}"}'},
    {decision:'accept',feedback:'none'}
  ]
  const {localInputs,remoteInputs,local,remote,id}=await scriptedPair(t,view,responses)
  const cmd=ask(state.selected!,'I added two new drafts. How many are pending now?')
  const other=structuredClone(view)
  view.current!.thread=history.map(t=>({...t,source:'local'}))
  other.current!.thread=history.map(t=>({...t,source:'chatgpt',route:id}))
  const chat={id,project:cmd.project,brief:cmd.message,text:conversationText(cmd.message,id,other.current!.thread).text,
    mode:'enable',approved:true,own:true,allowance:true} as const
  local.submit(cmd,view,()=>true)
  remote.submit({...cmd,chat},other,()=>true,allRoles(id))
  for(const item of await Promise.all([settled(local),settled(remote)])){
    assert.equal(item.error,undefined)
    assert.equal(item.outcome?.text,'Two drafts.')
    assert.equal(item.outcome.work?.software?.program.runtime,'app-1')
    assert.equal(item.outcome.work.software.learnedFrom?.length,2)
  }
  assert.equal(localInputs.length,6)
  assert.equal(remoteInputs.length,6)
  assert.match(remoteInputs[5],/drafts/i)
  assert.doesNotMatch(remoteInputs[5],/learnedFrom/)
})

test('A search waits for its own ticket, honors project limits, and reports empty, skipped and failed reads',async t=>{
  for(const mode of ['empty','failed','skipped','limited','cancelled','revoked','repeat']){
    const view=display(await project(),now)
    view.current!.thread=[]
    const {remote,remoteInputs,resources,id}=await scriptedPair(t,view,[
      {mode:'delegate',reply:''},{route:'local',question:''},
      {action:'research',proposal:'GitHub: lighthouse',evidence:'Owner request',question:'none',next:'none'},
      {action:mode==='repeat'?'outreach':'answer',proposal:'Prepare an unverified draft privately.',evidence:'No sources',question:'none',next:'none'},
      {decision:'accept',feedback:'none'}
    ])
    const cmd=ask(view.current!.id,'Look up a public project for developers')
    const chat={id,project:cmd.project,brief:cmd.message,text:conversationText(cmd.message,id,[]).text,
      mode:'enable',approved:true,own:true,allowance:true} as const
    let current=true,reads=0
    if(mode==='limited')resources.configure(cmd.project,{searches:0})
    remote.submit({...cmd,chat},view,()=>current,allRoles(id),undefined,resources.run,undefined,'project',false,[],undefined,false,undefined,
      async(catalog,term)=>{
        reads++
        assert.equal(catalog,'GitHub')
        assert.equal(term,'lighthouse')
        if(mode==='failed')throw Error('private response body')
        return []
      })
    for(let i=0;i<500&&!remote.status()?.searchOffer;i++)await delay(10)
    const job=remote.status()!
    const ticket=job.searchOffer!.ticket
    const reply=(token:string)=>remote.submit({kind:'search',id:job.id,ticket:token,approved:mode!=='skipped'} as never,view,()=>current)
    assert.throws(()=>reply('wrong'))
    assert.equal(reads,0)
    if(mode==='cancelled')remote.discard()
    if(mode==='revoked')current=false
    if(!current||mode==='cancelled')assert.throws(()=>reply(ticket))
    else reply(ticket)
    assert.throws(()=>reply(ticket))
    await remote.whenIdle()
    assert.equal(reads,['empty','failed','repeat'].includes(mode)?1:0)
    assert.equal(resources.status(cmd.project).usage.searches,reads)
    assert(!remoteInputs.join('').includes('private response body'))
    if(mode==='limited')assert(job.limited)
    if(['limited','cancelled','revoked','repeat'].includes(mode))assert(!job.outcome)
    else{
      assert.equal(job.outcome?.work?.research?.status,mode)
      for(const input of remoteInputs.slice(-2))assert.equal(JSON.parse(input.split('\n').at(-1)!).research.status,mode)
    }
  }
})

test('Only reviewed owner requests add a whole numbered plan. Edits are scoped and reversible',async()=>{
  const {planSteps,planRequest}=await import('../src/eight/project-plan.ts')
  const {adoptPlan}=await import('../src/objective/workspace.ts')
  assert(!planRequest('Create three tasks. Do not save them.'))
  assert(!planRequest('Create three tasks. Don’t put them in the plan.'))
  assert(!planRequest('Create three tasks. Only draft them.'))
  assert(!planRequest('Make a list of example tasks'))
  assert.deepEqual(planSteps('1. First\n  1. Detail\n2) **Second**'),['First','Second'])
  assert.deepEqual(planSteps('1. First\n3. Last'),[])
  const state=await project(),row=state.goals[0]
  const turn:import('../src/eight/mac-roles.ts').ProjectTurn={source:'chatgpt',route:'test',message:'Create two tasks',
    answer:'1. First\n2. Second',at:now,work:{kind:'answer',actions:[]}}
  row.thread=[turn]
  adoptPlan(state,row.id,turn,true,now)
  assert.deepEqual(row.extra,[])
  turn.work!.actions.push('reviewed')
  assert.throws(()=>adoptPlan(state,'other',turn,true,now))
  row.extra=Array.from({length:11},(_,i)=>'Previous '+i)
  adoptPlan(state,row.id,turn,true,now)
  assert.equal(row.extra.length,11)
  row.extra=[]
  adoptPlan(state,row.id,turn,true,now)
  adoptPlan(state,row.id,turn,true,now)
  assert.deepEqual(row.extra,['First','Second'])
  const command={kind:'editStep',project:row.id,message:'Mark task 1 done',expected:'First'} as const
  await assert.rejects(change(state,{...command,expected:'Second'},now,signal))
  await assert.rejects(change(state,{...command,project:'other'},now,signal))
  const done=await change(state,command,now,signal)
  assert.deepEqual(done.goals[0].completed,['First'])
  const undone=await change(done,{...command,message:'Reopen task 1'},now,signal)
  assert.deepEqual(undone.goals[0].completed,[])
})

test('Continuing Talker rejects stale, misrouted and unapproved side questions before disclosure',async t=>{
  const view=display(await change(fresh(now,true),{kind:'new',goal,criterion:''},now,signal),now)
  view.current!.thread=[]
  const {remote,remoteInputs,id}=await scriptedPair(t,view,[],'single')
  const project=view.current!.id,roles=allRoles(id)
  const envelope=(brief:string)=>({id,project,brief,mode:'continue',approved:true,own:true,
    text:conversationText(brief,id,[]).text} as const)
  remote.submit({...ask(project,goal),chat:{...envelope(goal),mode:'enable',allowance:true}},view,()=>true,roles)
  const message='What is a consortium?'
  const chat=envelope(message)
  const aside={id:remote.status()!.id,kind:'aside',approved:true,message,chat} as const
  type Message=Parameters<typeof remote.submit>[0]
  const send=(cmd:typeof aside|object)=>remote.submit(cmd as Message,view,()=>true,roles)
  for(const external of [{...aside,id:'old'},{...aside,approved:false},{...aside,chat:{...chat,own:false}},
    {...aside,chat:{...chat,project:'elsewhere'}},{...aside,chat:{...chat,id:'another-model'}},
    {...aside,chat:{...chat,mode:'once'}},{...aside,chat:{...chat,text:'forged history'}}]){
    assert.throws(()=>send(external))
  }
  assert(!remote.status()?.aside)
  send(aside)
  assert.throws(()=>send(aside))
  remote.discard()
  await remote.whenIdle()
  assert(!remote.status())
  assert.equal(remoteInputs.length,0)
})

test('Mac primary agent · authority stays local and decisions pause the loop',async t=>{
  const run=async(message:string,responses:unknown[])=>{
    const view=display(await change(fresh(now,true),{kind:'new',goal:message,criterion:''},now,signal),now)
    view.current!.thread=[]
    const {remote,remoteInputs,id}=await scriptedPair(t,view,responses,'single')
    const project=view.current!.id
    const chat={id,project,brief:message,text:conversationText(message,id,[]).text,
      mode:'enable',approved:true,own:true,allowance:true} as const
    remote.submit({...ask(project,message),chat},view,()=>true,allRoles(id))
    await remote.whenIdle()
    const job=remote.status()!
    assert(job.primary)
    assert.equal(remoteInputs.length,responses.length)
    return {job,remoteInputs}
  }
  const reply={action:'reply',proposal:'Use a simple example.',evidence:'Owner request',question:'none',next:'none'}
  for(const action of ['owner','peer','permission','stop']){
    const {job}=await run('Send the draft to the group.',[{...reply,action,question:'Who decides?'}])
    assert.equal(job.outcome?.route,action)
    assert(!job.outcome?.work)
  }
  for(const proposal of ['84 * 99','7 / 0']){
    const {job}=await run('What is the total for 7 items at 5 each?',[
      {...reply,action:'calculate',proposal,next:'number'}])
    assert.equal(job.outcome?.route,'owner')
    assert(!job.outcome?.work)
  }
  const broken=await run('Give me a short example.',[{...reply,evidence:{}}])
  assert(broken.job.error&&!broken.job.outcome)
  const receipt=await run('Explain the process.',[{...reply,proposal:'I sent it.'},{decision:'ask',feedback:'Who should receive it?'}])
  assert.equal(receipt.job.outcome?.route,'owner')
  assert(receipt.remoteInputs[1].includes('JSON with decision'))
  const consult=await run('Explain the process.',[
    {...reply,action:'consult',proposal:'Suggest a teaching technique.'},
    {finding:'Show a worked example.'},reply,{decision:'accept',feedback:'none'}])
  assert.equal(consult.job.outcome?.text,reply.proposal)
  assert.deepEqual(consult.job.outcome?.work?.actions,['reviewed'])
  assert.equal(consult.job.outcome?.work?.consultations?.length,1)
  assert(!consult.remoteInputs[1].includes('Explain the process.'))
})
