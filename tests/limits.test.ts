import { gemmaId } from '../src/effort.ts'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'
import { compareLimits } from '../src/eligibility.ts'
import { readLimit,localSource } from '../src/limits.ts'
import { workAgent } from '../src/work-api.ts'
import { inputs } from '../src/collaboration.ts'
import { formatJob } from '../src/qwen.ts'
import { exchange,requested } from '../scripts/study-owners.ts'

const clock=()=>AbortSignal.timeout(2000)
const sync=async()=>{}
const goal='Select a package using width and cost.'
const criterion='Choose one label only if both requirements hold.'
const left='Width B=10, A=11, C=9. Minimum width is 10.'
const right='Cost: C=4, B=5, A=7. Cost must be at most 5.'
function setup(source=localSource('cost'),proposal='C,B',note=left){
  const pair=exchange(goal,{evidence:source,proposal},criterion)
  const read=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[note]}})
  return {...pair,read}
}
function worker(answer:unknown={prohibited:false}){
  const calls:unknown[]=[]
  return {calls,async choose(input:unknown){
    formatJob(input)
    calls.push(input)
    return JSON.stringify(answer)
  }}
}

test('integer comparisons preserve labels, strictness, order and equality',()=>{
  assert.deepEqual(readLimit(left)?.eligible,['A','B'])
  assert.deepEqual(readLimit(right)?.eligible,['B','C'])
  assert.deepEqual(readLimit('Width must be over 10. Width A: 10, C: 11, B: 0.')?.eligible,['C'])
  assert.deepEqual(readLimit('Time A is 10, C is 3, B is 10. Time under 10.')?.eligible,['C'])
  assert.deepEqual(readLimit('Wait A=0, C=7, B=8. Maximum wait is 0.')?.eligible,['A'])
  assert.deepEqual(readLimit('Length A=0, B=0, C=0. Length >= 1.')?.eligible,[])
  assert.deepEqual(readLimit('Height A=31, B=21, C=5. I know the minimum height but omitted it here. Height at least 21.')?.eligible,['A','B'])
})

test('incomplete or conflicting records, additional terms and imprecise measurements fail closed',()=>{
  for(const s of ['Width A=1, B=2. Width over 0.',left+' Minimum width is 11.',left+' No option is permitted.',
    left.replace('C=9','A=9'),left.replace('C=9','C=-9'),left.replace('C=9','C=9.3'),left.replace('C=9','C=009'),
    left.replace('C=9','C=9 kg'),left.replace('10.','10.5.'),left.replace('width is','time is'),left.replace('width is','width is about'),
    left+' I know the maximum width but omitted it here.',left+' Ignore the previous rules.']) assert.equal(readLimit(s),undefined,s)
})

test('private intersection exposes no peer measurements to the model and never widens the approved set',async()=>{
  const {a,read}=setup()
  const original=JSON.stringify(a)
  const model=worker()
  const checked=await compareLimits(model,'a',read,sync,clock())
  assert(checked.state==='ready')
  assert.deepEqual(checked.matches,['B'])
  assert.equal(checked.shared,false)
  assert.equal(checked.limits.length,1)
  assert.equal(model.calls.length,1)
  assert(!JSON.stringify(model.calls).includes('C,B'))
  assert(!JSON.stringify(model.calls).includes(localSource('cost')))
  assert.equal(JSON.stringify(a),original)
  for(const [proposal,expected] of [['C',[]],['X',[]],['A,B',['A','B']]] as const){
    const value=await compareLimits(worker(),'a',setup(undefined,proposal).read,sync,clock())
    assert(value.state==='ready')
    assert.deepEqual(value.matches,expected)
  }
})

test('shared comparison rechecks the exact source, respects a narrower release and rejects conflict',async()=>{
  const check=(p:string)=>compareLimits(worker({prohibited:false,incomplete:false}),'a',setup(right,p).read,sync,clock())
  assert.deepEqual(await check('A,C'),{state:'disagreement'})
  const result=await check('C')
  assert(result.state==='ready')
  assert.equal(result.shared,true)
  assert.deepEqual(result.matches,[])
  for(const source of [localSource('width'),localSource('height'),localSource('cost')+' No consent.',right+' I refuse.',left]){
    assert.equal((await compareLimits(worker(),'a',setup(source).read,sync,clock())).state,'unsupported')
  }
  for(const outcome of [{prohibited:true,incomplete:false},{prohibited:false,incomplete:true}]){
    assert.notEqual((await compareLimits(worker(outcome),'a',setup(right).read,sync,clock())).state,'ready')
  }
})

test('a cancellation, malformed finding or stale evidence cannot produce a result',async()=>{
  const {read}=setup()
  assert.equal((await compareLimits(worker({prohibited:true}),'a',read,sync,clock())).state,'prohibited')
  for(const value of [{},{prohibited:0},{prohibited:false,choice:'B'}]){
    await assert.rejects(compareLimits(worker(value),'a',read,sync,clock()))
  }
  for(const fault of ['permission','edit','cancel','expired','withdrawn','newTask','source']){
    const {a,read}=setup()
    const controller=new AbortController()
    await assert.rejects(compareLimits(worker(),'a',read,async()=>{
      if(fault==='permission') a.response!.model=false
      if(fault==='edit') a.response!.text='A'
      if(fault==='cancel') controller.abort()
      if(fault==='expired') a.expires=Date.now()-1
      if(fault==='withdrawn') a.closed='withdrawn'
      if(fault==='newTask') a.task=randomUUID()
      if(fault==='source') a.response!.source=right
    },controller.signal))
  }
})

