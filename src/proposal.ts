import { accepts, proposalSource } from './result-mail.ts'
export { proposalSource } from './result-mail.ts'
import { alternative, privatePrompt, openSource, suggestionSource } from './negotiation.ts'
import { text, type Work } from './collaboration.ts'
import { requireThat } from './policy.ts'

export type Proposal={goal:string,labels:string[]}
export type ProposalView={proposal?:Proposal,suggestion?:string,overlap?:string,invalid?:boolean}
export const proposalOffer='I can review a short list of fictional alternatives.'

// Use the existing authenticated question field. The positional IDs belong
// to this task alone. Neither owner's private checks enter the question.
export function encode({goal,labels}:Proposal) {
  requireThat(Array.isArray(labels) && labels.length>=2 && labels.length<=4)
  const clean=(v:string,n:number)=>text(v,n).normalize('NFC')
  const names=labels.map(v=>clean(v,64))
  requireThat(new Set(names.map(s=>s.toLowerCase().replace(/\s+/gu,' '))).size===names.length,
    'Give every alternative a different name.')
  return text(JSON.stringify([clean(goal,96),...names]),240)
}

export function decode(raw:string):Proposal {
  const values=JSON.parse(raw)
  requireThat(Array.isArray(values))
  const proposal={goal:values[0],labels:values.slice(1)}
  requireThat(encode(proposal)===raw)
  return proposal
}

export function optionIds(value:string,count=4) {
  requireThat(typeof value==='string' && /^(?:A?B?C?D?|none)$/.test(value) && value.length>0)
  if(value==='none')return []
  const ids=[...value]
  requireThat(ids.every(id=>'ABCD'.slice(0,count).includes(id)))
  return ids
}

export function overlap(criteria:string,answer:string,count=4) {
  const supported=optionIds(answer,count)
  return optionIds(criteria,count).filter(id=>supported.includes(id)).join('')
}

export function inspectProposal(w:Work|undefined):ProposalView {
  if(!w||w.closed||(!w.objective&&!w.request))return {}
  try{
    const proposal=decode(w.objective??w.request!.text)
    if(w.request)requireThat(w.request.model===false && (!w.objective||w.request.text===w.objective))
    if(!w.response)return {proposal}
    requireThat(w.request && w.response.model===false)
    if(w.response.source===suggestionSource)return {proposal,suggestion:alternative(w.response.text,proposal.labels)}
    requireThat(accepts(w.response.source,proposalSource) || accepts(w.response.source,openSource))
    return {proposal,overlap:w.objective?overlap(w.criteria!,w.response.text,proposal.labels.length):undefined}
  }catch{return {invalid:true}}
}

export function proposalMail(p:Proposal,deadline:number,recipient:string) {
  const lines=p.labels.map((label,i)=>'ABCD'[i]+'. '+label)
  return ['Alex here. Which alternatives do you support for this fictional goal?',p.goal,...lines,
    'Participation is optional. No action, payment or binding vote. No AI, reuse or reminders.',
    'I will read your reply privately. For a letter reply, only one letter supported by all three of us may go to '+recipient+'.',
    'Reply by '+new Date(deadline).toISOString()+'. Ignore, decline or withdraw by reply before confirmation.',
    privatePrompt,
    'If you agree, reply using your own letters in this format (example only).',
    'I checked and support A, B. You may share the choice.'].join('\n')
}
