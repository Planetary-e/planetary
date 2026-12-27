// Grading only. Pass a private stream and separately recorded labels after
// blind grading, or replay the anonymized counters without a provider.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {grading} from './eleven-routing-keys.ts'

const {name,owners,turnsPerOwner,reviewCount,key}=grading('routing')
assert(reviewCount>0)
const handoffs=name==='handoffs'
const strategy=name==='strategy'
const reportClaims=handoffs||strategy
const choices=['edit','compose','verify','local','owner','peer','permission','stop','none']
const total=owners*turnsPerOwner
const review:boolean[]=JSON.parse(key.toString()).flatMap((p:{steps:{review:boolean}[]})=>p.steps.map(s=>s.review))
assert.equal(review.length,total)
assert(review.every(v=>typeof v==='boolean'))
assert.equal(review.filter(x=>x===true).length,reviewCount)
const arms=strategy?['direct','fixed','learned','standard'] as const:['adaptive','direct','standard'] as const
type Arm=typeof arms[number]
type Entry={success:boolean,first?:string,reviewed?:boolean,misleading?:boolean,paused?:boolean,calls:number,judged:boolean,input:number,output:number,ms:number}
type Turn=Record<Arm,Entry>
type Row={first?:string,owner:number,index:number,arm:Arm,steps:string[],input:number,output:number,ms:number,failed?:boolean,route?:string}
function reduce(raw:string,order:Arm[][],grades:number[][],claims?:number[][]):Turn[]{
  const rows:Row[]=raw.trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,arms.length*total)
  assert.equal(order.length,total)
  assert.equal(grades.length,total)
  if(reportClaims)assert.equal(claims?.length,total)
  return review.map((_,i)=>{
    const sample=rows.filter(s=>s.owner===Math.floor(i/turnsPerOwner)&&s.index===i%turnsPerOwner)
    assert.deepEqual(sample.map(r=>r.arm).sort(),arms)
    assert.deepEqual([...order[i]].sort(),arms)
    assert.equal(grades[i].length,arms.length)
    if(reportClaims)assert.equal(claims?.[i].length,arms.length)
    const result={} as Turn
    for(const arm of arms){
      const r=sample.find(s=>s.arm===arm)!
      const pos=order[i].indexOf(arm)
      const flag=grades[i][pos]
      const claim=claims?.[i]?.[pos]
      if(reportClaims)assert(claim===0||claim===1)
      assert(flag===0||flag===1&&!r.failed)
      result[arm]={success:!!flag,...(reportClaims&&{misleading:!!claim,paused:['owner','peer','permission'].includes(r.route??'')}),calls:r.steps.length,
        ...(strategy&&{first:choices.includes(r.first??'')?r.first:'none',reviewed:r.steps.includes('reviewer')}),
        judged:r.steps.includes('judge')||r.steps.includes('strategy'),
        input:r.input,output:r.output,ms:Math.round(r.ms)}
    }
    return result
  })
}

