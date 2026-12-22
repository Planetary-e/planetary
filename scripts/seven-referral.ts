import type { Directory } from '../src/seven.ts'
import { requireThat } from '../src/policy.ts'

export type Introduction={via:string,subject:string}
export type ReferralGrant=Introduction&{offer:string,approved:true}

// The trial supervisor knows both parties. No participant gets a graph.
// This is an extra disclosure restriction on otherwise contactable offers.
export function referrals(publications:Directory,grants:ReferralGrant[]){
  requireThat(grants.length>0&&grants.length<=2)
  const offers=new Map(publications.map(p=>[p.id,p.offer]))
  const hidden=new Map<string,ReferralGrant>()
  for(const grant of grants){
    const {via,subject,offer}=grant
    requireThat(grant.approved===true&&offers.has(via)&&via!==subject&&offers.get(subject)===offer&&
      !hidden.has(subject)&&via!=='email'&&subject!=='email')
    hidden.set(subject,{...grant})
  }
  const revoked=new Set<string>()
  function revoke(subject:string){revoked.add(subject)}
  function verify(via:string,passages:string[]){
    requireThat(seen.has(via)&&!revoked.has(via))
    for(const grant of hidden.values()){
      if(passages.some(p=>p.includes(grant.offer))){
        requireThat(grant.via===via&&!revoked.has(grant.subject)&&passages.includes(grant.offer))
      }
    }
  }
  const visible=publications.filter(p=>!hidden.has(p.id))
  const seen=new Set(visible.map(p=>p.id))
  function admit(via:string,passages:string[]){
    verify(via,passages)
    const result:Directory=[]
    for(const grant of hidden.values()){
      if(grant.via!==via||!passages.includes(grant.offer)||seen.has(grant.subject))continue
      seen.add(grant.subject)
      result.push({id:grant.subject,offer:grant.offer})
    }
    return result
  }
  return {visible,admit,verify,revoke}
}
