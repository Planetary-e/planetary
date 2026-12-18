import {corpus,fact} from './cases.ts'
import {grant,run,search,type Arm,type Vector} from './retrieval.ts'
import {score} from './score.ts'

// Nested distractor sets with similar vocabulary about other people.
// All are fictitious observations authorized for the same private use.
export function distractors(){
  const topics=['cello hire','orchard lease','mentoring seminar','club de lectura','proof printing','choir trip',
    'catering','film festival','weather observations','commuter trains','climbing class','bike repair',
    'local market','tree planting','board game','indoor soccer']
  const actions=['reserved a van for','requested a guide to','booked a place at','paid a deposit for',
    'fixed a calendar error for','prepared pictures for','asked about the closing time for','changed the location for']
  const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','a holiday']
  return Array.from({length:928},(_,i)=>fact('noise-'+i,
    'Volunteer '+(i%31+1)+' '+actions[Math.floor(i/16)%8]+' '+topics[i%16]+' on '+days[Math.floor(i/128)]+'.'))
}
export function loadTest(vector?:Vector){
  const {facts,probes}=corpus(),extra=distractors()
  const arms:Arm[]=vector?['lexical','semantic','fusion','graph']:['lexical']
  return [100,1000].flatMap(n=>arms.map(arm=>{
    const db=[...facts,...extra.slice(0,n-facts.length)]
    const adapter=search(arm,vector),times:number[]=[]
    const matches=probes.map(p=>{
      const start=performance.now()
      const answer=run(adapter,db,p.q,grant(p.q))
      times.push(performance.now()-start)
      return score(p,answer,db).ok
    })
    times.sort((a,b)=>a-b)
    return {records:n,arm,hits:matches.filter(Boolean).length,total:matches.length,
      p50ms:+times[32].toFixed(3),p95ms:+times[62].toFixed(3)}
  }))
}
