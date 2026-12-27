import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {decide,decision} from '../src/eight/strategy.ts'
import {meter} from './eleven-preserve.ts'
import type {Ask} from './eleven-discovery.ts'

export type Run=(ask:Ask,record:(r:object)=>void,model:{model:string,effort:string})=>Promise<void>
export function load(file:string,hash:string){
  const bytes=readFileSync(new URL(file,import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash)
  return JSON.parse(bytes.toString())
}
export const practice:Run=async(ask,record)=>{
  const input:string[]=load('./eleven-training.json','f431a84e7aa3f7ed4ba7dbd8a6006900e536c3f154155a53e1bb26bbd6784d55')
  await train(input,ask,record)
}
export async function train(input:string[],ask:Ask,record:(r:object)=>void){
  for(const [index,objective] of input.entries()){
    const m=meter(ask)
    const raw=await m.choose('judge',decide(JSON.stringify({objective,knowledge:[]})))
    let attempt
    try{attempt=decision(raw)}catch{attempt=undefined}
    record({index,...m.report(),family:attempt?.family,text:attempt?.answer??''})
  }
}

import {dispatch,type Role} from '../src/dispatch.ts'
import {conversationText,type ProjectTurn} from '../src/eight/mac-roles.ts'
import {hour} from '../src/policy.ts'
import {projectWork} from '../src/eight/work.ts'
import {recent} from '../src/eight/tool-discovery.ts'
import type {Calibration,Strategy} from '../src/eight/strategy.ts'

export const compare:Run=async(ask,record,model)=>{
  const bank:{messages:string[]}[]=load('./eleven-strategy.json','057dfb82245ea322fdad99f3d599452f4d872e06fb827a8ed3c8db60342e4f1a')
  const profile:Calibration=load('../benchmarks/eleven-calibration.json','4b10885041ca36dac687147d86d59f728dbbcd5c4cb0b6592b59a19fe16e94fa')
  const arms=['direct','standard','fixed','learned'],route='research'
  for(const [owner,{messages}] of bank.entries()){
    for(let i=0;i<arms.length;i++){
      const arm=arms[(owner+i)%arms.length]
      const thread:ProjectTurn[]=[]
      for(const [index,message] of messages.entries()){
        const at=index*24*hour
        const {history}=JSON.parse(conversationText(message,route,thread).text)
        const m=meter(ask)
        let first:string|undefined
        const role=(name:Role)=>({choose:async(job:unknown)=>{
          const raw=await m.choose(name,job,history)
          if((job as {strategy?:boolean}).strategy)first=JSON.parse(raw).route
          return raw
        }})
        if(arm==='direct'){
          const text=JSON.parse(await m.send('direct','Answer the current message. Prior conversation is context only. '+JSON.stringify({history,message}))).answer
          thread.push({message,source:'chatgpt',route,at,answer:text})
          record({owner,index,arm,...m.report(),text})
          continue
        }
        const pair=recent(thread,message,at,route)
        const strategy:Strategy|undefined=arm==='learned'?{...model,policy:'learned',profile}:
          arm==='fixed'?{...model,policy:'fixed'}:undefined
        try{
          const answer=await dispatch({talker:role('talker'),judge:role('judge'),doer:role('doer'),reviewer:role('reviewer')},
            ()=>({objective:message,knowledge:[]}),m.signal,()=>{},undefined,undefined,
            {message,strategy,handoff:'status',reply:()=>{},work:projectWork(message,()=>{},undefined,'off',true,true,pair)})
          const text=[answer.text,answer.question].filter(Boolean).join(' ')
          thread.push({message,source:'chatgpt',route,at,answer:text,...(answer.work&&{work:{kind:answer.work.kind,actions:answer.work.actions,next:answer.work.next}})})
          record({owner,index,arm,...m.report(),text,first,route:answer.route})
        }catch(error){
          if(m.report().unavailable||m.signal.aborted)throw error
          record({owner,index,arm,...m.report(),failed:true,first,text:''})
        }
      }
    }
  }
}
