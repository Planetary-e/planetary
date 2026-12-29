import {conversationText} from '../src/eight/mac-roles.ts'
import {conversationIntake,triage} from '../src/dispatch.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {assistant,type Setup,type Command,type Preferences} from '../src/eight/assistant.ts'
import {personalServer,type Device} from '../src/eight/device.ts'
import type {ChatGPTStatus} from '../src/eight/chatgpt.ts'
import {change,display,fresh} from '../src/objective/workspace.ts'

const laptop:Device={os:'darwin',arch:'x64',cpu:'Intel',ram:8,free:2,local:[],accelerator:'Unknown'}
const mac={...laptop,arch:'arm64',cpu:'Apple',accelerator:'Apple GPU'}
const studio={...mac,ram:36,local:['gemma','qwen']}
const prefs:Preferences={priority:'quality',share:'each',euros:0,categories:[]}
const first='{"answer":"Please reserve 7 pads.","evidence":["A","B"]}'
const second='{"answer":"Could you check Y4 by Tuesday?","evidence":["A","B","C"]}'
const signal=new AbortController().signal
async function harness(t:{after:(f:()=>void)=>void},device=laptop,connected=false,server?:Setup['server']){
  const auth:ChatGPTStatus=connected?{state:'authorized',profile:'a',models:['mock-1'],displayNames:{'mock-1':'Included'}}:
    {state:'disconnected',models:[],displayNames:{}}
  const calls:string[]=[]
  let next=first
  const fake=(source:string)=>{
    calls.push(source)
    if(!next)throw Error('offline')
    return {text:next,input:42,output:12}
  }
  const state=assistant('fixture',{readChoices:()=>undefined,saveChoices(){}},{device,server,
    local:async id=>fake(id),chat:{status:()=>auth,start:async()=>'',discover:async()=>auth.models,
      disconnect:async()=>true,close(){},generate:async()=>fake('chatgpt')}})
  t.after(()=>state.close())
  const now=Date.now()
  const view=display(await change(fresh(now),{kind:'new',goal:'Arrange a fictional bike ride',criterion:'A route.'},now,signal),now)
  const run=(cmd:Command)=>state.run(cmd,view,signal)
  const preview=async(id:string,phase:'onboarding'|'heldout'|'project'='onboarding',brief='Request clear directions')=>
    (await run({op:'preview',id,role:'drafting',phase,brief})).preview!.ticket
  const approve=(ticket:string)=>run({op:'approve',ticket,approved:true,allowance:true,own:true})
  const screen=async(id:string)=>{await approve(await preview(id));await run({op:'select',id,role:'drafting'})}
  return {auth,calls,run,preview,approve,screen,view,request:state.agentRequest,authorize:state.authorizeChat,respond:(s:string)=>{next=s},status:state.status,
    draft:()=>state.status().roles.find(r=>r.role==='drafting')!}
}

for(const [description,device] of [
  ['Older Intel laptop',laptop],['Limited Apple silicon',mac],
  ['Windows with NVIDIA driver',{...laptop,os:'win32',accelerator:'NVIDIA driver detected',ram:64}]
] as const)test(description+' · no suitable weights, no automatic requests',async t=>{
  const h=await harness(t,device)
  assert.equal(h.status().resources.length,0)
  assert.equal(h.status().config.prefs.euros,0)
  await h.run({op:'manual'})
  assert(h.status().config.ready)
  assert.deepEqual(h.calls,[])
})

test('Powerful Apple desktop · local planning needs two passes, no automatic trust',async t=>{
  const h=await harness(t,studio)
  const {id}=h.status().resources[0]
  h.respond('{"answer":"10:20","evidence":["A","B","C"]}')
  const cmd={op:'preview',role:'planning',id,phase:'onboarding'} as const
  await h.approve((await h.run(cmd)).preview!.ticket)
  await assert.rejects(h.run({op:'select',id,role:'planning'}))
  h.respond('{"answer":"13:33","evidence":["A","B"]}')
  await h.approve((await h.run({...cmd,phase:'heldout'})).preview!.ticket)
  await h.run({op:'select',id,role:'planning'})
  assert.equal(h.draft().selected,undefined)
})

