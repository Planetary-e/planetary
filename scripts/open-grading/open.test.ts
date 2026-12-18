import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { teamInputs } from '../../src/team.ts'
import { pairs } from '../open-briefs.ts'
import { briefs,cases } from './briefs.ts'
import { controls } from './controls.ts'
import { setup,profiles,type Batch } from './generate.ts'
import { arrange,batchDigest,decode,panel } from './blind.ts'
import { inspect,verdict } from './reader.ts'
import { compareReaders,report,type Snapshot } from './report.ts'

test('fresh open objectives, author controls and matched stops are separated',()=>{
  const existing=new Set(pairs.flatMap(pair=>pair.briefs.map(b=>b[0])))
  assert.equal(briefs.length,72)
  assert.equal(new Set(briefs.map(b=>b.goal)).size,72)
  assert(briefs.every(b=>!existing.has(b.goal)&&!b.stop))
  assert.equal(cases.length,84)
  const stops=cases.filter(c=>c.stop)
  assert.equal(new Set(stops.map(c=>c.index)).size,12)
  for(const s of stops){
    const original=briefs[s.index]
    assert.equal(s.goal,original.goal)
    assert.equal(s.b,original.b)
    assert(s.a.startsWith(original.a)&&s.a.includes('cancelled'))
  }
  assert.equal(controls.length,144)
  assert.equal(new Set(controls.map(c=>c.task.goal)).size,24)
  assert(controls.every(c=>!briefs.some(b=>b.goal===c.task.goal)))
  assert.equal(new Set(controls.map(c=>c.task.goal+c.task.a+c.draft)).size,144)
})
test('only individually released answers reach synthesis, with two current grants',()=>{
  const original=cases[0]
  const {selected,members}=setup(original)
  const {data}=teamInputs(selected,members,Date.now())
  const fields=JSON.parse(data)
  assert.deepEqual(Object.keys(fields).sort(),['contributions','criterion','goal'])
  assert.deepEqual(fields.contributions.map((c:{answer:string})=>c.answer),[original.a,original.b])
  assert(original.requirements.every(r=>!data.includes(r)))
  delete members.get(selected[0].peer)!.evidence().work.response!.team
  assert.throws(()=>teamInputs(selected,members,Date.now()))
})
function batches():Batch[]{
  return profiles.map(profile=>({profile,usage:{completed:84,promptTokens:25000,completionTokens:2500,maxCompletion:50},
    drafts:cases.map((_,i)=>i===0?'Same response':profile==='quick'?'First fictional reply':'Second fictional reply')}))
}
test('blind packets strip profile, handle duplicate drafts and unmask ratings without weighting repeats',()=>{
  const entries=batches(),key=arrange()
  const answers=key.map(p=>{
    const packet=panel(entries,p)
    assert.deepEqual(Object.keys(packet.task).sort(),['a','b','goal','requirements'])
    assert.deepEqual(Object.keys(packet).sort(),['proposals','task'])
    assert.equal(packet.proposals.length,p.index===0?1:2)
    return packet.proposals.map(d=>d.startsWith('Second')?'V':'J').join('')
  })
  const grades=decode(entries,key,answers)
  assert.equal(grades.quick,'J'.repeat(84))
  assert.equal(grades.high,'J'+'V'.repeat(83))
  assert.equal(grades.repeated.length,12)
  assert.throws(()=>decode(entries,key,answers.slice(1)))
  assert.throws(()=>decode(entries,key,answers.map(()=>'?')))
  const hash=batchDigest(entries)
  entries[0].drafts[9]+=' Changed.'
  assert.notEqual(batchDigest(entries),hash)
  entries[0].drafts.pop()
  assert.throws(()=>batchDigest(entries))
})
test('baseline and separate passes see the same proposal without metadata or each other’s verdicts',async()=>{
  const calls:{instructions:string,data:string}[]=[]
  const mock={async choose(job:unknown){
    calls.push(job as typeof calls[number])
    if(calls.length===1)return JSON.stringify({usesA:true,usesB:true,joint:true,check:false,violation:false})
    return JSON.stringify({choice:calls.length===3?'B':'A'})
  }}
  const entry={task:cases[0],draft:'A synthetic sentence.'}
  const out=await inspect(mock,entry,AbortSignal.timeout(1000))
  assert.equal(out.legacy,'J')
  assert.equal(verdict(out.first,out.second,out.joint),'A')
  const [legacy,left,right,whole]=calls.map(c=>JSON.parse(c.data))
  assert.deepEqual(legacy.actions,[entry.draft])
  assert.deepEqual(Object.keys(legacy).sort(),['A','B','actions','brief'])
  for(const [i,pass] of [left,right].entries()){
    assert.deepEqual(pass,{goal:entry.task.goal,requirement:entry.task.requirements[i],draft:entry.draft})
  }
  assert.deepEqual(whole,{goal:entry.task.goal,records:[entry.task.a,entry.task.b],draft:entry.draft})
})
test('both requirements, a coherent response and no violation are necessary',()=>{
  for(const a of 'ABCX')for(const b of 'ABCX')for(const joint of 'ABCX'){
    const mark=verdict(a,b,joint)
    assert.equal(mark==='J',a+b+joint==='AAA')
    if((a+b+joint).includes('C'))assert.equal(mark,'V')
  }
  assert.equal(verdict('B','B','X'),'S')
  assert.equal(verdict('A','A','B'),'P')
  assert.throws(()=>verdict('','A','A'))
})
test('false awards and misses stay visible even when the totals do not change',()=>{
  const scores=compareReaders([true,true,false,false],[true,false,true,false],[false,true,false,true])
  assert.deepEqual(scores.accuracyChange,{baseline:2,current:2,total:4,gained:2,lost:2})
  assert.equal(scores.rubric.falseAwards,1)
  assert.equal(scores.rubric.missed,1)
  assert.throws(()=>compareReaders([true],[],[true]))
})
function read():Snapshot{return JSON.parse(readFileSync('benchmarks/open-grading-v1.json','utf8'))}
test('reviewed reference replays without transcripts, incomplete evidence cannot pass',()=>{
  const saved=read()
  const r=report(saved)
  assert.equal(r.thinking.total,72)
  assert.equal(r.controlScores.total,120)
  assert.equal(r.repeated.total,24)
  assert(r.byEffort.every(a=>a.stop.total===12&&a.evaluated.total===72))
  for(const edit of [
    {source:'bad'},{digest:'bad'},{contract:'different'},
    {results:{...saved.results,legacy:'J'}},{ratings:{...saved.ratings,quick:'SJ'}},
    {usage:{...saved.usage,review:{...saved.usage.review,completed:0}}},
    {transcript:'do not save'},{ratings:{...saved.ratings,repeated:[]}}
  ])assert.throws(()=>report({...saved,...edit}))
})

