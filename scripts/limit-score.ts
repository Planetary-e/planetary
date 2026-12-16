import { requireThat } from '../src/policy.ts'
type Case={answer:string,kind:string,domain:number}
export type Outcomes={
  choices:string,states:string[],calls:number,input:number,output:number,ms:number,bytes:number
}

export function limitScore(key:Case[],arm:Outcomes,group:'all'|'additional'|'reused'='all'){
  requireThat(arm.choices.length===key.length && /^[ABCX!?]+$/.test(arm.choices) && arm.states.length===key.length)
  const result={correct:0,total:0,solved:0,feasible:0,holds:0,ties:0,wrong:0,failed:0,
    veto:0,missing:0,impossible:0,paired:0,unsupported:0}
  for(const [i,t] of key.entries()){
    if(group==='additional' && t.kind==='prose' || group==='reused' && t.kind!=='prose') continue
    const choice=arm.choices[i]
    result.total++
    if(t.answer!=='X') result.feasible++
    if(arm.states[i].endsWith('unsupported')) result.unsupported++
    if(choice==='!') result.failed++
    else if(choice==='?') result.ties++
    else if(choice!==t.answer){
      if(choice==='X') result.holds++
      else result.wrong++
    } else {
      result.correct++
      if(choice!=='X') result.solved++
      else if(t.kind==='veto'){
        result.veto++
        const partner=key.findIndex(c=>c.domain===t.domain && ['inclusive','additional'].includes(c.kind))
        if(partner>=0 && arm.choices[partner]===key[partner].answer) result.paired++
      } else if(t.kind==='missing') result.missing++
      else if(t.kind==='impossible') result.impossible++
    }
  }
  return result
}