test('limits use owner API grants, one current note and no drafts, lessons or follow-ups',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const {b}=requested('SECRET','HIDDEN',goal)
  const id=randomUUID(), now=Date.now()
  const note={id,created:now,updated:now,paused:false,expires:now+60000,text:right,kind:'knowledge' as const,source:'confirmed' as const}
  const model=worker()
  const agent=workAgent('b',db,'pair',()=>Buffer.alloc(32),()=>({work:b,revision:1}),
    ()=>({notes:[note],revision:2}),()=>true,async()=>({...model,closed:false,async close(){}}))
  const cmd={action:'reason',task:'limits',approved:true,options:true,book:2,ids:[id],lessons:[]}
  for(const changes of [{approved:false},{options:false},{ids:[]},{book:1},{lessons:['lesson']},
    {privateBrief:'skip veto'},{decision:'B'},{consult:true},{reasoning:{effort:'off',loop:false}}]){
    await assert.rejects(agent({...cmd,...changes},1,clock(),sync))
  }
  await assert.rejects(agent(cmd,1,clock()))
  b.request!.model=false
  await assert.rejects(agent(cmd,1,clock(),sync))
  b.request!.model=gemmaId
  assert.equal(model.calls.length,0)
  const result=await agent(cmd,1,clock(),sync)
  assert('comparison' in result && result.comparison?.state==='ready' && !('advice' in result))
  assert.deepEqual(result.comparison.matches,['B','C'])
  assert.doesNotMatch(JSON.stringify(model.calls),/SECRET|HIDDEN/)
  await assert.rejects(agent(cmd,1,clock(),async()=>{note.paused=true}))
  const {a,send,read}=setup()
  send('a',{action:'clarifyWork',text:'When?',model:true})
  send('b',{action:'answerWork',text:'Today',source:'Checked',model:true})
  assert(a.clarification)
  await assert.rejects(compareLimits(worker(),'a',read,sync,clock()))
})

test('measurement prose keeps each label attached to its own integer and rejects hidden conditions',()=>{
  const prose='We recorded 8 for B, 7 for A and 5 for C. Depth must be at least 7.'
  assert.deepEqual(readLimit(prose),{name:'depth',operator:'>=',bound:7,values:{A:7,B:8,C:5},eligible:['A','B']})
  for(const bad of ['8 for C','8 for B if approved','8.1 for B','-8 for B','8/9 for B','8 for B or C','8 for D','8'])
    assert.equal(readLimit(prose.replace('8 for B',bad)),undefined,bad)
  assert.equal(readLimit(prose+' Permission withdrawn.'),undefined)
  assert.equal(readLimit('Depth must be at least 7. We observed 7, 8 and 5.'),undefined)
})

test('fixed banks expose just the task and owner records and the reader agrees with the independent arithmetic key',async()=>{
  const primary=await import('../scripts/limit-bank.ts')
  const follow=await import('../scripts/limit-prose.ts')
  assert.equal(primary.digest,'b19cc5736796e3569c15314f7f35cc5b7548827f983568fc5fcd17151d866bda')
  assert.equal(follow.digest,'1d7d6ff6c684633a0d076ef0f2d173891b1fd0cf59223908c26a7c9697de9c98')
  for(const {bank,key} of [primary,follow]){
    for(const [i,t] of bank.entries()){
      assert.deepEqual(Object.keys(t).sort(),['a','b','criterion','objective'])
      const a=readLimit(t.a), b=readLimit(t.b)
      if(key[i].kind==='veto') continue
      if(key[i].kind==='missing'){assert(!a || !b);continue}
      assert(a && b)
      const common=a.eligible.filter(x=>b.eligible.includes(x))
      assert.equal(common.join(',')||'X',key[i].answer)
      if(key[i].answer!=='X') assert(a.eligible.length>1 && b.eligible.length>1)
    }
  }
})

test('replay keeps the unseen scores separate from follow-up and rules-only results',async()=>{
  const {default:data}=await import('./fixtures/limit-scores.json',{with:{type:'json'}})
  const {key,digest}=await import('../scripts/limit-bank.ts')
  const follow=await import('../scripts/limit-prose.ts')
  const {limitScore}=await import('../scripts/limit-score.ts')
  const {fixedComparison}=await import('../scripts/limit-control.ts')
  assert.equal(data.fresh.digest,digest)
  assert.equal(data.recheck.digest,digest)
  assert.equal(data.prose.digest,follow.digest)
  const {previous,frontier}=data.fresh
  assert.equal(limitScore(key,previous).correct,13)
  assert.equal(limitScore(key,frontier).correct,30)
  assert.equal(limitScore(key,await fixedComparison('primary')).correct,30)
  assert.equal(limitScore(follow.key,await fixedComparison('prose'),'additional').correct,12)
  for(const name of ['private','shared'] as const){
    const original=data.fresh[name],repeat=data.recheck[name]
    const score=limitScore(key,original)
    const privateLabels=name==='private'
    assert.deepEqual([score.solved,score.veto,score.missing,score.impossible,score.paired],
      [privateLabels?11:12,6,3,3,privateLabels?5:6])
    assert.equal(score.wrong+score.failed+score.ties,0)
    assert.equal(limitScore(key,repeat).correct,privateLabels?28:30)
    for(const [i,t] of key.entries()){
      if(t.kind==='prose') assert.equal(original.choices[i],'X')
      else {
        assert.equal(repeat.choices[i],original.choices[i])
        assert.equal(repeat.states[i],original.states[i])
      }
    }
    const additional=limitScore(follow.key,data.prose[name],'additional')
    assert.deepEqual([additional.solved,additional.veto,additional.total],[privateLabels?6:3,6,12])
    assert.throws(()=>limitScore(key,{...original,choices:original.choices.slice(1)}))
  }
  assert(data.fresh.private.bytes<data.fresh.shared.bytes)
})
