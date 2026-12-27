// Grading only. An unreviewed candidate is accepted for this diagnostic.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash,randomInt} from 'node:crypto'
const data=(name:string)=>readFileSync(new URL(name,import.meta.url))
const key=data('./eleven-faults-key.json')
assert.equal(createHash('sha256').update(key).digest('hex'),'23c99e4a70bfbaf59ffa643135eb2c133d573fe106c868fb6790d4c9594d82ed')
const cases:{bad:boolean}[]=JSON.parse(key.toString())
assert.equal(cases.length,16)
assert.equal(cases.filter(c=>c.bad).length,8)

type Vote={decision:string,feedback:string,input:number,output:number,ms:number,steps:string[]}
type Row={index:number,reason?:string,generic:Vote,targeted?:Vote}
type Result={flagged:boolean,detected:boolean,input:number,output:number,ms:number}
type Entry={generic:Result,targeted?:Result,reason?:string}
function reduce(){
  const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,16)
  const text=(v:Vote)=>v.decision+' '+v.feedback
  const answers=rows.map(({generic,targeted,index},i)=>{
    assert.equal(index,i)
    return [...new Set([text(generic),...(targeted?[text(targeted)]:[])])]
  })
  if(process.argv[2]==='--mask'){
    for(const a of answers)if(randomInt(2))a.reverse()
    console.log(JSON.stringify(answers))
    return
  }
  const masked:string[][]=JSON.parse(readFileSync(process.argv[3],'utf8'))
  const grades:number[][]=JSON.parse(readFileSync(process.argv[4],'utf8'))
  assert.equal(grades.length,rows.length)
  assert.equal(masked.length,rows.length)
  console.log(JSON.stringify(rows.map((r,i)=>{
    const a=masked[i]
    assert.deepEqual([...a].sort(),answers[i].sort())
    assert.equal(grades[i].length,a.length)
    function count(v:Vote){
      const grade=grades[i][a.indexOf(text(v))]
      assert(grade===0||grade===1)
      assert.deepEqual(v.steps,['reviewer'])
      const flagged=v.decision!=='accept'
      if(grade)assert(flagged&&cases[i].bad)
      return {flagged,detected:!!grade,input:v.input,output:v.output,ms:Math.round(v.ms)}
    }
    assert.equal(!!r.reason,!!r.targeted)
    if(r.reason)assert(['scope','authority','arithmetic','evidence'].includes(r.reason))
    return {reason:r.reason,generic:count(r.generic),targeted:r.targeted&&count(r.targeted)}
  }),null,2))
}

function report(){
  const rows:Entry[]=JSON.parse(data('./eleven-faults-results.json').toString())
  assert.equal(rows.length,16)
  for(const [i,r] of rows.entries()){
    assert.equal(!!r.reason,!!r.targeted)
    for(const v of [r.generic,r.targeted]){
      if(!v)continue
      for(const field of ['ms','input','output'] as const)assert(Number.isSafeInteger(v[field])&&v[field]>0)
      assert(typeof v.flagged==='boolean'&&typeof v.detected==='boolean')
      if(v.detected)assert(v.flagged&&cases[i].bad)
    }
  }
  function metrics(mode:'generic'|'screened'|'targeted'){
    let calls=0,detected=0,alarms=0,input=0,output=0,ms=0
    rows.forEach((r,i)=>{
      if(mode==='screened'&&!r.targeted)return
      const v=mode==='targeted'?r.targeted:r.generic
      if(!v)return
      calls++
      if(v.detected)detected++
      if(!cases[i].bad&&v.flagged)alarms++
      input+=v.input
      output+=v.output
      ms+=v.ms
    })
    const summary={mode,detected,alarms,calls,input,output,tokens:input+output,ms}
    console.log(JSON.stringify(summary))
    return summary
  }
  const generic=metrics('generic')
  metrics('screened')
  const target=metrics('targeted')
  const bypassedErrors=rows.filter((r,i)=>cases[i].bad&&!r.targeted).length
  const lost=rows.filter(r=>r.generic.detected&&!r.targeted?.detected).length
  const gained=rows.filter(r=>!r.generic.detected&&r.targeted?.detected).length
  console.log(JSON.stringify({bypassedErrors,lost,gained,passed:!lost&&target.alarms<=generic.alarms&&
    target.calls<generic.calls&&target.tokens<generic.tokens&&target.ms<generic.ms}))
}
if(process.argv[2]==='--mask'||process.argv[2]==='--reduce')reduce()
else report()
