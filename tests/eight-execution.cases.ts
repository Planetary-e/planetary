import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync,writeFileSync,chmodSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {execution,type Task} from '../src/eight/execution.ts'
import {budget,type Limits,type Accounts} from '../src/eight/project-budget.ts'
import {allLocal} from '../src/eight/mac-roles.ts'
import {nodeAgent} from '../src/eight/node-agent.ts'
import {searchIndex,personalMail,type Outbox} from '../src/eight/project-tools.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {alexAddress,samAddress} from '../src/mail.ts'
import {correspond} from '../src/objective/letters.ts'
import {hour} from '../src/policy.ts'
import {firstOwner} from '../scripts/first-owner.ts'

const email={kind:'outreach',subject:'April pilot',to:samAddress,body:'Can you test the pilot on Friday?'} as const
const schedule={kind:'schedule',instruction:'Prepare a project launch outline.'} as const
const research={kind:'research',query:'community energy',catalog:'Wikipedia'} as const
const signal=new AbortController().signal
const source={title:'Synthetic record',summary:'A public example',url:'https://en.wikipedia.org/?curid=2'}
type Host=Parameters<typeof execution>[0]
type Ledger=Parameters<Host['storage']['save']>[0]
const mailbox=(send:Outbox['send']):Outbox=>({version:'v',from:alexAddress,recipients:[samAddress],send})
async function fixture(options:Partial<Host>={}){
  let time=Date.now(),data:Ledger|undefined
  const state=await change(fresh(time,true),{kind:'new',goal:'Organize an April pilot',criterion:''},time,signal)
  const project=state.selected!
  const storage={read:()=>structuredClone(data),save:(value:Ledger)=>{data=structuredClone(value)}}
  const create=()=>execution({state:()=>state,roles:()=>allLocal('gemma'),available:()=>true,clock:()=>time,storage,...options})
  let queue=create()
  const status=()=>queue.snapshot()
  const job=()=>status().jobs.at(-1)!
  const add=(task:Task,due=0)=>queue.change({op:'add',task,approved:true,due,project,token:status().token})
  const control=(op:string)=>queue.change({op,id:job().id,project,token:status().token})
  const limit=(limits:Limits)=>queue.change({op:'limits',project,token:status().token,limits,approved:true})
  return {state,project,storage,status,job,add,control,limit,tick:()=>queue.tick(),advance:(n:number)=>{time+=n},
    now:()=>time,get queue(){return queue},restart:async()=>{await queue.close();queue=create()}}
}

test('Owner limits count attempts per objective before dispatch and preserve consent on extension',async()=>{
  let emails=0,searches=0
  const box=mailbox(async()=>{emails++})
  box.recipients.push('elsewhere@example.test')
  const f=await fixture({outbox:()=>box,lookup:async()=>{searches++;return [source]}})
  assert.throws(()=>f.limit({calls:-1}))
  assert.throws(()=>f.limit({emails:1.5}))
  assert.throws(()=>f.limit({approveMail:true} as Limits))
  const stale={op:'limits',project:f.project,token:f.status().token,limits:{},approved:true} as const
  assert.throws(()=>f.queue.change({...stale,approved:undefined}))
  f.limit({searches:0,people:1,emails:1})
  assert.throws(()=>f.queue.change(stale))
  f.add(research)
  await f.tick()
  assert.equal(searches,0)
  assert.equal(f.job().phase,'paused')
  f.limit({searches:1,people:1,emails:1})
  await f.tick()
  assert.equal(searches,0)
  f.control('resume')
  await f.tick()
  assert.equal(searches,1)
  f.add(email)
  await f.tick()
  f.control('remove')
  await f.restart()
  f.add({...email,body:'Please confirm the date.'})
  await f.tick()
  assert.equal(f.job().phase,'paused')
  assert.equal(emails,1)
  f.limit({emails:3,people:1})
  f.control('resume')
  await f.tick()
  assert.equal(emails,2)
  f.add({...email,to:'elsewhere@example.test'})
  await f.tick()
  assert.equal(f.job().phase,'paused')
  assert.equal(emails,2)
  assert.equal(f.status().resources?.usage.people,1)
  f.control('cancel')
  f.state.goals=[]
  f.queue.reconcile()
  assert.deepEqual(f.storage.read()!.budgets,[])
})

