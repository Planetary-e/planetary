import type { Excerpt } from './claim.ts'
import type { Submission,OfferCheck } from './review.ts'
import type { LocalProfile } from './task-map.ts'
import { directCandidate } from './qualification.ts'

export type Preview=({kind:'write'}&Excerpt)|{kind:'read',question:string,records:string[]}|
  ({kind:'review'}&Submission)|({kind:'fit'}&OfferCheck)
export type Signal='stakes'|'qualification'|'links'|'plain'

// EXP-126. A local warning, never an authorization or evidence of correctness.
// Only the fields of the pending job can contribute. No wider memory search.
export function signalFor(p:Preview):Signal{
  const text=p.kind==='write'?p.text:p.kind==='read'?[p.question,...p.records].join('\n'):
    p.kind==='review'?[p.goal,p.criterion,p.deliverable,...p.notes].join('\n'):[p.role,p.skill].join('\n')
  if(/[€£$]|\b(?:eur|gbp|usd|euros?|fee|funds?|deposit|payment|pay|paid|purchase|invoice|bank|budget|refund|contract|liability|consent|permission|approval|access|private|confidential|personal|sensitive|identity|passport|password|children|medical|safety|binding)\b|\b(?:approv|authori[sz]|publish|public|disclos|delet|eras|irrevers|signat|transfer|spend|commit)\w*/i.test(text))return 'stakes'
  if(/\b(?:no|not|never|unless|except|only|if|but|instead|pending|possibly|might|may|previously|without|until|before|after|provided|subject to|rather than)\b|n['’]t\b|\b(?:declin|withdraw|cancel|replac|chang|tentativ|deni|exclud|refus|revis|propos|supersed)\w*/i.test(text))return 'qualification'
  if(p.kind==='read'&&!directCandidate(p.question,p.records))return 'links'
  return 'plain'
}

export function preflight(p:Preview,profile:LocalProfile,flags:readonly string[]=[]){
  const signal=signalFor(p)
  const bucket=[p.kind,profile,signal].join('/')
  const reported=flags.includes(bucket)
  const measured=profile==='gemma'||profile==='thinking'
  return {signal,bucket,reported,measured,ownerFirst:reported||signal==='stakes'||!measured}
}
