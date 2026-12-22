import { change,display,fresh } from '../src/objective/workspace.ts'
import assert from 'node:assert/strict'
import { assistant,type Command,type Setup } from '../src/eight/assistant.ts'

// Fictional owner and technician, with the same evidence in both arms.
// The technician will not estimate setup time until the input is specified.
export const goal='Organize a marine acoustics pilot with a technician and a commercial partner'
export const criterion='Identify a feasible joint rehearsal for the tidal archive demonstration'
export const question='Which rehearsals could you support for the public sound demonstration?'
export const partial='I could bring a hydrophone. Do you need live capture or a replay?'
export const response='A replay works if it includes a calibration check. What days and durations fit?'
export const offer='Replay with calibration: Wednesday 30 minutes or Friday 15 minutes.'
export const blocked='I need to know whether live capture is required before I can suggest times.'
export const clarification={kind:'clarify',approved:true,text:partial} as const
export const counter={kind:'respond',approved:true,text:response} as const

// Test-only check of the intersection of two offers. No automatic forwarding,
// booking or inference of consent. The email text never goes to the technician.
export function feasible(technician:string,guest:string){
  const limit=guest.match(/(\d+) minutes on (\w+)/)
  if(!limit||!technician.startsWith('Replay with calibration:'))return []
  return [...technician.matchAll(/(\w+) (\d+) minutes/g)]
    .filter(([,day,minutes])=>day===limit[2]&&Number(minutes)<=Number(limit[1]))
    .map(([slot])=>slot)
}

// Separate Alpha 8 participant. All inference adapters are synthetic. Only
// the technician's own notes may enter the writer, never incoming messages.
export type Source='device'|'server'|'chatgpt'
export async function technician(source:Source='device'){
  const now=Date.now(),signal=new AbortController().signal
  const state=await change(fresh(now),{kind:'new',goal:'Support local acoustic demonstrations',
    criterion:'Quote setup time once the input is known'},now,signal)
  const brief='Offer a calibrated replay on Wednesday in 30 minutes or Friday in 15.'
  const calls:Source[]=[]
  function fake(adapter:Source,text:string){
    calls.push(adapter)
    const result=text.includes(brief)?offer:JSON.stringify({answer:'Please reserve 7 pads.',evidence:['A','B']})
    return {text:result,input:0,output:0}
  }
  const setup:Setup={
    device:{arch:'mock',os:'mock',cpu:'mock',accelerator:'none',ram:0,free:0,local:['gemma']},
    local:async(_,text)=>fake('device',text),
    server:{address:'http://127.0.0.1:1',discover:async()=>['lab'],generate:async(_,text)=>fake('server',text)},
    chat:{
      status:()=>({state:'authorized',profile:'fixture',models:['mock'],displayNames:{mock:'Test'}}),
      start:async()=>{throw Error('No external login')},disconnect:async()=>true,close(){},discover:async()=>['mock'],
      generate:async({text})=>fake('chatgpt',text)
    }
  }
  const node=assistant('unused',{readChoices:()=>undefined,saveChoices(){}},setup)
  const run=(cmd:Command)=>node.run(cmd,display(state,now),signal)
  try{
    await run({op:'configure',prefs:{priority:'private',share:'each',categories:[],euros:0}})
    if(source==='server')await run({op:'server'})
    const role='drafting',id=node.status().resources.find(item=>item.source===source)!.id
    const draft=async(phase:'onboarding'|'project')=>{
      const preview=(await run({op:'preview',role,phase,id,...(phase==='project'?{brief}:{})})).preview!
      assert(![goal,criterion,question,partial,response].some(text=>preview.text.includes(text)))
      return run({op:'approve',ticket:preview.ticket,approved:true,allowance:true,own:true})
    }
    await draft('onboarding')
    await run({op:'select',role,id})
    return async (reply?:string)=>{
      try{
        if(reply!==response)return blocked
        const {result}=await draft('project')
        assert.deepEqual(calls,[source,source])
        assert.equal(result!.source,source)
        return result!.text
      }finally{node.close()}
    }
  }catch(error){node.close();throw error}
}
