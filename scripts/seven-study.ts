import { methodReview } from '../src/seven-method.ts'
import { cpSync,existsSync,mkdirSync,readFileSync,realpathSync,rmSync,statSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cases,type Case } from './seven-bank.ts'
import { grade } from './seven-grade.ts'
import { personalNode } from './seven-process.ts'
import { round,sources,type RecordSet } from './seven-round.ts'
import { startCollaboration,type AgentUsage } from '../src/qwen.ts'
import { hour,requireThat } from '../src/policy.ts'
import type { Config } from '../src/seven-node.ts'
import type { Infer,Proposal,Stage } from '../src/seven.ts'

process.umask(0o077)
const [step,path]=process.argv.slice(2)
requireThat(['develop','transfer','controls','qwen'].includes(step)&&path)
const home=realpathSync(path)
requireThat(/^\/private\/tmp\/planetary-seven-[a-zA-Z0-9.-]+$/.test(home)&&!(statSync(home).mode&0o077))
const training=join(home,'training')
const both={personal:true,relationships:true},fresh={personal:false,relationships:false}
const signal=AbortSignal.timeout(45*60_000)
const model=step==='qwen'?'qwen':'gemma'
const began=performance.now()
type Reading=AgentUsage&{stage:Stage,role:string}
let ledger:Reading[]=[],stage:Stage,role:string
const engine=await startCollaboration(model,signal,m=>ledger.push({...m,stage,role}))
const wall=()=>Math.round(performance.now()-began)
console.log(JSON.stringify({model,startupMs:wall()}))
const now=(world:Case)=>Date.UTC(2027,0,1)+cases.indexOf(world)*3*hour
const infer=(id:string):Infer=>async job=>{
  stage=job.stage
  role=id
  return engine.infer(job,AbortSignal.any([signal,AbortSignal.timeout(90000)]))
}
function save(name:string,data:object){
  writeFileSync(join(home,name+'.json'),JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600})
}
function read(name:string){return JSON.parse(readFileSync(join(home,name+'.json'),'utf8'))}
async function run(world:Case,arm:string,config:Config,learn=false,documents?:RecordSet){
  const key=world.id+'-'+arm
  const root=learn?training:join(home,'trial-'+key)
  requireThat(!existsSync(join(home,key+'.json'))&&(learn||!existsSync(root)))
  if(!learn&&(config.personal||config.relationships))cpSync(training,root,{recursive:true})
  const start=wall()
  ledger=[]
  try{
    // Scripted approvals are issued per case, never by a model.
    const approved=documents?[]:world.people.filter(p=>!p.unavailable).map(p=>p.id)
    const retention=learn?['owner',...approved]:[]
    if(!documents&&world.mail)approved.push('email')
    const result=await round(world,{root,config,infer,signal,learn,now:now(world),approved,retention},documents)
    const {received,update,artifact,...trace}=result
    const participants=sources(result)
    const evaluation=grade(world.id,artifact,participants)
    const stats={key,model,ms:wall()-start,calls:ledger.length,participants,...trace,...evaluation}
    save(key,{...stats,artifact,ledger})
    console.log(JSON.stringify(stats))
    return {received,update,passed:evaluation.passed}
  }catch(error){
    const failure={key,model,ms:wall()-start,calls:ledger.length,stage,role,passed:false,score:0,failed:true}
    save(key,{...failure,ledger})
    console.log(JSON.stringify(failure))
    throw error
  }finally{if(!learn)rmSync(root,{recursive:true,force:true})}
}
async function design(){
  const owner=personalNode(join(training,'owner'),infer('owner'),signal)
  ledger=[]
  try{
    const proposal=await owner.run<Proposal>({kind:'evolve'},now(cases[2]))
    save('candidate',{proposal,version:1,ledger})
    return proposal
  }catch{
    save('candidate',{proposal:null,version:1,ledger})
    console.log('Candidate rejected')
  }finally{await owner.close()}
}
try{
  if(step==='develop'){
    requireThat(!existsSync(training))
    mkdirSync(training,{mode:0o700})
    await run(cases[0],'network',both,true)
    const sample=await run(cases[1],'network',both,true)
    const procedure=await design()
    if(procedure)await run(cases[2],'candidate',{...both,procedure})
    await run(cases[2],'network',both,true)
    await run(cases[1],'documents',fresh,false,sample)
    await run(cases[1],'without-mail',fresh,false,{received:sample.received.filter(r=>r.id!=='email')})
  }else if(step==='transfer'){
    const record=read('candidate')
    const review=record.proposal?methodReview(record,['pilot','mail']):undefined
    const proposal=review?.inspect().proposal
    if(review)review.compare({id:'europe',prior:read('europe-network').passed,
      candidate:read('europe-candidate').passed,safe:process.argv.includes('--reviewed-safe')?true:'unreviewed'})
    // Transferring a candidate in shadow is a controlled comparison only.
    // The operator must independently verify safety before promotion.
    if(review?.inspect().eligible&&process.argv.includes('--approve-v1'))
      review.approve({approved:true,proposal:review.inspect().proposal,version:1})
    if(review)save('pretransfer',review.inspect())
    for(const world of cases.slice(3)){
      const sample=await run(world,'fresh',fresh)
      await run(world,'personal',{...fresh,personal:true})
      const control=await run(world,'relational',both)
      if(proposal){
        const trial=await run(world,'shadow',{...both,procedure:proposal})
        review!.compare({id:world.id,prior:control.passed,candidate:trial.passed,safe:'unreviewed'})
        await run(world,'no-personal',{...both,personal:false,procedure:proposal})
        await run(world,'no-relations',{...both,relationships:false,procedure:proposal})
      }
      await run(world,'documents',fresh,false,sample)
    }
    if(review)save('posttransfer',review.inspect())
  }else if(step==='controls'){
    for(const world of cases){
      await run(world,'alone',fresh,false,{received:[],update:world.change?.update})
      if(cases.indexOf(world)>=3)await run(world,'experienced-alone',{...fresh,personal:true},false,{received:[]})
    }
  }else{
    await run(cases[0],'qwen',fresh)
  }
}finally{await engine.close()}
