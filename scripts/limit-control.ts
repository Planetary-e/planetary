// Retrospective control on public synthetic tasks only. Exercise the same
// private exchange with the model's restriction judgment held constant.
import { inputs } from '../src/collaboration.ts'
import { compareLimits } from '../src/eligibility.ts'
import { localSource } from '../src/limits.ts'
import { requireThat } from '../src/policy.ts'
import { requested } from './study-owners.ts'
import { bank } from './limit-bank.ts'
import { bank as prose } from './limit-prose.ts'
import type { Outcomes } from './limit-score.ts'

export async function fixedComparison(group:'primary'|'prose'):Promise<Outcomes>{
  const result:Outcomes={choices:'',states:[],calls:0,input:0,output:0,ms:0,bytes:0}
  const fixed={async choose(job:unknown){
    requireThat(!!job && typeof job==='object' && 'restriction' in job && job.restriction===true)
    return JSON.stringify({prohibited:false})
  }}
  const sync=async()=>{}
  for(const t of group==='primary'?bank:prose){
    const pair=requested(t.objective,t.criterion)
    const signal=AbortSignal.timeout(2000)
    const readB=()=>({work:pair.b,context:{...inputs(pair.b,'b','contribute',Date.now()),knowledge:[t.b]}})
    const readA=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[t.a]}})
    const b=await compareLimits(fixed,'b',readB,sync,signal)
    if(b.state!=='ready'){
      result.states.push('contributor-'+b.state)
      result.choices+='X'
      continue
    }
    const text=b.matches.join(',')||'X',source=localSource(b.limits[0].name)
    pair.send('b',{action:'replyWork',text,source,model:true})
    result.bytes+=Buffer.byteLength(text+source)
    const a=await compareLimits(fixed,'a',readA,sync,signal)
    result.states.push(a.state)
    result.choices+=a.state!=='ready' || !a.matches.length?'X':a.matches.length===1?a.matches[0]:'?'
  }
  return result
}
