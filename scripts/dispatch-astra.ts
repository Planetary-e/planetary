import { createHash } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { dispatch,shared,type Role,type Stage } from '../src/dispatch.ts'
import { formatJob,startQwen } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'
import { cases,evidence,transfer } from './dispatch-bank.ts'
import { simulate } from './synthetic-session.ts'
import * as store from './dispatch-store.ts'

requireThat(process.argv[3]==='roles'&&process.argv[4]==='--send-synthetic-only')
const {read,ready,save}=store
type Call={input:unknown,output:string,role:Role,ms:number}
let worker:Awaited<ReturnType<typeof startQwen>>|undefined
const roles=['talker','judge','doer','reviewer'] as const
const config={effort:'high' as const,loop:true}
const digest=(input:unknown)=>createHash('sha256').update(JSON.stringify(input)).digest('hex')
async function run(n:number,replace:Role|'all'|'twoRoles',original:Call[]){
  const key=replace+'-'+n
  if(ready(key))return
  const agents=shared({async choose(){throw Error()}})
  const calls:Call[]=[],stages:Stage[]=[]
  for(const role of roles)agents[role]={async choose(input,signal){
    const fromAstra=role===replace||replace==='all'||(replace==='twoRoles'&&(role==='judge'||role==='reviewer'))
    const id=(fromAstra?'astra':'delta')+'-'+digest([n,role,input])
    let output:string,ms:number
    if(fromAstra){
      const job=formatJob(input,config)
      const {instructions,data}=input as {instructions:string,data:string}
      const [answer]=await simulate(store,id,role==='talker'?'low':'high',instructions,[JSON.parse(data)],
        job.response_format.json_schema.schema.properties)
      output=JSON.stringify(answer)
      ms=read(id).ms
    }else{
      const cached=original.find(c=>c.role===role&&digest(c.input)===digest(input))
      if(!cached&&!ready(id)){
        // A changed upstream message needs a new downstream evaluation.
        worker??=await startQwen(AbortSignal.timeout(5400000),undefined,config)
        const start=performance.now()
        save(id,{output:await worker.choose(input,signal),ms:Math.round(performance.now()-start)})
      }
      ;({output,ms}=cached??read(id))
    }
    calls.push({input,output,ms,role})
    return output
  }}
  const result=await dispatch(agents,()=>evidence(n),AbortSignal.timeout(600000),s=>stages.push(s))
  save(key,{result,stages,calls})
  console.log(key,result.route)
}
async function lane(ids:number[]){
  for(const n of ids)await run(n,'all',[])
}
async function swaps(){
  for(const n of cases.keys()){
    for(let i=0;i<2400&&!ready('high-'+n);i++)await wait(1000)
    const original=read('high-'+n)
    if(transfer)await run(n,'twoRoles',original.calls)
    else for(const role of roles)await run(n,role,original.calls)
  }
}
// Complete all-Astra before swaps so identical role inputs share one response.
try{
  const ids=[...cases.keys()]
  await Promise.all([0,1,2].map(i=>lane(ids.filter(n=>n%3===i))))
  await swaps()
}finally{await worker?.close()}
