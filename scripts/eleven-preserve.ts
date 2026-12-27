import {decisionFormat} from '../src/eight/strategy.ts'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import type {Ask} from './eleven-discovery.ts'
import {projectWork} from '../src/eight/work.ts'

export function owners(){
  const raw=readFileSync(new URL('./eleven-blind.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),'d3042dcc2671aa7d8fb60f30cda85f04e8c46c1caf260b0fd134e8c79287fd9a')
  const bank:{messages:string[],memory:string,method:string}[]=JSON.parse(raw.toString())
  for(const entry of bank)entry.messages=entry.messages.map(s=>s.replace(/\n/g,' '))
  return bank
}
const keys={strategy:['route','question','answer'],direct:['answer'],talker:['mode','reply'],judge:['route','question'],doer:['action','proposal','evidence','question','next'],reviewer:['decision','feedback']}
const formats={talker:'Return mode (chat or delegate) and reply.',judge:'Return route (local, memory, owner, peer, compute, permission or stop) and question.',
  doer:'Return action (answer, draft, build, calculate, compare, read, research, outreach or schedule), proposal, evidence, question and next. Use none for absent fields.',
  reviewer:'Return decision (accept, revise or ask) and feedback.'}

export function meter(ask:Ask){
  const usage={input:0,output:0,steps:[] as string[]}
  const signal=AbortSignal.timeout(600000),start=performance.now()
  let unavailable=false
  async function send(role:keyof typeof keys,content:string){
    signal.throwIfAborted()
    const required=keys[role]
    const schema={type:'object',additionalProperties:false,required,properties:Object.fromEntries(required.map(x=>[x,{type:'string'}]))}
    usage.steps.push(role)
    try{
      const answer=await ask({messages:[{content}],response_format:{json_schema:{schema}}})
      usage.input+=answer.input
      usage.output+=answer.output
      return answer.raw
    }catch(error){unavailable=true;throw error}
  }
  return {signal,send,report:()=>({...usage,ms:performance.now()-start,unavailable}),
    async choose(role:keyof typeof formats,job:unknown,history:unknown[]=[]){
      const {instructions,data}=job as {instructions:string,data:string}
      const fields=JSON.parse(data)
      if(role!=='talker'&&history.length)fields.history=history
      const first=role==='judge'&&(job as {strategy?:boolean}).strategy
      return send(first?'strategy':role,['One internal step. Return exactly one JSON answer. No external actions.',instructions,first?decisionFormat:formats[role],JSON.stringify(fields)].join('\n'))
    }}
}

export async function controls(ask:Ask,record:(r:object)=>void){
  for(const [owner,{messages,memory,method}] of owners().entries()){
    for(const [index,message] of messages.entries()){
      const arms=['plain','memory','procedure']
      const cut=(owner+index)%3
      for(const arm of ['direct',...index<2?[]:[...arms.slice(cut),...arms.slice(0,cut)]]){
        const m=meter(ask)
        const result=(fields:object)=>record({owner,index,arm,...m.report(),...fields})
        try{
          if(arm==='direct'){
            const raw=await m.send('direct',message)
            result({text:JSON.parse(raw).answer})
            continue
          }
          const knowledge=arm==='plain'?[]:arm==='memory'?[memory]:[memory,method]
          const history=arm==='plain'?[]:messages.slice(0,index).map(user=>({user}))
          const response=await projectWork(message,()=>{},undefined,'off',false,true)({
            signal:m.signal,check:()=>m.signal.throwIfAborted(),route:'local',evidence:{objective:message,knowledge},
            send:(role,_,job)=>m.choose(role,job,history)})
          result({text:[response.text,response.question].filter(Boolean).join(' '),route:response.route})
        }catch(error){
          result({failed:true})
          if(m.report().unavailable)throw error
        }
      }
    }
  }
}
