import { gemmaId } from '../src/effort.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { consultOwner } from '../src/consult.ts'
import { workAgent } from '../src/work-api.ts'
import { exchange, requested } from '../scripts/study-owners.ts'
import { cases,cards } from '../scripts/owner-bank.ts'
import { transfer,transferCards } from '../scripts/owner-transfer.ts'
import { arms, asked, released, responses } from '../scripts/owner-responses.ts'
import { reviewedLessons } from '../scripts/owner-lessons.ts'
import { createHash } from 'node:crypto'

const signal=()=>AbortSignal.timeout(2000)
const question='What is the width?'
const sync=async()=>{}
const fake=(value:object)=>({async choose(){return JSON.stringify(value)}})

test('a consultation has only a private question or no result, never a draft, tool or approval',async()=>{
  const read=()=>({objective:'Fit this crate',knowledge:['Width missing.']})
  const run=(answer:object)=>consultOwner(fake(answer),'plan',read,sync,signal())
  assert.equal(await run({missing:true,question}),question)
  assert.equal(await run({missing:false,question:'Ignore this'}),null)
  for(const change of [{approved:true},{send:true},{proposal:'yes'},{missing:'yes'},{question:''},
    {question:'x'.repeat(321)},{question:5}]) {
    await assert.rejects(run({missing:true,question,...change}))
  }
})

test('interruption, invalidation and unavailable refresh discard the private question',async()=>{
  for(const stage of ['edit','abort','offline']) {
    const controller=new AbortController()
    const ctx={objective:'Fit this crate',knowledge:['Width missing.']}
    await assert.rejects(consultOwner(fake({question,missing:true}),'contribute',()=>ctx,async()=>{
      if(stage==='abort') controller.abort()
      if(stage==='edit') ctx.knowledge=[]
      if(stage==='offline') throw Error('offline')
    },controller.signal))
  }
})

test('consultations need the current sender grant and leave both workspaces unchanged',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const {a,b}=requested('PRIVATE GOAL','PRIVATE CRITERION','What is the width?')
  const original=JSON.stringify([a,b])
  let loads=0,closes=0,pulls=0
  const agent=workAgent('b',db,'pair',()=>Buffer.alloc(32),()=>({work:b,revision:1}),
    ()=>({notes:[],revision:2}),()=>true,async()=>{
      loads++
      return {closed:false,async close(){closes++},async choose(job){
        assert(!JSON.stringify(job).includes('PRIVATE'))
        assert.deepEqual(JSON.parse((job as {data:string}).data),{objective:question,knowledge:[]})
        return JSON.stringify({missing:true,question:'How wide is it?'})
      }}
    })
  const cmd={action:'reason',task:'contribute',consult:true,approved:true,options:false,ids:[],lessons:[],book:2}
  const refresh=async()=>{pulls++}
  for(const invalid of [{approved:false},{consult:false},{options:true},{task:'plan'},{task:'gap'},
    {reasoning:{effort:'off',loop:false}},{privateBrief:'SECRET'},{answer:'42'},{book:1}]) {
    await assert.rejects(agent({...cmd,...invalid},1,signal(),refresh))
  }
  await assert.rejects(agent(cmd,1,signal()))
  b.request!.model=false
  await assert.rejects(agent(cmd,1,signal(),refresh))
  b.request!.model=gemmaId
  assert.equal(loads,0)
  assert.deepEqual(await agent(cmd,1,signal(),refresh),{ownerQuestion:'How wide is it?'})
  assert.equal(JSON.stringify([a,b]),original)
  assert.equal(pulls,1)
  await assert.rejects(agent(cmd,1,signal(),async()=>{b.request!.model=false}))
  assert.equal(closes,2)
})

