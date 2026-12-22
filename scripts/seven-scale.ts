import { createHash } from 'node:crypto'
import { mkdirSync,readFileSync,readdirSync,realpathSync,statSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { formatJob,formatCollaboration,startCPUStudy,type Usage } from '../src/qwen.ts'
import { prompt,type Job } from '../src/seven.ts'
import { gradeOutput,jobFor,roles } from './alpha-five-preflight.ts'
import { answer } from './seven-paired.ts'

const hashes={
  input:'6a57616214fdeaaef8d11231d80e92091461ae217e02c57dbccb20f01d9c6daf',
  key:'008b3ca58e28631362bdb8dfd860d1acf03db1a69043488ddfa7703b94c6da97',
  work:'73c05b2608356bdc19f8ba67b5e2acb1c4afbfbf2c6e6818502bfa0600c06439',
  rubric:'2a7f0869b381b0da3236880efec9cccf7a49368ced95465278dced9ce0a72179'
}
export function fixture<T>(id:keyof typeof hashes):T[]{
  const bytes=readFileSync(new URL('../benchmarks/alpha-7-scale-'+id+'.json',import.meta.url))
  requireThat(createHash('sha256').update(bytes).digest('hex')===hashes[id])
  const data=JSON.parse(bytes.toString())
  requireThat(Array.isArray(data)&&data.length===(id==='work'||id==='rubric'?4:12))
  return data
}
const models=['gpt-6-luna','gpt-6.1-terra','gpt-6.2-sol','gpt-6.3-astra']
export const profiles=[...['low','high'].flatMap(effort=>models.map(model=>({model,effort}))),
  {model:models[0],effort:'max'}]
export const controls=[{model:'gemma',effort:'off'},{model:'gemma',effort:'medium'},{model:'9b',effort:'medium'}] as const
export const tasks=Array.from({length:16},(_,i)=>i<12?roles[i%4]:'deliver')
export function bank(){
  const examples=fixture<Parameters<typeof jobFor>[0]>('input')
  const keys=fixture<Parameters<typeof gradeOutput>[1]>('key')
  const work=fixture<{objective:string,documents:string[],received:[]}>('work')
  return tasks.map((kind,index)=>{
    if(kind==='deliver'){
      const input=work[index-12]
      requireThat(Object.keys(input).sort().join()==='documents,objective,received'&&input.received.length===0)
      const task:Job={stage:'deliver',input}
      return {job:formatCollaboration(task),local:{deliver:true,...prompt(task)},evaluate(raw:string){
        try{
          const {artifact}=answer(task,raw)
          requireThat(artifact.trim()&&artifact.length<=6000)
          return {grade:'blind',artifact}
        }catch{return {grade:'invalid'}}
      }}
    }
    const p=examples[index],k=keys[index]
    requireThat(p.kind===kind&&k.kind===kind)
    const local=jobFor(p)
    return {job:formatJob(local),local,evaluate:(raw:string)=>({grade:gradeOutput(p,k,raw)})}
  })
}
export function workspace(path:string){
  const root=realpathSync(path)
  requireThat(/^\/private\/tmp\/planetary-seven-[a-zA-Z0-9.-]+$/.test(root)&&!(statSync(root).mode&0o077))
  return root
}
export function schedule(){
  const order=[0,1,2,3,12,4,5,6,7,13,8,9,10,11,14,15]
  return order.flatMap((index,i)=>profiles.map((_,j)=>({index,profile:(j+i)%profiles.length})))
}
type Reply={input:number,output:number,raw:string}
type Request=(job:ReturnType<typeof formatJob>,profile:{model:string,effort:string},signal:AbortSignal)=>Promise<Reply>
type Cell={input?:number,output?:number,ms:number,grade:string,artifact?:string}
function save(dir:string,profile:number,index:number,cell:Cell){
  writeFileSync(join(dir,profile+'-'+index+'.json'),JSON.stringify(cell),{mode:0o600,flag:'wx'})
}
export function remaining(files:string[]){
  const done=new Set(files)
  const queue=schedule().filter(({profile,index})=>!done.has(profile+'-'+index+'.json'))
  requireThat(done.size>0&&queue.length+done.size===144&&queue.length>0)
  return queue
}
export async function externalStudy(path:string,request:Request,resume=false){
  const dir=join(workspace(path),'reference')
  const cases=bank()
  if(resume)requireThat(realpathSync(dir)===dir&&!(statSync(dir).mode&0o077))
  else mkdirSync(dir,{mode:0o700})
  const queue=resume?remaining(readdirSync(dir)):schedule()
  const pending=queue.length
  const stop=new AbortController()
  let done=0
  async function lane(){
    while(queue.length&&!stop.signal.aborted){
      const {index,profile}=queue.shift()!
      const {job,evaluate}=cases[index]
      const start=performance.now()
      try{
        const {raw,input,output}=await request(job,profiles[profile],
          AbortSignal.any([stop.signal,AbortSignal.timeout(150000)]))
        save(dir,profile,index,{...evaluate(raw),input,output,ms:Math.round(performance.now()-start)})
        if(++done%9===0)console.log('Reference calls completed',done)
      }catch{
        stop.abort()
        save(dir,profile,index,{grade:'interrupted',ms:Math.round(performance.now()-start)})
        throw Error('Reference stopped at profile '+profile+', case '+index)
      }
    }
  }
  const ends=await Promise.allSettled([lane(),lane()])
  for(const end of ends)if(end.status==='rejected')throw end.reason
  requireThat(done===pending)
}

async function localStudy(path:string){
  const dir=join(workspace(path),'local')
  const cases=bank()
  mkdirSync(dir,{mode:0o700})
  for(const [profile,{model,effort}] of controls.entries()){
    for(const deliver of [false,true]){
      const usage:Usage={promptTokens:0,completionTokens:0,completed:0,maxCompletion:0}
      const start=performance.now()
      const engine=await startCPUStudy(model,AbortSignal.timeout(20*60000),usage,effort,deliver?()=>{}:undefined)
      console.log(model,effort,deliver?'drafts':'checks','startup ms',Math.round(performance.now()-start))
      try{
        for(const [index,{local,evaluate}] of cases.entries()){
          if((tasks[index]==='deliver')!==deliver)continue
          const began=performance.now(),before={...usage}
          let result:Omit<Cell,'ms'>
          try{
            const raw=await engine.choose(local,AbortSignal.timeout(150000))
            requireThat(usage.completed===before.completed+1)
            result={...evaluate(raw),input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens}
          }catch{result={grade:'invalid'}}
          save(dir,profile,index,{...result,ms:Math.round(performance.now()-began)})
        }
      }finally{await engine.close()}
    }
  }
}
if(import.meta.main){
  requireThat(process.argv.length===4&&process.argv[2]==='--synthetic-only')
  await localStudy(process.argv[3])
}
