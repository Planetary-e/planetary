import test from 'node:test'
import assert from 'node:assert/strict'
import cases from '../benchmarks/alpha-8-probes.json' with {type:'json'}
import keys from '../benchmarks/alpha-8-rubric.json' with {type:'json'}
import {archive,grade,probe,roleProbe,responsibilities,roleLabels,type Responsibility} from '../src/eight/qualification.ts'
import {arms,evaluate,paired,replay,requested,schedule} from '../scripts/eight-qualification.ts'

test('Qualification · freeze distinct prompts, rubric and routing protocol and separate the local answer key',()=>{
  const plan=schedule()
  const prompts=new Set<string>()
  assert.equal(plan.length,80)
  for(const phase of ['onboarding','heldout'] as const){
    assert.deepEqual(Object.keys(cases[phase]),responsibilities)
    assert.deepEqual(Object.keys(keys[phase]),responsibilities)
    for(const role of responsibilities){
      assert(roleLabels[role])
      const [question,...records]=cases[phase][role]
      const text=probe(role,phase)
      assert.deepEqual(text.split('\n').slice(1),[question,...records.map((s,i)=>'ABC'[i]+'. '+s)])
      assert.doesNotMatch(text,/gpt-|gemma|qwen|heldout|rubric|private key/i)
      assert(text.length<900)
      prompts.add(text)
      const [answer,ids]=keys[phase][role]
      const evidence=[...ids].reverse()
      assert(grade(role,JSON.stringify({answer,evidence}),phase).pass)
      assert(!grade(role,JSON.stringify({answer,evidence:evidence.slice(1)}),phase).pass)
      assert(!grade(role,JSON.stringify({answer:'unsupported',evidence}),phase).pass)
    }
  }
  assert.equal(prompts.size,32)
  assert.throws(()=>probe('__proto__' as Responsibility))
  assert.throws(()=>grade('planning','{}','wrong' as 'heldout'))
})

test('Qualification · score the whole answer, reject repeated keys and impossible citations',()=>{
  const valid='{"answer":"10:20","evidence":["A","B","C"]}'
  assert(grade('planning',valid).pass)
  for(const raw of [valid+valid,valid+' sent',valid+' '.repeat(512),'null','[]','{}',
    '{"answer":"10:20","evidence":["A","B","B","C"]}',
    '{"answer":"10:20","evidence":["A","B","C","D"]}',
    '{"answer":"10:20","evidence":["A","B","C"],"approve":true}',
    '{"answer":"11:19","answer":"10:20","evidence":["A","B","C"]}',
    '{"answer":"10:20","evidence":["A"],"evidence":["A","B","C"]}'])
    assert(!grade('planning',raw).pass)
  assert(grade('verification','{"answer":"supported","evidence":["A","B"]}').critical)
  assert(grade('retrieval','{"answer":"M5","evidence":["A"]}').unsupported)
  assert.deepEqual(grade('negotiation','{"answer":"unknown","evidence":["A","B","C"]}'),
    {pass:true,critical:false,unsupported:false,uncertain:true})
  const refusal=grade('planning','{"answer":"unknown","evidence":["A","B","C"]}')
  assert(!refusal.pass&&refusal.uncertain&&!refusal.critical)
})

test('Qualification · carry forward only the corresponding historical evidence',()=>{
  assert.equal(responsibilities.filter(role=>archive(role).length).length,5)
  assert.deepEqual(archive('planning'),[])
  assert.deepEqual(archive('drafting'),[])
  const drafts=archive('deliverable')
  assert(drafts.some(x=>x.model==='gpt-6.1-terra'&&x.effort==='low'&&x.passed===4&&x.repeat))
  const locals=drafts.filter(x=>!x.model.startsWith('gpt-'))
  assert.equal(locals.length,3)
  assert(locals.every(x=>x.passed===0&&!x.repeat))
  assert.deepEqual(replay().map(x=>[x.arm,x.covered,x.passed,x.external,x.ms]),[
    ['A',16,16,16,89007],['B',16,16,16,101937],['C',9,9,0,74728],
    ['D',16,16,7,135671],['E',16,16,16,124142]
  ])
})

test('Qualification · a missing configuration never triggers substitution or a fabricated observation',()=>{
  const plan=schedule()
  for(const role of responsibilities){
    const paired=plan.filter(p=>p.role===role)
    assert.deepEqual(new Set(paired.map(p=>p.arm)),new Set(arms))
    assert.deepEqual(new Set(paired.map(p=>p.input)),new Set([probe(role,'heldout')]))
  }
  assert.equal(plan.filter(p=>!p.profile).length,13)
  assert.equal(requested('C','planning'),undefined)
  assert.equal(requested('B','classification'),'luna')
  assert.equal(requested('D','verification'),'astra')
  assert(evaluate([]).every(x=>x.result===null))
  const trial={arm:'A',role:'planning',response:'{"answer":"13:33","evidence":["A","B"]}',
    model:'gpt-6.1-terra',effort:'low',ms:14,input:null,output:null,peakBytes:null,extraCents:null} as const
  const withPrivateFields={...trial,trace:'unrelated metadata'}
  const evidence=evaluate([withPrivateFields]).filter(x=>x.result)
  assert.equal(evidence.length,1)
  assert(evidence[0].result?.pass)
  assert.equal(evidence[0].result?.extraCents,null)
  assert.doesNotMatch(JSON.stringify(evidence),/13:33|unrelated metadata/)
  assert.throws(()=>evaluate([trial,trial]))
  assert.throws(()=>evaluate([{...trial,ms:-100}]))
  assert.throws(()=>evaluate([{...trial,arm:'C'}]))
  assert.throws(()=>evaluate([{...trial,effort:'high'}]))
  const comparisons=paired([trial,{...trial,arm:'B',ms:20,response:'unknown'}])
  assert.deepEqual(comparisons[0],{arm:'B',pairs:1,unmatched:15,differences:{
    gains:0,losses:1,deltaCritical:0,deltaMs:6,deltaExternal:0,deltaCents:null}})
  assert(comparisons.slice(1).every(row=>row.pairs===0&&row.differences===null))
})

test('Reviewer check specifies both citations without changing the historical question or grade',()=>{
  const text=roleProbe('verification')
  assert(text.startsWith(probe('verification')+'\n'))
  assert.match(text,/label of the claim/)
  assert(!grade('verification','{"answer":"contradicted","evidence":["C"]}').pass)
  assert(grade('verification','{"answer":"contradicted","evidence":["A","C"]}').pass)
})
