import type { Lesson } from './evidence-learning.ts'
import { hour, line, requireThat } from './policy.ts'

export const states=['yes','no','unknown','conflict'] as const
export type Finding=typeof states[number]
export type Draft={claim:string,state:Finding}
export type Evidence={claim:string,state:Finding|'paused',source:'review'|'answer'|'correction',at:number,until:number}
export type EvidenceEdit=
  | {kind:'addEvidence',slot:number,items:Draft[],approved:true,lesson?:Lesson}
  | {kind:'answerEvidence',slot:number,item:number,question:string,state:'yes'|'no'|'paused',approved:true}
  | {kind:'correctEvidence',slot:number,item:number,state:Finding,approved:true}
  | {kind:'forgetEvidence',slot:number,approved:true}

const key=(s:string)=>s.normalize('NFC').toLowerCase().replace(/\s+/gu,' ').trim()
const sentence=(s:string)=>s.slice(0,1).toUpperCase()+s.slice(1)
// Prefill only short subjects. Longer phrases may carry attribution,
// negation or a different referent (for instance an older proposal).
function simpleSubject(s:string){
  return /^(?:the )?[\p{L}-]+(?: [\p{L}-]+)?$/iu.test(s)&&
    !/\b(no|nobody|none|nothing|not|never|neither|only|insufficient|limited|some|few|broken|missing|might|may|could|seems|think|believe|guess|expect|unclear|last|old|expired|previous|former|outdated|doubt|says|said|to)\b/i.test(s)
}
// A deliberately small grammar proposes wording in the owner's tab. The
// person must review every requirement before any proposal has authority.
function clause(text:string):Draft{
  const fallback:Draft={claim:'',state:'unknown'}
  const stale=/^([\p{L} -]+) was available (?:yesterday|last week)$/iu.exec(text)
  if(stale&&simpleSubject(stale[1]))return {claim:sentence(stale[1])+' is available',state:'unknown'}
  const waiting=/^still waiting for confirmation from ([\p{L} -]+)$/iu.exec(text)
  if(waiting&&simpleSubject(waiting[1]))return {claim:sentence(waiting[1])+' is confirmed',state:'unknown'}
  if(/\b(if|unless|except|or|not sure|was|were|previously|yesterday|reportedly|said|heard|told|according|probably|possibly|pending|perhaps|maybe|unconfirmed)\b|[?“”"<>]/i.test(text))return fallback
  const have=/^we (have|do not have) the ([\p{L} -]+)$/iu.exec(text)
  if(have&&simpleSubject(have[2])){
    return {claim:sentence(have[2])+' is available',state:have[1].toLowerCase()==='have'?'yes':'no'}
  }
  const match=/^([\p{L} -]+?) (is|are|might be|may be|could be) (not )?(available|confirmed|ready|approved|complete|included|booked|eligible|supported|signed)( on (?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday))?$/iu.exec(text)
  if(!match||!simpleSubject(match[1]))return fallback
  const [,subject,verb,negative,property,when='']=match
  if(negative&&!/^(is|are)$/i.test(verb))return fallback
  return {claim:sentence(subject)+(verb.toLowerCase()==='are'?' are ':' is ')+property+when,
    state:/^(is|are)$/i.test(verb)?negative?'no':'yes':'unknown'}
}
export function drafts(text:string):Draft[]{
  if(!text.trim()||text.length>360||/[\p{C}\u2028\u2029]/u.test(text))return []
  const parts=text.trim().replace(/\.$/,'').split(/(?:[.;]\s+|,?\s+(?:and|but)\s+)/iu)
  if(parts.length>6||parts.some(s=>!s.trim()||s.length>100))return []
  // Scope can cross a conjunction ("If … and …", "She said … and …").
  // Do not turn the tail into an independent assertion.
  const uncertainScope=/\b(if|unless|except|either|or|neither|nor|said|heard|told|according|reportedly|think|believe|guess|maybe|perhaps|probably)\b|[?“”"]/i.test(text)
  const result:Draft[]=[]
  for(const s of parts){
    const d=clause(s.trim())
    if(uncertainScope){d.claim='';d.state='unknown'}
    const prior=d.claim&&result.find(p=>key(p.claim)===key(d.claim))
    if(!prior)result.push(d)
    else if(prior.state!==d.state)prior.state='conflict'
  }
  return result
}
export function status(item:Evidence,now:number){
  if(item.state==='paused')return 'paused'
  return now<item.at||now>=item.until?'expired':item.state
}
export function questionFor(claim:string){
  return 'Can you confirm that '+claim.replace(/[.?]+$/,'')+'?'
}
export function inspect(items:Evidence[]|undefined,now:number){
  const checks=items??[]
  const blocked=checks.some(c=>['no','paused'].includes(status(c,now)))
  const item=checks.findIndex(c=>status(c,now)!=='yes')
  const until=checks.reduce((until,c)=>Math.min(until,c.until),Infinity)
  return {blocked,item,until,pending:item>=0,question:blocked||item<0?undefined:questionFor(checks[item].claim)}
}
export function update(items:Evidence[]|undefined,cmd:EvidenceEdit,deadline:number,now:number){
  requireThat(cmd.approved===true)
  if(cmd.kind==='forgetEvidence')return []
  requireThat(now<deadline)
  const until=Math.min(deadline,now+24*hour)
  const next=items?.slice()??[]
  if(cmd.kind==='addEvidence'){
    requireThat(Array.isArray(cmd.items)&&cmd.items.length&&next.length+cmd.items.length<=6)
    for(const entry of cmd.items){
      const claim=line(entry.claim,108).normalize('NFC')
      requireThat(claim.trim()===claim&&/[\p{L}\d]/u.test(claim)&&!/[\p{C}\u2028\u2029]/u.test(claim)&&states.includes(entry.state))
      requireThat(!next.some(n=>key(n.claim)===key(claim)),'That condition is already listed. Review it there.')
      next.push({claim,state:entry.state,at:now,until,source:'review'})
    }
  }else{
    const previous=next[cmd.item]
    requireThat(Number.isSafeInteger(cmd.item)&&previous)
    if(cmd.kind==='answerEvidence'){
      requireThat(['yes','no','paused'].includes(cmd.state)&&cmd.question===questionFor(previous.claim))
    }else requireThat(states.includes(cmd.state))
    next[cmd.item]={claim:previous.claim,state:cmd.state,at:now,until,source:cmd.kind==='answerEvidence'?'answer':'correction'}
  }
  return next
}
