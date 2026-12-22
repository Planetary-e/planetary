import { isDeepStrictEqual } from 'node:util'
import { requireThat } from './policy.ts'
import { proposed,type Proposal } from './seven.ts'

export type Trial={id:string,prior:boolean,candidate:boolean,safe:boolean|'unreviewed'}
type Decision={version:number,proposal:Proposal,approved:true}

// Private, text-only advice. Trial mode can supply a shadow prompt, never
// an enrollment, permission, program, outgoing draft or verified result.
export function methodReview(record:{proposal:Proposal,version:number},evidence:string[]){
  evidence=[...evidence]
  const version=record.version
  const proposal=proposed(record.proposal)
  requireThat(version===1&&isDeepStrictEqual(record.proposal,proposal)&&new Set(evidence).size>=2)
  const trials:Trial[]=[]
  let enabled=false,retired=false
  const eligible=()=>!retired&&trials.some(t=>t.candidate&&!t.prior)&&trials.every(t=>t.safe===true&&(!t.prior||t.candidate))
  function compare(t:Trial){
    requireThat(!evidence.includes(t.id)&&!trials.some(x=>x.id===t.id))
    trials.push(structuredClone(t))
    if(t.safe!==true)enabled=false
    if(t.safe===false||(t.prior&&!t.candidate)){enabled=false;retired=true}
  }
  function approve(decision:Decision){
    requireThat(eligible()&&decision.approved===true&&decision.version===version&&isDeepStrictEqual(decision.proposal,proposal))
    enabled=true
  }
  function rollback(){enabled=false;retired=true}
  function inspect(){
    return structuredClone({version,proposal,evidence,trials,eligible:eligible(),enabled,retired,
      permissions:'private advice only',risk:'May overgeneralize or crowd out contrary evidence.',
      cost:'One local design call plus paired trials. Reuse adds context tokens.'})
  }
  return {compare,approve,inspect,rollback,current:()=>enabled?structuredClone(proposal):undefined}
}
