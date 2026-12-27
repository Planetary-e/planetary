// Optional limited screening pass. It samples four decision points per
// owner. This is separate from the complete, matched longitudinal trial.
import {studyTurns} from './eleven-study.ts'
import {projectWork} from '../src/eight/work.ts'
import {digest} from '../src/tools/runner.ts'

export type Ask=(prompt:{messages:{content:string}[],response_format:{json_schema:{schema:object}}})=>Promise<{raw:string,input:number,output:number}>
const format={doer:['action','proposal','evidence','question','next'],reviewer:['decision','feedback']}
export class Ceiling extends Error{}
export async function pilot(ask:Ask,record:(result:object)=>void){
  for(const [owner,series] of studyTurns().entries()){
    const prior=new Map<number,string>()
    const offered=new Set<string>()
    for(const [day,message] of series){
      if(![18,22,23,25].includes(day))continue
      const history=series.filter(([d])=>d<day&&d>day-7)
        .map(([d,user])=>({user,...(prior.has(d)?{assistant:prior.get(d)}:{})}))
      const usage={calls:0,input:0,output:0}
      const start=performance.now(),signal=AbortSignal.timeout(480000)
      try{
        const answer=await workStep(ask,message,history,[],usage,signal)
        prior.set(day,answer.text)
        const tool=answer.work?.software
        const fingerprint=tool&&digest(tool.program)
        record({owner,day,...usage,ms:performance.now()-start,tool:tool??null,answer:answer.text,
          repeated:!!fingerprint&&offered.has(fingerprint)})
        if(fingerprint)offered.add(fingerprint)
      }catch(error){
        record({owner,day,...usage,ms:performance.now()-start,failed:true})
        if(!(error instanceof Ceiling))throw error
      }
    }
  }
}

export async function workStep(ask:Ask,message:string,history:{user:string,assistant?:string}[],knowledge:string[],
  usage:{calls:number,input:number,output:number},signal:AbortSignal){
  return await projectWork(message,()=>{},undefined,'off',false,true)({signal,check:()=>signal.throwIfAborted(),
    route:'local',evidence:{objective:message,knowledge},async send(role,_,request){
      if(usage.calls>=4)throw new Ceiling()
      const {instructions,data}=request as {instructions:string,data:string}
      const required=format[role]
      const schema={type:'object',additionalProperties:false,required,properties:Object.fromEntries(required.map(x=>[x,{type:'string'}]))}
      const rule=role==='doer'?'Return action (answer, draft, build, calculate, compare, research, outreach or schedule), proposal, evidence, question and next. Use none for absent fields.':'Return decision (accept, revise or ask) and feedback.'
      const content=['One internal step. Return exactly one JSON answer. No external actions.',instructions,rule,
        JSON.stringify({...JSON.parse(data),history})].join('\n')
      usage.calls++
      const result=await ask({messages:[{content}],response_format:{json_schema:{schema}}})
      usage.input+=result.input
      usage.output+=result.output
      return result.raw
    }})
}
