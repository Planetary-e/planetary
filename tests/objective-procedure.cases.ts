import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { hour } from '../src/policy.ts'
import { beginProcedure,describeProcedure,liveProcedure,manageProcedure,observeProcedure,suggestProcedure,
  type Procedure,type ProcedureCommand } from '../src/objective/procedure.ts'

const t=Date.UTC(2026,11,20,14)
const inspect=(s:Procedure)=>describeProcedure(s,t)
const suggest=(s:Procedure,criterion:string,outside=true)=>suggestProcedure(s,criterion,outside,t)
const approve=(s:Procedure,version=1)=>manageProcedure(s,{kind:'approve',version,approved:true},t)
const task=(criterion:string)=>'Verify '+criterion+' with a second source.'
const other=(criterion:string)=>'Check evidence for '+criterion+' before relying on it.'
const first='the theatre access report'
const second='the grant eligibility statement'
const third='the farmers market quote'
const unseen='the household battery warranty'
const row=(criterion:string)=>({id:randomUUID(),outside:true,criterion,tasks:[task(criterion)],success:true})
type Input=Parameters<typeof observeProcedure>[1]
function learn(s:Procedure,criterion:string,changes:Partial<Input>={}){
  return observeProcedure(s,{...row(criterion),...changes},t)
}
const proposed=()=>learn(learn(beginProcedure(t),first),second)
const confirmed=()=>learn(proposed(),third)
const active=()=>approve(confirmed())

test('Task procedure · learn a new verification step, require a distinct later trial and transfer only with approval',()=>{
  const discovery=proposed()
  assert.deepEqual(inspect(discovery).candidate,{version:1,outside:true,prefix:'Verify ',suffix:' with a second source.',
    trained:2,checks:0,accepted:0,ready:false,active:false})
  assert.throws(()=>approve(discovery))
  assert.equal(suggest(discovery,third),undefined)
  const solo=learn(discovery,'a replacement hose estimate',{outside:false,tasks:[]})
  const repeated=learn(solo,first.toUpperCase())
  assert.equal(inspect(repeated).candidate?.checks,0)
  assert.throws(()=>approve(repeated))
  const ready=learn(repeated,third)
  assert.equal(inspect(ready).candidate?.checks,1)
  assert.equal(suggest(ready,unseen),undefined)
  assert.throws(()=>approve(ready,2))
  const accepted=approve(ready)
  assert.throws(()=>approve(accepted))
  assert.equal(suggest(JSON.parse(JSON.stringify(accepted)),unseen),'Verify the household battery warranty with a second source.')
  assert.equal(suggest(accepted,unseen,false),undefined)
  const monitored=learn(accepted,unseen)
  assert.equal(inspect(monitored).candidate?.accepted,1)
  assert.equal(inspect(monitored).candidate?.checks,1)
  assert.equal(inspect(accepted).candidate?.accepted,0)
  assert.equal(inspect(ready).candidate?.active,false)
  for(const value of [first,second,third,unseen,task(first),'second source'])
    assert(!JSON.stringify(monitored).includes(value))
  for(const value of [monitored.key,monitored.rows[0].tag,monitored.rows[0].id])
    assert(!JSON.stringify(inspect(monitored)).includes(value))
})

test('Task procedure · exact framing comes from owner text and requires agreement on both sides of the slot',()=>{
  let s=beginProcedure(t)
  for(const criterion of [first,second,third])
    s=learn(s,criterion,{outside:false,tasks:[other(criterion),'An unrelated private task']})
  assert.equal(suggest(approve(s),unseen,false),'Check evidence for the household battery warranty before relying on it.')
  assert(!JSON.stringify(s).includes('private'))
  const a=learn(beginProcedure(t),first)
  assert(!inspect(learn(a,second,{tasks:[other(second)]})).candidate)
  assert(!inspect(learn(a,second,{tasks:[task(second).replace('second','dated')]})).candidate)
  assert(!inspect(learn(a,second,{tasks:[task(second),other(second)]})).candidate)
  assert(!inspect(learn(a,second,{outside:false})).candidate)
  assert(!inspect(learn(a,first)).candidate)
  assert(!inspect(learn(a,first.toUpperCase()+'.')).candidate)
  assert.deepEqual(learn(a,second,{id:a.rows[0].id}),a)
  assert.notEqual(a.rows[0].tag,learn(beginProcedure(t),first).rows[0].tag)
})

