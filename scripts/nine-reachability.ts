import {requireThat} from '../src/policy.ts'
// Retrospective scoring only. Uses hidden fictional quote minima, so this
// module must never be imported by an agent, designer or negotiation runner.
import type {Case,Turn} from './nine-bargain.ts'

export function opportunities(c:Omit<Case,'practice'>,log:Turn[],perPerson=3){
  return Array.from({length:log.length+1},(_,index)=>{
    const alternatives=c.peers.flatMap(p=>{
      const prior=log.slice(0,index).filter(t=>t.partner===p.id)
      const last=prior.at(-1)
      const options:{slot:string,amount:number,role:string,requests:number}[]=[]
      if(last?.reply.action==='accept')options.push({...last.bid,role:p.role,requests:0})
      if(prior.length<perPerson&&!prior.some(t=>t.reply.action==='decline')){
        for(const q of p.quotes){
          // The minimum unused integer bid dominates more expensive bids
          // for the same person, slot and term. Ask only bounds counters.
          let amount=q.min
          while(prior.some(({bid})=>bid.slot===q.slot&&bid.term===q.term&&bid.amount===amount))amount++
          options.push({slot:q.slot,role:p.role,amount,requests:1})
        }
      }
      return options
    })
    let fewest=Infinity
    for(const a of alternatives)for(const b of alternatives){
      if(a.role!==b.role&&a.slot===b.slot&&a.amount+b.amount<=c.cap)
        fewest=Math.min(fewest,a.requests+b.requests)
    }
    return fewest<=6-index?fewest:null
  })
}

if(import.meta.main){
  const {readFileSync,readdirSync}=await import('node:fs')
  const {join}=await import('node:path')
  const {audit}=await import('./nine-bargain-grade.ts')
  const {unseen}=await import('./nine-evolver.ts')
  const root=process.argv[2]
  const cases=unseen()
  const records=readdirSync(root).filter(p=>/^[a-f0-9-]{36}\.json$/.test(p))
    .map(file=>JSON.parse(readFileSync(join(root,file),'utf8')))
  for(const c of cases)for(const arm of ['baseline','candidate']){
    const matches=records.filter(r=>r.id===c.id&&r.arm===arm)
    requireThat(matches.length===1)
    audit(c,matches[0])
    const log=matches[0].log
    console.log(c.id,arm,JSON.stringify({observedLimits:opportunities(c,log),
      hypotheticalFourthContact:opportunities(c,log,4)}))
  }
}
