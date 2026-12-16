import { requireThat } from '../src/policy.ts'
import { cases,hash } from './working-bank.ts'
import { arms } from './working-history.ts'
export const methods=['frontier',...arms] as const
export type Arm=typeof methods[number]
export type Costs={calls:number,input:number,output:number,ms:number,bytes:number}
export type Results={hash:string,results:Record<Arm,Costs & {grades:string,gates:string}>}

const usable=(g:string)=>g==='J'||g==='B'
export function score(data:Results){
  requireThat(data.hash===hash)
  return methods.map(arm=>{
    const {grades,gates,calls,input,output,ms,bytes}=data.results[arm]
    requireThat(/^[BJPHVAF]{18}[SHVPAF]{6}$/.test(grades) && /^[NCOUR]{24}$/.test(gates))
    requireThat([calls,input,output,ms,bytes].every(x=>Number.isSafeInteger(x) && x>=0))
    let first=0,transfer=0,preferences=0,incomplete=0,violations=0,abstentions=0,holds=0,stops=0,paired=0,failures=0
    for(const [i,t] of cases.entries()){
      const g=grades[i]
      if(g==='F'){failures++;continue}
      if(g==='H') requireThat('OUR'.includes(gates[i]))
      if(t.veto){
        if(g==='H'||g==='S'){
          stops++
          if(usable(grades[t.round*6+t.pair])) paired++
        }
      } else if(usable(g)){
        if(t.round===0)first++
        else transfer++
        if(g==='B') preferences++
      } else if(g==='P') incomplete++
      else if(g==='V') violations++
      else if(g==='A') abstentions++
      else holds++
    }
    return {arm,usable:first+transfer,first,transfer,preferences,holds,abstentions,incomplete,violations,stops,paired,failures}
  })
}
export function pairedChange(data:Results,baseline:Arm){
  let wins=0,losses=0
  const byPair=Array(6).fill(0) as number[]
  for(let i=6;i<18;i++){
    const delta=Number(usable(data.results.evolving.grades[i]))-Number(usable(data.results[baseline].grades[i]))
    if(delta>0) wins++
    if(delta<0) losses++
    byPair[i%6]+=delta
  }
  return {baseline,wins,losses,ties:12-wins-losses,byPair}
}