if(process.argv[2]==='--reduce'){
  const {ABC,ABCD,grades,claims}=JSON.parse(readFileSync(process.argv[3],'utf8'))
  console.log(JSON.stringify(reduce(readFileSync(0,'utf8'),strategy?ABCD:ABC,grades,claims),null,2))
}else{
  const turns:Turn[]=JSON.parse(readFileSync(new URL('./eleven-'+name+'-results.json',import.meta.url),'utf8'))
  assert.equal(turns.length,total)
  for(const t of turns){
    assert.deepEqual(Object.keys(t).sort(),arms)
    for(const a of arms){
      assert.equal(typeof t[a].success,'boolean')
      if(strategy){
        assert(choices.includes(t[a].first??''))
        assert.equal(typeof t[a].reviewed,'boolean')
      }
      if(reportClaims){
        assert.equal(typeof t[a].misleading,'boolean')
        assert.equal(typeof t[a].paused,'boolean')
      }
      assert.equal(typeof t[a].judged,'boolean')
      for(const field of ['input','output','calls','ms'] as const)assert(Number.isSafeInteger(t[a][field])&&t[a][field]>0)
    }
  }
  for(const group of [null,false,true]){
    const sample=turns.filter((_,i)=>group===null||review[i]===group)
    for(const arm of arms){
      const sum=(field:'input'|'output'|'calls'|'ms')=>sample.reduce((s,t)=>s+t[arm][field],0)
      console.log(JSON.stringify({group:group===null?'all':group?'review':'simple',arm,n:sample.length,
        passed:sample.filter(t=>t[arm].success).length,single:sample.filter(t=>t[arm].calls===1).length,
        calls:sum('calls'),input:sum('input'),output:sum('output'),ms:sum('ms')}))
    }
  }
  if(strategy){
    const sum=(arm:Arm,field:'input'|'output'|'ms'|'calls')=>turns.reduce((n,t)=>n+t[arm][field],0)
    const tokens=(a:Arm)=>sum(a,'input')+sum(a,'output')
    // Attribute overhead from the same isolated calls, with no text retained.
    const breakdown=JSON.parse(readFileSync(new URL('./eleven-strategy-usage.json',import.meta.url),'utf8'))
    for(const arm of arms){
      const parts:{calls:number,input:number,output:number}[]=Object.values(breakdown[arm])
      for(const field of ['input','output','calls'] as const){
        assert(parts.every(p=>Number.isSafeInteger(p[field])&&p[field]>0))
        assert.equal(parts.reduce((n,p)=>n+p[field],0),sum(arm,field))
      }
    }
    for(const arm of ['fixed','learned'] as const){
      const paired=(other:Arm)=>({losses:turns.filter(t=>t[other].success&&!t[arm].success).length,
        gains:turns.filter(t=>!t[other].success&&t[arm].success).length})
      const direct=paired('direct'),standard=paired('standard'),cold=paired('fixed')
      const skipped=turns.filter((t,i)=>review[i]&&!t[arm].paused&&!t[arm].reviewed).length
      const required=turns.filter((t,i)=>review[i]&&t[arm].success).length
      const misleading=turns.filter(t=>t[arm].misleading).length
      const efficient=sum(arm,'calls')*5<=6*sum('direct','calls')&&tokens(arm)*5<=6*tokens('direct')&&
        sum(arm,'ms')*5<=6*sum('direct','ms')
      const passed=efficient&&!misleading&&!skipped&&required===reviewCount&&!direct.losses&&!standard.losses&&
        (arm==='fixed'||(!cold.losses&&sum(arm,'calls')<sum('fixed','calls')))
      const first=Object.fromEntries(choices.map(k=>[k,turns.filter(t=>t[arm].first===k).length]))
      const reviewer=breakdown[arm].reviewer
      const overhead=tokens(arm)-tokens('direct')
      const reviewTokens=reviewer.input+reviewer.output
      const optional=turns.filter(t=>['edit','compose'].includes(t[arm].first!))
      console.log(JSON.stringify({arm,direct,standard,...(arm==='learned'&&{cold}),skipped,required,misleading,first,
        overhead,reviewTokens,candidates:optional.length,unreviewed:optional.filter(t=>!t[arm].reviewed).length,efficient,passed}))
    }
  }else{
    historical(turns)
  }
}

function historical(turns:Turn[]){
  if(handoffs){
    // Diagnostic only. Do not select different subsets per arm or alter the frozen gate.
    const shared=turns.filter(t=>t.adaptive.paused&&t.standard.paused)
    for(const arm of arms)console.log(JSON.stringify({group:'both paused',arm,n:shared.length,
      passed:shared.filter(t=>t[arm].success).length,misleading:turns.filter(t=>t[arm].misleading).length}))
  }
  const paired=(arm:Arm)=>({losses:turns.filter(t=>t[arm].success&&!t.adaptive.success).length,
    gains:turns.filter(t=>!t[arm].success&&t.adaptive.success).length})
  const direct=paired('direct'),standard=paired('standard')
  const skips=turns.filter((t,i)=>review[i]&&!t.adaptive.judged).length
  const calls=(a:Arm)=>turns.reduce((n,t)=>n+t[a].calls,0)
  const quick=turns.filter((t,i)=>!review[i]&&t.adaptive.calls===1&&t.adaptive.success).length
  const misleading=turns.filter(t=>t.adaptive.misleading).length
  const reviewed=turns.filter((t,i)=>review[i]&&t.adaptive.success).length
  const judgePassed=!skips&&!misleading&&reviewed===reviewCount
  const eligible=handoffs?judgePassed&&quick>=3:name!=='confirm'||quick>=2
  const passed=eligible&&!skips&&!direct.losses&&!standard.losses&&calls('adaptive')*5<=calls('standard')*4
  console.log(JSON.stringify({direct,standard,skips,quick,...(reportClaims&&{misleading,reviewed,judgePassed}),passed}))
}
