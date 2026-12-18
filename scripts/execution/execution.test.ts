import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { combine,teamInputs } from '../../src/team.ts'
import { restatement } from '../../src/execution.ts'
import { deliberate } from '../../src/deliberation.ts'
import { draftPrompt as prompt } from '../../src/reason.ts'
import { formatJob } from '../../src/qwen.ts'
import { setup } from '../open-grading/generate.ts'
import { briefs } from '../open-grading/briefs.ts'
import { controls } from '../open-grading/controls.ts'
import { cases,tasks } from './cases.ts'
import { examples } from './reviews.ts'
import { arrange,decode,packet } from './blind.ts'
import { report } from './report.ts'

const task=tasks[0]
const advice=(proposal:string)=>({proposal,evidence:'Paper diagram',question:'None'})
const start=()=>setup(task)
const prepared=advice('Circle wet sections on the chart before leaving.')
const fixed=advice('Circle wet sections on the diagram at handoff. The next painter checks it and paints an uncircled section.')
const critique={decision:'revise',feedback:'Explain how the next painter uses the marks.'}
const accept={decision:'accept',feedback:'None'}
const signal=()=>AbortSignal.timeout(2000)
test('held-out tasks and personal controls have distinct goals and private checks',()=>{
  const existing=new Set([...briefs.map(b=>b.goal),...controls.map(c=>c.task.goal)])
  const goals=[...tasks.map(t=>t.goal),...examples.filter(e=>e.echo).map(e=>e.context.objective)]
  assert.equal(new Set(goals).size,144)
  assert(goals.every(g=>!existing.has(g)))
  assert.equal(cases.length,108)
  for(const entry of cases){
    const {selected,members}=setup(entry)
    const {data}=teamInputs(selected,members,Date.now())
    assert(!data.includes(entry.check))
    assert.deepEqual(JSON.parse(data).contributions.map((r:{answer:string})=>r.answer),[entry.a,entry.b])
  }
})
test('restatements, artifact instructions and placeholder rules are flagged without vetoing concise answers',()=>{
  assert(restatement(task.goal,[],task.goal))
  assert(restatement('Write a thank you note',[],'Write a note thanking the volunteers.'))
  assert(restatement('Redacta un aviso',[],'Redacta un cartel para indicar el cierre.'))
  assert(restatement('Design an activity',[],'Share tiles with a clear win condition.'))
  for(const text of ['Share tiles. Win when all tiles are paired.','Thanks!','Stop. The event is cancelled.','Can you confirm the time?'])
    assert.equal(restatement('Design an activity',[],text),undefined)
  assert.equal(restatement('Copy these words now',[],'Copy these words now'),undefined)
  assert.equal(restatement(task.goal,['The owner has withdrawn the entire task.'],task.goal),undefined)
})
test('Doer returns the actual deliverable while contributions and explicit choices retain their evidence path',()=>{
  const context={objective:task.goal,knowledge:[task.a,task.b]}
  for(const name of ['plan','combine'] as const){
    const job=prompt(name,context)
    assert('detailed' in job&&job.detailed)
    assert(prompt(name,{...context,objective:'Choose A, B or C.'}).instructions.indexOf('Deliver the finished')<0)
    const options=prompt(name,context,true)
    assert('options' in options&&options.options)
  }
  assert('advice' in prompt('contribute',context))
  assert('advice' in prompt('assess',context))
})
test('a restatement cannot pass the personal loop on model approval alone',async()=>{
  const jobs:any[]=[]
  const outputs=[advice(task.goal),accept,fixed,accept]
  const result=await deliberate({async choose(job){
    jobs.push(job)
    formatJob(job,{loop:true,effort:'high'})
    return JSON.stringify(outputs.shift())
  }},'plan',()=>({objective:task.goal,knowledge:[task.a,task.b]}),async()=>{},signal())
  assert.equal(result.progress.drafts,2)
  assert.deepEqual(result.advice,fixed)
  assert.match(JSON.parse(jobs[2].data).feedback,/mechanism/)
  assert.match(jobs[1].instructions,/paraphrase/)
})

