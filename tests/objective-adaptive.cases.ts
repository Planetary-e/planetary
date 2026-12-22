import { test } from 'node:test'
import assert from 'node:assert/strict'
import { change,display,fresh,type Workspace,type Services } from '../src/objective/workspace.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { formatJob } from '../src/qwen.ts'
import { dependencyJob,parseDependency } from '../src/objective/dependency-model.ts'
import { canConsult } from '../src/objective/planning.ts'
import { hour } from '../src/policy.ts'

const t=Date.UTC(2026,11,20,16)
const task=(c:string)=>'Verify '+c+' with a second source.'
const run=(s:Workspace,cmd:ObjectiveAction,services:Services={})=>change(s,cmd,t,new AbortController().signal,services)
const work=(s:Workspace)=>display(s,t).current!
const start=(s:Workspace,goal:string,criterion:string)=>run(s,{kind:'new',goal,criterion})
async function finish(state:Workspace,success=true){
  let s=state
  if(success)for(const [at] of work(s).tasks.entries())s=await run(s,{kind:'task',at,done:true})
  return run(s,{kind:'finish',success,outcome:'Reviewed the available evidence.'})
}
const memory=async(s:Workspace,goal:string,c:string)=>{
  const next=await start(s,goal,c)
  assert.equal(work(next).dependency.need,'solo')
  return finish(await run(next,{kind:'addTask',text:task(c)}))
}
const approve={kind:'procedure',action:{kind:'approve',version:1,approved:true}} as const
async function train(){
  let s=await run(fresh(t),{kind:'startProcedure',approved:true})
  s=await memory(s,'Audit the travel receipts','the expense summary')
  s=await memory(s,'Review my thesis notes','the citation list')
  await assert.rejects(run(s,approve))
  s=await memory(s,'Draft the museum exhibit','the exhibit dates')
  return run(s,approve)
}

test('Objective adaptation · an unseen application, manual equivalent, correction and reversal',async()=>{
  const ready=await train()
  const criterion='the predicted tide times'
  const open=(s:Workspace)=>start(s,'Calculate a tidal chart from saved readings',criterion)
  const s=await open(ready)
  const text=task(criterion)
  assert.equal(work(s).suggestedTask,text)
  assert(!work(s).report.includes(text))
  assert(!JSON.stringify(display(s,t).procedure).includes('citation list'))
  const accept={kind:'useTask',version:1,text} as const
  await assert.rejects(run(s,{...accept,version:2}))
  await assert.rejects(run(s,{...accept,text:text+'!'}))
  const added=await run(s,accept)
  await assert.rejects(run(added,accept))
  const cold=await open(await run(ready,{kind:'forgetProcedure'}))
  assert(!work(cold).suggestedTask)
  const manual=await run(cold,{kind:'addTask',text})
  assert.equal(work(added).report,work(manual).report)
  const saved=await finish(added)
  assert.equal(display(saved,t).procedure?.candidate?.accepted,1)
  const corrected=await run(added,{kind:'confirm',criterion:'the sunrise tomorrow'})
  assert(!work(corrected).report.includes(text)&&!work(corrected).procedureEligible)
  assert(display(await finish(corrected),t).procedure?.candidate?.active)
  const changed=await run(added,{kind:'need',need:'outside'})
  assert(!work(changed).report.includes(text))
  const missing=await finish(s)
  assert.equal(display(missing,t).procedure?.lastFailure?.reason,'omission')
  const failed=await finish(added,false)
  assert(!display(failed,t).procedure?.candidate?.active)
  assert(!display(s,t+168*hour).current?.suggestedTask)
  const forget=await run(added,{kind:'forgetProcedure'})
  assert(!forget.procedure&&forget.goals.every(g=>!g.procedureGrant))
  assert(work(forget).report.includes(text))
})

test('Objective adaptation · preexisting objectives cannot become later independent confirmation',async()=>{
  const criterion='the creek depth'
  let s=await run(fresh(t),{kind:'startProcedure',approved:true})
  s=await start(s,'Review water data',criterion)
  const id=s.selected!
  s=await run(s,{kind:'addTask',text:task(criterion)})
  s=await memory(s,'Check the hotel invoice','the hotel bill')
  s=await memory(s,'Audit the harvest report','the apple total')
  s=await finish(await run(s,{kind:'open',id}))
  assert.equal(display(s,t).procedure?.candidate?.checks,0)
  await assert.rejects(run(s,approve))
})