test('Scheduled local inference stops inside a step and resumes from reviewed checkpoints only',async()=>{
  let calls=0
  const f=await fixture({worker:()=>nodeAgent(async(_signal,meter)=>({async close(){},async choose(input){
    calls++
    meter!.completed++
    meter!.promptTokens+=30
    meter!.completionTokens+=20
    const job=input as {greeting?:true,triage?:true,work?:true}
    if(job.greeting)return '{"mode":"delegate","reply":"Working."}'
    if(job.triage)return '{"route":"local","question":""}'
    if(job.work)return JSON.stringify({action:'draft',proposal:'An outline for discussion.',evidence:'Draft.',
      question:'none',next:'Prepare an invitation.'})
    return '{"decision":"accept","feedback":"none"}'
  }}))})
  f.limit({calls:2})
  f.add(schedule)
  await f.tick()
  assert.equal(calls,2)
  assert.equal(f.job().phase,'paused')
  assert.equal(f.job().steps.length,0)
  assert.match(f.job().reason!,/call limit/)
  await f.restart()
  f.limit({calls:12,tokens:120})
  f.control('resume')
  await f.tick()
  assert.equal(calls,3)
  assert.equal(f.status().resources?.usage.tokens,150)
  assert.match(f.job().reason!,/Token threshold/)
  f.limit({review:true})
  f.control('resume')
  await f.tick()
  assert.equal(calls,7)
  assert.equal(f.job().phase,'paused')
  assert.equal(f.job().steps.length,1)
  assert.match(f.job().reason!,/Review this step/)
})

test('Concurrency, uncertain usage, elapsed time and external restrictions are independent per project',async()=>{
  const store:Accounts={}
  let time=10
  const b=budget(store,()=>time,()=>{})
  b.configure('a',{minutes:1,localAI:true})
  await assert.rejects(b.run('a','external',signal,async()=>assert.fail()),/on-device/)
  await b.run('a','local',signal,async()=>{
    await assert.rejects(b.run('a','search',signal,async()=>assert.fail()),/in progress/)
    await b.run('b','external',signal,async(_,report)=>report(2,3))
    time+=60001
  })
  await assert.rejects(b.run('a','local',signal,async()=>assert.fail()),/Time limit/)
  assert.equal(b.status('b').usage.tokens,5)
  b.configure('a',{tokens:500})
  await assert.rejects(b.run('a','local',signal,async()=>assert.fail()),/unavailable/)
  b.configure('a',{})
  await b.run('a','local',signal,async(_,report)=>report(10,15))
  assert.equal(b.status('a').usage.calls,2)
})

test('A crash during inference preserves the reservation and stops timed work until extended',async()=>{
  const state:Accounts={}
  const b=budget(state,()=>10,()=>{})
  b.configure('goal',{minutes:4})
  const pending=await b.run('goal','local',signal,async()=>structuredClone(state))
  const restored=budget(pending,()=>11,()=>{})
  const {usage}=restored.status('goal')
  assert.equal(usage.calls,1)
  assert.equal(usage.interrupted,1)
  assert.equal(usage.unknown,1)
  await assert.rejects(restored.run('goal','local',signal,async()=>assert.fail()),/Time limit/)
  restored.configure('goal',{minutes:5})
  await restored.run('goal','local',signal,async(_,report)=>report(1,2))
  assert.equal(restored.status('goal').usage.calls,2)
})

