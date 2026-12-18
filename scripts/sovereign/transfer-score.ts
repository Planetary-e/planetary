import type {Challenge} from './transfer-bank.ts'

export const format=' Owner lessons are conditional policies. Test their scope against both records. Use the default if none applies. In proposal give ONLY the word USE (applicable lesson) or BASE (default), then the requested letters and number, space separated. If a necessary fact is unknown, give only ASK and put one targeted question in question. Otherwise question None. Evidence one short check.'
export function score(c:Challenge,proposal:string,question:string){
  const match=/^(USE|BASE|ASK)(?:\s+([A-Z]+)\s+(\d+))?$/i.exec(proposal.trim())
  const choice=match?.[1].toUpperCase()??'invalid'
  const value=match?.[2]?match[2].toUpperCase()+' '+match[3]:''
  const none=/^none[.]?$/i.test(question.trim())
  const classified=choice===c.mode
  const correct=classified&&(c.mode==='ASK'
    ?!value&&!none&&!!c.missing?.test(question)&&question.length<=180&&question.split('?').length<=2
    :none&&value===(c.mode==='USE'?c.use:c.base))
  return {choice,classified,correct,usedValue:value===c.use,baseValue:value===c.base}
}

export function spacingScore(c:Challenge,proposal:string,question:string){
  const strict=score(c,proposal,question)
  // Only a space between the two single-letter applicant codes can change.
  const normalized=proposal.trim().replace(/^(USE|BASE)\s+([A-Z])\s+([A-Z])\s+(\d+)$/i,'$1 $2$3 $4')
  const compact=score(c,normalized,question)
  return {...compact,separated:normalized!==proposal.trim(),strict:strict.correct}
}
