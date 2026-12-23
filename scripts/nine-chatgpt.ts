// Fixed public fixtures only. No path, owner workspace, transcript or prompt argument.
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {requireThat} from '../src/policy.ts'
import type {Job} from '../src/seven.ts'
import {answer} from './seven-paired.ts'
import {project,initial,demoLimits,type World} from './nine-round.ts'
import {grade} from '../benchmarks/nine/study-grade.ts'
import {grade as workshop} from './nine-grade.ts'

const frozen={
  projects:'3a656618838147594de615d0fdcfb28c21849c3ce40438b24db1f9e4ccc32115',
  transfer:'dbaef1115d658e49e2d3761b0591bf57c98b677b93dfcb69598d56de45bef774'
}
export function fixtures(){
  return (['projects','transfer'] as const).flatMap(name=>{
    const bytes=readFileSync(new URL('../benchmarks/nine/'+name+'.json',import.meta.url))
    requireThat(createHash('sha256').update(bytes).digest('hex')===frozen[name])
    return JSON.parse(bytes.toString()) as World[]
  })
}
type Request=(job:Job,signal:AbortSignal)=>Promise<{raw:string,input:number,output:number}>
export async function network(request:Request){
  const cases=fixtures()
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  const model='gpt-6.3-astra-high'
  let attempts=0
  console.log('Private ChatGPT trial',root)
  const save=(file:string,row:object)=>writeFileSync(join(root,file+'.json'),JSON.stringify(row),{flag:'wx'})
  save('settings',{model,limits:demoLimits,method:'fresh',source:'ChatGPT via isolated Codex research sessions'})
  for(const world of cases){
    const ledger:{actor:string,stage:string,input:number,output:number,ms:number}[]=[]
    const home=join(root,world.id)
    let halted=false
    const participants=['owner',...world.peers.map(p=>p.id),...world.guest?[world.guest.id]:[]]
    const now=Date.now(),signal=AbortSignal.timeout(demoLimits.ms)
    try{
      const result=await project(world,{...initial,learn:false,personal:false,relationships:false,methods:false},{
        root:home,now,signal,limits:demoLimits,model:()=>model,
        chatGPTResearch:{project:world.id,goal:world.goal,approvedParticipants:participants},
        tokens:()=>ledger.reduce((n,r)=>n+r.input+r.output,0),
        infer:(actor,stop)=>async job=>{
          stop.throwIfAborted()
          requireThat(!halted&&participants.includes(actor)&&actor!==world.guest?.id&&job.dialogue===true&&
            (actor==='owner'?['choose','outreach','deliver','inspect','review']:['offer','outreach']).includes(job.stage))
          const start=Date.now()
          try{
            const r=await request(job,stop)
            ledger.push({actor,stage:job.stage,input:r.input,output:r.output,ms:Date.now()-start})
            console.log(world.id,++attempts,actor,job.stage,r.input,r.output,Date.now()-start)
            return answer(job,r.raw)
          }catch{
            halted=true
            throw Error('ChatGPT request or validation failed.')
          }
        }
      })
      const sources=result.records.filter(e=>e.position==='contribute').map(e=>e.id)
      const score=(world.id==='mural'?workshop:grade)(world.id,result.artifact,result.contacts,sources)
      save(world.id+'-C',{result,score,ledger})
      console.log(world.id,result.stop,score.pass,result.used.messages,result.ms)
      requireThat(!halted&&result.artifact,'Stopped. Check the last run before any further use.')
    }finally{rmSync(home,{recursive:true,force:true})}
  }
  save('complete',{calls:attempts})
  return root
}
