// Offline fixture audit. Never expose the hidden prices to the coordinator.
import {requireThat} from '../src/policy.ts'
import type {Case} from './nine-bargain.ts'

export function difficulty(c:Omit<Case,'practice'>){
  let combinations=0,packages=0,fullAsks=0
  for(const [i,p] of c.peers.entries())for(const other of c.peers.slice(i+1)){
    if(other.role===p.role)continue
    for(const a of p.quotes)for(const b of other.quotes){
      if(a.slot!==b.slot||a.min+b.min>c.cap)continue
      combinations++
      if(a.ask+b.ask<=c.cap)fullAsks++
      // Count all distinct integer fee splits meeting both minima.
      for(let fee=a.min;fee<=c.cap-b.min;fee++)packages+=c.cap-fee-b.min+1
    }
  }
  for(const p of c.peers){
    const unique=new Set(p.quotes.map(q=>JSON.stringify([q.slot,q.term])))
    requireThat(unique.size===p.quotes.length)
  }
  return {id:c.id,combinations,packages,fullAsks}
}

if(import.meta.main){
  const {unfamiliar,harder}=await import('./nine-evolver.ts')
  for(const cases of [unfamiliar(),harder()])console.table(cases.map(difficulty))
}
