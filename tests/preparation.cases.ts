import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { current, edit, day, brief, portfolio, type Portfolio } from '../src/first-owner.ts'
import { firstStore } from '../src/first-store.ts'
import { availableTargets, copySources, readyPreparation, type Target } from '../src/preparation.ts'
import { shortlist } from '../src/project-brief.ts'
import { eligibleView } from '../src/owner-router.ts'
import { preparationStudy } from '../scripts/preparation-study.ts'
import { burdenStudy } from '../scripts/burden-study.ts'

const t=1820000000000
const grant={kind:'learnPreparation',approved:true} as const
const claims=['Clearance is approved','Backup is ready']
const targets:Target[]=[{slot:0,name:'Library lab',answers:['yes','yes']},
  {slot:2,name:'Studio annex',answers:['unknown','yes']}]
const apply={kind:'prepareEvidence',approved:true,claims,targets} as const
function add(p:Portfolio,slot:number,labels:string[],index=2,standalone=true){
  return edit(p,index,{kind:'addEvidence',slot,items:labels.map(claim=>({claim,state:'no'})),approved:true},t,standalone)
}
function learned(){
  let p=edit(portfolio(t),0,grant,t)
  for(const slot of [0,1,2])p=add(p,slot,[...claims,'Unique '+slot])
  return p
}
test('Joint preparation · new independent sources, held-out agreement and source withdrawal',()=>{
  const base=portfolio(t)
  assert.throws(()=>edit(base,0,grant,t,false))
  assert.throws(()=>edit(base,0,{...grant,approved:false as true},t))
  const prior=edit(add(base,0,claims),0,grant,t)
  assert.equal(prior.preparation!.sources.length,0)
  assert.equal(add(prior,1,claims,2,false).preparation!.sources.length,0)
  const pair=add(add(edit(base,0,grant,t),0,claims),1,claims)
  assert(!readyPreparation(pair,t))
  assert.throws(()=>edit(pair,0,apply,t))
  assert.equal(add(pair,2,['Other','Word']).preparation!.stopped,'different')
  const p=learned()
  assert.deepEqual(readyPreparation(p,t),claims)
  assert(!JSON.stringify(p.preparation).includes('Clearance'))
  assert(!readyPreparation(p,t-1))
  assert(!readyPreparation(p,t+day))
  assert.throws(()=>edit(p,0,apply,t,false))
  assert.throws(()=>edit(p,0,{kind:'forgetPreparation'},t,false))
  assert(!readyPreparation(edit(p,0,{kind:'declinePreparation'},t),t))
  assert(!readyPreparation(add(p,0,['Other','Word'],0),t))
  assert(!edit(p,2,{kind:'forgetEvidence',slot:0,approved:true},t).preparation)
  assert(!edit(p,2,{kind:'correctEvidence',slot:0,item:0,state:'yes',approved:true},t).preparation)
  assert(!edit(p,2,{kind:'quote',slot:0,name:'Other',base:60,fee:10,hours:2,reach:50,source:'Test'},t).preparation)
  assert(!edit(p,0,{kind:'erase'},t).preparation)
})
test('Joint preparation · atomic review, fresh facts, private projection and material shortlist change',()=>{
  const p=learned()
  for(const override of [{approved:false},{claims:['Forged',claims[1]]},{targets:[]},
    {targets:[targets[0],targets[0]]},{targets:[targets[0],{...targets[1],name:'Other'}]},
    {targets:[targets[0],{...targets[1],answers:['yes']}]},{extra:'Missing answer'},
    {targets:[targets[0],{...targets[1],answers:['yes','invalid']}]}]){
    assert.throws(()=>edit(p,0,{...apply,...override} as typeof apply,t))
    assert(!p.projects[0].offers[0].checks)
  }
  const decision=edit(p,0,{kind:'decide',choice:2,next:'Private'},t)
  const prepared=edit(decision,0,apply,t)
  assert(!prepared.projects[0].decision)
  assert.deepEqual(shortlist(prepared,0,t).slots,[0])
  assert.equal(prepared.preparation!.sources.length,3)
  assert.equal(prepared.preparation!.uses,1)
  assert.throws(()=>edit(prepared,0,apply,t))
  assert(!availableTargets(current(prepared,0,t)).some(o=>o.i===0))
  const completed=edit(prepared,0,{kind:'answerEvidence',slot:2,item:0,state:'yes',
    question:current(prepared,0,t).ask!.evidence.question!,approved:true},t)
  assert.deepEqual(shortlist(completed,0,t).slots,[0,2])
  for(const output of [brief(completed,0,t),shortlist(completed,0,t),eligibleView(completed.projects[0],0,t)])
    assert(!JSON.stringify(output).includes('Clearance'))
  const forgotten=edit(completed,0,{kind:'forgetPreparation'},t)
  assert(!forgotten.preparation)
  assert.deepEqual(shortlist(forgotten,0,t).slots,[0,2])
  const blocked=edit(p,0,{...apply,extra:'New permission',targets:targets.map(a=>({...a,answers:['yes','yes','no']}))},t)
  assert.deepEqual(shortlist(blocked,0,t).slots,[])
  assert.deepEqual(readyPreparation(blocked,t),claims)
})
test('Joint preparation · one-time copying has no training grant and cannot bypass a hold',()=>{
  const p=add(portfolio(t),0,claims)
  const cmd={...apply,kind:'copyEvidence',source:{index:2,slot:0}} as const
  assert(!copySources(p,t+day).length)
  assert.throws(()=>edit(p,0,cmd,t+day))
  assert.throws(()=>edit(p,0,cmd,t,false))
  const copy=edit(p,0,cmd,t)
  assert(!copy.preparation)
  assert.deepEqual(shortlist(copy,0,t).slots,[0])
  const held=edit(copy,0,{kind:'forgetEvidence',slot:0,approved:true},t)
  assert.throws(()=>edit(held,0,{...cmd,targets:[targets[0]]},t))
  assert(!shortlist(held,0,t).slots.length)
})
test('Joint preparation · expiry, restart, four-use limit and clearing saved outcomes',()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-prep-'))
  const prev=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let now=t
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    book.save(learned())
    book.close()
    book=open()
    assert.deepEqual(readyPreparation(book.initial,t),claims)
    book.keep({index:0,slot:0,saved:t,expires:t+day})
    let p=edit(book.initial,0,{...apply,targets:[targets[0]]},t)
    book.save(p,'prepareEvidence',0)
    assert.deepEqual(book.outcomes(),[])
    for(const [index,slot] of [[0,2],[3,0],[3,1]]){
      const name=p.projects[index].offers[slot].name
      p=edit(p,index,{...apply,targets:[{name,slot,answers:['yes','yes']}]},t)
    }
    assert.equal(p.preparation!.stopped,'limit')
    assert(!readyPreparation(p,t))
    now=t+day
    book.outcomes()
    book.close()
    now=t
    book=open()
    assert(!book.initial.preparation)
  }finally{
    book.close()
    if(prev===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prev
    rmSync(root,{recursive:true,force:true})
  }
})
test('Joint preparation · ordinary entry, one-time reuse, adaptation and unsafe omissions',()=>{
  const result=preparationStudy()
  assert.deepEqual(result,JSON.parse(readFileSync(new URL('../benchmarks/preparation-v1.json',import.meta.url),'utf8')))
  assert.equal(result[2].adapt.qualified,0)
  assert.equal(result[3].learn.unsafeIfUnchecked,8)
})
test('Joint preparation · negative reductions in randomized exposure remain reproducible',()=>{
  const result=burdenStudy()
  assert.deepEqual(result,JSON.parse(readFileSync(new URL('../benchmarks/burden-v1.json',import.meta.url),'utf8')))
  assert.equal(result.baseline.v7.answers,17922)
  assert.equal(result.fresh.limited.qualified,0)
})
