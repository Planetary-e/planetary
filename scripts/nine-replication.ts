import {createHash} from 'node:crypto'
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {requireThat} from '../src/policy.ts'
import {answer} from './seven-paired.ts'
import {project,initial,demoLimits,type World} from './nine-round.ts'
import {writing,type Request} from './nine-reader.ts'
import type {Job} from '../src/seven.ts'

export function replicationCases():World[]{
  const bytes=readFileSync(new URL('../benchmarks/nine/replication.json',import.meta.url))
  requireThat(createHash('sha256').update(bytes).digest('hex')==='aba799e305235db946b362a34600d1e5ad1df4d99d4b412bfec560426f57926f')
  return JSON.parse(bytes.toString())
}
export async function replicate(request:Request){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private replication',root)
  const save=(file:string,row:object)=>writeFileSync(join(root,file+'.json'),JSON.stringify(row),{flag:'wx'})
  let calls=0
  for(const world of replicationCases()){
    const home=join(root,world.id)
    const participants=['owner',...world.peers.map(p=>p.id)]
    const ledger:{actor:string,stage:string,input:number,output:number,ms:number}[]=[]
    const infer=(actor:string,signal:AbortSignal)=>async(job:Job)=>{
      signal.throwIfAborted()
      requireThat(participants.includes(actor)&&job.dialogue===true&&
        (actor==='owner'?['choose','outreach','deliver','inspect','review']:['offer','outreach']).includes(job.stage))
      const start=Date.now()
      const {raw,input,output}=await request(job,signal)
      ledger.push({actor,stage:job.stage,input,output,ms:Date.now()-start})
      console.log(++calls,world.id,actor,job.stage)
      return answer(job,raw)
    }
    try{
      const result=await project(world,{...initial,learn:false,personal:false,relationships:false,methods:false},{
        root:home,now:Date.now(),signal:AbortSignal.timeout(demoLimits.ms),limits:demoLimits,
        model:()=>'gpt-6.3-astra-high',chatGPTResearch:{project:world.id,goal:world.goal,approvedParticipants:participants},
        tokens:()=>ledger.reduce((n,x)=>n+x.input+x.output,0),infer
      })
      save(world.id+'-C',{result,ledger})
      requireThat(result.artifact,'Interrupted project. Stop study.')
      // Anonymous fiction only. Never replay a question or a withdrawn source.
      if(result.records.some(r=>r.position==='clarify')){
        save(world.id+'-omitted',{reason:'Unresolved clarification'})
        continue
      }
      const job=writing(world,result.records,result.update)
      const {artifact}=await infer('owner',AbortSignal.timeout(120000))(job)
      requireThat(artifact.trim()&&artifact.length<=6000)
      save(world.id+'-reader',{result:{artifact,records:result.records,update:result.update,contacts:[],ms:ledger.at(-1)!.ms},ledger:ledger.slice(-1)})
    }finally{rmSync(home,{recursive:true,force:true})}
  }
  save('complete',{calls})
}

// Separate information-access diagnostic. Use the same initial directory
// and owner information visible before the network consults anyone.
export function startingBrief(world:World):Job{
  return {stage:'deliver',dialogue:true,input:{objective:world.goal,
    documents:world.owner.map(p=>'From the owner: '+p),received:[],
    available:world.peers.map(({id,offer})=>({id,offer}))}}
}
export async function initialReaders(request:Request){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private initial evidence trial',root)
  const save=(file:string,row:object)=>writeFileSync(join(root,file+'.json'),JSON.stringify(row),{flag:'wx'})
  for(const w of replicationCases()){
    const job=startingBrief(w),start=Date.now()
    const {raw,input,output}=await request(job,AbortSignal.timeout(120000))
    const ms=Date.now()-start
    const {artifact}=answer(job,raw)
    requireThat(artifact.trim()&&artifact.length<=6000)
    save(w.id+'-initial',{result:{artifact,records:[],contacts:[],ms},ledger:[{input,output,ms}]})
    console.log(w.id,ms,input,output)
  }
  save('complete',{calls:4})
}
