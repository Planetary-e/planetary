import {requireThat} from '../policy.ts'

type Bid={slot:string,term:string,amount:number}
type Turn={partner:string,bid:Bid,reply:{action:'accept'|'decline'}|{action:'counter',bid:Bid}}

// Relabel by first appearance within one project. Never use identifiers
// shared across projects, raw quotes, free text, or the private quote table.
function aliases(){
  const labels=new Map<string,number>()
  return (key:string)=>{
    if(!labels.has(key))labels.set(key,labels.size)
    const index=labels.get(key)!
    requireThat(index<6)
    return index
  }
}
function delta(n:number){return n>0?'+':n<0?'-':'='}

export function projectSequence(directory:{id:string,role:string}[],cap:number,log:Turn[]){
  const people=aliases(),roles=aliases(),slots=aliases(),terms=aliases()
  const labels=(b:Bid)=>String(slots(b.slot))+terms(b.term)
  const latest=new Map<string,{role:string,bid:Bid}>()
  const events=log.map(({partner,bid,reply})=>{
    const role=directory.find(p=>p.id===partner)?.role
    requireThat(role)
    const previous=latest.get(partner)
    const offer=String(people(partner))+roles(role)+labels(bid)+(previous?delta(bid.amount-previous.bid.amount):'?')
    latest.delete(partner)
    if(reply.action==='decline')return offer+'D.'
    const quoted=reply.action==='counter'?reply.bid:bid
    const response=reply.action==='counter'?'C'+labels(quoted)+delta(quoted.amount-bid.amount):'A'
    const others=[...latest.values()].filter(p=>p.role!==role)
    const same=others.filter(p=>p.bid.slot===quoted.slot)
    const relation=!others.length?'.':!same.length?'X':same.some(p=>p.bid.amount+quoted.amount<=cap)?'F':'O'
    latest.set(partner,{role,bid:quoted})
    return offer+response+relation
  })
  return events.join(' ')
}

// Strict, short storage representation. Expand to named fields only for
// authorized design. A counter describes a possible combination, never assent.
export function readSequence(value:string,requests:number){
  requireThat(typeof value==='string'&&value.length<=65)
  const events=value===''?[]:value.split(' ')
  requireThat(events.length===requests&&requests<=6)
  const change=(x:string)=>x==='?'?'initial':x==='+'?'higher':x==='-'?'lower':'equal'
  return events.map(event=>{
    requireThat(/^[0-5]{4}[?+=-](?:D\.|(?:A|C[0-5]{2}[+=-])[.XFO])$/.test(event))
    const [party,role,slot,term,price,reply]=event
    return {party,role,slot,term,feeVsLastReply:change(price),
      reply:reply==='A'?'accepted':reply==='D'?'declined':
        {counterSlot:event[6],counterTerm:event[7],feeVsOffer:change(event[8])},
      otherRole:({'.':'no comparison',X:'different slot',F:'same slot within cap',O:'same slot over cap'} as Record<string,string>)[event.at(-1)!]}
  })
}
