import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {dispatch,type Role} from '../src/dispatch.ts'
import {hour} from '../src/policy.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {execution} from '../src/eight/execution.ts'
import {conversationText,isHandoff,type ProjectTurn} from '../src/eight/mac-roles.ts'
import {discovery,recent} from '../src/eight/tool-discovery.ts'
import {projectWork} from '../src/eight/work.ts'
import {author} from '../src/tools/software.ts'
import {suggestBlank} from '../src/tools/record-view.ts'
import {meter} from './eleven-preserve.ts'
import {Ceiling,type Ask} from './eleven-discovery.ts'

export function discoveryBank(emergence=false){
  if(emergence){
    const raw=readFileSync(new URL('./twelve-emergence.json',import.meta.url))
    assert.equal(createHash('sha256').update(raw).digest('hex'),'211c443df702bd388688a4607906b078f184af246203b9380a5568520decde97')
    const messages:string[][]=JSON.parse(raw.toString())
    assert(messages.length===3&&messages.every(s=>s.length===3))
    return messages
  }
  const raw=readFileSync(new URL('./twelve-discovery.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),'5a011013d0413e613b694c37bfe87848c63d667a2153bf1b9e1c0f519aebb943')
  const bank:string[][]=JSON.parse(raw.toString())
  assert(bank.length===3&&bank.every(s=>s.length===3))
  return bank
}

// EXP-163 research transport. The model never receives project storage,
// evaluator cases or another project's conversation. No tool is adopted.
export async function discoverApps(ask:Ask,record:(row:object)=>void,emergence=false){
  for(const [owner,messages] of discoveryBank(emergence).entries()){
    let clock=Date.now()
    const state=await change(fresh(clock,true),{kind:'new',goal:messages[0],criterion:''},clock,new AbortController().signal)
    const project=state.selected!,route='research'
    const thread:ProjectTurn[]=[]
    state.goals[0].thread=thread
    let stored:ReturnType<Parameters<typeof execution>[0]['storage']['read']>
    const queue=execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>clock,
      storage:{read:()=>structuredClone(stored),save:value=>{stored=structuredClone(value)}}})
    try{
      for(const [index,message] of messages.entries()){
        clock+=index?24*hour:0
        const pair=queue.occupied(project)?undefined:recent(thread,message,clock,route)
        const {history}=JSON.parse(conversationText(message,route,thread).text)
        const prior=queue.snapshot().software?.offer
        let attempted=0,grammar=false,repeat=false,blank=false,builds=0
        const decisions:string[]=[]
        const m=meter(async job=>{
          if(attempted===(emergence?8:6))throw new Ceiling()
          attempted++
          return ask(job)
        })
        const report=(fields:object)=>{
          const {steps,ms,input,output}=m.report()
          record({owner,index,history:history.length,eligible:!!pair,grammar,repeat,blank,builds,
            ...(emergence&&{decisions}),steps:steps.slice(0,attempted),input,output,ms:Math.round(ms),...fields})
        }
        const role=(name:Role)=>({async choose(job:unknown){
          const {instructions}=job as {instructions:string}
          grammar||=name==='doer'&&instructions.includes(author)
          repeat||=name==='doer'&&instructions.includes(discovery)
          blank||=name==='reviewer'&&instructions.includes(suggestBlank)
          const raw=await m.choose(name,job,history)
          if(name==='doer'&&JSON.parse(raw).action==='build')builds++
          if(emergence){
            const r=JSON.parse(raw)
            const choice=r.action??r.decision??r.route??r.mode
            decisions.push(typeof choice==='string'&&/^[a-z]{1,14}$/.test(choice)?choice:'unknown')
          }
          return raw
        }})
        try{
          const answer=await dispatch({talker:role('talker'),judge:role('judge'),doer:role('doer'),reviewer:role('reviewer')},
            ()=>({objective:message,knowledge:[]}),m.signal,()=>{},undefined,undefined,
            {message,handoff:'status',reply:()=>{},work:projectWork(message,()=>{},undefined,'off',true,true,pair)})
          const text=[answer.text,answer.question].filter(Boolean).join(' ')
          const work=structuredClone(answer.work),tool=work?.software
          if(work){delete work.software;delete work.sheet}
          const turn:ProjectTurn={message,answer:text,at:clock,route,source:'chatgpt',work,
            ...(isHandoff(answer.route)&&{paused:true})}
          thread.push(turn)
          if(tool)queue.proposeTool(project,turn,tool)
          else await queue.observe(project,turn)
          const shelf=queue.snapshot().software
          assert(!shelf?.active)
          const offer=shelf?.offer
          report({text,route:answer.route,actions:work?.actions??[],candidate:tool?.program.runtime??null,
            offer:offer&&offer.id!==prior?.id?{program:offer.program,example:offer.example,text:offer.text,...(emergence&&{sources:offer.learnedFrom?.length??0})}:null})
        }catch(error){
          report({stopped:error instanceof Ceiling?'turn ceiling':m.report().unavailable?'provider':'workflow'})
          if(!(error instanceof Ceiling))throw error
        }
      }
    }finally{await queue.close()}
  }
}
