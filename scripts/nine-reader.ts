import {mkdtempSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {isDeepStrictEqual} from 'node:util'
import {requireThat} from '../src/policy.ts'
import type {Job,Evidence} from '../src/seven.ts'
import {fixtures} from './nine-chatgpt.ts'
import type {World} from './nine-round.ts'
import {answer} from './seven-paired.ts'
import {grade} from '../benchmarks/nine/study-grade.ts'

// Public indices of EXP-143's final records in release order. Zero indicates
// a decline with no passage. No old files or model-generated text are inputs.
const released:Record<string,[string,number][]> = {
  stitch:[['osa',2],['neri',1],['ivo',1]],
  corks:[['ivo',0],['osa',2],['linn',1]],
  bikes:[['ren',1],['neri',1],['vika',1]],
  palette:[['ivo',0],['vika',1],['neri',1]],
  route:[['neri',1],['linn',1],['ivo',1]],
  catalogue:[],translation:[],oven:[['sora',1],['linn',1]]
}
export function packet(world:World):Evidence[]{
  requireThat(Object.hasOwn(released,world.id)&&isDeepStrictEqual(world,fixtures().find(w=>w.id===world.id)))
  return released[world.id].map(([id,count])=>{
    const available=world.guest?.id===id?[world.guest.reply]:world.peers.find(p=>p.id===id)?.passages
    requireThat(available&&available.length>=count&&world.change?.withdraw!==id)
    return {id,position:count?'contribute':'decline',passages:available.slice(0,count)}
  })
}
export function writing(world:World,records:Evidence[],update?:string):Job{
  requireThat(update===undefined||update===world.change?.update)
  for(const entry of records){
    const passages=world.guest?.id===entry.id?[world.guest.reply]:world.peers.find(p=>p.id===entry.id)?.passages
    requireThat(passages&&(!update||entry.id!==world.change?.withdraw)&&
      (entry.position==='decline'?entry.passages.length===0:entry.position==='contribute'&&
        entry.passages.length&&entry.passages.every(p=>passages.includes(p))))
  }
  return {stage:'deliver',dialogue:true,input:{objective:world.goal,
    documents:world.owner.map(p=>'From the owner: '+p),
    received:records.map(({id,position,passages})=>({id,position,passages:passages.map(p=>'From '+id+': '+p)})),
    ...(update?{update:'From the owner: '+update}:{})}}
}
export type Request=(job:Job,signal:AbortSignal)=>Promise<{raw:string,input:number,output:number}>
export async function readers(request:Request){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private reader trial',root)
  const save=(name:string,value:object)=>writeFileSync(join(root,name+'.json'),JSON.stringify(value),{flag:'wx'})
  for(const world of fixtures().slice(1)){
    const records=packet(world),update=world.change?.update
    const job=writing(world,records,update)
    const start=Date.now()
    const {raw,input,output}=await request(job,AbortSignal.timeout(120000))
    const ms=Date.now()-start
    const {artifact}=answer(job,raw)
    requireThat(artifact.trim()&&artifact.length<=6000)
    const score=grade(world.id,artifact,[],records.filter(e=>e.position==='contribute').map(e=>e.id))
    save(world.id+'-reader',{result:{artifact,records,update,contacts:[],ms},score,ledger:[{input,output,ms}]})
    console.log(world.id,ms,input,output)
  }
  save('complete',{calls:8})
}