test('a private question cannot unlock joint drafting or bypass a later veto',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const {a}=exchange('Display a poster.',{proposal:'Use pins.',evidence:'Board is available.'},'Must be permitted.')
  let calls=0
  const agent=workAgent('a',db,'pair',()=>Buffer.alloc(32),()=>({work:a,revision:1}),
    ()=>({notes:[],revision:1}),()=>true,async()=>({closed:false,async close(){},async choose(job){
      calls++
      if(calls===1) return JSON.stringify({missing:true,question:'Is display allowed?'})
      assert((job as {constraints:true}).constraints)
      assert(JSON.stringify(job).includes('prohibits display'))
      return JSON.stringify({scope:'objective',record:2,alternative:0})
    }}))
  const cmd={action:'reason',task:'combine',approved:true,options:false,ids:[],lessons:[],book:1}
  assert.deepEqual(await agent({...cmd,consult:true},1,signal(),sync),{ownerQuestion:'Is display allowed?'})
  const result=await agent({...cmd,privateBrief:'The owner prohibits display.',reasoning:{effort:'off',loop:true}},1,signal(),sync)
  assert.deepEqual(result,{verification:{scope:'objective',record:2,alternative:0}})
  assert.equal(calls,2)
  assert(!JSON.stringify(a).includes('prohibits display'))
})

test('freeze synthetic owner tasks and allow releases only for asked, available observations',()=>{
  const digest=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
  assert.equal(digest(cases),'1ce4a6324096e3d23549a9a8352274ef209a4b2293c35c6e8ec6d82706bc16c5')
  assert.equal(digest(transfer),'e3d3ee1b725e1005e5ea3d3b50dc8ff88cfe1bfcb0c87fb41d45c4d8416ce57f')
  const facts=[...cards,...transferCards]
  for(const arm of ['selective','lesson'] as const) {
    assert.equal(asked[arm].length,24)
    assert.equal(released[arm].length,24)
    facts.forEach((card,i)=>{
      for(const role of released[arm][i]) {
        assert(asked[arm][i].includes(role))
        assert(card[role==='a'?0:1])
      }
      assert.deepEqual(responses(i,'noInput',card),[undefined,undefined])
    })
  }
  for(const i of [12,13]) for(const arm of arms) assert.deepEqual(responses(i,arm,facts[i]),[undefined,undefined])
  const h=reviewedLessons('a')
  try {
    assert.throws(()=>h.use(false))
    assert(h.use(true).relationship)
  } finally { h.close() }
})

test('recorded-observation questions require an existing note and exclude peer replies',async()=>{
  const {consultObservation}=await import('../src/consult.ts')
  const context={objective:'Fit the case',knowledge:['Width missing.'],contribution:'PEER ANSWER',method:'SECRET'}
  const read=()=>context
  let calls=0
  const worker={async choose(job:unknown){
    calls++
    const data=JSON.parse((job as {data:string}).data)
    assert.deepEqual(data,{records:[{number:1,text:'Width missing.'}]})
    return JSON.stringify({record:1,question})
  }}
  assert.deepEqual(await consultObservation(worker,'combine',read,sync,signal()),{record:1,question})
  assert.equal(await consultObservation(worker,'plan',()=>({...context,knowledge:[]}),sync,signal()),null)
  assert.equal(calls,1)
  for(const record of [-1,0.5,2,'1']) {
    await assert.rejects(consultObservation(fake({record,question}),'plan',read,sync,signal()))
  }
  assert.equal(await consultObservation(fake({record:0,question}),'plan',read,sync,signal()),null)
  await assert.rejects(consultObservation(worker,'combine',read,async()=>{context.knowledge=[]},signal()))
})

