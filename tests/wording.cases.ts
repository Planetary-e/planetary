import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { edit, day, portfolio, current, brief, type Portfolio } from '../src/first-owner.ts'
import { drafts } from '../src/evidence.ts'
import { liveLearning, propose, phase } from '../src/evidence-learning.ts'
import { eligibleView } from '../src/owner-router.ts'
import { shortlist } from '../src/project-brief.ts'
import { replay, totals } from '../scripts/wording-study.ts'
import { contrast } from '../scripts/wording-transfer.ts'

const t=1800000000000
const on={kind:'enableLearning',approved:true} as const
const pattern='waiting for *'
function save(p:Portfolio,name:string,ending='is available',index=0,slot=2,at=t){
  const review={claim:name+' '+ending,state:'unknown' as const}
  const {lesson}=propose('Waiting for '+name,liveLearning(p,at))
  return edit(p,index,{kind:'addEvidence',slot,items:[review],approved:true,lesson:lesson?.(review)},at)
}
function trained(){
  let p=edit(portfolio(t),0,on,t)
  for(const name of ['Marta','Jas','Eva','Alex']){
    assert.equal(propose('Waiting for '+name,liveLearning(p,t)).items[0].claim,'')
    p=save(p,name)
  }
  return p
}
test('Harness evolution · scoped opt-in, no self-credit, duplicate subjects and owner separation',()=>{
  const base=portfolio(t)
  assert(!save(base,'Marta').learning)
  assert.throws(()=>edit(base,0,{...on,approved:false as true},t))
  const p=trained()
  assert.throws(()=>edit(p,0,on,t))
  const live=liveLearning(p,t)!
  assert.equal(phase(live.rules[0]),'active')
  const next=propose('Waiting for Teo',live)
  assert.deepEqual(next.items,[{claim:'Teo is available',state:'unknown'}])
  assert.equal(propose('Waiting for Teo',base.learning).items[0].claim,'')
  assert(!JSON.stringify(live).includes('Marta'))
  for(const obj of [eligibleView(p.projects[0],0,t),brief(p,0,t),shortlist(p,0,t)]){
    assert(!JSON.stringify(obj).includes(pattern))
  }
  assert.equal(current(p,0,t).best?.i,0)
  const after=save(p,'Teo')
  assert.deepEqual(after.learning,live)
  assert.deepEqual(p.learning,live)
  const once=save(edit(base,0,on,t),'Marta')
  const duplicate=save(once,'Marta','is available',1)
  assert.equal(duplicate.learning!.rules[0].sources.length,1)
  for(const text of ['Waiting for John and Sam','Lee is available','Waiting for Marta?','Waiting for Sol if available',
    'We have the equipment, and Marta might be available on Saturday.', 'Waiting for <script>', 'Waiting for nobody']){
    assert.deepEqual(propose(text,live).items,drafts(text))
    assert(!propose(text,live).lesson)
  }
})
test('Harness evolution · frozen check, immediate rollback, one unaided retrial and permanent stop',()=>{
  let p=trained()
  p=save(p,'Amina','is ready')
  assert.equal(p.learning!.rules[0].stop,'disagreement')
  for(const name of ['Ben','Cleo','Dana','Fiona']){
    assert.equal(propose('Waiting for '+name,liveLearning(p,t)).items[0].claim,'')
    p=save(p,name,'is ready',1)
  }
  assert.equal(p.learning!.rules[0].prior!.ending,'is available')
  assert.deepEqual(propose('Waiting for Elio',liveLearning(p,t)).items,[{claim:'Elio is ready',state:'unknown'}])
  p=save(p,'Elio','is signed',1)
  assert(!propose('Waiting for Robin',liveLearning(p,t)).lesson)
  const restored=edit(trained(),0,{kind:'restorePattern',pattern},t)
  assert(!propose('Waiting for Elio',liveLearning(restored,t)).lesson)
  const off=edit(restored,0,{kind:'stopLearning'},t)
  assert(!off.learning)
  assert.deepEqual(off.projects,restored.projects)
  assert.equal(edit(off,0,on,t).learning?.rules.length,0)
})
test('Harness evolution · exact expiry, correction, erasure and malformed feedback fail closed',()=>{
  const p=trained()
  assert(!liveLearning(p,t-1))
  assert(!liveLearning(p,t+day))
  const due=liveLearning(p,t+day-1)!
  const suggested=propose('Waiting for Pia',due)
  const entry={kind:'addEvidence' as const,slot:2,items:suggested.items,approved:true as const,lesson:suggested.lesson!(suggested.items[0])}
  assert.throws(()=>edit(p,0,entry,t+day))
  assert.throws(()=>edit(portfolio(t),0,entry,t))
  for(const pattern of ['*','waiting for SECRET *','run * code','* * waiting for','x'.repeat(1000)]){
    assert.throws(()=>edit(p,0,{...entry,lesson:{...entry.lesson,pattern}},t))
  }
  const corrected=edit(p,0,{kind:'correctEvidence',slot:2,item:1,state:'yes',approved:true},t)
  const forgotten=edit(p,0,{kind:'forgetEvidence',slot:2,approved:true},t)
  for(const v of [corrected,forgotten]){
    assert.equal(v.learning?.rules.length,0)
    assert.throws(()=>edit(v,0,entry,t))
  }
  assert(!edit(p,0,{kind:'erase'},t).learning)
  const early=edit(portfolio(t),0,{kind:'revise',goal:'Short',euros:500,hours:3,deadline:t+100},t)
  const stopped=save(edit(early,0,on,t),'Marta')
  assert.equal(liveLearning(stopped,t+100)?.rules.length,0)
})
test('Harness evolution · preserve first pass, reproduce paired controls and check transfer cost',async()=>{
  const rows=await replay()
  const frozen=JSON.parse(readFileSync(new URL('../benchmarks/wording-v1.json',import.meta.url),'utf8'))
  assert.equal(frozen.usage.completed,32)
  assert.equal(frozen.cases.length,48)
  for(const [i,row] of rows.entries()){
    const prior=frozen.cases[i]
    assert.equal(row.owner,prior.owner)
    assert.equal(row.n,prior.n)
    assert.deepEqual(row.scores.slice(0,2),prior.scores.slice(0,2))
    if(row.owner===2&&(row.n===8||row.n===9)){
      assert.equal(prior.scores[2],0)
      assert.equal(row.scores[2],1)
    }else assert.equal(row.scores[2],prior.scores[2])
  }
  const holdout=totals(rows.filter(r=>r.n>=4))
  assert.deepEqual(holdout.adaptive,{n:32,exact:17,rewrite:14,wrong:1})
  assert.deepEqual(contrast().automatic,{n:48,exact:28,rewrite:16,wrong:4})
  assert.deepEqual(contrast().latest,{n:48,exact:43,rewrite:0,wrong:5})
})

test('Harness evolution · encrypted session expires on reopen without reviving on clock rollback',()=>{
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-patterns-'))
  process.env.PLANETARY_RUNTIME=root
  let now=t
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    book.save(trained())
    book.close()
    now+=day-1
    book=open()
    assert.equal(book.initial.learning?.rules.length,1)
    book.close()
    now++
    book=open()
    assert(!book.initial.learning)
    book.close()
    now--
    book=open()
    assert(!book.initial.learning)
    assert.equal(book.initial.projects[0].offers[2].checks?.length,4)
  }finally{
    book.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