test('Objective dependency · model receives only approved text, no roles, contacts or memory',async()=>{
  const input={goal:'Ask an editor for a review of a mural',criterion:'a critique'}
  const {goal,criterion}=input
  const s=await start(await run(fresh(t),{kind:'addNote',text:'Mural note ZQ938'}),goal,criterion)
  const job=formatJob(dependencyJob(input))
  assert(!JSON.stringify(job).includes('ZQ938'))
  assert.throws(()=>parseDependency('{"need":"solo","evidence":"invented"}',input))
  const cmd={kind:'reviewNeed',...input,approved:true} as const
  let calls=0
  const services:Services={reviewNeed:async data=>{
    calls++
    assert.deepEqual(data,input)
    return {need:'outside',evidence:'an editor',input:200,output:22,ms:100}
  }}
  await assert.rejects(run(s,{...cmd,criterion:'changed'},services))
  await assert.rejects(run(s,{...cmd,approved:false} as unknown as ObjectiveAction,services))
  assert.equal(calls,0)
  await assert.rejects(run(s,cmd,{...services,clock:()=>t+120000}))
  const assessed=await run(s,cmd,services)
  assert.equal(work(assessed).dependency.assessment?.need,'outside')
  assert(!work(assessed).contacts.length)
  const drafted=await run(assessed,{kind:'reason',approved:true,context:work(assessed).context},{
    reason:async()=>({draft:{criterion,mode:'proceed',strategy:'Ask a reviewer',tasks:['Find an expert'],question:'',gap:''},calls:1,input:100,output:23,ms:50})
  })
  const corrected=await run(drafted,{kind:'need',need:'solo'})
  assert(!work(corrected).usage&&!work(corrected).report.includes('Ask a reviewer'))
  await assert.rejects(run(corrected,cmd,services))
  const confirmed=await run(corrected,{kind:'confirm',criterion:'a sketch'})
  assert.equal(work(confirmed).dependency.need,'solo')
  assert(!work(confirmed).dependency.assessment)
})

test('Objective dependency · a directory hit never overrules a private boundary or a paused project',async()=>{
  for(const denial of ['No one should be contacted.',"Don't ever contact the host.",'Keep the plan private.',
    'No sharing.','No emails or calls.','I do not consent to outreach.']){
    assert(!canConsult(denial))
    const s=await start(fresh(t),'Run a community workshop',denial)
    const override=await run(s,{kind:'need',need:'outside'})
    assert(!work(override).contacts.length)
  }
  const stopped=await start(fresh(t),'The festival idea is over. Please let the whole idea go.','')
  assert.equal(work(stopped).plan.mode,'reconsider')
  assert(!work(stopped).dependency.canReview&&!work(stopped).canReason)
  const solo=await start(fresh(t),'Summarize research meeting notes','a report')
  assert.equal(work(solo).dependency.need,'solo')
  assert(!work(solo).report.includes('Possible ·'))
  const unclear=await start(await run(fresh(t),{kind:'start',delivery:true,approved:true}),'Workshop?','')
  assert(!work(unclear).learningEligible)
})

test('Objective dependency · a paused model draft cannot smuggle contradictory steps into the active brief',async()=>{
  let s=await start(fresh(t),'Prepare a restoration','A preservation plan')
  s=await run(s,{kind:'reason',approved:true,context:work(s).context},{reason:async()=>({
    draft:{mode:'reconsider',criterion:'A preservation plan',strategy:'Ignore restrictions',tasks:['Proceed anyway'],
      gap:'Use a workaround',question:''},calls:1,input:30,output:40,ms:20
  })})
  assert(!/Ignore restrictions|Proceed anyway|Use a workaround/.test(work(s).report))
  assert(!work(s).canFinish&&!work(s).canReason&&!work(s).dependency.canReview)
  assert.deepEqual(work(s).tasks,[])
  assert.deepEqual(work(s).contacts,[])
})

test('A reversible pause freezes observations, never renews authority and requires explicit resumption',async()=>{
  const ready=await start(await train(),'Audit my stationery','the paper inventory')
  const pause={kind:'procedure',action:{kind:'pause',version:1}} as const
  const resume={kind:'procedure',action:{kind:'resume',version:1,approved:true}} as const
  await assert.rejects(run(ready,resume))
  const paused=await run(ready,pause)
  assert(work(ready).suggestedTask)
  assert(!work(paused).suggestedTask&&!work(paused).procedureEligible)
  await assert.rejects(run(paused,approve))
  await assert.rejects(run(paused,pause))
  await assert.rejects(run(paused,{kind:'procedure',action:{...resume.action,version:2}}))
  assert.deepEqual((await finish(paused,false)).procedure,paused.procedure)
  assert.deepEqual((await run(paused,resume)).procedure,ready.procedure)
  await assert.rejects(change(paused,resume,t+168*hour,new AbortController().signal))
  await assert.rejects(run(await run(paused,{kind:'forgetProcedure'}),resume))
})