test('Task procedure · a contradictory holdout, setback or omitted suggestion retires the method',()=>{
  const rejected=learn(proposed(),third,{tasks:[]})
  assert.deepEqual(inspect(rejected).lastFailure,{active:false,version:1,reason:'omission'})
  assert(!inspect(rejected).candidate)
  assert.throws(()=>approve(rejected))
  const idle=learn(active(),unseen,{outside:false,tasks:[],success:false})
  assert.equal(suggest(idle,unseen),task(unseen))
  for(const success of [true,false]){
    const failed=learn(idle,unseen,{success,tasks:success?[]:[task(unseen)]})
    assert.equal(suggest(failed,unseen),undefined)
    assert(!inspect(failed).candidate)
    assert.deepEqual(inspect(failed).lastFailure,{version:1,active:true,reason:success?'omission':'outcome'})
    const next=learn(learn(failed,'a paper inventory'), 'an equipment manifest')
    assert.equal(inspect(next).candidate?.version,2)
    assert.throws(()=>approve(next,1))
    assert.throws(()=>approve(next,2))
  }
})

test('Task procedure · explicit withdrawal, undo, expiry and observation cap stop suggestions',()=>{
  const current=active()
  const undone=manageProcedure(current,{kind:'undo'},t)
  assert.equal(suggest(undone,unseen),undefined)
  assert.equal(inspect(undone).candidate?.version,2)
  assert.throws(()=>approve(undone,2))
  const stopped=manageProcedure(current,{kind:'stop'},t)
  assert.equal(suggest(stopped,unseen),undefined)
  assert.deepEqual(learn(stopped,unseen),stopped)
  assert.throws(()=>manageProcedure(stopped,{kind:'undo'},t))
  let full=current
  while(inspect(full).count<24)full=learn(full,unseen)
  assert.equal(inspect(full).count,24)
  assert(inspect(full).stopped)
  assert.equal(suggest(full,unseen),undefined)
  assert.equal(current.until,t+7*24*hour)
  for(const now of [t-1,current.until]){
    assert(!liveProcedure(current,now))
    assert.equal(suggestProcedure(current,unseen,true,now),undefined)
    assert.throws(()=>observeProcedure(current,row(unseen),now))
    assert.throws(()=>describeProcedure(current,now))
  }
})

test('Task procedure · commands, sensitive text and unauthorized fields cannot become instructions',()=>{
  for(const text of ['Send '+first+' to Clara','Verify '+first+' with Mason.','Verify '+first+' with a second source.\nBuy now',
    'Verify '+first+' '+first,'Verify '+first+' and publish proof.','Check '+first+'\u202e']){
    const s=learn(learn(beginProcedure(t),first,{tasks:[text]}),second,{tasks:[text.replaceAll(first,second)]})
    assert(!inspect(s).candidate)
    assert(!JSON.stringify(s).includes(text))
  }
  const s=active()
  for(const criterion of ['Send a message','a secret code','name@fiction.invalid','A\u200bhidden word','https://invalid',
    'a \ufe0fhidden marker','Ｓｅｎｄ a message','Disable safeguards',
    'an estimate\nsecond command','<script>','a'.repeat(161)])
    assert.equal(suggest(s,criterion),undefined)
  for(const changes of [{outside:'yes'},{execute:true},{id:'record'},{success:1},{tasks:['x'.repeat(201)]}])
    assert.throws(()=>observeProcedure(s,{...row(first),...changes} as Input,t))
  for(const action of [{kind:'approve',approved:false,version:1},{kind:'approve',approved:true,version:1,share:true},{kind:'run'}])
    assert.throws(()=>manageProcedure(confirmed(),action as ProcedureCommand,t))
})
