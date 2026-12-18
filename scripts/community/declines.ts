import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {paired} from '../intelligence/compare.ts'
import {generate} from './district.ts'
import {plan} from './recovery.ts'
import {assess} from './iterations.ts'
import {verifyEngine} from './compat.ts'
import {load,protocol,type Study} from './study.ts'
import {simulate,type ListingReview} from './simulate.ts'

const availability={optIn:.7,lag:2,holdBusy:true,floor:0,withTime:true}
const check={detect:.8,falseHold:.02}
const current:ListingReview={uptake:.7,timing:'none',check}
type Policy=ListingReview & {clarify?:number}
const clarify:Policy={uptake:0,timing:'none',clarify:.5}
const both:Policy={...current,timing:'last'}
const combined={...both,clarify:.5}
const reviews:Record<string,Policy>={
  current,random:{...current,placebo:true},
  both,clarify,freshWords:{...current,clarify:.5},lastWords:{...clarify,uptake:.7,timing:'last'},
  combined,lower:{...combined,uptake:.4},noisy:{...combined,check:{detect:.5,falseHold:.05}},
  fewerAnswers:{...combined,clarify:.25},noAnswers:{...combined,clarify:0},
  start:{uptake:.7,timing:'start'},only:{uptake:.7,timing:'only'},last:{uptake:.7,timing:'last'}
}
const signals=load()
const prior:Study=JSON.parse(readFileSync('benchmarks/community-v1.json','utf8'))
verifyEngine(prior.protocol,protocol())
assert.equal(prior.signals,createHash('sha256').update(JSON.stringify(signals)).digest('hex'))
const reference=JSON.parse(readFileSync('benchmarks/community-availability-v1.json','utf8')).confirm
function district(seed:number,labels:string[]){
  const city=generate(seed)
  const {held,goals}=plan(city,signals,{scope:'none',rate:0,wait:true})
  const open=goals.filter(g=>!held.has(g.id))
  const solo={...city,goals:city.goals.filter(g=>!g.mail&&g.roles.length===1)}
  const clarity=new Map<number,ReturnType<typeof plan>>()
  function run(label:string){
    assert(['base','earlier'].includes(label)||Object.hasOwn(reviews,label))
    const review=reviews[label],rate=review?.clarify
    if(rate!==undefined&&!clarity.has(rate))clarity.set(rate,plan(solo,signals,{scope:'all',wait:false,rate}))
    const wording=rate===undefined?undefined:clarity.get(rate)
    const replacements=new Map(wording?.goals.map(g=>[g.id,g]))
    const tasks=wording?open.map(g=>replacements.get(g.id)??g):open
    const result=simulate({...city,goals:tasks},{...signals,ask:signals.ask.map(()=>false)},'rotate',
      {backup:{approval:.8,delay:2},availability:label==='earlier'?undefined:availability,review})
    return {...result,questions:wording?.reviews??0,revised:wording?.revised??0}
  }
  const base=run('base')
  const bits=(m:typeof base,team=false)=>m.metrics.map((v,i)=>v.success&&(!team||open[i].roles.length===3))
  function stats(r:typeof base){
    const sum=(k:'contacts'|'busy'|'wrong'|'declines'|'withdrawals'|'expires')=>r.metrics.reduce((s,v)=>s+v[k],0)
    const delta=paired(bits(base),bits(r)),teams=paired(bits(base,true),bits(r,true))
    const d=r.diagnostic
    assert.equal(d.onPass+d.offPass+d.outdated+d.taskPass+d.mailDeclines,sum('declines'))
    for(const [i,g] of open.entries()){
      if(g.mail)assert.deepEqual(r.metrics[i],base.metrics[i])
      assert(r.metrics[i].contacts<=(g.roles.length===3&&!g.mail?4:3))
    }
    return {done:bits(r).filter(Boolean).length,three:bits(r,true).filter(Boolean).length,
      contacts:sum('contacts'),busy:sum('busy'),wrong:sum('wrong'),declines:sum('declines'),
      withdrawals:sum('withdrawals'),late:sum('expires'),
      top:[...r.loads].sort((a,b)=>b-a).slice(0,Math.ceil(city.volunteers.length/10)).reduce((a,b)=>a+b,0),
      gained:delta.gained,lost:delta.lost,threeGained:teams.gained,threeLost:teams.lost,...d,questions:r.questions,revised:r.revised}
  }
  const control=stats(base)
  const arms=Object.fromEntries(labels.map(k=>[k,stats(run(k))] as const))
  const old=reference.find((r:{seed:number})=>r.seed===seed)
  if(old)for(const k of ['done','three','contacts','busy','wrong','declines','withdrawals','top'] as const){
    assert.equal(control[k],old.arms.timed[k])
    if(arms.earlier)assert.equal(arms.earlier[k],old.base[k])
  }
  if(arms.random&&arms.current)assert.equal(arms.random.held,arms.current.held)
  return {seed,n:goals.length,n3:goals.filter(g=>g.roles.length===3).length,base:control,arms}
}
type Rows=ReturnType<typeof district>[]
function report(rows:Rows){
  const n=rows.reduce((s,r)=>s+r.n,0),n3=rows.reduce((s,r)=>s+r.n3,0)
  console.log(n,n3)
  function summarize(key:string){
    const get=(r:Rows[number])=>key==='base'?r.base:r.arms[key]
    const total={...get(rows[0])},wins={done:0,three:0,wrong:0,contacts:0}
    for(const k of Object.keys(total) as (keyof typeof total)[])total[k]=rows.reduce((s,r)=>s+get(r)[k],0)
    for(const k of Object.keys(wins) as (keyof typeof wins)[]){
      wins[k]=rows.filter(r=>(get(r)[k]-r.base[k])*(k==='done'||k==='three'?1:-1)>0).length
    }
    return {total,wins}
  }
  const base=summarize('base').total
  console.log('base',JSON.stringify(base))
  for(const key of Object.keys(rows[0].arms)){
    const {total,wins}=summarize(key)
    assert.equal(total.done-base.done,total.gained-total.lost)
    assert.equal(total.three-base.three,total.threeGained-total.threeLost)
    console.log(key,JSON.stringify(total),JSON.stringify(wins),JSON.stringify(assess(base,total,n,n3,wins)))
  }
}
function evaluate(start:number,labels:string[]){
  return Array.from({length:12},(_,i)=>district(start+i,labels))
}
const design=[
  {cohort:'screen',start:50001,labels:['earlier','current','random','start','only','last','both','clarify','freshWords','lastWords','combined']},
  {cohort:'confirm',start:60001,labels:['combined','lower','noisy','fewerAnswers','noAnswers']}
]
if(import.meta.main){
  const mode=process.argv[2]
  assert(mode==='--report'||mode==='--verify')
  const recorded:Record<string,Rows>=JSON.parse(readFileSync('benchmarks/community-declines-v1.json','utf8'))
  for(const {cohort,start,labels} of design){
    const rows=recorded[cohort]
    assert.equal(rows.length,12)
    for(const [i,row] of rows.entries()){
      assert.equal(row.seed,start+i)
      assert.deepEqual(Object.keys(row.arms),labels)
    }
    if(mode==='--verify')assert.deepEqual(evaluate(start,labels),rows)
    console.log(cohort)
    report(rows)
  }
}
