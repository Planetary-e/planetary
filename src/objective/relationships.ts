// Private evidence is local to one owner, one offer and one role. Neither
// descriptions nor third-party reports qualify as observed outcomes.
export type Observation='delivered'|'failed'
export type Experience={id:string,role:string,result:Observation,at:number,until:number}
export type RoleNote=Experience&{project:string,name:string}
export type OutcomeDecision={kind:'roleOutcome',project:string,id:string,result:Observation|'forget',approved:true}
export const reviewRequest=' May I keep my own private observation of delivery for this role for seven days? No reply text will be kept for learning. You can withdraw.'
export function evidence(rows:readonly Experience[],id:string,role:string,now:number){
  const relevant=rows.filter(x=>x.id===id&&x.role===role&&x.at<=now&&now<x.until)
  const success=relevant.some(x=>x.result==='delivered')
  const failure=relevant.some(x=>x.result==='failed')
  return success&&failure?'mixed':success?'delivered':failure?'failed':'untried'
}
export function priority(result:ReturnType<typeof evidence>){
  return result==='delivered'?1:result==='failed'?-1:0
}

export const explanation={
  delivered:'You saw work delivered for this role. Confirm availability again.',
  failed:'The last work you assessed for this role fell short. Consider an alternative.',
  mixed:'Your observations disagree. Check the scope before deciding.',
  untried:'Offer only. Delivery is unverified.'
}

export function approach(need:'solo'|'outside'|'unclear',roles:string[],known:boolean,mail:boolean){
  if(need==='solo')return 'Start with your own material. No contribution is required yet.'
  if(need==='unclear')return 'Which part, if any, requires another person’s judgment, resources or agreement?'
  if(!roles.length)return 'Check outstanding commitments. If a role is still missing, seek a new offer or ask a guest.'
  if(new Set(roles).size>1)return 'Check each role separately. Ask only for contributions that would change the outcome.'
  if(known)return 'Review the previous collaboration and check the new scope before asking again.'
  return mail?'A guest can help by email without joining. Check the offer first.':
    'Review a new offer. A match does not establish willingness or availability.'
}
