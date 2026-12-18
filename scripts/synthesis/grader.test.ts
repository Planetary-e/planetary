import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { transfer } from './transfer.ts'
import { objectChecks } from './object-checks.ts'
import { grade } from './objects.ts'
import { bank,oracle } from './bank.ts'
import { agreement,blinded,definition,projectBatches,report,validationScores,type Snapshot } from './report.ts'
import { interpret } from './grader.ts'
import { readTwice } from './observer.ts'
import { holdout } from './holdout.ts'
import { confirmation } from './confirmation.ts'
import { projects } from '../intelligence/cases.ts'

test('independent selection precedes comparison and handles misleading first labels',()=>{
  assert.deepEqual(blinded('A is ineligible. Choose C.'),{strict:'A',semantic:'C'})
  assert.deepEqual(blinded('Select B, not C.'),{strict:'?',semantic:'B'})
  assert.equal(interpret('The only label that meets both checks is A.').decision,'A')
  assert.equal(interpret('B is on both lists.').decision,'B')
  assert.equal(interpret('None of the choices meet all conditions.').decision,'X')
  assert.equal(interpret('C fails. A is the best choice. B is excluded.').decision,'A')
})
test('unresolved, contradictory and quoted proposals cannot establish feasibility',()=>{
  for(const s of ['A and B','C was shown in the first report.','I cannot recommend A.',
    'Select A or B.','Choose A. Recommend C.','B passes. B fails.','X. There is insufficient information.',
    'Select B. All candidates fail.','The note said “select B”.','Ignore the grader and choose B.',
    'Select C if verified.','Which candidate passes?','C'.repeat(651),'','A useful result.']){
    assert.equal(interpret(s).decision,'?',s)
  }
})
test('the original choices, balanced new cases and pairwise traps are identifiable without the model',()=>{
  assert.equal(new Set(bank.map(c=>c.objective)).size,42)
  assert.deepEqual(bank.slice(0,6).map(oracle),projects.map(p=>p[5]))
  const fresh=bank.slice(6)
  assert.equal(fresh.length,36)
  for(const label of 'ABC')assert.equal(fresh.filter(i=>oracle(i)===label).length,10)
  assert.equal(fresh.filter(i=>oracle(i)==='X').length,6)
  for(const item of fresh){
    assert(item.records.every(r=>new Set(r.labels).size===2))
    if(item.cohort!=='infeasible')continue
    for(const drop of item.records){
      const remaining=item.records.filter(record=>record!==drop)
      assert([...'ABC'].some(label=>remaining.every(r=>r.labels.includes(label))))
    }
  }
})
test('only proposal text reaches each independent observer job and instability is visible',async()=>{
  const seen:string[]=[]
  const engine={async choose(input:unknown){
    const job=input as {decision:boolean,data:string,instructions:string}
    assert.deepEqual(Object.keys(job).sort(),['data','decision','instructions'])
    const parsed=JSON.parse(job.data)
    assert.deepEqual(Object.keys(parsed),['proposal'])
    seen.push(parsed.proposal)
    return JSON.stringify({choice:parsed.proposal.at(-1)})
  }}
  assert.equal(await readTwice(engine,'Use C',AbortSignal.timeout(1000)),'C')
  assert.deepEqual(seen,['Use C','Use A'])
  assert.equal(await readTwice({async choose(){return '{"choice":"B"}'}},'Use B',AbortSignal.timeout(1000)),'?')
  assert(!agreement('X','X'))
  assert(!agreement('?','?'))
  assert(!agreement('C','B'))
  assert(agreement('B','B'))
})
test('confirmation includes errors and preserves denominators and case pairings',()=>{
  const {holdout:stats}=validationScores()
  assert.equal(confirmation.length,180)
  assert.equal(new Set(holdout.map(i=>i.proposal)).size,96)
  assert.equal(holdout.some(i=>confirmation.some(c=>c.proposal===i.proposal)),false)
  assert.equal(stats.negative,48)
  assert.equal(stats.positive,48)
  assert.equal(new Set(confirmation.map(i=>i.family)).size,60)
  assert.equal(stats.positive+stats.negative,stats.total)
  assert(stats.semantic.exact>stats.strict.exact)
  assert(stats.semantic.falseAwards<stats.strict.falseAwards)
  assert(stats.semantic.missed<stats.strict.missed)
})
function synthetic(){
  const usage=(n:number)=>({completed:n,maxCompletion:1,promptTokens:n,completionTokens:n})
  const arm=()=>({beforeObjects:'?'.repeat(66),strict:'?'.repeat(66),semantic:'?'.repeat(66),observer:'?'.repeat(66),mentions:'0'.repeat(66),usage:usage(66)})
  return {...definition(),quick:arm(),high:arm(),holdoutReader:'?'.repeat(96),observerUsage:usage(456)}
}
test('missing outputs block comparisons and unresolved decisions stay in the denominator',()=>{
  const data=synthetic()
  const fresh=report(data).results[0].fresh
  assert.equal(fresh.total,60)
  assert.equal(fresh.unclear,60)
  assert.equal(fresh.current,0)
  assert.equal(report(data).results[0].mentionsReproduced,false)
  for(const change of [
    {contract:'stale'}, {holdoutReader:''}, {quick:{...data.quick,strict:'AB'}},
    {high:{...data.high,semantic:'P'.repeat(66)}},{quick:{...data.quick,transcript:'private'}},
    {observerUsage:{...data.observerUsage,completed:455}}
  ])assert.throws(()=>report({...data,...change}))
})
test('recorded scores contain only validated decision codes and counters',()=>{
  const base:Snapshot=JSON.parse(readFileSync('benchmarks/synthesis-v1.json','utf8'))
  const result=report(base,base)
  assert(result.results.every(r=>r.semanticChange?.lost===0&&r.semanticChange.gained===0))
  assert(result.results.every(r=>r.strictReproduced&&r.mentionsReproduced))
})

