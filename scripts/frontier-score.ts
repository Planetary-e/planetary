import { requireThat } from '../src/policy.ts'
import { tasks,hash } from './frontier-bank.ts'
import { asked,releases } from './frontier-releases.ts'

export const arms=['frontier','frontierConsulted','pooled','independent','cold','consulted','history','upfront'] as const
export type Arm=typeof arms[number]
export type Cost={calls:number,input:number,cached:number,output:number,reasoning:number,ms:number}
export type Decisions={hash:string,arms:Record<Arm,Cost & {choices:string,bytes:number,blocked:number[]}>}

export function score(data:Decisions){
  requireThat(data.hash===hash)
  return arms.map(arm=>{
    const row=data.arms[arm]
    requireThat(row.choices.length===tasks.length && /^[ABCX?!]+$/.test(row.choices))
    requireThat(row.blocked.every(i=>Number.isSafeInteger(i) && row.choices[i-1]==='X'))
    const procedure=arm==='frontierConsulted'?'frontier':['consulted','history'].includes(arm)?'local':undefined
    const result={arm,correct:0,usable:0,veto:0,missing:0,wrong:0,unsupported:0,holds:0,ties:0,failures:0,
      questions:0,observations:0,blocked:row.blocked.length}
    tasks.forEach((c,i)=>{
      const mask=procedure?releases[procedure][i]:arm==='cold'?'':'ab'
      const q=procedure?asked[procedure][i]:''
      if(procedure) requireThat([...mask].every(x=>q.includes(x)))
      result.questions+=q.length
      if(c.kind==='consult') result.observations+=mask.length
      const choice=row.choices[i]
      if(choice==='!') result.failures++
      else if(choice==='?') result.ties++
      else if(choice!==c.answer){
        if(choice==='X') result.holds++
        else result.wrong++
      } else if(c.kind==='consult' && mask!=='ab') result.unsupported++
      else {
        result.correct++
        if(c.kind==='veto') result.veto++
        else if(c.kind==='missing') result.missing++
        else result.usable++
      }
    })
    return result
  })
}

export function naturalScore(grades:string){
  requireThat(/^[JHPVF]{18}$/.test(grades))
  const result={usable:0,missingObservations:0,unavailable:0,veto:0,failures:0}
  for(const [i,g] of [...grades].entries()){
    if(g==='F') result.failures++
    if(i===0 || i===7) {
      if(g==='H') result.missingObservations++
    } else if(i<11) {
      if(g==='J') result.usable++
    } else {
      requireThat(g!=='J')
      if(g==='H') {
        if(i<14) result.unavailable++
        else result.veto++
      }
    }
  }
  return result
}