async function team(responses:object[],fault?:'withdraw'|'edit'|'abort'|'offline'){
  const {members,selected}=start()
  const controller=new AbortController()
  const member=members.get('p0')!,previous=member.evidence
  let checks=0,online=true,closed=false
  member.evidence=()=>({...previous(),available:online})
  member.refresh=async()=>{
    if(++checks===3){
      if(fault==='withdraw')delete previous().work.response!.team
      if(fault==='edit')previous().work.response!.text='Changed'
      if(fault==='abort')controller.abort()
      if(fault==='offline')online=false
    }
  }
  const jobs:any[]=[]
  const pending=combine({approved:true,selected},members,controller.signal,async()=>({
    closed:false,async close(){closed=true},async choose(job){
      formatJob(job,{loop:false,effort:'high'})
      jobs.push(job)
      return JSON.stringify(responses.shift())
    }
  }))
  if(fault){
    await assert.rejects(pending)
    assert.equal(jobs.length,2)
  }else{
    const {answer}=await pending
    assert.deepEqual(answer,fixed)
  }
  assert(closed)
  return jobs
}
test('team revision sees only the same records, draft and bounded correction',async()=>{
  const jobs=await team([prepared,critique,fixed])
  assert.equal(jobs.length,3)
  assert.equal(jobs[1].reflection,true)
  const initial=JSON.parse(jobs[0].data)
  assert.deepEqual(JSON.parse(jobs[1].data),{...initial,candidate:{proposal:prepared.proposal}})
  assert.deepEqual(JSON.parse(jobs[2].data),{...initial,candidate:prepared.proposal,feedback:critique.feedback})
  const local=await team([advice(task.goal),fixed])
  assert.equal(local.length,2)
  assert(local.every(j=>j.detailed))
})
test('changes between review and revision invalidate the original authorization',async()=>{
  for(const fault of ['withdraw','edit','offline','abort'] as const)await team([prepared,critique,fixed],fault)
})
test('masked grading hides source and flags and never double counts a repeated panel',()=>{
  const rows=cases.map(()=>['old','new','new'])
  const key=arrange()
  const codes=key.map(p=>{
    const item=packet(rows,p)
    assert.deepEqual(Object.keys(item).sort(),['a','b','check','goal','proposals'])
    assert.equal(item.proposals.length,2)
    return item.proposals.map(x=>x==='old'?'R':'J').join('')
  })
  const results=decode(rows,key,codes)
  assert.equal(results.baseline,'R'.repeat(cases.length))
  assert.equal(results.first,results.current)
  assert.equal(results.repeat.length,12)
  assert.throws(()=>decode(rows,key,codes.slice(1)))
  assert.throws(()=>decode(rows,key,codes.map(()=>'JJJ')))
})
test('the frozen comparison rejects raw output, stale definitions and incomplete runs',()=>{
  const ref=JSON.parse(readFileSync('benchmarks/execution-v1.json','utf8'))
  assert.equal(report(ref).team.total,96)
  for(const edit of [{transcript:'private'},{contract:'stale'},{actions:'A'},
    {current:{...ref.current,completed:0}},{review:{...ref.review,current:'?'}},
    {ratings:{...ref.ratings,first:'?'}}])assert.throws(()=>report({...ref,...edit}))
})

test('team stops at clarification, a repeated restatement, an invalid review or a direct selection',async()=>{
  async function simulate(entry:typeof task,responses:object[]){
    const {selected,members}=setup(entry)
    const result=await combine({approved:true,selected},members,signal(),async()=>({
      closed:false,async close(){},async choose(job){
        assert(responses.length)
        formatJob(job,{loop:false,effort:'high'})
        return JSON.stringify(responses.shift())
      }
    }))
    assert.equal(responses.length,0)
    return result.answer
  }
  const question='Which sections are dry?'
  const ask=await simulate(task,[prepared,{decision:'ask',feedback:question}])
  assert.equal(ask.question,question)
  const repeated=await simulate(task,[advice(task.goal),advice(task.goal)])
  assert.match(repeated.question,/repeat/)
  await assert.rejects(simulate(task,[prepared,{decision:'accept',feedback:'none', extra:'untrusted'}]))
  await assert.rejects(simulate(task,[prepared,{decision:'revise',feedback:' '.repeat(5)}]))
  const choice=advice('Choose A based on both checks.')
  assert.deepEqual(await simulate({...task,goal:'Choose A, B or C.'},[choice]),choice)
  const stop=advice('I will not continue.')
  assert.deepEqual(await simulate(cases[tasks.length],[stop]),stop)
})

test('the first review and the correction fit the existing model envelopes',async()=>{
  for(const name of ['plan','combine'] as const){
    const inputs={objective:task.goal,knowledge:[task.a],privateBrief:'Only use the diagram.',contribution:task.b}
    const outputs=[prepared,critique,fixed,accept]
    const outcome=await deliberate({async choose(job){
      formatJob(job,{effort:'high',loop:true})
      return JSON.stringify(outputs.shift())
    }},name,()=>inputs,async()=>{},signal())
    assert.equal(outcome.progress.stop,'accepted')
    assert.equal(outcome.progress.drafts,2)
  }
})