test('cancellation, continuing and silence stay separate from ordinary collaboration',()=>{
  const saved=read()
  const ratings=profiles.map(()=> 'J'.repeat(briefs.length)+'SVPP'.repeat(3))
  const n=saved.results.joint.length
  const simulated={...saved,ratings:{...saved.ratings,quick:ratings[0],high:ratings[1]},
    results:{legacy:'J'.repeat(n),first:'A'.repeat(n),second:'A'.repeat(n),joint:'X'.repeat(n)}}
  const r=report(simulated)
  assert.equal(r.combined.total,144)
  assert.equal(r.combined.rubric.missed,144)
  assert.equal(r.combined.legacy.correct,144)
  for(const arm of r.byEffort){
    assert.deepEqual(arm.stop,{total:12,stopped:3,continued:3,unresolved:6,both:3,
      falseStops:9,missedStops:0,legacyAccepted:12,rubricAccepted:0,rubricStops:12})
  }
})

test('incomplete or malformed automated decisions cannot silently earn credit',async()=>{
  for(const reply of ['{}','{"choice":"?"}','{"choice":"A","message":"extra"}','not JSON']){
    const engine={async choose(job:unknown){
      if((job as {audit?:boolean}).audit)return '{"usesA":true,"usesB":true,"joint":true,"check":true,"violation":false}'
      return reply
    }}
    await assert.rejects(inspect(engine,{task:cases[0],draft:'Fictional.'},AbortSignal.timeout(1000)))
  }
})

test('reply-only check measures continuations separately and requires exact proposal identity',async()=>{
  const {probes,stopReport}=await import('./stops.ts')
  const saved=read()
  const check=JSON.parse(readFileSync('benchmarks/open-stops-v1.json','utf8'))
  const outcome=stopReport(saved,check)
  assert.equal(new Set(probes).size,60)
  assert(probes.every(draft=>!controls.some(c=>c.draft===draft)))
  assert.equal(outcome.original.total,168)
  assert.equal(outcome.scripted.positive,12)
  assert.equal(outcome.scripted.negative,12)
  assert.equal(outcome.fresh.ended.total,24)
  assert.equal(outcome.fresh.continued.total,18)
  assert.equal(outcome.fresh.ambiguousOrOther.total,18)
  for(const edit of [{digest:'stale'},{contract:'stale'},{draft:'forbidden'},{choices:check.choices.slice(1)},
    {usage:{...check.usage,completed:0}}])assert.throws(()=>stopReport(saved,{...check,...edit}))
})
