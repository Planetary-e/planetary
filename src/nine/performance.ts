import {requireThat} from '../policy.ts'
import type {Receipt} from './evolver.ts'

// Compute local counts from visible exchanges. No hidden prices, independent
// grades, participant motives, names or objective text enter the receipt.
type Exchange={
  partner:string,bid:{slot:string,amount:number},reply:{action:'accept'|'decline'}|{action:'counter',bid:{slot:string}}
}
export function performanceReceipt(directory:{id:string,role:string}[],cap:number,log:Exchange[],
  outcome:Receipt['outcome'],calls:number):Receipt{
  const roles=new Map(directory.map(p=>[p.id,p.role]))
  const latest=new Map<string,Exchange>()
  const rolesSeen=new Set<string>(),offered=new Set<string>(),suggested=new Set<string>()
  let counters=0,afterAgreement=0,ready=false,requestsBeforeSecondRole=0
  for(const entry of log){
    requireThat(roles.has(entry.partner))
    if(ready)afterAgreement++
    rolesSeen.add(roles.get(entry.partner)!)
    if(rolesSeen.size===1)requestsBeforeSecondRole++
    offered.add(entry.bid.slot)
    if(entry.reply.action==='counter'){
      counters++
      suggested.add(entry.reply.bid.slot)
    }
    latest.set(entry.partner,entry)
    if(entry.reply.action==='accept'&&[...latest.values()].some(t=>t.reply.action==='accept'&&
      roles.get(t.partner)!==roles.get(entry.partner)&&t.bid.slot===entry.bid.slot&&
      t.bid.amount+entry.bid.amount<=cap))ready=true
  }
  return {outcome,requests:log.length,followups:log.length-latest.size,counters,afterAgreement,calls,
    coverage:{requestsBeforeSecondRole,slotsOffered:offered.size,
      untriedCounterSlots:[...suggested].filter(slot=>!offered.has(slot)).length}}
}