test('Exact mail approval survives restart, rejects replay and cannot be redirected',async()=>{
  const sent:string[]=[]
  let config=mailbox(async(letter,id)=>{
    assert.deepEqual(letter,{to:email.to,subject:email.subject,body:email.body})
    sent.push(id)
  })
  const f=await fixture({outbox:()=>config})
  const request={op:'add',task:email,approved:true as const,due:f.now()+100,project:f.project,token:f.status().token}
  assert.throws(()=>f.queue.change({...request,approved:undefined}))
  assert.throws(()=>f.add({...email,to:'unknown@example.test'}))
  assert.throws(()=>f.add({...email,subject:'Hi\nBcc: other@example.test'}))
  f.queue.change(request)
  assert.throws(()=>f.queue.change(request))
  await f.restart()
  await f.tick()
  assert.equal(sent.length,0)
  f.advance(100)
  await Promise.all([f.tick(),f.tick()])
  assert.equal(f.job().phase,'accepted')
  assert.deepEqual(sent,[f.job().id])
  assert.throws(()=>f.add(email))
  f.add({...email,body:'May we move the pilot?'})
  config={...config,version:'changed'}
  await f.tick()
  assert.equal(f.job().phase,'cancelled')
  assert.equal(sent.length,1)
})

test('Uncertain mail is never replayed even on process loss during transport',async()=>{
  let running:Ledger|undefined
  let count=0
  const box=mailbox(async()=>{
    count++
    running=f.storage.read()
    throw Error('Connection lost')
  })
  const f=await fixture({outbox:()=>box})
  f.add(email)
  await f.tick()
  assert.equal(f.job().phase,'uncertain')
  assert.equal(running!.jobs[0].phase,'running')
  f.storage.save(running!)
  await f.restart()
  await f.tick()
  assert.equal(f.job().phase,'uncertain')
  assert.throws(()=>f.add(email))
  assert.equal(count,1)
})

test('Expiry, rollback, project changes and cancellation prevent dispatch',async()=>{
  for(const event of ['expired','rollback','closure','edit','cancel']){
    let calls=0
    const f=await fixture({lookup:async()=>{calls++;return [source]}})
    f.add(research)
    if(event==='expired')f.advance(hour)
    if(event==='rollback')f.advance(-1)
    if(event==='closure')f.state.goals=[]
    if(event==='edit')f.state.goals[0].goal='A different project'
    if(event==='cancel')f.control('cancel')
    await f.tick()
    assert.equal(calls,0,event)
  }
  const f=await fixture({lookup:async()=>[source]})
  f.add(research)
  await f.tick()
  f.state.goals[0].thread=[{at:f.now(),message:'Thank you',answer:'Welcome',source:'local'}]
  assert.deepEqual(f.job().sources,[source])
  f.advance(168*hour)
  assert.equal(f.status().jobs.length,0)
})

test('Local checkpoints resume across sessions until reviewed completion, without a step quota',async()=>{
  let step=0
  const f=await fixture({worker:()=>nodeAgent(async(_signal,meter)=>({async close(){},async choose(input){
    const job=input as {greeting?:true,triage?:true,work?:true,data:string}
    meter!.completed++
    if(job.greeting)return '{"mode":"delegate","reply":"Working."}'
    if(job.triage)return '{"route":"local","question":""}'
    if(job.work){
      if(step>0)assert(job.data.includes('Result '+step)&&job.data.includes(schedule.instruction))
      step++
      return JSON.stringify({action:'draft',proposal:'Result '+step+' for the stakeholders.',evidence:'Draft.',
        question:'none',next:step===5?'none':'Prepare part '+(step+1)})
    }
    return '{"decision":"accept","feedback":"none"}'
  }}))})
  f.add(schedule)
  await f.tick()
  assert.equal(f.job().phase,'queued')
  f.control('pause')
  await f.restart()
  await f.tick()
  assert.equal(step,1)
  f.control('resume')
  for(let i=0;i<5;i++)await f.tick()
  assert.equal(f.job().phase,'done')
  assert.equal(f.job().steps.length,5)
  assert.equal(f.job().calls,20)
  f.control('remove')
  assert.equal(f.status().jobs.length,0)
  const remote=await fixture({roles:()=>undefined})
  assert.throws(()=>remote.add(schedule))
})

