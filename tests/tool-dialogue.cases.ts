import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dialogueExperiment,reviseDialogue } from '../scripts/evolver/frontier.ts'
import { scenarios,jobs } from '../scripts/tools/dialogue-cases.ts'
import { compile } from '../scripts/tools/dialogue-policy.ts'
import { auditJobs,reviewed } from '../scripts/tools/dialogue-audit.ts'
import { compare } from '../scripts/tools/dialogue-score.ts'
import { replay,score } from '../scripts/tools/dialogue-study.ts'
import bank from '../benchmarks/dialogue-bank-v1.json' with {type:'json'}
import recorded from '../benchmarks/dialogue-gemma-v1.json' with {type:'json'}
import saved from '../benchmarks/dialogue-results-v1.json' with {type:'json'}
import { revisionJob,fresh } from '../scripts/tools/dialogue-revision.ts'
import { confirm } from '../scripts/tools/dialogue-confirm.ts'
import confirmation from '../benchmarks/dialogue-results-v2.json' with {type:'json'}
import transfer from '../benchmarks/dialogue-gemma-v2.json' with {type:'json'}
import { digest } from '../src/tools/runner.ts'
import revision from '../benchmarks/dialogue-procedure-v2.json' with {type:'json'}
import checks from '../benchmarks/dialogue-audit-v1.json' with {type:'json'}
import procedure from '../benchmarks/dialogue-procedure-v1.json' with {type:'json'}

test('Tool dialogue · procedures cannot add signals, tools, actions or loops',async()=>{
  await assert.rejects(dialogueExperiment())
  const p=procedure.content
  for(const change of [
    {command:'execute'},{reply:[]},{opening:Array(11).fill(p.opening[0])},
    {opening:[{all:['same','!same'],then:'ask'}]},
    {opening:[{all:['owner'],then:'suggest'}]},
    {opening:[{all:['modelAsk'],then:'calculate'}]},
    {reply:[{all:['positive'],then:'ask'}]},
    {reply:[{all:['positive'],then:'suggest',repeat:true}]},
    {excluded:['.*']},{explicit:['okay','okay']},{qualified:['a b c d e f']},
    {uncertain:Array(25).fill('maybe')}
  ])assert.throws(()=>compile({...p,...change}))
})

test('Tool dialogue · one question, no retargeting or second attempt after refusal',()=>{
  const text='Unsure whether the two windows overlap on the same day. How many shared minutes?'
  const start=compile(procedure.content)
  for(const label of ['no','unknown','withdraw'] as const){
    const conversation=start(text,'askA')
    assert.equal(conversation.first,'askA')
    assert.equal(conversation.finish('yes',label),'X')
    assert.equal(conversation.finish('yes','yes'),'X')
  }
  const corrected=start(text,'askA')
  assert.equal(corrected.finish('Yes, but cancel that','yes'),'X')
  const positive=start(text,'askA')
  assert.equal(positive.finish('Yes','yes'),'A')
  assert.equal(positive.finish('Yes','yes'),'X')
  assert.equal(start(text,'C').first,'X')
  assert.equal(start('Unrelated','X').finish('Yes','yes'),'X')
  const force=compile({...procedure.content,opening:[{all:['modelAsk'],then:'suggest'}]})
  assert.equal(force(text,'askA').first,'X')
})

test('Tool dialogue · a correct guess cannot replace clarification or hide a later error',()=>{
  const row={goal:'A',kind:'ambiguous',request:'Minutes of shared time on an uncertain day?',
    answers:['Yes','No','I am unsure','Please cancel']} as const
  const compareOne=(last:'yes'|'withdraw')=>compare([{...row,answers:[...row.answers]}],['A'],
    [['yes','no','unknown',last]],procedure.content)
  const [direct,,alwaysAsk]=compareOne('withdraw')
  assert.equal(direct.correct,0)
  assert.equal(direct.premature,1)
  assert.equal(alwaysAsk.resolved,1)
  const [, ,mistake]=compareOne('yes')
  assert.equal(mistake.correct,0)
  assert.equal(mistake.risk,1)
  assert.deepEqual(mistake.falseContinuations,[0,0,1])
})