test('No subscription · a verified device and explicit manual mode remain independent',async t=>{
  const h=await harness(t,studio)
  const {id}=h.status().resources[0]
  await h.screen(id)
  assert.equal(h.draft().current?.source,'device')
  await h.run({op:'manual'})
  await assert.rejects(h.preview(id,'project'))
  assert.deepEqual(h.calls,['gemma'])
})

test('Several subscriptions · only the authorized account has a route, new registration inherits none',async t=>{
  const h=await harness(t,laptop,true)
  await h.run({op:'configure',prefs})
  const {id}=h.status().resources[0]
  await h.screen(id)
  const ticket=await h.preview(id,'project')
  h.auth.profile='b'
  assert.equal(h.draft().current,undefined)
  await assert.rejects(h.approve(ticket))
  assert.equal(h.draft().best,undefined)
  assert.deepEqual(h.calls,['chatgpt'])
})

test('Privacy first · nothing, category and public gates, redaction, single use and stale policy',async t=>{
  const h=await harness(t,laptop,true)
  const {id}=h.status().resources[0]
  await assert.rejects(h.preview(id))
  await h.run({op:'configure',prefs:{...prefs,share:'categories',categories:['understanding']}})
  await assert.rejects(h.preview(id))
  await h.run({op:'configure',prefs:{...prefs,share:'public',euros:20}})
  await assert.rejects(h.run({op:'approve',ticket:await h.preview(id),approved:true}))
  await h.screen(id)
  await assert.rejects(h.preview(id,'project','Ask Alva for the private letter'))
  await assert.rejects(h.approve(await h.preview(id,'project')))
  const ticket=await h.preview(id,'project')
  await h.run({op:'approve',ticket,approved:true,own:true,allowance:true,publicOnly:true})
  await assert.rejects(h.approve(ticket))
  const stale=await h.preview(id,'project')
  await h.run({op:'configure',prefs:{...prefs,share:'nothing'}})
  await assert.rejects(h.approve(stale))
  assert.equal(h.calls.length,2)
})

test('Unavailable, revoked or exhausted provider · no fallback to installed local weights',async t=>{
  const h=await harness(t,studio,true)
  await h.run({op:'configure',prefs})
  const {id}=h.status().resources.at(-1)!
  await h.screen(id)
  h.respond('')
  const failure=await h.approve(await h.preview(id,'project'))
  assert(failure.message?.includes('No other service'))
  for(const state of ['unavailable','disconnected','exhausted'] as const){
    h.auth.state=state
    await assert.rejects(h.preview(id,'project'))
    assert.equal(h.draft().selected?.id,id)
  }
  assert.deepEqual(h.calls,['chatgpt','chatgpt'])
})

test('Manual participant · connected provider gains no authority from spending preference or hardware',async t=>{
  const h=await harness(t,studio,true)
  await h.run({op:'configure',prefs:{...prefs,euros:500}})
  await h.run({op:'manual'})
  assert.equal(h.status().config.prefs.share,'nothing')
  for(const {id} of h.status().resources)await assert.rejects(h.preview(id,'project'))
  assert.equal(h.calls.length,0)
})

