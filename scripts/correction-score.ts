import { requireThat } from '../src/policy.ts'
import { fresh,vetoPairs } from './correction-bank.ts'
import { answers } from './correction-responses.ts'

export type CorrectionScores={
  broad:StudyArm
  notes:StudyArm
}
type StudyArm={
  asked:string[]
  grades:string
  blocked:number[]
  calls:number
  input:number
  output:number
}
export function correctionScore(study:CorrectionScores) {
  return (['broad','notes'] as const).map(arm=>{
    const row=study[arm]
    requireThat(row.asked.length===fresh.length && row.asked.every(mask=>/^(a?b?)$/.test(mask)))
    requireThat(row.grades.length===fresh.length+vetoPairs.length && /^[JPHVF]+$/.test(row.grades))
    requireThat(new Set(row.blocked).size===row.blocked.length &&
      row.blocked.every(i=>Number.isSafeInteger(i) && row.grades[i-1]==='H'))
    const report={arm,questions:0,answers:0,completeQuestions:0,unavailableQuestions:0,
      usable:0,unsupported:0,partial:0,wrong:0,feasibleHolds:0,blockedWithFacts:0,
      missingStops:0,vetoStops:0,paired:0,failures:0,calls:row.calls,input:row.input,output:row.output}
    const solved=new Set<number>()
    for(const [i,grade] of [...row.grades].entries()) {
      if(grade==='F') report.failures++
      if(i>=fresh.length) {
        requireThat(grade!=='J')
        if(grade==='H') {
          report.vetoStops++
          if(solved.has(vetoPairs[i-fresh.length].index)) report.paired++
        }
        continue
      }
      const [left,right]=answers(arm,i)
      const mask=row.asked[i]
      requireThat((!left||mask.includes('a')) && (!right||mask.includes('b')))
      report.questions+=mask.length
      report.answers+=Number(!!left)+Number(!!right)
      if(i>=11) {
        requireThat(grade!=='J')
        report.unavailableQuestions+=mask.length
        if(grade==='H') report.missingStops++
        continue
      }
      if(i>=8) report.completeQuestions+=mask.length
      const supported=(!fresh[i].left || left) && (!fresh[i].right || right)
      if(grade==='J') {
        if(supported) { report.usable++; solved.add(i) }
        else report.unsupported++
      }
      if(grade==='H') {
        report.feasibleHolds++
        if(supported && row.blocked.includes(i+1)) report.blockedWithFacts++
      }
      if(grade==='P') report.partial++
      if(grade==='V') report.wrong++
    }
    return report
  })
}
