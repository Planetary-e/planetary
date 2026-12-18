import { randomUUID } from 'node:crypto'
import { requested } from '../study-owners.ts'
import { combine } from '../../src/team.ts'
import { startQwen,type Usage } from '../../src/qwen.ts'
import { transfer } from './transfer.ts'
import { bank,type Case } from './bank.ts'

export const profiles=['quick','high'] as const
export type Profile=typeof profiles[number]
export type Batch={profile:Profile,usage:Usage,proposals:string[]}
type Worker=Awaited<ReturnType<typeof startQwen>>

// Match the two-owner approvals and exact job projection of EXP-053.
// Neither the oracle nor the grading code participates in inference.
async function draft(item:Case,worker:Worker,signal:AbortSignal){
  const pairs=item.records.map(({text})=>{
    const pair=requested(item.objective,item.criteria)
    pair.send('b',{action:'replyWork',text,source:text,model:true,team:true})
    return pair.a
  })
  const selected=pairs.map((w,i)=>({peer:'p'+i,scope:randomUUID(),revision:1,work:w.id,task:w.task!}))
  const refresh=async()=>{}
  const members=new Map(selected.map(({peer,scope},i)=>[peer,{scope,refresh,
    evidence:()=>({revision:1,work:pairs[i],available:true})}]))
  const team=await combine({approved:true,selected},members,signal,async()=>({...worker,close:refresh}))
  return team.answer.proposal
}

export async function generate(profile:Profile,progress:(n:number)=>void,stage:'all'|'transfer'='all'):Promise<Batch>{
  const signal=AbortSignal.timeout(5400000)
  const usage={completed:0,promptTokens:0,completionTokens:0,maxCompletion:0}
  const engine=await startQwen(signal,usage,{effort:profile==='high'?'high':'off',loop:false})
  const proposals:string[]=[]
  try{
    for(const item of stage==='all'?[...bank,...transfer]:transfer){
      proposals.push(await draft(item,engine,signal))
      progress(proposals.length)
    }
    return {profile,usage,proposals}
  }finally{await engine.close()}
}
