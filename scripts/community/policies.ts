import {outsideLead} from './search-margin.ts'
import type {Choose,Visible} from './simulate.ts'

function top(pool:Visible[],rank:(v:Visible)=>number){
  let best=-Infinity,id:number|undefined
  for(const entry of pool){
    if(entry.tried)continue
    const score=rank(entry)
    if(score>best){best=score;id=entry.id}
  }
  return id
}
const original=(v:Visible)=>v.score*5120-v.blocks+v.tie
function close(pool:Visible[]){
  const best=Math.max(...pool.map(v=>v.score))
  return pool.filter(v=>!outsideLead(v.score,best))
}
export const policies:Record<string,{choose?:Choose,pause?:boolean}>={
  wait:{},
  feasible:{choose:(pool,minutes)=>top(close(pool).filter(v=>minutes>8+2*v.blocks),
    minutes>30?v=>v.score*5120+v.tie:original)},
  spread:{choose:(pool,minutes)=>top(pool,minutes>30?v=>v.score*5120+v.tie:original)},
  margin:{choose:pool=>top(close(pool),original)},
}
