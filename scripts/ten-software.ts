import {frozen} from './ten-language.ts'
import {projectWork} from '../src/eight/work.ts'
import {requireThat} from '../src/policy.ts'

type Ask=(prompt:{messages:{content:string}[],response_format:{json_schema:{schema:object}}})=>Promise<{raw:string,input:number,output:number}>
const fields={doer:['action','proposal','evidence','question','next'],reviewer:['decision','feedback']}
// Only the construction brief and sample cross this boundary, never the evaluator.
export async function software(ask:Ask,python=false){
  const cases:{objective:string,sample:object}[]=frozen('blind','9d729577c5b5334aaf9608d5127cc00bc827983b3d89026271b9ede7c554af33')
  requireThat(cases.length===5)
  for(const [index,{objective,sample}] of cases.entries()){
    const message=(python?'Use Python for this tool. ':'')+objective+' Example input '+JSON.stringify(sample)
    const start=performance.now(),usage={input:0,output:0,calls:0}
    const signal=AbortSignal.timeout(600000)
    try{
      const answer=await projectWork(message,()=>{},undefined,'off',false,true)({signal,check:()=>signal.throwIfAborted(),
        evidence:{objective:message,knowledge:[]},route:'local',async send(role,_,input){
          if(usage.calls>=5)throw Error('Study ceiling')
          const {instructions,data}=input as {instructions:string,data:string}
          const required=fields[role]
          const schema={type:'object',additionalProperties:false,required,properties:Object.fromEntries(required.map(x=>[x,{type:'string'}]))}
          usage.calls++
          const reply=await ask({messages:[{content:['This is a single internal inference step. Return exactly one JSON answer. No commentary or tool calls. The host executes the action field after receiving the answer.',instructions,
            role==='doer'?'For build use the five fields as specified above. Otherwise return action (answer, draft, calculate, compare, read, research, outreach or schedule), proposal (finished work under 3000 bytes or tool argument), evidence (under 300 bytes), question and next (short or none).':'Return decision (accept, revise or ask) and feedback (under 280 bytes or none).',data].join('\n')}],response_format:{json_schema:{schema}}})
          usage.input+=reply.input;usage.output+=reply.output
          return reply.raw
        }})
      console.log(JSON.stringify({index,...usage,ms:performance.now()-start,tool:answer.work?.software??null}))
    }catch(error){
      console.log(JSON.stringify({index,...usage,ms:performance.now()-start,tool:null,failed:true}))
      if(!(error instanceof Error&&error.message==='Study ceiling'))throw error
    }
  }
}
