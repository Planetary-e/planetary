import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {dispatch,type Role} from '../src/dispatch.ts'
import {projectWork} from '../src/eight/work.ts'
import {conversationText,type ProjectTurn} from '../src/eight/mac-roles.ts'
import {recent} from '../src/eight/tool-discovery.ts'
import {hour} from '../src/policy.ts'
import {studyTurns} from './eleven-study.ts'
import {owners,meter} from './eleven-preserve.ts'
import type {Ask} from './eleven-discovery.ts'

// Same chat projection and dispatcher as the Mac, with isolated research
// requests in place of product authentication. No scoring or implicit adoption.
export async function personal(ask:Ask,record:(r:object)=>void){
  await run(ask,record,owners(),false)
}

export async function prose(ask:Ask,record:(r:object)=>void){
  const cases=studyTurns().map(turns=>({messages:turns.filter(([d])=>[15,16,18].includes(d)).map(([,s])=>s)}))
  cases.push({messages:[
    'Suggest one short title for an imaginary seaside poem.',
    'How many minutes pass between 08:15 and 09:00 on the same morning?',
    'Give one plain sentence explaining why a mirror fogs up.'
  ]})
  for(const [owner,{messages}] of cases.entries()){
    const history:{user:string,assistant:string}[]=[]
    for(const [index,message] of messages.entries()){
      const m=meter(ask)
      const raw=await m.send('direct',history.length?'Answer the current message. Prior conversation is context only. '+JSON.stringify({history,message}):message)
      const text=JSON.parse(raw).answer
      record({owner,index,arm:'direct',...m.report(),text})
      history.push({user:message,assistant:text})
    }
  }
  await run(ask,record,cases,true)
}

export async function freshProse(ask:Ask,record:(r:object)=>void){
  const bytes=readFileSync(new URL('./eleven-fresh.json',import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'662bc024e91e5c6ef5981d212b0972bd2637dc21754b6b02642ecf74bab90fc1')
  const bank:string[][]=JSON.parse(bytes.toString())
  assert(bank.length===4&&bank.every(s=>s.length===3&&s.every(m=>typeof m==='string'&&m.trim()===m)))
  for(const [owner,messages] of bank.entries()){
    await run(ask,row=>record({...row,owner}),[{messages}],true)
    const history:{user:string,assistant:string}[]=[]
    for(const [index,message] of messages.entries()){
      const m=meter(ask)
      const raw=await m.send('direct','Answer the current message. Prior conversation is context only. '+JSON.stringify({history,message}))
      const text=JSON.parse(raw).answer
      record({owner,index,arm:'direct',...m.report(),text})
      history.push({user:message,assistant:text})
    }
  }
}

async function run(ask:Ask,record:(r:object)=>void,series:{messages:string[]}[],study:boolean){
  for(const [owner,{messages}] of series.entries()){
    const thread:ProjectTurn[]=[]
    const route='research'
    let occupied=false
    for(const [index,message] of messages.entries()){
      const at=(study?[15,16,18][index]:index+1)*24*hour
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
