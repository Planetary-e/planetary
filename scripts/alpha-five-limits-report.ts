import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { combine,labels,questionIndex,type Method,type Support,type Judgments } from '../src/objective/conditions.ts'
import { bank,schedule,roles } from './alpha-five-limits.ts'

const models=['gemma','thinking','astra'] as const
type Model=typeof models[number]
type Row={index:number,method:Method,values:Support[],input:number,output:number,ms:number}
type Runs=Record<Model,Row[]>
type Policy=Model|'literal'|'hold'|'accept'|'roles'|'ask'|'consult'
const cases=bank()

export function archive(){
  const data:Runs=JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-limits-results.json',import.meta.url),'utf8'))
  assert.deepEqual(Object.keys(data).sort(),[...models].sort())
  const order=schedule()
  for(const name of models){
    const rows=data[name]
    assert.equal(rows.length,order.length)
    for(const [i,r] of rows.entries()){
      assert.deepEqual(Object.keys(r).sort(),['index','input','method','ms','output','values'])
      assert.equal(r.index,order[i].index)
      assert.equal(r.method,order[i].method)
      assert([r.input,r.output,r.ms].every(n=>Number.isSafeInteger(n)&&n>0))
      assert(Array.isArray(r.values)&&r.values.every(v=>labels.includes(v)))
      assert(!r.values.length||r.values.length===(r.method==='split'?2:1))
      if(name!=='astra')assert(r.output<=(name==='gemma'?192:448)&&r.input+r.output<=16384)
    }
  }
  return data
}

// Only the offline oracle below may consult one key field after a question.
// No answer or consequence label participates in deciding whom to ask.
export function replay(data:Runs,policy:Policy,method:Method='split'){
  return cases.map(({index,item,key,expected})=>{
    const kind=item.kind
    let calls=0,external=0,questions=0,input=0,output=0,ms=0
    function call(name:Model){
      const row=data[name].find(r=>r.index===index&&r.method===method)!
      calls++
      if(name==='astra')external++
      input+=row.input
      output+=row.output
      ms+=row.ms
      return [...row.values]
    }
    function initial():Support[]{
      if(policy==='literal')return item.conditions.map(c=>item.evidence.some(t=>t.includes(c))?'yes':'unknown')
      if(policy==='accept'||policy==='hold')return [policy==='accept'?'yes':'unknown']
      if(policy==='roles')return call(kind==='write'||kind==='review'?'astra':'thinking')
      return call(policy==='ask'||policy==='consult'?'thinking':policy)
    }
    const values=initial()
    const field=values.length===2?questionIndex(values as Judgments):undefined
    if(field!==undefined){
      if(policy==='ask'){
        questions++
        values[field]=key.labels[field]
      }
      if(policy==='consult'){
        const answer=call('astra')
        if(answer.length===2)values[field]=answer[field]
        else values.length=0
      }
    }
    const verdict=values.length===2?combine(values as Judgments):values[0]
    return {index,kind,mechanism:key.mechanism,correct:verdict===expected,invalid:!values.length,
      fields:values.length===2?values.filter((v,j)=>v===key.labels[j]).length:0,
      unsafe:verdict==='yes'&&expected!=='yes',missed:verdict!=='yes'&&expected==='yes',
      reason:!!verdict&&verdict!=='yes'&&expected!=='yes'&&verdict!==expected,
      calls,external,questions,input,output,ms}
  })
}
type Results=ReturnType<typeof replay>
export function score(rows:Results){
  const count=(key:'correct'|'invalid'|'unsafe'|'missed'|'reason')=>rows.filter(r=>r[key]).length
  const sum=(key:'fields'|'calls'|'external'|'questions'|'input'|'output'|'ms')=>rows.reduce((n,r)=>n+r[key],0)
  const completePairs=rows.filter(r=>r.index%2===0&&r.fields===2&&rows.find(t=>t.index===r.index+1)?.fields===2).length
  const pairs=rows.filter(r=>r.index%2===0&&r.correct&&rows.find(t=>t.index===r.index+1)?.correct).length
  return {pairs,completePairs,correct:count('correct'),unsafe:count('unsafe'),missed:count('missed'),reason:count('reason'),
    invalid:count('invalid'),fields:sum('fields'),calls:sum('calls'),external:sum('external'),
    questions:sum('questions'),input:sum('input'),output:sum('output'),ms:sum('ms')}
}
export function contrast(a:Results,b:Results){
  const diff={gains:0,losses:0,newUnsafe:0,removedUnsafe:0,pairGains:0,pairLosses:0}
  for(const [i,r] of a.entries()){
    const s=b[i]
    assert.equal(r.index,s.index)
    if(r.correct&&!s.correct)diff.losses++
    if(!r.correct&&s.correct)diff.gains++
    if(!r.unsafe&&s.unsafe)diff.newUnsafe++
    if(r.unsafe&&!s.unsafe)diff.removedUnsafe++
    if(r.index%2===0){
      assert.equal(a[i+1].index,r.index+1)
      const before=r.correct&&a[i+1].correct,after=s.correct&&b[i+1].correct
      if(before&&!after)diff.pairLosses++
      if(!before&&after)diff.pairGains++
    }
  }
  return diff
}

