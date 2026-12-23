import {cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {hour,requireThat} from '../src/policy.ts'
import type {Evidence,Proposal} from '../src/seven.ts'
import {demoLimits,initial,project,resident,type Arm,type World} from './nine-round.ts'
import {local} from './nine.ts'
import {grade} from '../benchmarks/nine/study-grade.ts'
import {mail} from './seven-transport.ts'
import {allowsOutreach} from './seven-grant.ts'

const flags=process.argv.slice(2)
requireThat(flags[0]==='--synthetic-only'&&flags.every(f=>['--synthetic-only','--quick','--primary','--day'].includes(f)))
process.umask(0o077)
const read=(path:string)=>readFileSync(path,'utf8')
for(const [file,expected] of Object.entries(JSON.parse(read('benchmarks/nine/freeze.json')))){
  requireThat(createHash('sha256').update(read(file)).digest('hex')===expected)
}
const root=mkdtempSync('/private/tmp/planetary-nine-')
const home=join(root,'population')
mkdirSync(home)
const quick=flags.includes('--quick'),hours=flags.includes('--day')?24:168
const bank=(name:string):World[]=>JSON.parse(read('benchmarks/nine/'+name+'.json'))
const start=Date.now()
console.log('Private study',root)
const model=await local(new AbortController().signal,!quick)
const base={...initial,hours,learn:false,methods:false}
const cold={...base,personal:false,relationships:false}
function save(name:string,data:object){
  writeFileSync(join(root,name+'.json'),JSON.stringify(data),{flag:'wx'})
}
save('settings',{quick,hours,start,model:model.model(),startup:model.startup,limits:demoLimits,flags})
let now=start
async function evaluate(world:World,label:string,arm:Arm,docs?:Evidence[]){
  const name=world.id+'-'+label
  const path=arm.learn?home:join(root,name)
  if(!arm.learn&&(arm.personal||arm.relationships||arm.methods))cpSync(home,path,{recursive:true})
  const signal=AbortSignal.timeout(demoLimits.ms)
  const offset=model.ledger.length
  try{
    const result=await project(world,arm,{...model,root:path,now,signal,limits:demoLimits},docs)
    const sources=result.records.filter(r=>r.position==='contribute').map(r=>r.id)
    const score=grade(world.id,result.artifact,result.contacts,sources)
    save(name,{result,score,ledger:model.ledger.slice(offset)})
    console.log(name,result.stop,result.used.calls,result.used.messages,result.ms)
    return result
  }finally{if(!arm.learn)rmSync(path,{recursive:true,force:true})}
}
async function design(){
  const worker=resident(home,'owner',model.infer('owner'),AbortSignal.timeout(demoLimits.ms))
  const offset=model.ledger.length
  try{
    await worker.run({kind:'open',profile:{id:'owner',model:model.model(),personal:true,relationships:true,methods:true}},now)
    const proposal=await worker.run<Proposal>({kind:'evolve'},now)
    const {episodes}=await worker.run<{episodes:{project:string}[]}>({kind:'inspect'},now)
    const projects=[...new Set(episodes.map(e=>e.project))]
    const version=await worker.run<number>({kind:'candidate',projects,proposal,until:now+hours*hour},now)
    save('candidate',{version,proposal,projects,ledger:model.ledger.slice(offset)})
    return proposal
  }catch{save('candidate',{status:'unavailable',ledger:model.ledger.slice(offset)})}
  finally{await worker.close()}
}
async function checklist(w:World){
  // Synthetic opt-ins for each approved passage, never a private profile.
  const entries:Evidence[]=[],attempts:string[]=[]
  const begun=Date.now()
  const signal=AbortSignal.timeout(demoLimits.ms)
  let update:string|undefined
  if(allowsOutreach(w.goal))for(const p of [...w.peers,...w.guest?[w.guest]:[]]){
    attempts.push(p.id)
    const answer=await mail(w.goal,'reply' in p?p.reply:p.passages.join(' '),signal)
    if(w.change?.after===p.id)update=w.change.update
    if(!update||p.id!==w.change?.withdraw)entries.push({id:p.id,position:'contribute',passages:[answer]})
  }
  save(w.id+'-A',{attempts,update,sources:entries.map(e=>e.id),ms:Date.now()-begun,completed:null})
  return {entries,update}
}
try{
  let trial:Proposal|undefined
  for(const [i,w] of bank('practice').entries()){
    now=start+i*12*hour
    if(i===8)trial=await design()
    if(trial)await evaluate(w,'shadow',{...base,trial})
    await evaluate(w,'practice',{...base,learn:true})
  }
  now=start+120*hour
  const transfer=bank('transfer')
  for(const [index,w] of transfer.entries()){
    const pair:[string,Arm][]=[['D',{...base,relationships:false}],['E',base]]
    for(const [label,arm] of index%2?pair.reverse():pair)await evaluate(w,label,arm)
  }
  if(!flags.includes('--primary'))for(const w of transfer){
    const c=await evaluate(w,'C',cold)
    const {entries,update}=await checklist(w)
    const current=(change?:string)=>({...w,owner:[...w.owner,...change?[change]:[]]})
    await evaluate(current(update),'B',cold,entries)
    await evaluate(current(c.update),'replay',cold,c.records)
    await evaluate(w,'no-personal',{...base,personal:false})
    await evaluate(w,'one-round',{...base,rounds:1})
    await evaluate(w,'no-review',{...base,inspect:false})
    if(w.id==='oven'){
      await evaluate(w,'introduction',{...base,introduction:{via:'linn',subject:'sora',approved:true}})
      await evaluate({...w,peers:w.peers.filter(p=>p.id!=='sora')},'no-introduction',base)
    }
  }
  save('complete',{elapsed:Date.now()-start,calls:model.ledger.length})
}finally{await model.close()}