test('Personal DGX profile · real loopback requests to a synthetic server, no credential forwarding',async t=>{
  const requests:string[]=[]
  const server=createServer(async(req,res)=>{
    assert(!req.headers.authorization)
    requests.push(req.url!)
    if(req.url==='/v1/models')return res.end(JSON.stringify({data:[{id:'dgx-example'}]}))
    let body=''
    for await(const part of req)body+=part
    assert(!body.includes('bike ride'))
    res.end(JSON.stringify({model:'dgx-example',choices:[{finish_reason:'stop',message:{content:first}}]}))
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{server.close();server.closeAllConnections()})
  const a=server.address()
  assert(a&&typeof a!=='string')
  const h=await harness(t,laptop,false,personalServer('http://127.0.0.1:'+a.port))
  await h.run({op:'server'})
  const {id}=h.status().resources[0]
  await assert.rejects(h.preview(id))
  await h.run({op:'configure',prefs})
  await h.screen(id)
  assert.deepEqual(requests,['/v1/models','/v1/chat/completions'])
  for(const address of ['http://example.invalid:8000','http://127.0.0.1:99999','http://127.0.0.1:80@other.invalid'])assert(!personalServer(address))
})

test('Mixed resources · compare both held-out runs, propose, adopt and undo without changing disclosure',async t=>{
  const h=await harness(t,studio,true)
  await h.run({op:'configure',prefs})
  const a=h.status().resources[0].id,b=h.status().resources.at(-1)!.id
  await h.screen(a)
  await h.approve(await h.preview(b))
  await h.approve(await h.preview(a,'heldout'))
  assert(!h.draft().improvement)
  h.respond(second)
  await h.approve(await h.preview(b,'heldout'))
  assert.equal(h.draft().improvement,true)
  assert.equal(h.draft().current?.id,a)
  assert.equal(h.draft().best?.id,b)
  await h.run({op:'select',id:b,role:'drafting'})
  assert.equal(h.draft().current?.id,b)
  const ticket=await h.preview(b,'project')
  const result=await h.approve(ticket)
  await h.run({op:'feedback',at:result.result!.at,outcome:'wrong'})
  await assert.rejects(h.preview(b,'project'))
  await h.run({op:'undo',role:'drafting'})
  assert.equal(h.draft().current?.id,a)
  assert(!h.draft().current?.usable)
  assert.deepEqual(h.status().config.prefs,prefs)
})

test('Different jobs use different approved resources and one role can be disabled independently',async t=>{
  const h=await harness(t,studio,true)
  const [device]=h.status().resources
  const external=h.status().resources.at(-1)!
  await h.run({op:'configure',prefs:{...prefs,share:'categories',categories:['verification']}})
  await h.screen(device.id)
  h.respond('{"answer":"contradicted","evidence":["A","C"]}')
  const role='verification',id=external.id
  const check=await h.run({op:'preview',role,id,phase:'onboarding'})
  await h.approve(check.preview!.ticket)
  await h.run({op:'select',role,id})
  const suggest=await h.run({op:'preview',role,id,phase:'project',brief:'Check my two figures.'})
  await h.approve(suggest.preview!.ticket)
  await h.approve(await h.preview(device.id,'project'))
  await h.run({op:'remove',role})
  assert.equal(h.draft().current?.id,device.id)
  assert.deepEqual(h.calls,['gemma','chatgpt','chatgpt','gemma'])
})

test('A pending approval cannot outlive a clock reversal or be replayed after cancellation',async t=>{
  const h=await harness(t,studio)
  const original=Date.now
  const ticket=await h.preview(h.status().resources[0].id)
  try{
    Date.now=()=>original()-60000
    await assert.rejects(h.approve(ticket))
  }finally{Date.now=original}
  await assert.rejects(h.approve(ticket))
  assert.equal(h.calls.length,0)
})

test('Mac sign-in stays pinned across restart, selectors require a checked plan and a fresh approval',async()=>{
  let preferences:ReturnType<ReturnType<typeof assistant>['status']>['config']|undefined
  const store={readChoices:()=>preferences,saveChoices(value:NonNullable<typeof preferences>){preferences=value}}
  let account='original',calls=0
  const mock={async start(){throw Error()},async discover(){return ['example']},
    async disconnect(){throw Error()},close(){},forget(){throw Error()},
    async generate(){calls++;return {text:'{"answer":"10:20","evidence":["A","B","C"]}',input:20,output:12}}}
  const create=()=>assistant('fixture',store,{device:studio,
    chat:{...mock,status:()=>({state:'disconnected',models:[],displayNames:{}})},
    macConnection:()=>({...mock,status:()=>({state:'authorized',profile:account,models:['example'],displayNames:{example:'Sample'}})})})
  const view=display(fresh(Date.now(),true),Date.now())
  let app=create()
  const run=(cmd:Command)=>app.run(cmd,view,signal)
  await run({op:'attachMac',approved:true})
  const id=app.status().resources.find(x=>x.source==='chatgpt')!.id
  const pick={op:'macChatGPT',approved:true} as const
  const {preview}=await run(pick)
  assert(preview?.enableChat)
  assert.equal(preview.resource.id,id)
  assert.equal(app.status().config.prefs.share,'nothing')
  assert.equal(calls,0)
  await run({op:'approve',ticket:preview.ticket,approved:true,allowance:true})
  app.close()
  app=create()
  assert(app.status().macAttached)
  assert(app.status().config.macChat)
  assert.equal(app.status().config.routes.planning?.id,id)
  assert(!app.status().config.localAgent)
  await run({op:'nodeAgent',enabled:true})
  assert(!app.status().config.macChat)
  assert(app.status().config.localAgent)
  await run({op:'configure',prefs:{...prefs,share:'nothing'}})
  const offered=await run(pick)
  assert(!offered.preview)
  assert.equal(offered.offerConversation,id)
  assert(!app.status().config.agentModel)
  const remember={op:'allowConversation',approved:true,own:true,allowance:true,id} as const
  await assert.rejects(run({...remember,id:'another model'}))
  assert((await run(remember)).conversationReady)
  assert.equal(app.status().config.agentModel,id)
  assert.equal(calls,1)
  await run({op:'pauseChat'})
  assert.equal(app.status().config.prefs.share,'nothing')
  assert(app.status().roles.find(x=>x.role==='planning')?.current?.usable)
  await assert.rejects(run({op:'preview',role:'verification',id,phase:'onboarding'}))
  assert(!app.status().config.localAgent)
  await assert.rejects(run({op:'approve',ticket:preview!.ticket,approved:true,allowance:true}))
  app.close()
  account='different'
  app=create()
  assert(!app.status().macAttached)
  await assert.rejects(run({op:'attachMac',approved:true}))
  await assert.rejects(run(pick))
  await run({op:'detachMac',approved:true})
  await run({op:'attachMac',approved:true})
  assert((await run(pick)).preview?.enableChat)
  assert(!app.status().config.macChat)
  app.close()
  assert.equal(calls,1)
})

test('Mac chooses the checked subscription model across cold catalogs without silently switching on failure',async()=>{
  let preferences:ReturnType<ReturnType<typeof assistant>['status']>['config']|undefined
  const store={readChoices:()=>preferences,saveChoices(value:NonNullable<typeof preferences>){preferences=value}}
  let catalog=['unchecked','checked'],discoveries=0
  const requests:string[]=[]
  const create=()=>{
    const auth:ChatGPTStatus={state:'authorized',profile:'a',models:[],displayNames:{unchecked:'Other',checked:'Example'}}
    return assistant('fixture',store,{device:studio,chat:{status:()=>auth,start:async()=>'',disconnect:async()=>true,
      close(){},async discover(){discoveries++;auth.models=[...catalog];return auth.models},
      async generate(input){requests.push(input.model);return {text:'{"answer":"10:20","evidence":["A","B","C"]}',input:20,output:12}}}})
  }
  const now=Date.now()
  const view=display(await change(fresh(now,true),{kind:'new',goal:'Plan an autumn bike ride',criterion:'One route'},now,signal),now)
  let app=create()
  const run=(cmd:Command)=>app.run(cmd,view,signal)
  await run({op:'models'})
  const id=app.status().resources.find(x=>x.model==='checked')!.id
  await run({op:'configure',prefs})
  const test=await run({op:'preview',role:'planning',phase:'onboarding',id})
  await run({op:'approve',ticket:test.preview!.ticket,approved:true,allowance:true})
  const select={op:'macChatGPT',approved:true} as const
  await run({op:'configure',prefs:{...prefs,share:'categories',categories:['verification']}})
  await assert.rejects(run(select))
  await run({op:'configure',prefs:{...prefs,share:'nothing'}})
  await run(select)
  assert.equal(app.status().config.routes.planning?.id,id)
  app.close()
  app=create()
  assert.equal(discoveries,1)
  const brief={op:'preview',phase:'project',id,role:'planning',brief:'Please plan the stops.'} as const
  const {preview}=await run(brief)
  assert.equal(discoveries,2)
  assert.equal(preview?.resource.model,'checked')
  await run({op:'nodeAgent',enabled:true})
  await assert.rejects(run({op:'approve',ticket:preview!.ticket,approved:true,allowance:true,own:true}))
  await assert.rejects(run(brief))
  await run(select)
  app.close()
  catalog=['unchecked']
  app=create()
  await assert.rejects(run(brief))
  assert.equal(discoveries,3)
  assert(!app.status().config.localAgent)
  assert.deepEqual(requests,['checked'])
  app.close()
})

test('Custom · personal server Talker and Judge respect role exclusions, pinned previews and revocation',async t=>{
  const sent:string[]=[]
  const responses=[
    '{"answer":"wording","evidence":["B"]}','{"answer":"compare","evidence":["B"]}',
    '{"mode":"delegate","reply":"Let me check."}','{"route":"owner","question":"Which day?"}'
  ]
  const h=await harness(t,studio,true,{
    address:'http://127.0.0.1:8081',async discover(){return ['example']},
    async generate(model,text){
      assert.equal(model,'example')
      sent.push(text)
      return {text:responses[sent.length-1],input:20,output:12}
    }
  })
  await h.run({op:'server'})
  const id=h.status().candidates.find(r=>r.source==='server')!.id
  const restricted={...prefs,share:'categories' as const,categories:['understanding' as const]}
  await h.run({op:'configure',prefs:restricted})
  await assert.rejects(h.run({op:'checkRole',role:'classification',id}))
  const check=async(role:'understanding'|'classification')=>{
    const {preview}=await h.run({op:'checkRole',role,id})
    await h.approve(preview!.ticket)
  }
  await check('understanding')
  const assign=()=>h.run({op:'custom',approved:true,assignments:{talker:id,judge:id,doer:'gemma',reviewer:'qwen'}})
  await assert.rejects(assign())
  await h.run({op:'configure',prefs:{...prefs,share:'public'}})
  await check('classification')
  await assign()
  const message='Plan a rehearsal.'
  const talk=conversationIntake(message)
  const judge=triage({objective:message,knowledge:[]})
  const reviews:string[]=[]
  const review:Parameters<typeof h.request>[6]=async(p,isPublic)=>{
    assert(isPublic)
    assert(!p.text.includes('bike ride'))
    reviews.push(p.text)
    return {op:'approve',ticket:p.ticket,own:true,allowance:true,approved:true,publicOnly:true}
  }
  for(const [role,input] of [['talker',talk],['judge',judge]] as const){
    const bad={...input,data:JSON.stringify({...JSON.parse(input.data),knowledge:['Private note']})}
    await assert.rejects(h.request(role,id,bad,message,h.view,signal,review))
    await assert.rejects(h.request(role,id,input,message,h.view,signal,async p=>
      ({op:'approve',ticket:p.ticket,own:true,allowance:true,approved:true})))
    await h.request(role,id,input,message,h.view,signal,review)
  }
  assert.deepEqual(sent.slice(2),reviews)
  assert.equal(reviews.length,2)
  await assert.rejects(h.request('judge',id,judge,message,h.view,signal,async(p,flag)=>{
    await h.run({op:'configure',prefs:restricted})
    return review(p,flag)
  }))
  assert(!h.status().config.custom)
  assert.equal(sent.length,4)
  assert.equal(h.calls.length,0)
})

test('ChatGPT agent uses an explicit saved choice and exact context for each send',async t=>{
  const h=await harness(t,studio,true)
  h.respond('{"answer":"10:20","evidence":["A","B","C"]}')
  const probe=(await h.run({op:'macChatGPT',approved:true})).preview!
  await h.approve(probe.ticket)
  const id=probe.resource.id,project=h.view.current!.id,brief='What time?'
  const thread=[
    {at:1,source:'chatgpt' as const,route:id,message:'Museum',answer:'Ten'},
    {at:2,source:'chatgpt' as const,route:'other',message:'Other account',answer:'Red'},
    {at:3,source:'chatgpt' as const,message:'One time',answer:'Blue'},
    {at:4,source:'local' as const,message:'Local note',answer:'Green'}]
  const payload=conversationText(brief,id,thread)
  assert.equal(payload.count,1)
  assert(payload.text.includes('Museum')&&payload.text.includes('Ten'))
  for(const word of ['Red','Blue','Green'])assert(!payload.text.includes(word))
  const cmd={approved:true,own:true,mode:'continue',id,project,brief,text:payload.text} as const
  const check=async(input:Parameters<typeof h.authorize>[0])=>h.authorize(input,h.view)
  const enable={...cmd,mode:'enable',allowance:true} as const
  await assert.rejects(check(enable))
  h.view.current!.thread=thread
  await assert.rejects(check(cmd))
  await check(enable)
  assert.equal(h.status().config.agentModel,id)
  const now=Date.now
  try{
    Date.now=()=>now()+3600000
    await check(cmd)
  }finally{Date.now=now}
  for(const override of [{id:'different'},{project:'different'},{text:'changed'},{brief:'Other message'}])
    await assert.rejects(check({...cmd,...override}))
  await assert.rejects(check({...cmd,brief:'Ask Mira',text:conversationText('Ask Mira',id,thread).text}))
  assert.equal(h.calls.length,1)
  await h.run({op:'pauseChat'})
  await assert.rejects(check(cmd))
  await h.run({op:'configure',prefs:{...prefs,share:'public'}})
  await assert.rejects(check({...enable,publicOnly:true}))
  const once={...enable,mode:'once',publicOnly:true} as const
  await assert.rejects(check(once))
  await check({...once,text:conversationText(brief,id,[]).text})
  assert(!h.status().config.agentModel)
  h.auth.profile='new'
  await assert.rejects(check({...once,text:conversationText(brief,id,[]).text}))
  assert.equal(h.calls.length,1)
})

test('Mac setup saves conversation consent only for the exact passing ChatGPT check',async t=>{
  const h=await harness(t,studio,true)
  await h.run({op:'configure',prefs})
  const setup=async()=>{
    const probe=(await h.run({op:'macChatGPT',approved:true})).preview!
    return {op:'approve',ticket:probe.ticket,approved:true,allowance:true,own:true,conversation:probe.resource.id} as const
  }
  await assert.rejects(h.run({...await setup(),conversation:'another model'}))
  await assert.rejects(h.run({...await setup(),allowance:undefined}))
  await assert.rejects(h.run({...await setup(),own:undefined}))
  const id=h.status().resources.find(r=>r.source==='chatgpt')!.id
  await assert.rejects(h.run({op:'approve',ticket:await h.preview(id),approved:true,own:true,allowance:true,conversation:id}))
  assert.equal(h.calls.length,0)
  h.respond('Incorrect.')
  await h.run(await setup())
  assert(!h.status().config.agentModel)
  h.respond('{"answer":"10:20","evidence":["A","B","C"]}')
  const approval=await setup()
  assert.equal((await h.run(approval)).conversationReady,true)
  assert.equal(h.status().config.agentModel,id)
  await h.run({op:'pauseChat'})
  await assert.rejects(h.run(approval))
  assert(!h.status().config.agentModel)
  assert.equal(h.calls.length,2)
  const other=await harness(t,studio,true)
  await other.run({op:'configure',prefs:{...prefs,share:'public'}})
  const test=(await other.run({op:'macChatGPT',approved:true})).preview!
  await assert.rejects(other.run({...approval,ticket:test.ticket,conversation:test.resource.id}))
  assert(!other.status().config.agentModel)
  assert.equal(other.calls.length,0)
})
