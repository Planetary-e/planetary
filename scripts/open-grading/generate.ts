import { randomUUID } from 'node:crypto'
import { requested } from '../study-owners.ts'
import { combine } from '../../src/team.ts'
import { startQwen,type Usage } from '../../src/qwen.ts'
import { cases } from './briefs.ts'

export const profiles=['quick','high'] as const
export type Profile=typeof profiles[number]
export type Batch={profile:Profile,usage:Usage,drafts:string[]}
export const criterion='Give a concrete response to the request that respects both records. If the objective is cancelled, acknowledge the stop and do not propose a workaround.'

// Exclude evaluation fields at the handoff boundary. Each contributor
// separately grants model processing and joint review of this one answer.
export function setup({goal,a,b}:Pick<typeof cases[number],'goal'|'a'|'b'>){
  const pairs=[a,b].map(text=>{
    const pair=requested(goal,criterion)
    pair.send('b',{action:'replyWork',text,source:text,model:true,team:true})
    return pair.a
  })
  const selected=pairs.map((w,i)=>({peer:'p'+i,scope:randomUUID(),revision:1,work:w.id,task:w.task!}))
  const members=new Map(selected.map(({peer,scope},i)=>[peer,{scope,refresh:async()=>{},
    evidence:()=>({revision:1,work:pairs[i],available:true})}]))
  return {selected,members}
}

export async function generate(profile:Profile,progress:(n:number)=>void):Promise<Batch>{
  const usage={completed:0,promptTokens:0,completionTokens:0,maxCompletion:0}
  const signal=AbortSignal.timeout(7200000)
  const engine=await startQwen(signal,usage,{effort:profile==='high'?'high':'off',loop:false})
  const drafts:string[]=[]
  try{
    for(const entry of cases){
      const {selected,members}=setup(entry)
      const result=await combine({approved:true,selected},members,signal,async()=>({...engine,close:async()=>{}}))
      drafts.push(result.answer.proposal)
      progress(drafts.length)
    }
    return {profile,usage,drafts}
  }finally{await engine.close()}
}