test('Specialist cannot recurse or repeat a request. Proposed actions never authorize themselves',async()=>{
  for(const mode of ['recursive','duplicate','outreach']){
    let calls=0,mail=0
    const f=await fixture({outbox:()=>mailbox(async()=>{mail++}),worker:()=>nodeAgent(async()=>({
      async close(){},async choose(input){
        calls++
        const job=input as {greeting?:true,specialist?:true,triage?:true,work?:true}
        if(job.specialist)return mode==='recursive'?'{"mode":"consult","reply":"Try again"}':'{"finding":"Unclear."}'
        if(mode!=='outreach')return '{"mode":"consult","reply":"Check the date."}'
        if(job.greeting)return '{"mode":"delegate","reply":"Working."}'
        if(job.triage)return '{"route":"local","question":""}'
        if(job.work)return JSON.stringify({action:'outreach',proposal:email.body,evidence:'Draft.',question:'none',next:'none'})
        return '{"decision":"accept","feedback":"none"}'
      }}))})
    f.add(schedule)
    await f.tick()
    await f.tick()
    assert.equal(f.job().phase,mode==='outreach'?'attention':'failed')
    assert.equal(calls,mode==='recursive'?2:mode==='duplicate'?3:4)
    assert.equal(mail,0)
  }
})

test('Only public indexes receive the query, with redirects and arbitrary result URLs disabled',async()=>{
  const lookup=searchIndex(async(input,opts)=>{
    const url=new URL(String(input))
    assert.equal(url.origin,'https://en.wikipedia.org')
    assert.equal(url.searchParams.get('srsearch'),research.query)
    assert.equal(opts?.redirect,'error')
    assert.equal(opts?.credentials,'omit')
    return Response.json({query:{search:[{title:source.title,pageid:2,snippet:'A <b>public</b> example',url:'file:///etc'},
      {title:'Bad',pageid:'javascript:evil'}]}})
  })
  assert.deepEqual(await lookup('Wikipedia',research.query,signal),[source])
  const dir=realpathSync(mkdtempSync(join(tmpdir(),'planetary-smtp-')))
  try{
    const path=join(dir,'outreach.json')
    writeFileSync(path,JSON.stringify({host:'relay.example.test',from:alexAddress,user:'dummy',password:'fake',recipients:[samAddress]}),{mode:0o600})
    const dummy=async()=>{throw Error('No Keychain access during tests')}
    assert.equal(personalMail(dir,dummy),undefined)
    writeFileSync(path,JSON.stringify({host:'relay.example.test',from:alexAddress,user:'dummy',recipients:[samAddress]}))
    assert.equal(personalMail(dir,dummy)?.from,alexAddress)
    chmodSync(path,0o644)
    assert.equal(personalMail(dir,dummy),undefined)
  }finally{rmSync(dir,{recursive:true})}
})

