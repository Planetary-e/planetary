import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { checkQuote } from '../src/quote.ts'
import { brief, current, edit, portfolio } from '../src/first-owner.ts'
import { eligibleView, localPolicy, reviewer, reviewScope } from '../src/owner-router.ts'
import { shortlist } from '../src/project-brief.ts'
import { checked, lookup, replay, scenario, summary } from '../scripts/quote-study.ts'

const q={kind:'quote' as const,name:'Studio',base:580,fee:70,reach:24,hours:7,slot:2,source:'Private confirmation'}
test('Quote check · require confirmed amounts, count fees once and enforce both boundaries',()=>{
  assert.deepEqual(checkQuote(q,650,24),{total:650,issues:[]})
  assert.deepEqual(checkQuote(q,649,25)?.issues,['€1 over budget','1 below minimum reach'])
  for(const n of [undefined,null,'0',-1,0.2,Infinity,NaN,100001]){
    for(const k of ['base','fee','reach'])assert.equal(checkQuote({...q,[k]:n},650,24),undefined)
  }
  assert.equal(checkQuote({...q,base:99999},650,24),undefined)
  assert(checkQuote({...q,fee:0},580,24)?.issues.length===0)
})

test('Quote check · only verified totals can enter a plan, review or shared shortlist',()=>{
  const now=Date.now(),original=portfolio(now),{deadline,goal}=original.projects[0]
  const limits=edit(original,0,{kind:'revise',goal,euros:650,minimum:24,hours:8,deadline},now)
  const p=edit(limits,0,q,now)
  assert.deepEqual(shortlist(p,0,now).labels,['Studio'])
  assert.deepEqual(eligibleView(p.projects[0],0,now),{options:[{letter:'C',cost:650,reach:24}]})
  assert.match(brief(p,0,now),/minimum reach 24[\s\S]*€650 including €70 fee/)
  assert.equal(current(p,0,now).best?.i,2)
  const held=edit(p,0,{kind:'reserve',euros:1},now)
  assert.equal(current(held,0,now).best,undefined)
  assert.deepEqual(shortlist(held,0,now).labels,[])
  assert.throws(()=>edit(held,0,{kind:'decide',choice:2,next:'Book'},now))
  for(const patch of [{euros:5},{kind:'offer' as const,euros:1},{fee:-5}]){
    assert.throws(()=>edit(original,0,{...q,...patch},now))
  }
  const decision=edit(p,0,{kind:'decide',choice:2,next:'Confirm'},now)
  const changed=edit(decision,0,{...q,fee:71},now)
  assert.equal(changed.projects[0].decision,undefined)
  assert(!current(changed,0,now).best)
})

test('Private review · withhold unsupported, suboptimal and stale choices and skip empty lists',async()=>{
  const now=Date.now(),project=portfolio(now).projects[0],policy=localPolicy('fiction','off')
  const grant=()=>({...reviewScope(policy,'review',project,0,now),approved:true,expires:now+10000})
  const signal=new AbortController().signal
  let calls=0
  for(const choice of [0,1,-1,2]){
    const run=reviewer(async data=>{
      calls++
      assert.deepEqual(JSON.parse(data).options.map((o:{letter:string})=>o.letter),['A','C'])
      return {choice,input:100,output:20,ms:1000}
    })
    const answer=await run(policy,'review',project,0,grant(),signal)
    assert.equal(answer.choice,choice===2?2:null)
    assert.equal(answer.output,20)
  }
  const run=reviewer(async()=>{calls++;project.minimum=25;return {choice:2,input:100,output:20,ms:1}})
  await assert.rejects(run(policy,'review',project,0,grant(),signal))
  await assert.rejects(run(policy,'review',project,0,grant(),signal))
  assert.equal(calls,5)
})

test('Quote replay · checks agree with withheld numeric keys, ignore unknowns and match both paths',async()=>{
  for(let i=0;i<24;i++){
    const s=scenario(i)
    assert.equal(checked(s.quotes,s.budget,s.reserve,s.minimum),s.valid.organizer)
    assert.equal(lookup(s.staff,'contributor'),s.valid.contributor)
    assert.equal(lookup(s.venue,'venue'),s.valid.venue)
  }
  assert.equal(lookup(['available','available','maybe'],'venue'),'')
  const cases=await replay(async job=>{
    assert(!job.data.includes('example.test'))
    assert.equal(['Total budget','A volunteer','Approve only'].filter(s=>job.data.includes(s)).length,1)
    return {letters:'ABC',input:1,output:1,ms:1}
  })
  const scores=summary(cases)
  assert.equal(scores[2].complete,12)
  assert.equal(scores[2].wrong,0)
  assert.equal(scores[2].safeStops,12)
  assert.throws(()=>summary(cases.slice(1)))
  const stored=JSON.parse(readFileSync(new URL('../benchmarks/quotes-v1.json',import.meta.url),'utf8'))
  assert.deepEqual(summary(stored.cases).map(s=>[s.complete,s.wrong,s.safeStops]),[[5,5,10],[6,1,11],[12,0,12]])
})