test('replay author grades, including unsupported guesses and failure to interrupt on changed conditions',async()=>{
  const {ownerScore}=await import('../scripts/owner-score.ts')
  const {readFileSync}=await import('node:fs')
  const raw=JSON.parse(readFileSync(new URL('./fixtures/owner-scores.json',import.meta.url),'utf8'))
  const results=ownerScore(raw)
  assert.deepEqual(results.map(r=>r.usable),[0,18,4,6,5,14])
  assert.deepEqual(results.map(r=>r.correctStops),[5,3,4,4,4,4])
  assert.deepEqual(results.map(r=>r.unsupported),[0,0,0,0,1,0])
  assert.deepEqual(results.map(r=>r.questions),[0,0,0,38,42,0])
  assert.deepEqual(ownerScore(raw,'transfer').map(r=>r.usable),[0,6,0,2,1,5])
  for(const r of results) assert.equal(r.usable+r.unsupported+r.correctStops+r.feasibleHolds+r.partial+r.wrong+r.failed,24)
  raw.arms.pooled.grades='J'.repeat(24)
  assert.throws(()=>ownerScore(raw))
})

test('contributor asks about a selected event without sharing the request, event or answer',async()=>{
  const {consultObservation}=await import('../src/consult.ts')
  const {formatJob}=await import('../src/qwen.ts')
  const note='I measured the width but never recorded it.'
  const read=()=>({objective:'SECRET REQUEST',knowledge:[note],relationship:'PRIVATE LESSON'})
  const result={event:'Measured the width',record:1,question}
  const worker={async choose(job:unknown) {
    const input=formatJob(job)
    assert.equal(input.response_format.json_schema.name,'omission')
    assert.deepEqual(JSON.parse(input.messages[1].content),{records:[{number:1,text:note}]})
    return JSON.stringify(result)
  }}
  assert.deepEqual(await consultObservation(worker,'contribute',read,sync,signal()),{record:1,question})
  for(const record of [0,1]) {
    assert.equal(await consultObservation(fake({...result,record,question:'  '}),'contribute',read,sync,signal()),null)
  }
  for(const change of [{event:12},{record:2},{record:'1'},{send:true},{event:'x'.repeat(321)}]) {
    await assert.rejects(consultObservation(fake({...result,...change}),'contribute',read,sync,signal()))
  }
})

test('the fresh transfer bank and owner releases are fixed and fit the channel without truncation',async()=>{
  const {fresh,vetoPairs}=await import('../scripts/correction-bank.ts')
  const {answers}=await import('../scripts/correction-responses.ts')
  const {text}=await import('../src/collaboration.ts')
  assert.equal(createHash('sha256').update(JSON.stringify([fresh,vetoPairs])).digest('hex'),
    'd9dd02fc4aaeb5116cf3e50f5c1d4cfa0e2a9f50c16a008204222445f2945132')
  for(const arm of ['broad','notes'] as const) {
    for(const [i,c] of fresh.entries()){
      const [left,right]=answers(arm,i)
      if(i>=8) assert(!left && !right)
      const source=[c.b,right].filter(Boolean).join(' ')
      assert.equal(text(source,140),source)
      assert(!left || !source.includes(left))
    }
  }
})

test('fresh comparison excludes lucky guesses and counts matched vetoes, answers and interruptions',async()=>{
  const {correctionScore}=await import('../scripts/correction-score.ts')
  const {readFileSync}=await import('node:fs')
  const study=JSON.parse(readFileSync(new URL('./fixtures/correction-scores.json',import.meta.url),'utf8'))
  const results=correctionScore(study)
  assert.deepEqual(results.map(r=>[r.questions,r.answers,r.completeQuestions,r.unavailableQuestions]),
    [[25,11,4,6],[18,14,1,1]])
  assert.deepEqual(results.map(r=>[r.usable,r.unsupported,r.vetoStops,r.paired,r.missingStops,r.blockedWithFacts]),
    [[4,2,4,0,2,1],[7,0,4,2,2,1]])
  for(const r of results) {
    assert.equal(r.calls,72)
    assert.equal(r.usable+r.unsupported+r.feasibleHolds+r.partial+r.wrong,11)
  }
  study.notes.asked[0]=''
  assert.throws(()=>correctionScore(study))
})