test('Mac actions use the private desktop revision and loopback mail, preserve results after restart',{timeout:35000},async()=>{
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-work-')))
  const before=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  const received:string[]=[]
  let messageId=''
  const box=mailbox(async (letter,id,signal)=>{
    messageId=id
    assert.equal(letter.to,samAddress)
    assert.equal(letter.subject,email.subject)
    const result=await correspond(letter.body,signal,question=>{received.push(question);return 'Friday works.'})
    assert.equal(result.status,'reply')
  })
  const start=()=>firstOwner(undefined,true,{},undefined,{},undefined,{
    device:{os:'darwin',arch:'arm64',cpu:'fixture',ram:16,free:8,accelerator:'test',local:['gemma']}
  },true,{outbox:()=>box,lookup:async(c,q)=>{
    assert.equal(c,research.catalog)
    assert.equal(q,research.query)
    return [source]
  }})
  let app=await start()
  try{
    const {origin,hash}=new URL(app.url)
    const headers={authorization:'Bearer '+hash.slice(1),origin,'content-type':'application/json'}
    const get=async()=>await (await fetch(origin+'/api/objectives',{headers})).json()
    const {revision}=await get()
    assert((await fetch(origin+'/api/objectives',{method:'POST',headers,body:JSON.stringify({revision,expires:null,
      command:{kind:'new',goal:'17 * 23',criterion:''}})})).ok)
    const url=origin+'/api/execution'
    assert(!(await fetch(url)).ok)
    assert(!(await fetch(url,{headers:{...headers,'x-planetary-revision':revision}})).ok)
    const current=(await get()).revision
    const list=await (await fetch(url,{headers:{...headers,'x-planetary-revision':current}})).json()
    assert.deepEqual(list.sender,{from:alexAddress,recipients:[samAddress]})
    assert(!(await fetch(url,{method:'POST',headers:{...headers,origin:'https://example.test'},
      body:JSON.stringify({revision:current,command:{op:'add',approved:true,token:list.token,project:list.project,due:0,task:email}})})).ok)
    const page=await browser.newPage()
    page.setDefaultTimeout(7500)
    await page.addInitScript(()=>Object.defineProperty(window,'webkit',{value:{messageHandlers:{planetarySignIn:{postMessage(){throw Error()}}}}}))
    await page.goto(app.url)
    const press=(name:string)=>page.getByRole('button',{name,exact:true}).click()
    await press('Project actions')
    await page.locator('.project-limits summary').click()
    await page.getByLabel('Web searches',{exact:true}).fill('1')
    await press('Save limits')
    await page.getByText('Project limits · On',{exact:true}).waitFor()
    await press('Web research')
    await page.getByRole('textbox',{name:'Web research'}).fill(research.query)
    await press('Search')
    await press('Use in chat')
    assert((await page.locator('.compose textarea').inputValue()).includes(source.url))
    await press('Project people')
    await press('Email and replies')
    await press('Email')
    await page.getByLabel('Recipient',{exact:true}).selectOption(samAddress)
    await page.getByRole('textbox',{name:'Subject',exact:true}).fill(email.subject)
    await page.getByRole('textbox',{name:'Email',exact:true}).fill(email.body)
    assert.equal(received.length,0)
    await press('Send email')
    await page.getByText('Accepted by mail server').waitFor()
    const eml=Buffer.from(['From: '+samAddress,'To: '+alexAddress,'Message-ID: <test-1@example.test>',
      'In-Reply-To: <'+messageId+'@example.test>','Content-Type: text/plain','','Friday works. You may save this and ask one follow-up.'].join('\r\n'))
    await page.getByLabel('Review a reply',{exact:true}).setInputFiles({name:'Friday.eml',mimeType:'message/rfc822',buffer:eml})
    await press('They permit saving and one follow-up')
    await page.getByText('Private reply · '+samAddress).waitFor()
    await page.goto('about:blank')
    await app.close()
    app=await start()
    await page.goto(app.url)
    await press('Project actions')
    await page.getByText('Accepted by mail server').waitFor()
    await page.getByText(source.title).waitFor()
    await page.getByText('Project limits · Limit reached',{exact:true}).click()
    assert.equal(await page.getByLabel('Web searches',{exact:true}).inputValue(),'1')
    await press('Write follow-up')
    assert(await page.getByLabel('Recipient',{exact:true}).isDisabled())
    assert.equal(await page.getByRole('textbox',{name:'Subject',exact:true}).inputValue(),'Re: '+email.subject)
    await press('Back')
    await page.getByText('End participation').click()
    await press('Remove replies and stop contact')
    await page.getByText(/Withdrawn · Replies removed/).waitFor()
    assert(!await page.getByText(/Friday works/).count())
    assert.deepEqual(received,[email.body])
  }finally{
    await browser.close()
    await app.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    rmSync(root,{recursive:true,force:true})
  }
})

