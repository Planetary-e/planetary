import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {workAgent} from '../../src/work-api.ts'
import {decide} from '../../src/collaboration.ts'
import {statedOverlap} from '../../src/overlap.ts'
import {assistant,invite,projected} from './agents.ts'
import {episodes,skills} from './cases.ts'
import {report,validate,type Study} from './report.ts'

test('frozen paired cells, counts, complete calls and numeric releases only',()=>{
  const data:Study=JSON.parse(readFileSync('benchmarks/collective-v1.json','utf8'))
  const result=report(data)
  assert.deepEqual(result.arms.both.vsNeither,{total:80,baseline:33,current:44,gained:18,lost:7})
  assert.equal(result.arms.relationships.feasibleCases.correct,46)
  assert.equal(result.arms.solo.lostAfterBothCorrect,34)
  assert.equal(result.followup.all.context,76)
  assert.equal(result.diagnostics.feasible.expanded,12)
  assert.equal(new Set(episodes.map(e=>JSON.stringify([e.goal,e.facts]))).size,100)
  data.results.manual[0].cost.completed--
  assert.throws(()=>validate(data))
  data.results.manual[0].cost.completed++
  Object.assign(data.diag.rows[0],{transcript:'PRIVATE_CANARY'})
  assert.throws(()=>validate(data))
})

const connect=(history=true)=>invite(episodes[0].goal,0,history)
function answer(link:ReturnType<typeof connect>){
  link.send('a',{action:'askWork',text:'How many?',model:true})
  link.send('b',{action:'replyWork',model:true,team:true,text:'Between 2 and 5 kits inclusive.',source:'Stock'})
}
test('owner lessons persist privately across reopens with matching peer, topic and fresh consent',t=>{
  const dir=mkdtempSync(join(tmpdir(),'planetary-reopen-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const open=assistant(dir,5),first=open(),l=connect()
  answer(l)
  assert(projected(l.a))
  first.feedback(l,0,true,true)
  assert.throws(()=>projected(l.a))
  first.close()
  assert(!readFileSync(join(dir,'person-5.sqlite')).includes(skills[0][0]))
  const next=open()
  try{
    assert(next.preference(connect(),0)>0)
    assert.equal(next.preference(connect(false),0),0)
    assert.equal(next.preference(connect(),1),0)
    assert.equal(next.preference(invite(episodes[0].goal,1,true),0),0)
    const cancelled=connect()
    cancelled.a.closed='withdrawn'
    assert.throws(()=>next.preference(cancelled,0))
  }finally{next.close()}
})

test('team coverage counts require verified agreement, an exact label and live work',async t=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  t.after(()=>db.close())
  let l=connect(),active=true
  const local=(peer:string)=>workAgent('a',db,peer,()=>key,()=>({work:l.a,revision:1}),
    ()=>({notes:[],revision:0}),()=>active)
  const run=(cmd:object,peer='lee')=>local(peer)(cmd,1,AbortSignal.timeout(2000))
  const query={action:'coverage',approved:true,topic:'stock'}
  answer(l)
  await assert.rejects(run(query))
  decide(l.a,'a',{action:'reviewWork',reason:'Source current but incomplete.',accept:false},Date.now())
  const {versions}=await run({action:'learnLesson',type:'relationship',text:'Reviewed coverage for stock',
    reason:'Provided a current source.',approved:true,outcome:'rejected'}) as {versions:{id:string}[]}
  l=connect()
  assert.deepEqual(await run(query),{total:1,current:1,expires:l.a.expires})
  const empty={total:0,current:0,expires:l.a.expires}
  assert.deepEqual(await run(query,'mina'),empty)
  assert.deepEqual(await run({...query,topic:'other'}),empty)
  await assert.rejects(run({...query,approved:false}))
  active=false
  await assert.rejects(run(query))
  active=true
  l.a.expires=Date.now()
  await assert.rejects(run(query))
  l=connect(false)
  await assert.rejects(run(query))
  await run({action:'forgetLesson',id:versions[0].id})
  l=connect()
  assert.deepEqual(await run(query),{...empty,expires:l.a.expires})
})

test('compare only complete matching ranges, including singleton and disjoint limits',()=>{
  const a='Between 3 and 9 boxes inclusive.',b='Between 9 and 11 boxes inclusive.'
  assert.deepEqual(statedOverlap([a,b]),{unit:'boxes',overlap:{first:9,second:9}})
  assert.equal(statedOverlap([a,b,'Between 10 and 11 boxes inclusive.'])?.overlap,null)
  for(const s of [b+' if available',b+'\n',b.replace('11','7'),b.replace('boxes','kg'),'unavailable'])assert.equal(statedOverlap([a,s]),undefined)
  assert.equal(statedOverlap([a]),undefined)
})

import {permission,config,feasible} from './buffers.ts'
import {formatJob} from '../../src/qwen.ts'
import {text} from '../../src/collaboration.ts'

test('budget study rejects overflow, expired grants, revoked replies and stale replays',()=>{
  assert.equal(feasible(config('smallDeepWide')),false)
  for(const n of [140,400]){
    assert.equal(text('x'.repeat(n),n).length,n)
    assert.throws(()=>text('x'.repeat(n+1),n))
    assert.throws(()=>text('é'.repeat(n),n))
  }
  const format=(a:number,b:number)=>formatJob({measure:true,instructions:'i'.repeat(a),data:'x'.repeat(b)})
  assert(format(1800,3600))
  assert.throws(()=>format(1801,3600))
  assert.throws(()=>format(1800,3601))
  const l=connect()
  answer(l)
  permission(l,true)
  l.a.response!.team=undefined
  assert.throws(()=>permission(l,true))
  l.b.closed='withdrawn'
  assert.throws(()=>permission(l,false))
  const expired=connect()
  answer(expired)
  expired.a.expires=Date.now()
  assert.throws(()=>permission(expired,true))
})
