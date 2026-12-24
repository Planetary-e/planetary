import {frozen} from './ten-language.ts'
import {projectWork} from '../src/eight/work.ts'
import {analyze} from '../src/tools/runner.ts'
import {blankOf,parseBlank,tableIn,type Table,type Sheet} from '../src/tools/sheet.ts'
import {requireThat} from '../src/policy.ts'

type Ask=(prompt:{messages:{content:string}[],response_format:{json_schema:{schema:object}}})=>Promise<{raw:string,input:number,output:number}>
const objective='Help me understand how my company is performing, identify what is going wrong and determine what I should do next.'
const fields={doer:['action','proposal','evidence','question','next'],reviewer:['decision','feedback']}
const format={
  doer:'Return five strings. action (answer, draft, calculate, compare, read, research, outreach or schedule), proposal (finished work under 3000 UTF-8 bytes or just the tool argument), evidence (under 300 bytes), question (under 200 characters or none), next (under 160 characters or none).',
  reviewer:'Return decision (accept, revise or ask) and feedback (a short string under 280 UTF-8 bytes, or none).'
}
// Fixed public inputs. The grading key never enters this process.
export async function numbers(ask:Ask){
  const sets:Table[]=frozen('numbers','6535542be93cd03b6c69f510e7a8730d1426fe2d642432a8f3592d43fb91ed78')
  requireThat(sets.length===4)
  let original:Sheet|undefined
  for(const [index,table] of sets.entries()){
    if(index&&original){
      const start=performance.now()
      const shared=index===3
      const blank=parseBlank(JSON.stringify(blankOf(original)))
      const program=shared?{columns:table.columns,formulas:blank.formulas,labels:blank.formulas.map((_,i)=>'Output '+(i+1))}:original
      const output=await analyze(program,table)
      console.log(JSON.stringify({index,arm:shared?'blank':'reuse',output,ms:performance.now()-start,calls:0}))
    }
    const message=[objective,'Fictional monthly figures in euros.',table.columns.join(','),...table.rows.map(x=>x.join(','))].join(' ')
    requireThat(message.length<=1200&&JSON.stringify(tableIn(message))===JSON.stringify(table))
    const start=performance.now(),usage={input:0,output:0,calls:0}
    const signal=AbortSignal.timeout(480000)
    try{
      const answer=await projectWork(message,()=>{})({signal,check:()=>signal.throwIfAborted(),
        evidence:{objective:message,knowledge:[]},route:'local',async send(role,_,input){
          if(usage.calls>=4)throw Error('Study ceiling')
          const {instructions,data}=input as {instructions:string,data:string}
          const required=fields[role]
          const schema={type:'object',additionalProperties:false,required,properties:Object.fromEntries(required.map(x=>[x,{type:'string'}]))}
          usage.calls++
          const reply=await ask({messages:[{content:['This is a single internal inference step. Return exactly one JSON answer. No commentary or tool calls. The host executes the action field after receiving the answer.',instructions,format[role],data].join('\n')}],response_format:{json_schema:{schema}}})
          usage.input+=reply.input;usage.output+=reply.output
          if(role==='doer'){
            const {action,proposal}=JSON.parse(reply.raw)
            console.error(JSON.stringify({index,operation:action==='calculate'?'calculate':'other',bytes:Buffer.byteLength(proposal),multipleLines:proposal.includes('\n')}))
          }
          return reply.raw
        }})
      const programOutput=answer.work?.sheet
      if(index===0)original=programOutput?.program
      console.log(JSON.stringify({index,arm:'fresh',...usage,ms:performance.now()-start,programOutput,answer:answer.text,accepted:!!answer.work?.actions.includes('reviewed')}))
    }catch(error){
      console.log(JSON.stringify({index,arm:'fresh',...usage,ms:performance.now()-start,failed:true}))
      if(!(error instanceof Error&&error.message==='Study ceiling'))throw error
    }
  }
}
