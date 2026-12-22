import { mkdirSync,realpathSync,rmSync,statSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hour,requireThat } from '../src/policy.ts'
import { startCollaboration,type AgentUsage } from '../src/qwen.ts'
import type { Job,Infer } from '../src/seven.ts'
import { personalNode } from './seven-process.ts'
import { round } from './seven-round.ts'
import { matchContext } from './seven-match.ts'
import { probes,type Probe } from './seven-context-bank.ts'

process.umask(0o077)
const [flag,path]=process.argv.slice(2)
requireThat(flag==='--synthetic-only'&&path)
const parent=realpathSync(path)
requireThat(/^\/private\/tmp\/planetary-seven-[a-zA-Z0-9.-]+$/.test(parent)&&!(statSync(parent).mode&0o077))
const home=join(parent,'context')
mkdirSync(home,{mode:0o700})
const signal=AbortSignal.timeout(45*60000)
const now=Date.UTC(2027,1,1,12)
const reset=()=>{ledger=[];began=performance.now()}
let began=performance.now()
let ledger:(AgentUsage&{stage:string})[]=[],stage:string
async function start(high=false){
  const before=performance.now()
  const engine=await startCollaboration('gemma',signal,m=>ledger.push({...m,stage}),undefined,high?'high':undefined)
  console.log(JSON.stringify({high,startup:Math.round(performance.now()-before)}))
  return engine
}
let engine=await start()
const infer:Infer=async job=>{
  stage=job.stage
  return engine.infer(job,AbortSignal.any([signal,AbortSignal.timeout(105000)]))
}
const pending:{i:number,job:Job,packet:Packet}[]=[]
type Packet={received:Awaited<ReturnType<typeof round>>['received']}
function save(i:number,arm:string,row:object){
  const ms=Math.round(performance.now()-began)
  const result={i,arm,ms,ledger,...row}
  writeFileSync(join(home,i+'-'+arm+'.json'),JSON.stringify(result),{flag:'wx',mode:0o600})
  console.log(JSON.stringify({i,arm,ms,calls:ledger.length,failed:'failed' in row}))
}
async function acquire(i:number,improved:boolean){
  const {world}=probes[i]
  const arm=improved?'discovery':'fresh'
  const root=join(home,i+'-'+arm)
  let first:Job|undefined,last:Job|undefined
  const bridge=(id:string):Infer=>job=>{
    if(id==='owner'&&job.stage==='choose')first??=job
    if(id==='owner'&&job.stage==='deliver')last=job
    return infer(improved&&job.stage==='choose'?{...job,discovery:true}:job)
  }
  reset()
  try{
    const approved=world.people.filter(p=>!p.unavailable).map(p=>p.id)
    if(world.mail)approved.push('email')
    const result=await round(world,{root,config:{personal:false,relationships:false},learn:false,now,
      approved,retention:[],infer:bridge,signal})
    const {artifact,received,attempted,decisions,stop}=result
    requireThat(first&&last)
    save(i,arm,{artifact,received,attempted,first:decisions[0],stop})
    return {first,last,packet:{received},artifact}
  }catch{
    save(i,arm,{failed:true})
  }finally{rmSync(root,{recursive:true,force:true})}
}

async function history(probe:Probe,arm:string){
  const root=join(home,'history')
  const book=personalNode(root,async()=>{throw Error('History cannot call inference')},signal)
  try{
    const goals=arm==='unrelated'?probe.unrelated:probe.history
    const peers=arm==='observed'?probe.observed:arm==='incidental'?probe.irrelevant:[]
    for(const [index,goal] of goals.entries()){
      const observations=index?peers.map(id=>{
        const person=probe.world.people.find(p=>p.id===id)
        requireThat(person)
        return {id,event:'shared evidence',context:person.offer}
      }):[]
      const saved=await book.run<{goal:string,observationsOmitted:number}>(
        {kind:'remember',objective:goal,approved:true,observations},now-(index?3:6)*hour)
      requireThat(saved.goal==='saved'&&!saved.observationsOmitted)
    }
    const {earlierWork,observations}=await book.run<{earlierWork:string[],observations:object[]}>({kind:'inspect'},now)
    requireThat(earlierWork.length===2&&observations.length===peers.length)
    return {earlierWork,observations:observations.length?observations:undefined}
  }finally{await book.close();rmSync(root,{recursive:true,force:true})}
}
async function replay(i:number,arm:string,job:Job,packet:Packet,first?:Job){
  reset()
  try{
    const choice=first?await infer(first):undefined
    const out=await infer(job)
    requireThat(out.artifact?.trim()&&out.artifact.length<=6000)
    const retained=out.verdict==='retain'
    const original=(job.input as {artifact?:string}).artifact
    save(i,arm,{...packet,artifact:retained?original:out.artifact,verdict:out.verdict,
      inconsistent:retained&&original!==out.artifact,first:choice?.next.replace(/^ask_/,'')})
  }catch{save(i,arm,{failed:true})}
}
async function compare(i:number,base:NonNullable<Awaited<ReturnType<typeof acquire>>>,arms:string[]){
  const probe=probes[i]
  const left=await history(probe,arms[0]),right=await history(probe,arms[1])
  const match=(job:Job)=>matchContext({...job,input:{...job.input,...left}},
    {...job,input:{...job.input,...right}},j=>engine.count(j,signal))
  const first=await match(base.first),last=await match(base.last)
  for(const n of i%2?[1,0]:[0,1])await replay(i,arms[n],last[n],base.packet,first[n])
}
try{
  for(const [i,probe] of probes.entries()){
    signal.throwIfAborted()
    const {world}=probe
    const network=!!(world.people.length||world.mail)
    if(network&&i%2)await acquire(i,true)
    const base=await acquire(i,false)
    if(network&&!(i%2))await acquire(i,true)
    if(!base)continue
    for(const pair of [['unrelated','personal'],...(network?[['incidental','observed']]:[])]){
      try{await compare(i,base,pair)}catch{console.log(JSON.stringify({i,unmatched:pair}))}
    }
    const input={objective:world.goal,documents:world.notes,...base.packet}
    await replay(i,'reader',{stage:'deliver',input},base.packet)
    const job:Job={stage:'review',input:{...input,artifact:base.artifact}}
    await replay(i,'review',job,base.packet)
    pending.push({i,job,packet:base.packet})
  }
  await engine.close()
  engine=await start(true)
  for(const {i,job,packet} of pending)await replay(i,'thinking',job,packet)
}finally{await engine.close()}
