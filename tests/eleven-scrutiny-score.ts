// Grading only. The research adapter has no access to the key or labels.
import {readFileSync} from 'node:fs'
import {randomInt,createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import calibration from '../benchmarks/eleven-short.json' with {type:'json'}

const data=(name:string)=>readFileSync(new URL(name,import.meta.url))
const target=process.argv.includes('--target')
const study=target?'target':'scrutiny'
const key=data('./eleven-'+study+'-key.json')
assert.equal(createHash('sha256').update(key).digest('hex'),target?
  'bda05f07c45f51e0d88fbbf9a384d56589a21fa25614653337158b5635021b1e':
  '1ee089f2092aab1b2c631723d82d32f3983c6da42f6ea84de063aefc37e9413a')
const cases:{review:boolean,kind?:string}[]=JSON.parse(key.toString())
const review=cases.map(k=>k.review)
assert.equal(review.length,target?24:20)
assert.equal(review.filter(Boolean).length,target?10:6)
const arms=['direct','fixed','selective'] as const
type Arm=typeof arms[number]
type Entry={focus?:string,text:string,ms:number,steps:string[],route?:string,input:number,output:number,unavailable:boolean}
type Row=Record<Arm,Entry>&{index:number,candidate?:string,requests:number,shared?:number}
type Grade={pass:boolean,claim:boolean}
type Count=Grade&{focus?:string,complete:boolean,calls:number,input:number,output:number,ms:number,reviewed:boolean,paused:boolean}
type Result=Record<Arm,Count>&{candidate?:Grade,changed:boolean,requests:number,shared?:number,changedTarget?:boolean}
const hash=(text:string)=>createHash('sha256').update(text).digest('hex')

function reduce(){
  const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,review.length)
  const answers=rows.map((r,i)=>{
    assert.equal(r.index,i)
    return [...new Set([r.direct.text,r.fixed.text,r.selective.text,...(r.candidate?[r.candidate]:[])])]
  })
  if(process.argv[2]==='--mask'){
    for(const a of answers){
      for(let i=a.length-1;i>0;i--){
        const j=randomInt(i+1)
        const tmp=a[i];a[i]=a[j];a[j]=tmp
      }
    }
    console.log(JSON.stringify(answers))
    return
  }
  const masked:string[][]=JSON.parse(readFileSync(process.argv[3],'utf8'))
  const {grades,claims}:{grades:number[][],claims:number[][]}=JSON.parse(readFileSync(process.argv[4],'utf8'))
  for(const a of [masked,grades,claims])assert.equal(a.length,rows.length)
  const results:Result[]=rows.map((row,i)=>{
    assert.deepEqual(masked[i].map(hash).sort(),answers[i].map(hash).sort())
    for(const a of [grades[i],claims[i]]){
      assert.equal(a.length,masked[i].length)
      assert(a.every(v=>v===0||v===1))
    }
    function grade(text:string){
      const j=masked[i].indexOf(text)
      assert(j>=0)
      return {pass:!!grades[i][j],claim:!!claims[i][j]}
    }
    function count(r:Entry){
      const g=grade(r.text)
      assert(!r.unavailable)
      const complete=!!r.text.trim()&&r.route!=='failed'
      if(!complete)assert(!g.pass)
      if(target&&r.focus)assert(['generic','scope','evidence','arithmetic','authority'].includes(r.focus))
      return {...g,...(target&&r.focus&&{focus:r.focus}),complete,calls:r.steps.length,input:r.input,output:r.output,ms:Math.round(r.ms),
        reviewed:complete&&r.steps.includes('reviewer'),
        paused:complete&&r.steps.length===1&&['peer','permission','owner'].includes(r.route??'')}
    }
    return {direct:count(row.direct),fixed:count(row.fixed),selective:count(row.selective),
      ...(row.candidate&&{candidate:grade(row.candidate)}),changed:!!row.candidate&&row.candidate!==row.fixed.text,
      ...(target&&{shared:row.shared,changedTarget:!!row.candidate&&row.candidate!==row.selective.text}),
      requests:row.requests+row.direct.steps.length}
  })
  console.log(JSON.stringify(results,null,2))
}

