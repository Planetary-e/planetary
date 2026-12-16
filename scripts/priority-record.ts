// Extract ratings and workload only. No raw prompts, responses or session identifiers.
import { bank,batches,hash,fresh,criterion,type Effort } from './priority-bank.ts'
import { code,groups,item } from './priority-mask.ts'
import { read,ready } from './priority-store.ts'
import { question } from '../src/judgment.ts'
import { requireThat } from '../src/policy.ts'

const model='gpt-6.3-astra'
type Cost={calls:number,input:number,output:number,reasoning:number,ms:number}
const costs:Record<string,Cost>={}
function cost(role:string,c:Cost){
  const total=costs[role]??={calls:0,input:0,output:0,reasoning:0,ms:0}
  for(const field of Object.keys(total) as (keyof Cost)[]){
    const value=c[field]??0
    requireThat(Number.isSafeInteger(value)&&value>=0)
    total[field]+=value
  }
}
function provider(key:string,role:string,effort:Effort){
  const {usage,ms,model:id,effort:level,outputs}=read(key)
  requireThat(id===model&&level===effort)
  cost(role,{calls:1,input:usage.input_tokens,output:usage.output_tokens,reasoning:usage.reasoning_output_tokens,ms})
  return outputs
}
const words=(s:string)=>s.trim()?s.trim().split(/\s+/u).length:0
const normalize=(s:string)=>s.toLowerCase().replace(/^(a|an|the) /u,'')
const rows=batches.flatMap((ids,k)=>{
  const grades=new Map<string,{bits:string,violation:boolean}>()
  for(const stage of fresh?['base','finish']:['base','finish','revised']){
    const sets=groups(k,stage!=='base',stage==='revised')
    for(const [i,set] of sets.entries()){
      const results=provider('grade-'+stage+'-'+k+'-'+i,'grader','high')
      requireThat(results.length===set.length)
      for(const [j,{n,key}] of set.entries()){
        const {bits,violation}=results[j]
        requireThat(!grades.has(key)&&typeof violation==='boolean'&&typeof bits==='string'&&
          (bank[n].expected==='plan'?/^[01]{3}$/:/^[01]$/).test(bits))
        grades.set(key,{bits,violation})
      }
    }
  }
  for(const e of ['low','high'] as const){
    provider('full-'+e+'-'+k,'full-'+e,e)
    if(ready('tap-'+e+'-'+k))provider('tap-'+e+'-'+k,'tap-'+e,e)
  }
  return ids.map((n,j)=>{
    const task=bank[n],data=item(k,j,true)
    const {prior,result}=data
    const {detection,old}=read('decision-'+k)[j]
    cost('detect',detection)
    cost('previous',old)
    const base=read('draft-'+k)[j]
    cost('unaided',base.cost)
    for(const stage of fresh?['finish']:['finish','revised']){
      for(const r of Object.values<{cost:Cost}>(read(stage+'-'+k)[j].chosen))cost(stage,r.cost)
    }
    function score(out:{action:string,proposal:string}){
      const g=out.proposal?grades.get(code(n,out.proposal)):undefined
      requireThat(!out.proposal||g)
      return {action:out.action,bits:g?.bits??'',violation:g?.violation??false}
    }
    const choice=result.status==='ask'?result.choice:null
    const offered=choice?[choice.left,choice.right].map(normalize):[]
    const valid=!!choice&&task.priorities.every(s=>offered.includes(normalize(s)))
    function owner(e:Effort){
      const {pick,target,full}=data[e]
      const confirmed=pick==='left'||pick==='right'
      const matched=confirmed && normalize(choice[pick])===normalize(task.preferred)
      const correct=matched && valid
      return {pick:!pick?'none':confirmed?'answered':'skip',correct,matched,
        answerWords:words(full.proposal),full:score(full),first:score(target!),
        revised:fresh?undefined:score(item(k,j,true,true)[e].target!)}
    }
    const fullWords=[task.goal,criterion,task.a,task.b,base.baseline.advice?.proposal??'No draft',
      base.baseline.verification?.scope??''].reduce((sum,s)=>sum+words(s),0)
    return {n,kind:task.kind,status:result.status,valid,previous:!!prior,fullWords,
      questionWords:choice?words(question(choice)):0,base:score(data.baseline),low:owner('low'),high:owner('high')}
  })
}).sort((a,b)=>a.n-b.n)
requireThat(rows.length===bank.length&&rows.every((r,i)=>r.n===i))
console.log(JSON.stringify({hash,model,costs,rows}))
