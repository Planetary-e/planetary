import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {dispatch,type Role} from '../src/dispatch.ts'
import {conversationText,type ProjectTurn} from '../src/eight/mac-roles.ts'
import {hour} from '../src/policy.ts'
import {recent} from '../src/eight/tool-discovery.ts'
import {effort} from '../src/eight/effort.ts'
import {projectWork} from '../src/eight/work.ts'
import {meter} from './eleven-preserve.ts'
import type {Ask} from './eleven-discovery.ts'

export async function routing(ask:Ask,record:(r:object)=>void){
  const bytes=readFileSync(new URL('./eleven-handoffs.json',import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'c3214d4dd04e9fe5d7c428638f6b3bcfe66207addc29601a1e42ffbfd398722e')
  const bank:{messages:string[]}[]=JSON.parse(bytes.toString())
  const arms=['direct','standard','adaptive'],route='research'
  for(const [owner,{messages}] of bank.entries()){
    for(let i=0;i<arms.length;i++){
      const arm=arms[(owner+i)%arms.length]
      const thread:ProjectTurn[]=[]
      let occupied=false
      for(const [index,message] of messages.entries()){
        const at=index*24*hour
        const {history}=JSON.parse(conversationText(message,route,thread).text)
        const m=meter(ask)
        const role=(name:Role)=>({choose:(job:unknown)=>m.choose(name,job,history)})
        if(arm==='direct'){
          const text=JSON.parse(await m.send('direct','Answer the current message. Prior conversation is context only. '+JSON.stringify({history,message}))).answer
          thread.push({message,source:'chatgpt',route,at,answer:text})
          record({owner,index,arm,...m.report(),text})
          continue
        }
        const pair=occupied?undefined:recent(thread,message,at,route)
        const policy=arm==='adaptive'?effort(message,history,pair):undefined
        try{
          const answer=await dispatch({talker:role('talker'),judge:role('judge'),doer:role('doer'),reviewer:role('reviewer')},
            ()=>({objective:message,knowledge:[]}),m.signal,()=>{},undefined,undefined,
            {message,effort:policy,reply:()=>{},work:projectWork(message,()=>{},undefined,'off',true,true,pair)})
          const text=[answer.text,answer.question].filter(Boolean).join(' ')
          const work=structuredClone(answer.work)
          if(work){
            occupied||=!!work.software||!!work.sheet
            delete work.software
            delete work.sheet
          }
          thread.push({message,source:'chatgpt',route,at,answer:text,work})
          record({owner,index,arm,...m.report(),text,policy,route:answer.route})
        }catch(error){
          if(m.report().unavailable||m.signal.aborted)throw error
          record({owner,index,arm,...m.report(),failed:true,policy,text:''})
        }
      }
    }
  }
}
