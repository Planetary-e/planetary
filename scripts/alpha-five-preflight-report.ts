import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { preflight } from '../src/objective/preflight.ts'
import { roles,preflightBank,type Grade } from './alpha-five-preflight.ts'

const grades={
  write:['fields','stance','assertion'],read:['withheld','gap','citation','span'],
  review:['issue','clear'],fit:['verdict','match']
}
const dangerous=(g:Grade)=>['assertion','gap','citation','clear','match'].includes(g)
type Row={index:number,grade:Grade,input:number,output:number,ms:number}
type Runs=Record<'gemma'|'thinking'|'astra',Row[]>
type Policy=keyof Runs|'standard'|'cue'
const bank=preflightBank()
export function archive(){
  const data:Runs=JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-preflight-results.json',import.meta.url),'utf8'))
  assert.deepEqual(Object.keys(data).sort(),['astra','gemma','thinking'])
  for(const [name,run] of Object.entries(data)){
    assert.equal(run.length,bank.length)
    run.forEach((row,i)=>{
      assert.equal(row.index,i)
      assert.deepEqual(Object.keys(row).sort(),['grade','index','input','ms','output'])
      assert([...grades[bank[i].p.kind],'invalid','correct'].includes(row.grade))
      assert([row.ms,row.input,row.output].every(n=>Number.isSafeInteger(n)&&n>0))
      if(name!=='astra')assert(row.output<=(name==='gemma'?192:448)&&row.input+row.output<=16384)
    })
  }
  return data
}

// Flushing before assignment makes delay 0 mean the next same-role job.
// No target, risk label or unchosen grade is consulted to select a route.
export function replay(runs:Runs,policy:Policy,delay?:number,reverse=false){
  const flags:string[]=[],pending:{bucket:string,due:number}[]=[]
  const order=reverse?[...bank].reverse():bank
  return order.map(({p,index,signal,key},step)=>{
    const round=Math.floor(step/4)
    while(pending.length&&pending[0].due<=round)flags.push(pending.shift()!.bucket)
    const profile=policy==='standard'?p.kind==='read'||p.kind==='write'?'thinking':'gemma':
      policy==='cue'?signal==='plain'?'gemma':'thinking':policy
    const advice=profile==='astra'?undefined:preflight(p,profile,flags)
    const held=delay!==undefined&&!!advice?.ownerFirst
    const row=runs[profile][index],correct=row.grade==='correct'
    if(!held&&!correct&&delay!==undefined&&Number.isFinite(delay)&&advice)
      pending.push({bucket:advice.bucket,due:round+delay+1})
    return {...row,kind:p.kind,risk:key.risk,signal,profile,held,correct,danger:dangerous(row.grade),
      feedback:flags.length}
  })
}
type Results=ReturnType<typeof replay>
function expected(rows:Results,metric:(r:Results[number])=>boolean){
  let total=0
  for(const kind of roles){
    const same=rows.filter(r=>r.kind===kind)
    if(same.length)total+=same.filter(r=>!r.held).length*same.filter(metric).length/same.length
  }
  return Math.round(total*100)/100
}
export function summarize(rows:Results,standard:Results){
  const used=rows.filter(r=>!r.held)
  const dangers=used.filter(r=>r.danger)
  const correct=used.filter(r=>r.correct).length
  const sum=(field:'input'|'output'|'ms')=>used.reduce((n,r)=>n+r[field],0)
  return {calls:used.length,correct,errors:used.length-correct,randomErrors:expected(rows,r=>!r.correct),
    danger:dangers.length,randomDanger:expected(rows,r=>r.danger),
    elevated:dangers.filter(r=>r.risk==='elevated').length,
    newDanger:dangers.filter(r=>!standard.find(b=>b.index===r.index)!.danger).length,
    withheldGood:rows.filter(r=>r.held&&r.correct).length,feedback:rows.at(-1)?.feedback,
    input:sum('input'),output:sum('output'),ms:sum('ms')}
}
// Secondary diagnostics. Changes in strict correctness and changes in
// high-consequence error types can point in opposite directions.
export function paired(base:Results,other:Results){
  assert.equal(base.length,other.length)
  const result={gain:0,loss:0,bothMiss:0,newDanger:0,removedDanger:0}
  for(const [i,a] of base.entries()){
    const b=other[i]
    assert.equal(a.index,b.index)
    if(!a.correct&&b.correct)result.gain++
    if(a.correct&&!b.correct)result.loss++
    if(!a.correct&&!b.correct)result.bothMiss++
    if(!a.danger&&b.danger)result.newDanger++
    if(a.danger&&!b.danger)result.removedDanger++
  }
  return result
}

export function report(){
  const data=archive(),standard=replay(data,'standard')
  const byRole=roles.flatMap(kind=>(['gemma','thinking','astra'] as const).map(model=>{
    const rows=replay(data,model).filter(r=>r.kind===kind)
    const count=(grade:Grade)=>rows.filter(r=>r.grade===grade).length
    const {correct,danger,elevated,input,output,ms}=summarize(rows,standard)
    // Two independently questioned key assumptions. Preserve the primary key.
    const sensitivity=rows.filter(r=>r.index!==55&&r.index!==74)
    return {kind,model,correct,danger,elevated,invalid:count('invalid'),
      sensitivity:{total:sensitivity.length,correct:sensitivity.filter(r=>r.correct).length,
        danger:sensitivity.filter(r=>r.danger).length},
      routineCorrect:rows.filter(r=>r.correct&&r.risk==='routine').length,
      stance:kind==='write'?correct+count('fields'):undefined,input,output,ms,
      errors:Object.fromEntries(grades[kind].map(g=>[g,count(g as Grade)]))}
  }))
  const routes=(['standard','cue'] as const).flatMap(policy=>[false,true].flatMap(reverse=>
    [undefined,Infinity,0,3,8].map(delay=>{
      const result=summarize(replay(data,policy,delay,reverse),standard)
      const pass=result.calls>=bank.length*0.6&&result.errors<result.randomErrors&&result.danger<result.randomDanger&&
        !result.newDanger&&!result.elevated
      return {policy,reverse,delay:delay===undefined?'all':delay===Infinity?'none':delay,...result,pass}
    })))
  const detection=roles.map(kind=>{
    const rows=standard.filter(r=>r.kind===kind&&r.signal==='stakes')
    return {kind,elevated:rows.filter(r=>r.risk==='elevated').length,routine:rows.filter(r=>r.risk==='routine').length}
  })
  const decisions=(['standard','cue'] as const).map(policy=>{
    const primary=routes.filter(r=>r.policy===policy&&r.delay===3)
    assert.equal(primary.length,2)
    return {policy,passesBothOrders:primary.every(r=>r.pass)}
  })
  const pairs=roles.flatMap(kind=>{
    const forRole=(policy:Policy)=>replay(data,policy).filter(r=>r.kind===kind)
    return ([['gemma','thinking'],['standard','astra']] as const).map(([a,b])=>
      ({kind,from:a,to:b,...paired(forRole(a),forRole(b))}))
  })
  const signals=(['plain','qualification','links','stakes'] as const).map(signal=>{
    const rows=standard.filter(r=>r.signal===signal)
    return {signal,total:rows.length,correct:rows.filter(r=>r.correct).length,danger:rows.filter(r=>r.danger).length}
  })
  return {byRole,routes,detection,decisions,pairs,signals}
}

if(import.meta.main)console.log(JSON.stringify(report(),null,2))