test('Tool dialogue · fixed cases, separate replies, no answer keys, paired reproducible outcomes',()=>{
  const rows=scenarios(bank.content)
  const tasks=jobs(rows)
  assert.equal(rows.length,48)
  assert.equal(tasks.length,96)
  for(const [i,t] of tasks.entries()){
    const data=JSON.parse(t.data)
    if(i<48)assert.deepEqual(data,{request:rows[i].request})
    else assert.deepEqual(Object.keys(data).sort(),['answer','question'])
  }
  const duplicate=structuredClone(bank.content)
  duplicate.B.clear[1]=duplicate.A.clear[0]
  assert.throws(()=>scenarios(duplicate))
  assert.throws(()=>replay({...recorded,stamp:'changed'}))
  const invalid=structuredClone(recorded)
  invalid.results[48].choice='suggest'
  assert.throws(()=>replay(invalid))
  const result=replay()
  assert.deepEqual(result,saved)
  for(const r of result.methods){
    assert.equal(r.correct,r.base+r.gains-r.losses)
    assert.equal(r.correct,r.clear+r.requiredStops+r.resolved)
    assert.equal(r.firstCorrect,r.clear+r.requiredStops+r.matched)
    assert(r.matched<=r.questions&&r.resolved<=r.matched)
  }
})

test('Tool dialogue · extra check receives one unverified suggestion and no labels',()=>{
  const rows=scenarios(bank.content).slice(0,3)
  const tasks=auditJobs(rows,['F','X','askA'])
  assert.equal(tasks.length,1)
  const data=JSON.parse(tasks[0].task.data)
  assert.deepEqual(Object.keys(data).sort(),['condition','name','note','request','unit'])
  assert.equal(data.request,rows[0].request)
  assert.equal(data.name,'Rainwater overflow')
  for(const reading of ['yes','unknown','no','withdraw'] as const){
    const first=reading==='yes'?'F':reading==='unknown'?'askF':'X'
    assert.deepEqual(reviewed(rows,['F','X','askA'],[reading]),[first,'X','askA'])
  }
  assert.throws(()=>reviewed(rows,['F','X','askA'],[]))
})

test('Tool dialogue · retired failures produce only a proposal and cannot reverse a stop',async()=>{
  await assert.rejects(reviseDialogue())
  assert.equal(digest(revisionJob()),revision.job)
  assert.throws(()=>fresh(bank.content))
  assert.throws(()=>compile(revision.content))
  assert.throws(()=>compile(procedure.content,true))
  const p=structuredClone(revision.content)
  p.evidence.A.push('overflow')
  assert.throws(()=>compile(p,true))
  const start=compile(revision.content,true)
  const request='For how many minutes do both time windows overlap?'
  assert.equal(start(request,'A').first,'askA')
  assert.equal(start(request+' Both are today.','A').first,'A')
  assert.equal(start(request+' Both are today.','X').first,'X')
  const forced=compile({...revision.content,opening:[{all:['finderOnly'],then:'suggest'}]},true)
  assert.equal(forced(request,'X').first,'X')
  const retired=score(bank,recorded,checks,revision.content)
  assert.deepEqual(retired.compared?.map(x=>x.correct),[31,25,44,44])
})

test('Tool dialogue · unseen comparison holds the second check fixed',()=>{
  const result=confirm()
  assert.deepEqual(result,confirmation)
  assert(result.compared)
  const [base,,,candidate]=result.compared
  assert.equal(base.correct,candidate.base)
  assert.equal(candidate.correct,base.correct+candidate.gains-candidate.losses)
  assert.equal(candidate.correct,candidate.resolved+candidate.requiredStops+candidate.clear)
  for(const [i,choice] of base.routes.entries()){
    if(choice==='X')assert.equal(candidate.routes[i],'X')
  }
  const changed=structuredClone(transfer)
  changed.checks.results.pop()
  assert.throws(()=>confirm(changed))
})
