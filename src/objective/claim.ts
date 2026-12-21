import { line,requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'

export type Excerpt={speaker:string,text:string}
export type Claim={subject:string,object:string,quote:string,status:'asserted'|'denied'|'uncertain'}
export type Attribution=Claim&{speaker:string,use:'inspect'|'evidence'}
export type SaveClaim={kind:'saveClaim',approved:true,project:string,input:Excerpt,claim:Claim,source:string,
  use:Attribution['use'],days:1|7|30|365,validDays:1|7|30|365,replace:string}

function field(value:unknown,limit:number){
  const clean=line(value,limit)
  requireThat(clean===value&&!/[\p{C}\u2028\u2029]|<\||<\/?think>/iu.test(clean))
  return clean
}
export function checkExcerpt(input:Excerpt){
  shape(input,'speaker,text')
  field(input.speaker,36)
  field(input.text,600)
}
export function checkClaim(input:Excerpt,claim:Claim){
  checkExcerpt(input)
  shape(claim,'object,quote,status,subject')
  requireThat(['asserted','denied','uncertain'].includes(claim.status))
  for(const key of ['subject','object','quote'] as const){
    const value=field(claim[key],key==='quote'?160:48)
    requireThat(input.text.includes(value),'Copy the subject, object and evidence exactly from the excerpt.')
  }
  requireThat(claim.quote.includes(claim.subject)&&claim.quote.includes(claim.object),
    'The supporting words must include both the subject and the item.')
}
// An attribution is a report of what somebody said. It never grants authority.
export function describeClaim(c:Attribution){
  return 'Reported by '+c.speaker+' · Subject '+c.subject+' · Object '+c.object+' · '+c.status+' · “'+c.quote+'”'
}
export function attribution(cmd:SaveClaim):Attribution{
  shape(cmd,'approved,claim,days,input,kind,project,replace,source,use,validDays')
  requireThat(cmd.approved===true&&typeof cmd.replace==='string')
  field(cmd.source,50)
  checkClaim(cmd.input,cmd.claim)
  requireThat([1,7,30,365].includes(cmd.days)&&[1,7,30,365].includes(cmd.validDays)&&cmd.validDays<=cmd.days)
  requireThat(cmd.use==='inspect'||cmd.use==='evidence'&&cmd.claim.status!=='uncertain')
  return {...cmd.claim,speaker:cmd.input.speaker,use:cmd.use}
}
export function claimTopic(claim:Claim){
  return JSON.stringify([claim.subject,claim.object].map(x=>x.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')))
}
