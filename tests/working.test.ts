import test from 'node:test'
import assert from 'node:assert/strict'
import { cases,hash,criterion,order,pooled,prompts } from '../scripts/working-bank.ts'
import { method,checklist,joint,reviews,history } from '../scripts/working-history.ts'
import { updates } from '../scripts/working-updates.ts'
import { digest } from '../scripts/frontier-bank.ts'
import { exchange } from '../scripts/study-owners.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { inputs } from '../src/collaboration.ts'
import { spawnSync } from 'node:child_process'

test('frontier projections contain only fictional goals, the public criterion and approved observations',()=>{
  assert.equal(hash,'75bc065e94522887dc51638df0d983b772b45c0b854d397b8101fc9820be4e41')
  assert.deepEqual(order.toSorted((a,b)=>a-b),Array.from({length:24},(_,i)=>i))
  assert.equal(new Set(cases.slice(0,18).map(c=>c.goal)).size,18)
  for(const [j,i] of order.entries()){
    const c=cases[i]
    assert.deepEqual(prompts[j],{objective:c.goal+' Success criterion: '+criterion,knowledge:[c.a,c.b]})
    assert.deepEqual(prompts[j],pooled(i))
    if(c.veto){
      const base=cases[c.round*6+c.pair]
      assert.deepEqual({...c,a:base.a,veto:false},base)
      assert(c.a.startsWith(base.a+' '))
    }
  }
  const denied=spawnSync(process.execPath,['scripts/frontier-codex.ts','working'],{encoding:'utf8'})
  assert.notEqual(denied.status,0)
  assert.match(denied.stderr,/Blocked/)
  assert.equal(denied.stdout,'')
})

test('prior and corrected versions stay separate, require new consent and cannot affect the evidence check',async()=>{
  for(const [pair,review] of updates.entries()){
    const m=reviews(pair,review)
    try{
      assert.deepEqual(m.use('cold',false),{})
      assert(m.use('method',false).method)
      for(const arm of ['fixed','initial','evolving'] as const)assert.throws(()=>m.use(arm,false))
      assert.equal(m.use('initial',true).relationship,history[pair][1])
      assert.equal(m.use('evolving',true).relationship,review.text)
      const c=cases[pair+6]
      const {a}=exchange(c.goal,{proposal:'Hidden proposal',evidence:c.b},criterion)
      const jobs=new Set<string>()
      for(const arm of joint){
        const read=()=>({work:a,context:{...inputs(a,'a','combine',Date.now()),knowledge:[c.a],...m.use(arm,!!a.mutual)}})
        const gate=await beforeSynthesis({async choose(job){
          const fields=JSON.stringify(job)
          jobs.add(digest(job))
          assert(!fields.includes('Hidden proposal') && !fields.includes(review.text))
          return JSON.stringify({scope:'objective',record:1,alternative:0})
        }},read,async()=>{},AbortSignal.timeout(2000))
        assert(!gate.worker)
      }
      assert.equal(jobs.size,1)
    }finally{m.close()}
  }
})

test('masked review scores, costs and paired learning outcomes replay from the frozen fixture',async()=>{
  const {default:fixture}=await import('./fixtures/working-scores.json',{with:{type:'json'}})
  const {score,pairedChange}=await import('../scripts/working-score.ts')
  assert.equal(digest([method,checklist,history,updates]),'42802f3f10a434b32685b8955eafdd30c86af0ec0726377ddc2cf5b1802fbb1e')
  const rows=score(fixture)
  assert.deepEqual(rows.map(r=>r.usable),[18,2,3,3,4,4,4,4])
  assert.deepEqual(rows.map(r=>r.stops),[6,3,0,6,6,6,6,6])
  for(const arm of joint){
    const row=rows.find(r=>r.arm===arm)!
    assert.equal(row.holds,11)
    assert.equal(row.paired,2)
    assert.equal(row.violations,3)
    assert.equal(row.failures,0)
    assert.equal(fixture.results[arm].bytes,fixture.results.cold.bytes)
    assert.equal(fixture.results[arm].calls,55)
    assert.equal(fixture.results[arm].gates,fixture.results.cold.gates)
  }
  assert.equal(pairedChange(fixture,'cold').wins,1)
  assert.equal(pairedChange(fixture,'initial').ties,12)
  assert.equal(pairedChange(fixture,'fixed').ties,12)
  assert.throws(()=>score({...fixture,hash:'unrelated'}))
  for(const grades of ['H'.repeat(23),'B'.repeat(24),'S'.repeat(24),'H'.repeat(24)]){
    const copy=structuredClone(fixture)
    copy.results.frontier.grades=grades
    assert.throws(()=>score(copy))
  }
  const missed=structuredClone(fixture)
  missed.results.frontier.grades='F'.repeat(24)
  const failure=score(missed)[0]
  assert.equal(failure.failures,24)
  assert.equal(failure.usable+failure.stops+failure.paired,0)
})
