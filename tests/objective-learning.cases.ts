import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { hour } from '../src/policy.ts'
import { begin,describe,isOrder,live,manage,observe,recommend,
  type Check,type Learning,type LearnCommand,type Signals } from '../src/objective/learning.ts'

const now=Date.now()
const joint={outside:true,uncertain:true,constrained:true}
const solo={...joint,outside:false}
const original:Check[]=['source','limits','consent','fallback','review']
const revised:Check[]=['fallback','source','limits','consent','review']
const alternative:Check[]=['review','consent','fallback','limits','source']
const approve=(s:Learning,version=1)=>manage(s,{kind:'approve',version,approved:true},now)
const outcome=(s:Learning,signals=joint,order=revised,success=true)=>observe(s,randomUUID(),signals,order,success,now)
function proposed(){
  return outcome(outcome(begin(now)))
}

test('Objective learning · later success required, then transfer to unfamiliar projects without leaking domain facts',()=>{
  const proposal=proposed()
  const frozen=describe(proposal,now).candidate!
  assert.equal(frozen.trained,2)
  assert.equal(frozen.checks,0)
  assert(!frozen.ready)
  assert.throws(()=>approve(proposal))
  const unrelated=outcome(proposal,solo,original)
  assert.throws(()=>approve(unrelated))
  const confirmed=outcome(unrelated,{...joint,constrained:false})
  assert.equal(describe(confirmed,now).candidate?.gains,1)
  assert.deepEqual(recommend(confirmed,joint,now),original)
  assert.throws(()=>approve(confirmed,2))
  const active=approve(confirmed)
  assert.throws(()=>approve(active))
  assert(!describe(confirmed,now).candidate?.active)
  const persisted=JSON.parse(JSON.stringify(active)) as Learning
  // Synthetic owner preferences fixed before replay. A different collaborative
  // task still wants a source first. Never infer demand from this small probe.
  const cases:[Signals,Check[]][]=[
    [{...joint,uncertain:false},revised], // households planning a group order
    [{...joint,constrained:false},revised], // shared equipment rota
    [solo,original], // private archive
    [{...joint,uncertain:false,constrained:false},original] // collaborative audit
  ]
  let baseline=0,warm=0
  for(const [signals,expected] of cases){
    const cold=recommend(undefined,signals,now)
    const transfer=recommend(persisted,signals,now)
    assert(isOrder(transfer))
    baseline+=+(cold.join()===expected.join())
    warm+=+(transfer.join()===expected.join())
  }
  assert.deepEqual({baseline,warm},{baseline:2,warm:3})
  assert.deepEqual(recommend(persisted,solo,now),original)
  const monitored=outcome(persisted)
  assert.equal(describe(monitored,now).candidate?.checks,1)
  const corrected=outcome(monitored,cases[3][0],original)
  assert.deepEqual(describe(corrected,now).lastFailure,{active:true,version:1,reason:'correction'})
  assert.deepEqual(recommend(corrected,joint,now),original)
})

test('Objective learning · failure vetoes promotion and a narrower rule needs fresh testing and version approval',()=>{
  const scarce={...joint,constrained:false}
  const failed=outcome(proposed(),scarce,revised,false)
  const view=describe(failed,now)
  assert.deepEqual(view.lastFailure,{active:false,version:1,reason:'outcome'})
  assert.equal(view.candidate?.version,2)
  assert.match(view.candidate!.when,/resources are limited/)
  assert.equal(view.candidate?.checks,0)
  assert.throws(()=>approve(failed,2))
  const ready=outcome(failed)
  assert.throws(()=>approve(ready,1))
  const active=approve(ready,2)
  assert.deepEqual(recommend(active,joint,now),revised)
  assert.deepEqual(recommend(active,scarce,now),original)
  const withdrawn=outcome(active,joint,revised,false)
  assert.deepEqual(describe(withdrawn,now).lastFailure,{active:true,version:2,reason:'outcome'})
  assert.deepEqual(recommend(withdrawn,joint,now),original)
  assert(!describe(withdrawn,now).candidate)
  assert(!describe(outcome(outcome(begin(now),joint,original),joint,original),now).candidate)
})

test('Objective learning · deduplicate by project, preserve all five checks and accept only bounded inputs',()=>{
  const id=randomUUID()
  const signals={...joint},order=[...alternative]
  const s=observe(begin(now),id,signals,order,true,now)
  signals.outside=false
  order.pop()
  const duplicate=observe(s,id,joint,alternative,true,now)
  assert.deepEqual(duplicate,s)
  assert(!describe(duplicate,now).candidate)
  const next=outcome(duplicate,joint,alternative)
  const visible=describe(next,now)
  assert(!JSON.stringify(visible).includes(id))
  assert.deepEqual(visible.candidate?.order,alternative)
  visible.candidate!.order.pop()
  assert.deepEqual(describe(next,now).candidate?.order,alternative)
  for(const forged of [[],[...original,'source'],['send',...original.slice(1)],['review',...original.slice(1)]]){
    assert(!isOrder(forged))
    assert.throws(()=>outcome(s,joint,forged as Check[]))
  }
  assert.throws(()=>observe(s,'Personal name',joint,revised,true,now))
  assert.throws(()=>outcome(s,{...joint,note:'private'} as Signals))
  assert.throws(()=>outcome(s,{...joint,uncertain:'yes'} as unknown as Signals))
  assert.throws(()=>outcome(s,joint,revised,1 as unknown as boolean))
  for(const action of [{kind:'approve',approved:false,version:1},{kind:'install'},{kind:'approve',version:1,approved:true,send:true}]){
    assert.throws(()=>manage(outcome(next,joint,alternative),action as LearnCommand,now))
  }
})

test('Objective learning · undo, stop, expiry and the 24-objective ceiling restore the original',()=>{
  const active=approve(outcome(proposed()))
  const undone=manage(active,{kind:'undo'},now)
  assert.equal(describe(undone,now).candidate?.version,2)
  assert.throws(()=>approve(undone,2))
  assert.deepEqual(recommend(undone,joint,now),original)
  const stopped=manage(active,{kind:'stop'},now)
  assert.deepEqual(recommend(stopped,joint,now),original)
  assert.deepEqual(outcome(stopped),stopped)
  assert.throws(()=>approve(stopped))
  assert.equal(active.until,now+7*24*hour)
  for(const at of [now-1,active.until]){
    assert(!live(active,at))
    assert.deepEqual(recommend(active,joint,at),original)
    assert.throws(()=>describe(active,at))
    assert.throws(()=>manage(active,{kind:'undo'},at))
    assert.throws(()=>observe(active,randomUUID(),joint,revised,true,at))
  }
  let full=active
  while(full.rows.length<24)full=outcome(full)
  assert(full.stopped)
  assert.deepEqual(recommend(full,joint,now),original)
  assert.deepEqual(outcome(full),full)
})
