import { isDeepStrictEqual } from 'node:util'
import { dispatch,shared,type Role,type Stage } from '../src/dispatch.ts'
import { requireThat } from '../src/policy.ts'
import { cases,evidence } from './dispatch-bank.ts'
import { read,ready,save } from './dispatch-store.ts'

// Post-hoc checks. Neither the expected label nor a score enters selection.
// Require the entire projected job to match for the same case and role.
const variants={
  fastJudge:{talker:'high',judge:'off',doer:'high',reviewer:'high'},
  twoRoles:{talker:'high',judge:'judge',doer:'reviewer',reviewer:'reviewer'}
}
type Call={role:Role,input:object,output:string,ms:number}
for(const [variant,source] of Object.entries(variants)){
  for(const n of cases.keys()){
    const key=variant+'-'+n
    if(ready(key))continue
    const stages:Stage[]=[],calls:Call[]=[]
    const agents=shared({async choose(){throw Error()}})
    for(const role of Object.keys(agents) as Role[])agents[role]={async choose(input){
      const recorded=read(source[role]+'-'+n).calls as Call[]
      const match=recorded.find(c=>c.role===role&&isDeepStrictEqual(input,c.input))
      requireThat(match,'Missing exact replay for '+key+' '+role)
      calls.push(match)
      return match.output
    }}
    const result=await dispatch(agents,()=>evidence(n),AbortSignal.timeout(1000),s=>stages.push(s))
    save(key,{calls,result,stages})
  }
}
