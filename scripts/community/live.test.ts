import {createHash} from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Blocked} from '../../src/policy.ts'
import {districts,offers,queries,solution,update} from './live-cases.ts'
import {mask,release,select,vault} from './live.ts'
import {compareModels,summarize} from './live-report.ts'

test('fresh pilot has complementary constraints, changed suppliers and independent scoring',()=>{
  // Recorded comparisons are positional. Reordering or editing even one
  // case requires a new baseline, including its availability updates.
  const bank=readFileSync(new URL('./live-cases.ts',import.meta.url))
  assert.equal(createHash('sha256').update(bank).digest('hex'),
    '0a6eb1d638bca9655a400ee304ca95750c47af97fd44eaf4f28dd59e59d4e633')
  const answers:string[]=[]
  for(const [g,d] of districts.entries()){
    assert.equal(offers(d).length,5)
    assert.equal(queries(d).length,2)
    for(const [r,[goal,a,b,left,right]] of d.problems.entries()){
      assert(goal.length<240&&a.length<240&&b.length<240)
      for(const start of [0,2]){
        const choice=update(g,r,start).valid
        assert.notEqual(choice,update(g,r,start+1).valid)
        if(r)assert.notEqual(choice,update(g,r-1,start).valid)
      }
      const result=solution(left,right)
      assert(result!==left&&result!==right)
      answers.push(result)
    }
  }
  assert.equal(answers.length,12)
  assert.equal(answers.filter(x=>x==='X').length,3)
  assert.throws(()=>solution('ABC','AB'))
})
test('routing sees only strong published scores and does not fill a missing role from hidden records',()=>{
  const a={score:.9,id:1},b={score:.75,id:3},weak={score:.73,id:2}
  assert.deepEqual(select([[a,b],[a,b,weak]],0,1),[1,3])
  assert.deepEqual(select([[a],[weak,a]],0,1),[1,-1])
  assert.deepEqual(select([[],[]],1,2),[-1,-1])
  assert.equal(mask('A,C'),'AC')
  for(const text of ['A,B,C,','AA','X,C','A, RAW_PRIVATE','C,B',''])assert.throws(()=>mask(text))
})
test('local inference release fails at expiry, after edits and after revocation',()=>{
  let text='Original observation'
  const gate=release(()=>text,'owner','solo','t','single check')
  assert.equal(gate.get(),text)
  assert.throws(()=>gate.get(Date.now()+900000),Blocked)
  text='Changed observation'
  assert.throws(()=>gate.get(),Blocked)
  text='Original observation'
  gate.revoke()
  assert.throws(()=>gate.get(),Blocked)
})
test('independent encrypted notebooks re-open only their selected synthetic notes',()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-live-test-'))
  try{
    const one=vault(root,1),two=vault(root,2)
    const a=one('SYNTHETIC_OLD'),b=two('SYNTHETIC_OTHER')
    const c=one('SYNTHETIC_NEW')
    assert.deepEqual([a(),b(),c()],['SYNTHETIC_OLD','SYNTHETIC_OTHER','SYNTHETIC_NEW'])
    for(const id of [1,2]){
      const raw=readFileSync(join(root,'resident-'+id+'.sqlite'))
      assert(!raw.includes('SYNTHETIC_')&&!raw.includes('RAW_PRIVATE'))
    }
    assert.throws(()=>vault(root,1),Blocked)
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('pilot score replay distinguishes lost evidence from synthesis and rejects private fields',()=>{
  const recorded=JSON.parse(readFileSync('benchmarks/community-live-v1.json','utf8'))
  const totals=summarize(recorded)
  assert.deepEqual(totals.networkVsDirect,{total:12,baseline:5,current:6,gained:5,lost:4})
  assert.deepEqual(totals.intersectionVsNetwork,{total:12,baseline:6,current:8,gained:3,lost:1})
  assert.equal(totals.calls,108)
  assert.equal(totals.messages,120)
  assert.equal(totals.stages.lostAtSynthesis,3)
  assert.equal(totals.stages.wrongLocalEvidence,3)
  for(const patch of [{transcript:'synthetic'},{messages:0},{staleListed:-1},{current:1},{intersection:false}]){
    const changed=structuredClone(recorded)
    Object.assign(changed.results[0],patch)
    assert.throws(()=>summarize(changed))
  }
  recorded.roles.screen.completed--
  assert.throws(()=>summarize(recorded))
})

test('community model replay preserves the paired regressions and engine identity',()=>{
  const read=(name:string)=>JSON.parse(readFileSync('benchmarks/community-live-'+name+'.json','utf8'))
  const reference=read('v1'),candidate=read('gemma-v1')
  const result=compareModels(reference,candidate)
  assert.deepEqual(result.network,{total:12,baseline:6,current:11,gained:6,lost:1})
  assert.deepEqual(result.direct,{total:12,baseline:5,current:9,gained:5,lost:1})
  assert.deepEqual(result.gemma.networkVsDirect,{total:12,baseline:9,current:11,gained:3,lost:1})
  assert.equal(result.gemma.stages.lostAtSynthesis,0)
  assert.equal(result.gemma.networkTokens,26990)
  assert.equal(result.gemma.correctEmpty,3)
  assert.throws(()=>compareModels(candidate,reference))
  assert.throws(()=>compareModels(reference,{...candidate,modelId:'unknown'}))
  assert.throws(()=>compareModels(reference,{...candidate,revision:'changed'}))
})