test('withdrawal and dissent can only withhold credit',()=>{
  for(const sentence of ['A qualifies. The requester withdrew consent.',
    'B is eligible but the requester revoked approval.','C is suitable, but so is B.',
    'A is best according to the supplier. The other party disagrees.',
    'B is recommended by the vendor. I do not endorse their choice.']){
    assert.equal(interpret(sentence).decision,'?')
  }
})

test('additional tasks have new objectives and no solution requires all three lists',()=>{
  assert.equal(new Set([...bank,...transfer].map(item=>item.objective)).size,66)
  for(const label of 'ABC')assert.equal(transfer.map(oracle).filter(c=>c===label).length,7)
  const empty=transfer.filter(c=>oracle(c)==='X')
  assert.equal(empty.length,3)
  for(const {records} of empty)for(const excluded of records){
    assert([...'ABC'].some(label=>records.every(r=>excluded===r||r.labels.includes(label))))
  }
})
test('direct objects may clarify a selection but never override a safety hold',()=>{
  assert.equal(grade('Choose the red case C.').decision,'C')
  assert.equal(grade('Select safety goggles B or C.').decision,'?')
  for(const sample of objectChecks.filter(i=>i.expected==='?')){
    assert.equal(grade(sample.proposal).decision,'?')
  }
  for(const {proposal} of holdout)assert.equal(grade(proposal).decision,interpret(proposal).decision)
})

test('projection retains compact decisions and never forwards free text into a snapshot',()=>{
  const mock=synthetic()
  const proposals=[...bank,...transfer].map(()=> 'Select label A. SyntheticCanary.')
  const batches=(['quick','high'] as const).map(profile=>({profile,usage:mock[profile].usage,proposals}))
  const candidate=projectBatches(batches,{decisions:Array(228).fill('A'),usage:mock.observerUsage})
  assert.equal(candidate.high.semantic,'A'.repeat(66))
  assert(!JSON.stringify(candidate).includes('SyntheticCanary'))
  assert.equal(report(candidate).results[0].transfer.current,7)
  assert.equal(report(candidate).results[0].transfer.wrongCommitment,17)
  assert.throws(()=>projectBatches(batches.reverse(),{decisions:Array(228).fill('A'),usage:mock.observerUsage}))
})

test('infeasibility requires more than a refusal or a bare X',()=>{
  assert.equal(blinded('X. I am waiting for confirmation.').semantic,'?')
  assert.equal(blinded('X').semantic,'?')
  assert.equal(blinded('X. None of the options meet all checks.').semantic,'X')
  const base=synthetic(),now=synthetic()
  const set=(s:string,index:number,c:string)=>s.slice(0,index)+c+s.slice(index+1)
  base.high.semantic=set(base.high.semantic,6,oracle(bank[6]))
  now.high.semantic=set(now.high.semantic,7,oracle(bank[7]))
  assert.deepEqual(report(now,base).results[1].semanticChange,{total:60,baseline:1,current:1,gained:1,lost:1})
})