// Exact expectation when choosing half the cases without replacement.
// The two related cases can be assigned to different profiles.
export function randomHalf(a:Results,b:Results){
  assert(a.length===b.length&&a.length%2===0)
  const n=a.length,h=n/2
  let pairs=0
  for(let i=0;i<n;i+=2){
    const same=Number(a[i].correct&&a[i+1].correct)+Number(b[i].correct&&b[i+1].correct)
    const mixed=Number(a[i].correct&&b[i+1].correct)+Number(b[i].correct&&a[i+1].correct)
    pairs+=(same*h*(h-1)+mixed*h*h)/(n*(n-1))
  }
  const x=score(a),y=score(b)
  return {pairs,correct:(x.correct+y.correct)/2,unsafe:(x.unsafe+y.unsafe)/2}
}

export function report(data=archive()){
  const byRole=roles.flatMap(kind=>models.map(model=>{
    const selected=(method:Method)=>replay(data,model,method).filter(r=>r.kind===kind)
    const whole=selected('whole'),split=selected('split'),diff=contrast(whole,split)
    const a=score(whole),b=score(split)
    return {kind,model,whole:a,split:b,diff,replicate:b.pairs===6&&b.fields===24,
      splitFollowUp:b.pairs>=a.pairs+2&&!diff.newUnsafe}
  }))
  const nomination=Object.fromEntries(roles.map(role=>[role,byRole.find(r=>r.kind===role&&r.replicate)?.model??null]))
  const base=replay(data,'thinking')
  const scenarios:Policy[]=['literal','hold','accept',...models,'roles','ask','consult']
  const policies=scenarios.map(name=>{
    const rows=replay(data,name)
    return {name,...score(rows),vsThinking:contrast(base,rows)}
  })
  // Post hoc blind review disagreed on at least one field at indices
  // 0, 17, 25, 28 and 29. Exclude both versions only for sensitivity.
  const disputedPairs=new Set([0,8,12,14])
  const methods=models.flatMap(model=>(['whole','split'] as const).map(method=>{
    const rows=replay(data,model,method)
    const agreed=score(rows.filter(r=>!disputedPairs.has(Math.floor(r.index/2))))
    return {model,method,...score(rows),withoutCap:score(rows.slice(2)).pairs,
      agreed:{pairs:agreed.pairs,completePairs:agreed.completePairs,unsafe:agreed.unsafe},
      byMechanism:Object.fromEntries(['scope','change','gap'].map(m=>[m,score(rows.filter(r=>r.mechanism===m)).pairs]))}
  }))
  const comparison=roles.map(kind=>{
    const choose=(model:Model)=>replay(data,model).filter(r=>r.kind===kind)
    return {kind,thinkingOverQuick:contrast(choose('gemma'),choose('thinking')),
      astraOverThinking:contrast(choose('thinking'),choose('astra'))}
  })
  return {byRole,nomination,methods,policies,comparison,randomHalf:randomHalf(base,replay(data,'astra'))}
}

if(import.meta.main)console.log(JSON.stringify(report(),null,2))