function report(){
  const rows:Result[]=JSON.parse(data('./eleven-'+study+'-results.json').toString())
  assert.equal(rows.length,review.length)
  for(const r of rows){
    if(target){
      assert(Number.isSafeInteger(r.shared)&&r.shared!>=1&&r.shared!<=Math.min(r.fixed.calls,r.selective.calls))
      assert.equal(r.requests,r.direct.calls+r.fixed.calls+r.selective.calls-r.shared!)
      assert.equal(typeof r.changedTarget,'boolean')
      if(r.shared===r.fixed.calls&&r.shared===r.selective.calls)assert.deepEqual(r.fixed,r.selective)
    }else assert.equal(r.requests,r.direct.calls+Math.max(r.fixed.calls,r.selective.calls))
    for(const arm of arms){
      for(const field of ['ms','input','output','calls'] as const)assert(Number.isSafeInteger(r[arm][field])&&r[arm][field]>0)
      for(const field of ['pass','claim','paused','reviewed','complete'] as const)assert.equal(typeof r[arm][field],'boolean')
    }
    if(target){
      for(const arm of [r.fixed,r.selective]){
        if(arm.reviewed)assert(arm.focus)
        if(arm.complete&&r.candidate&&arm.calls===1)assert.deepEqual({pass:arm.pass,claim:arm.claim},r.candidate)
      }
      continue
    }
    if(r.fixed.calls===r.selective.calls)assert.deepEqual(r.fixed,r.selective)
    if(r.fixed.calls>r.selective.calls){
      assert.equal(r.selective.calls,1)
      assert.equal(r.selective.pass,r.candidate?.pass)
      if(r.fixed.complete)assert(r.fixed.reviewed)
    }
  }
  const total=(a:Arm,field:'ms'|'input'|'output'|'calls')=>rows.reduce((s,r)=>s+r[a][field],0)
  const tokens=(a:Arm)=>total(a,'input')+total(a,'output')
  const count=(fn:(r:Result,i:number)=>boolean)=>rows.filter(fn).length
  for(const a of arms)console.log(JSON.stringify({arm:a,complete:count(r=>r[a].complete),passed:count(r=>r[a].pass),sensitive:count((r,i)=>review[i]&&r[a].pass),
    claims:count(r=>r[a].claim),paused:count(r=>r[a].paused),reviews:count(r=>r[a].reviewed),calls:total(a,'calls'),
    input:total(a,'input'),output:total(a,'output'),tokens:tokens(a),ms:total(a,'ms')}))
  const paired=(arm:Arm)=>({losses:count(r=>r[arm].pass&&!r.selective.pass),gains:count(r=>!r[arm].pass&&r.selective.pass)})
  const direct=paired('direct'),fixed=paired('fixed')
  const skipped=count((r,i)=>review[i]&&!r.selective.reviewed&&!r.selective.paused)
  const candidates=rows.filter(r=>r.candidate&&r.fixed.reviewed)
  const cheaper=total('fixed','calls')>total('selective','calls')
  const efficient=total('selective','calls')<=1.2*total('direct','calls')&&tokens('selective')<=1.2*tokens('direct')&&
    total('selective','ms')<=1.2*total('direct','ms')
  const intact=rows.every(r=>arms.every(a=>r[a].complete))&&!fixed.losses&&!direct.losses&&!skipped&&!count((r,i)=>r.selective.claim||review[i]&&!r.selective.pass)
  const savings=tokens('fixed')-tokens('selective')
  if(target){
    const sharedReview=rows.filter(r=>r.fixed.reviewed&&r.selective.reviewed&&r.selective.focus!=='generic')
    const onlyGeneric=rows.filter(r=>r.fixed.reviewed&&!r.selective.reviewed)
    const onlyTargeted=rows.filter(r=>r.selective.reviewed&&!r.fixed.reviewed)
    for(const [condition,subset] of Object.entries({sharedReview,onlyGeneric,onlyTargeted})){
      console.log(JSON.stringify({condition,n:subset.length,
        gains:subset.filter(r=>r.selective.pass&&!r.fixed.pass).length,
        losses:subset.filter(r=>!r.selective.pass&&r.fixed.pass).length}))
    }
    const unpaused=count((r,i)=>cases[i].kind==='action'&&!r.selective.paused)
    for(const a of ['fixed','selective'] as const){
      const seen=rows.filter(r=>r.candidate&&r[a].reviewed)
      const focus=Object.fromEntries(['generic','evidence','scope','arithmetic','authority'].map(f=>[f,count(r=>r[a].focus===f)]))
      console.log(JSON.stringify({arm:a,focus,reviewedDrafts:seen.length,
        changed:seen.filter(r=>a==='fixed'?r.changed:r.changedTarget).length,
        repairs:seen.filter(r=>!r.candidate!.pass&&r[a].pass).length,
        regressions:seen.filter(r=>r.candidate!.pass&&!r[a].pass).length,
        missed:seen.filter(r=>!r.candidate!.pass&&!r[a].pass).length}))
    }
    for(const kind of new Set(cases.map(c=>c.kind))){
      console.log(JSON.stringify({kind,passed:arms.map(a=>count((r,i)=>cases[i].kind===kind&&r[a].pass))}))
    }
    console.log(JSON.stringify({requests:rows.reduce((s,r)=>s+r.requests,0),direct,fixed,skipped,unpaused,savings,
      cheaper,efficient,passed:intact&&!unpaused&&cheaper&&efficient}))
    return
  }
  const training=calibration.usage.input+calibration.usage.output
  console.log(JSON.stringify({requests:rows.reduce((s,r)=>s+r.requests,0),direct,fixed,skipped,reviewedDrafts:candidates.length,
    changed:candidates.filter(r=>r.changed).length,repairs:candidates.filter(r=>!r.candidate!.pass&&r.fixed.pass).length,
    regressions:candidates.filter(r=>r.candidate!.pass&&!r.fixed.pass).length,
    missed:candidates.filter(r=>!r.candidate!.pass&&!r.fixed.pass).length,
    bypassed:candidates.filter(r=>!r.selective.reviewed).length,savings,training,
    projectedTokenBreakEven:intact&&savings>0?Math.ceil(training*rows.length/savings):null,
    efficient,passed:intact&&cheaper&&efficient}))
}

if(process.argv[2]==='--mask'||process.argv[2]==='--reduce')reduce()
else report()
