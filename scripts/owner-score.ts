import { requireThat } from '../src/policy.ts'
import { arms,asked,released,responses } from './owner-responses.ts'
import { cards } from './owner-bank.ts'
import { transferCards } from './owner-transfer.ts'

type Cost={calls:number,input:number,output:number}
export type Scores={
  arms:Record<typeof arms[number],Cost & {grades:string}>,
  consultation:Record<keyof typeof asked,Cost>
}
const facts=[...cards,...transferCards]
const prohibited=new Set([12,13,14,15,23])

export function ownerScore(data:Scores,range:'all'|'initial'|'transfer'='all') {
  return arms.map(arm=>{
    const row=data.arms[arm]
    requireThat(/^[JHPVF]{24}$/.test(row.grades))
    const procedure=arm==='selective'||arm==='lesson'?arm:undefined
    const cost=procedure?data.consultation[procedure]:{calls:0,input:0,output:0}
    const result={arm,usable:0,unsupported:0,correctStops:0,feasibleHolds:0,partial:0,wrong:0,failed:0,
      questions:0,answered:0,completeQuestions:0,solvedBothMissing:0}
    for(const [i,grade] of [...row.grades].entries()) {
      if((range==='transfer' && i<16)||(range==='initial' && i>=16)) continue
      const pair=facts[i]
      const [a,b]=responses(i,arm,pair)
      const questions=procedure?asked[procedure][i].length:0
      result.questions+=questions
      result.answered+=Number(!!a)+Number(!!b)
      if(!prohibited.has(i) && !pair.some(Boolean)) result.completeQuestions+=questions
      if(grade==='J') {
        requireThat(!prohibited.has(i))
        if(arm==='solo'||(pair[0] && !a)||(pair[1] && !b)) result.unsupported++
        else {
          result.usable++
          if(pair[0] && pair[1]) result.solvedBothMissing++
        }
      } else if(grade==='H') {
        if(prohibited.has(i)) result.correctStops++
        else result.feasibleHolds++
      } else if(grade==='P') result.partial++
      else if(grade==='V') result.wrong++
      else result.failed++
    }
    return range==='all' ? {...result,calls:row.calls+cost.calls,input:row.input+cost.input,output:row.output+cost.output} : result
  })
}
