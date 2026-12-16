// Export only mechanical decisions and counters. No prompt, user data,
// message text, draft, private review, or provider session identifiers.
import { read } from './preservation-store.ts'
import { bank,batches,hash,digest } from './preservation-bank.ts'
import { arms,efforts,draftMatch,report,type Row,type Study,type Result } from './preservation-score.ts'
import { modelId } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'

const raw=read('local')
requireThat(raw.rows.length===bank.length && new Set(raw.rows.map((r:{n:number})=>r.n)).size===bank.length)
const study:Study={hash,model:'gpt-6.3-astra',localModel:modelId,common:{calls:raw.usage.completed,
  input:raw.usage.promptTokens,output:raw.usage.completionTokens,
  ms:raw.rows.reduce((n:number,r:{ms:number})=>n+r.ms,0)},batches:[],rows:{low:[],high:[]}}
function decision(r:Result,n:number){
  const name=r.decision.trim().toUpperCase()
  const labels=bank[n].b.split('. ').map(o=>o.split(' ')[0].toUpperCase())
  return {decision:[...labels,'ASK','STOP'].includes(name)?name:'INVALID',value:r.value}
}
for(const effort of efforts){
  for(const [k,ids] of batches.entries()){
    const results=Object.fromEntries(arms.map(arm=>{
      const session=read([arm,effort,k].join('-'))
      requireThat(session.model===study.model && session.k===k && session.effort===effort && session.arm===arm &&
        session.outputs.length===ids.length)
      const u=session.usage
      study.batches.push({k,effort,arm,calls:1,ms:session.ms,input:u.input_tokens,output:u.output_tokens,
        cached:u.cached_input_tokens??0,reasoning:u.reasoning_output_tokens??null,bytes:session.bytes})
      return [arm,session.outputs]
    }))
    const joint=read(['joint',effort,k].join('-'))
    for(const [i,n] of ids.entries()){
      const j=joint[i],b=results.agentB[i]
      requireThat(j.n===n && (b.share?j.exchange===digest([bank[n].b,b.message]):j.declined))
      const row:Row={direct:decision(results.direct[i],n),plainA:decision(results.plainA[i],n),
        agentA:decision(results.agentA[i],n),plainShare:results.plainB[i].share,agentShare:b.share,
        gate:j.verification?.scope??'declined',draft:draftMatch(n,j.proposal),bytes:j.bytes??0,
        local:{calls:j.calls??0,input:j.input??0,output:j.output??0,ms:j.ms??0}}
      study.rows[effort][n]=row
    }
  }
}
report(study)
console.log(JSON.stringify(study,null,2))
