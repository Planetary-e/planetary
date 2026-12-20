import { ends, fixed, order, original, type Example, type Procedure } from './procedure.ts'

// Each later block contains all four orders. Assign before seeing any
// answers. Only the synthetic evaluator injects a reproducible draw.
export const arms=['original','ends','reverse','candidate'] as const
export type Arm=typeof arms[number]
const reverse=fixed('last','last')
export function schedule(draw=Math.random){
  function shuffle(list:Arm[]){
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(draw()*(i+1))
      ;[list[i],list[j]]=[list[j],list[i]]
    }
    return list
  }
  return [
    ...shuffle(['original','original','original','reverse','reverse','reverse','ends','ends']),
    ...Array.from({length:4},()=>shuffle([...arms])).flat()
  ]
}
export function assigned(arm:Arm,candidate?:Procedure){
  return arm==='candidate'?candidate:arm==='original'?original:arm==='ends'?ends:reverse
}

export type Trial={
  schedule:Arm[],result?:ReturnType<typeof compareObserved>,
  ended?:'interrupted'|'training'|'validation'|'regression'|'limit'
}
// Validate only a complete, preassigned sequence. Every list starts
// unresolved. The first no ends it. All other answers must be observed.
export function compareObserved(sequence:Arm[],rows:Example[],candidate:Procedure){
  const counts=arms.map(arm=>({arm,total:0,settled:0,answers:0,withinTwo:0}))
  let valid=rows.length===16&&sequence.length===16
  for(let i=0;i<16;i+=4)
    if(!arms.every(arm=>sequence.slice(i,i+4).includes(arm)))valid=false
  for(const [i,row] of rows.entries()){
    const arm=sequence[i],count=counts.find(x=>x.arm===arm)
    if(!count){valid=false;continue}
    const pair=order(assigned(arm,candidate)!,row)
    let finished=false,n=0
    for(const j of new Set([...pair,...row.topics.keys()])){
      if(finished){
        if(row.answers[j]!=='unseen')valid=false
        continue
      }
      const answer=row.answers[j]
      if(answer!=='yes'&&answer!=='no')valid=false
      n++
      if(answer==='no')finished=true
    }
    count.total++
    count.answers+=n
    count.withinTwo+=Math.min(n,2)
    if(finished&&n<=2)count.settled++
  }
  const proposed=counts[3]
  const accepted=valid&&proposed.settled===4&&counts.slice(0,3).every(c=>
    c.settled<proposed.settled&&c.withinTwo>=proposed.withinTwo&&c.answers>=proposed.answers)
  return {counts,accepted}
}