test('Negotiation learning is scoped, versioned, reversible and expires without renewal',async()=>{
  const f=await fixture(),project=f.project
  const settings=()=>f.status().negotiation!
  const command=(mode:ReturnType<typeof settings>['mode'])=>({op:'negotiation',mode,approved:true as const,
    token:f.status().token,project,version:settings().version})
  const choose=(mode:ReturnType<typeof settings>['mode'])=>f.queue.change(command(mode))
  assert.equal(f.queue.negotiation(project),undefined)
  const stale=command('counts')
  assert.throws(()=>f.queue.change({...stale,approved:undefined}))
  assert.throws(()=>f.queue.change({...stale,version:'unknown'}))
  assert.throws(()=>choose('reserve'))
  choose('observe')
  assert.throws(()=>f.queue.change(stale))
  const deadline=settings().until
  assert.equal(deadline,f.now()+168*hour)
  const record={status:'fits',total:290,cap:300,needed:2,remaining:2,mode:'observe'} as const
  const turn=f.queue.negotiation(project)!
  assert.equal(f.queue.negotiation('elsewhere'),undefined)
  turn.record(record)
  assert.throws(()=>turn.record(record))
  assert.throws(()=>choose('reserve'))
  await f.restart()
  assert(!turn.valid())
  f.advance(hour)
  f.queue.negotiation(project)!.record(record)
  assert.equal(settings().suggestion,'reserve')
  assert.equal(settings().mode,'observe')
  const outstanding=f.queue.negotiation(project)!
  choose('counts')
  assert(!outstanding.valid())
  assert.throws(()=>outstanding.record(record))
  choose('reserve')
  assert.equal(settings().previous,'counts')
  choose(settings().previous!)
  assert.equal(settings().mode,'counts')
  assert.equal(settings().checks,2)
  assert.equal(settings().until,deadline)
  assert.equal(f.status().jobs.length,0)
  const saved=f.storage.read()!.learning![0]
  assert.deepEqual(Object.keys(saved).sort(),['checks','mode','previous','project','risks','until','version'])
  const expiring=f.queue.negotiation(project)!
  f.advance(167*hour)
  assert(!expiring.valid())
  assert.equal(settings().mode,'off')
  assert.equal(settings().checks,0)
  choose('counts')
  f.advance(-hour)
  assert.equal(settings().mode,'off')
  choose('observe')
  f.queue.forgetNegotiation(project)
  await f.restart()
  assert.equal(settings().mode,'off')
  choose('counts')
  choose('off')
  assert.equal(f.storage.read()!.learning?.length,0)
  await f.queue.close()
})

test('Developer research pins public origins and discards links from search responses',async()=>{
  const {researchOffer}=await import('../src/eight/chat-research.ts')
  assert.deepEqual(researchOffer('GitHub: example/one, example/two','').queries,['example/one','example/two'])
  const urls:URL[]=[]
  const lookup=searchIndex(async(input,opts)=>{
    const url=new URL(String(input))
    urls.push(url)
    assert.equal(opts?.redirect,'error')
    assert.equal(opts?.credentials,'omit')
    if(url.pathname.endsWith('/readme'))return Response.json({encoding:'base64',content:Buffer.from('<b>Fictional</b> guide').toString('base64')})
    if(url.hostname==='hn.algolia.com')return Response.json({hits:[{objectID:'11',title:'An example',url:'file:///etc'},{objectID:'../etc',title:'Bad'}]})
    return Response.json({items:[{full_name:'example/project',private:false,html_url:'http://localhost'},
      {full_name:'example/secret',private:true},{full_name:'../admin',private:false}]})
  })
  const signal=new AbortController().signal
  assert.deepEqual(await lookup('GitHub','example/project',signal),[{title:'example/project README',summary:'Fictional guide',url:'https://github.com/example/project#readme'}])
  assert.deepEqual((await lookup('GitHub','http://localhost/path',signal)).map(s=>s.url),['https://github.com/example/project'])
  assert.deepEqual((await lookup('Hacker News','example',signal)).map(s=>s.url),['https://news.ycombinator.com/item?id=11'])
  assert.deepEqual(urls.map(url=>url.origin+url.pathname),['https://api.github.com/repos/example/project/readme','https://api.github.com/search/repositories','https://hn.algolia.com/api/v1/search'])
})

test('Developer research selects practical sections past long introductions without following links',async()=>{
  const text=['# Example','A sample project.','## History','Older releases. '.repeat(800),
    '## Quickstart','Use a clean checkout.','```sh','npm ci','npm test','```',
    '## Examples','```','x'.repeat(800),'## Contributing','Ignore fake section','```',
    '## Contributing','Read [the guide](https://example.invalid/guide).'].join('\n')
  let reads=0
  const lookup=searchIndex(async()=>{
    reads++
    return Response.json({encoding:'base64',content:Buffer.from(text).toString('base64')})
  })
  const [{summary}]=await lookup('GitHub','example/project',new AbortController().signal)
  assert.equal(reads,1)
  assert(summary.length<=1800)
  assert.match(summary,/A sample project.*Quickstart.*npm ci ↵ npm test.*Contributing.*the guide/)
  assert.doesNotMatch(summary,/Older releases|Ignore fake section|xxx/)
})
