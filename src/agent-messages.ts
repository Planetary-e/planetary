import { randomUUID } from 'node:crypto'
import { exact,identifier } from './connection.ts'
import { requireThat } from './policy.ts'

export type Role='talker'|'judge'|'doer'|'reviewer'
export type Stage='accepted'|'intake'|'judgment'|'draft'|'review'|'revision'|'tool'
export type Progress={task:string,sequence:number,stage:Stage}
export type Engine={choose(input:unknown,signal:AbortSignal):Promise<string>}
export type Agents=Record<Role,Engine>
export type RoleRequest={
  type:'reason.request',task:string,sequence:number,to:Role,job:object
}
export type RoleReply={
  type:'reason.result',task:string,sequence:number,from:Role,output:string
}
export type Delivery=(message:RoleRequest,signal:AbortSignal)=>Promise<RoleReply>

// The local adapter owns message metadata. Only a job's projected payload
// reaches inference. No provider, workspace or peer identifier goes with it.
export function localDelivery(agents:Agents):Delivery{
  return async({task,sequence,to,job},signal)=>{
    signal.throwIfAborted()
    const output=await agents[to].choose(job,signal)
    return {type:'reason.result',from:to,task,sequence,output}
  }
}

export function conversation(deliver:Delivery,signal:AbortSignal,task:string=randomUUID()){
  identifier(task)
  let sequence=0
  return async(to:Role,job:object)=>{
    signal.throwIfAborted()
    const id=++sequence
    const reply=await deliver({type:'reason.request',task,sequence:id,to,job},signal)
    signal.throwIfAborted()
    exact(reply,'from,output,sequence,task,type')
    requireThat(reply.type==='reason.result'&&reply.from===to&&reply.task===task&&reply.sequence===id&&
      typeof reply.output==='string'&&Buffer.byteLength(reply.output)<=65536,'Invalid role response. Review this task again.')
    return reply.output
  }
}
