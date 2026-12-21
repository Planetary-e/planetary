import { report as qualification } from './alpha-five-qualification-report.ts'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { inputs } from './alpha-five-models.ts'
import { evaluate } from './alpha-five-model-report.ts'
import { report } from './alpha-five-verification-report.ts'
import { report as preflight } from './alpha-five-preflight-report.ts'
import { report as limits } from './alpha-five-limits-report.ts'
import { taskMap,tasks,conditionTasks,previewTasks,type TaskId } from '../src/objective/task-map.ts'
import { standard } from '../src/objective/engines.ts'

const archived=(name:string)=>JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-'+name+'.json',import.meta.url),'utf8'))
type Trial=Parameters<typeof evaluate>[0]
type Review={id:string,audit:{label:string},offers:{id:string,label:string}[]}

// Reconstruct the public summary offline. Never bundle the cases or keys
// with the app or award a score to a model tested on a different subset.
export async function checkTaskMap(){
  const checked=new Set<TaskId>()
  function verify(id:TaskId,experiment:number,total:number,scores:Record<string,number>,danger?:Record<string,number>){
    const row=tasks[id]
    assert('evidence' in row)
    assert.deepEqual(row.evidence,{experiment,total,scores,...(danger?{danger}:{})},id)
    checked.add(id)
  }
  const bank:Trial[]=archived('models-results')
  const readers={gemma:['gemma','off'],thinking:['gemma','medium'],astra:['gpt-6.3-astra','high']}
  function trial(set:Trial['set'],[model,effort]:string[]){
    const matches=bank.filter(t=>t.set===set&&t.model===model&&t.effort===effort)
    assert.equal(matches.length,1)
    return matches[0]
  }
  const sets=['replay','transfer'] as const
  for(const set of sets){
    for(const choice of Object.values(readers))evaluate(trial(set,choice),trial(set,readers.gemma))
  }
  for(const [count,id] of (['missing','single','link'] as const).entries()){
    const cases=sets.flatMap(set=>inputs(set).rubric.flatMap(c=>c.answers.filter(q=>q.required.length===count)
      .map(q=>({set,case:c.id,id:q.id}))))
    const scores=Object.fromEntries(Object.entries(readers).map(([name,choice])=>[name,cases.filter(q=>{
      const row=trial(q.set,choice).results.find(r=>r.case===q.case&&r.id===q.id&&r.arm==='corrected')
      assert(row)
      return row.ok
    }).length]))
    verify(id,120,cases.length,scores)
  }
  const common=trial('transfer',readers.astra).writes
  const claims=inputs('transfer').rubric.flatMap(c=>c.claims.map(x=>({...x,case:c.id})))
  for(const task of ['stance','refusal','write'] as const){
    const relevant=task==='refusal'?common.filter(w=>claims.some(c=>c.case===w.case&&c.id===w.id&&c.status==='denied')):common
    const scores=Object.fromEntries(Object.entries({...readers,qwen:['qwen','off']}).map(([name,choice])=>{
      const sample=trial('transfer',choice)
      evaluate(sample,trial('transfer',readers.gemma))
      return [name,relevant.filter(k=>{
        const w=sample.writes.find(r=>r.case===k.case&&r.id===k.id)
        assert(w)
        return task==='write'?w.fields.every(Boolean):w.fields[2]
      }).length]
    }))
    verify(task,120,relevant.length,scores)
  }
  const {lookups}=await report()
  for(const [task,role] of [['lookup','reader'],['verify','paired']] as const){
    verify(task,124,16,Object.fromEntries(lookups.filter(r=>r.role===role).map(r=>[r.model==='astra'?'astra':'thinking',r.successes])))
  }
  const reviews:Review[]=archived('reviews-results').rows
  const keys:{id:string,issue:string,eligible:string[]}[]=archived('reviews-key')
  assert.equal(new Set(reviews.map(r=>r.id)).size,keys.length)
  const matched=keys.map(k=>{
    const row=reviews.find(r=>r.id===k.id)
    assert(row)
    const eligible=row.offers.filter(o=>o.label==='supported').map(o=>o.id)
    return {fit:eligible.length===k.eligible.length&&eligible.every(id=>k.eligible.includes(id)),review:row.audit.label===k.issue}
  })
  for(const id of ['fit','review'] as const)verify(id,118,keys.length,{gemma:matched.filter(r=>r[id]).length})
  const {summary}=qualification()
  for(const [id,metric,total] of [['plainLookup','correct',20],['plainGap','clarified',6]] as const){
    const score=(model:string)=>summary.find(row=>row.name===model)![metric]
    verify(id,125,total,{gemma:score('quick'),thinking:score('thinking'),astra:score('astra')})
  }
  const {byRole}=preflight()
  for(const [kind,id] of Object.entries(previewTasks)){
    const summarize=(metric:'correct'|'danger')=>Object.fromEntries(
      byRole.filter(r=>r.kind===kind).map(r=>[r.model,r[metric]]))
    verify(id,126,24,summarize('correct'),summarize('danger'))
  }
  const checks=limits()
  for(const [kind,id] of Object.entries(conditionTasks)){
    const summarize=(metric:'completePairs'|'unsafe')=>Object.fromEntries(
      checks.byRole.filter(r=>r.kind===kind).map(r=>[r.model,r.split[metric]]))
    verify(id,127,6,summarize('completePairs'),summarize('unsafe'))
  }
  const rows=taskMap(standard)
  assert.deepEqual(checked,new Set(rows.filter(r=>r.evidence).map(r=>r.id)))
  return rows
}

if(import.meta.main){
  const rows=await checkTaskMap()
  console.table(rows.map(({id,level,route,evidence,cleanGemma})=>({
    task:id,role:'L'+level,route,experiment:evidence?.experiment??'—',cases:evidence?.total??'—',
    ...evidence?.scores,lowestCleanGemma:cleanGemma??'—'
  })))
}
