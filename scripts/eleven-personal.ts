import {dispatch,type Role} from '../src/dispatch.ts'
import {projectWork} from '../src/eight/work.ts'
import {conversationText,type ProjectTurn} from '../src/eight/mac-roles.ts'
import {recent} from '../src/eight/tool-discovery.ts'
import {hour} from '../src/policy.ts'
import {owners,meter} from './eleven-preserve.ts'
import type {Ask} from './eleven-discovery.ts'

// Same chat projection and dispatcher as the Mac, with isolated research
// requests in place of product authentication. No scoring or implicit adoption.
export async function personal(ask:Ask,record:(r:object)=>void){
  for(const [owner,{messages}] of owners().entries()){
    const thread:ProjectTurn[]=[]
    const route='research'
    let occupied=false
    for(const [index,message] of messages.entries()){
      const at=(index+1)*24*hour
      const pair=occupied?undefined:recent(thread,message,at,route)
      const {history}=JSON.parse(conversationText(message,route,thread).text)
      const m=meter(ask)
      const result=(fields:object)=>record({owner,index,arm:'personal',...m.report(),...fields})
      const role=(name:Role)=>({choose:(job:unknown)=>m.choose(name,job,history)})
      try{
        const answer=await dispatch({talker:role('talker'),judge:role('judge'),doer:role('doer'),reviewer:role('reviewer')},
          ()=>({objective:message,knowledge:[]}),m.signal,()=>{},undefined,undefined,
          {message,reply:()=>{},work:projectWork(message,()=>{},undefined,'off',true,true,pair)})
        const text=[answer.text,answer.question].filter(Boolean).join(' ')
        const work=structuredClone(answer.work),tool=work?.software
        if(work){
          occupied||=!!tool||!!work.sheet
          delete work.software
          delete work.sheet
        }
        thread.push({message,source:'chatgpt',route,at,answer:text,work})
        result({text,route:answer.route,eligible:!!pair,tool:tool??null})
      }catch(error){
        result({failed:true})
        if(m.report().unavailable)throw error
      }
    }
  }
}
