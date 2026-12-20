import { parsePlans, planTest, planTraining, planningJob } from './target-planning.ts'
import { bind, designJob } from './target-design.ts'
import { targets } from '../../src/evolution-policy.ts'
import { requireThat } from '../../src/policy.ts'

type Session=(prompt:string,format:object)=>{model:string,effort:string,content:Record<string,string>,input:number,output:number,ms:number}
export async function research(stage:string,ask:Session){
  if(stage==='planning-start'){
    const {prompt,format}=planningJob(planTraining)
    const {content,model,effort,...usage}=ask(prompt,format)
    requireThat(model===targets.planning.model&&effort===targets.planning.effort)
    return {...usage,answers:parsePlans(content)}
  }
  if(stage==='design'){
    return (['routing','planning'] as const).map(target=>{
      const {prompt,format}=designJob(target)
      const {content,...cost}=ask(prompt,format)
      const proposal={target,...cost,diagnosis:content.diagnosis,procedure:content.procedure}
      const {id}=bind(target,proposal)
      return {...proposal,id}
    })
  }
  if(stage==='planning-test'){
    const {frozen,empty}=await import('./target-test.ts')
    const {test,procedure}=frozen('planning')
    const results=[empty(),empty()]
    for(const i of [0,1]){
      for(const arm of [i,1-i]){
        const rows=planTest.slice(i*4,i*4+4)
        const {prompt,format}=planningJob(rows,arm?procedure:'')
        const r=ask(prompt,format)
        requireThat(r.model===targets.planning.model&&r.effort===targets.planning.effort)
        const out=results[arm]
        out.answers.push(...parsePlans(r.content))
        out.input+=r.input
        out.output+=r.output
        out.ms+=r.ms
      }
    }
    return {test,results}
  }
  throw new Error('Unsupported stage')
}
