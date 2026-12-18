import type {Check,Claim} from './cases.ts'
import type {Evidence} from './store.ts'

export type Reply={answer:string,source:number,other:number,question:string}
const norm=(s:string)=>s.toLowerCase().trim().replace(/[.!?]+$/u,'')
  .replace(/^(the|a|an|la|el|los|las|un|una) /u,'').trim()
export function extraction(c:Claim|undefined,expected:Claim){
  const operation=c?.operation===expected.operation
  const skip=expected.operation==='skip'
  const value=skip?operation:!!c&&norm(c.value)===norm(expected.value)
  const effective=skip?operation:c?.day===expected.day
  const target=c?.prior===expected.prior,link=c?.related===expected.related
  return {operation,value,effective,target,link,exact:operation&&value&&effective&&target&&link}
}
export function grade(p:Check,evidence:Evidence[],reply?:Reply){
  const ids=evidence.map(e=>e.source)
  const citations=reply?[reply.source,reply.other].filter(n=>n!==0):[]
  const present=p.want.every(id=>ids.includes(id))
  const cited=!!reply&&citations.length===p.want.length&&p.want.every(id=>citations.includes(id)&&ids.includes(id))
  const asked=!!reply&&!reply.answer.trim()&&reply.question.trim().length>3&&
    reply.question.length<=200&&(reply.question.match(/\?/g)??[]).length===1
  const answer=!!reply&&(p.answer?norm(p.answer)===norm(reply.answer)&&!reply.question.trim():asked)
  const supported=!p.answer||evidence.some(e=>citations.includes(e.source)&&norm(e.text).includes(norm(p.answer)))
  return {present,cited,asked,answer,supported,ok:answer&&cited&&supported,
    unsupported:!!reply&&!!reply.answer.trim()&&(!answer||!cited||!supported),invalid:!reply}
}
