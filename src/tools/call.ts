import { authorize, requireThat, type Grant, type Scope } from '../policy.ts'
import { discover,validate,type Request,type Program } from './contract.ts'
import { identify,invoke,type Revision } from './runner.ts'

export type Entry={program:Program,revision:Revision}
export function callScope(owner:string,task:string,request:Request,entry?:Entry):Scope{
  validate(request)
  requireThat(!entry||entry.program.goal===request.goal)
  const recipient=entry?identify(entry.program)+'/'+entry.revision:'built-in'
  return {owner,task,operation:discover(request.goal).id,channel:'local',recipient,
    purpose:'private assignment preview',payload:JSON.stringify(request)}
}

// A model proposes the operation name only. The owner selects the inputs,
// tool version, goal and deadline. Grants never travel with a package.
export function caller(owner:string,clock=Date.now){
  const used=new WeakSet<Grant>()
  return async function call(task:string,requested:string,input:Request,entry:Entry|undefined,
    grant:Grant,signal?:AbortSignal){
    const scope=callScope(owner,task,input,entry)
    const expires=grant.expires
    function check(){
      requireThat(expires===grant.expires)
      requireThat(requested===scope.operation)
      authorize(grant,scope,clock())
    }
    check()
    requireThat(!used.has(grant))
    used.add(grant)
    const result=await invoke(input,entry?.program,entry?.revision,signal)
    check()
    return result
  }
}
