import {cpSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {hour,requireThat} from '../src/policy.ts'
import type {Evidence,Proposal} from '../src/seven.ts'
import {demoLimits,initial,project,resident,type Arm,type Reading,type World} from './nine-round.ts'
import {practiceSnapshot,rehearsal} from './nine-adoption.ts'
import {local} from './nine.ts'
import {grade} from '../benchmarks/nine/study-grade.ts'
import {mail} from './seven-transport.ts'
import {allowsOutreach} from './seven-grant.ts'

const flags=process.argv.slice(2)
const sourceFlag=flags.at(-2)
const adoption=sourceFlag==='--adoption'?flags.splice(-2)[1]:undefined
const diagnostic=sourceFlag==='--diagnostic'?flags.splice(-2)[1]:undefined
requireThat(!(adoption||diagnostic)||flags.every(f=>['--synthetic-only','--quick'].includes(f)))
requireThat(flags[0]==='--synthetic-only'&&flags.every(f=>['--synthetic-only','--quick','--primary','--day','--controls-only'].includes(f)))
const controls=flags.includes('--controls-only')
requireThat(!controls||!flags.includes('--primary')&&!flags.includes('--day'))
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
let model=await local(new AbortController().signal,!quick)
const base={...initial,hours,learn:false,methods:false}
const cold={...base,personal:false,relationships:false}
function save(name:string,data:object){
  writeFileSync(join(root,name+'.json'),JSON.stringify(data),{flag:'wx'})
}
save('settings',{quick,hours,start,model:model.model(),startup:model.startup,limits:demoLimits,flags:adoption||diagnostic?[...flags,sourceFlag]:flags})
let now=start
async function ready(){
  if(!model.interrupted())return
  const ledger=model.ledger
  await model.close()
  model=await local(new AbortController().signal,!quick)
  model.ledger.push(...ledger)
}
async function evaluate(world:World,label:string,arm:Arm,docs?:Reading){
  await ready()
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
  await ready()
  const deadline=AbortSignal.timeout(demoLimits.ms)
  const worker=resident(home,'owner',model.infer('owner',deadline),deadline)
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
    const passages='reply' in p?[p.reply]:p.passages
    requireThat(answer===passages.join(' '))
    if(!update||p.id!==w.change?.withdraw)entries.push({id:p.id,position:'contribute',passages})
  }
  save(w.id+'-A',{attempts,update,sources:entries.map(e=>e.id),ms:Date.now()-begun,completed:null})
  return {entries,update}
}
try{
  if(diagnostic){
    const snapshot=practiceSnapshot(diagnostic,home,model.model())
    for(const entry of bank('practice'))snapshot.file(entry.id+'-practice')
    snapshot.copy()
    now=snapshot.now
    const selected=bank('transfer').find(w=>w.id==='oven')
    requireThat(selected)
    await ablate(selected)
  }else if(adoption){
    const active=await rehearsal(adoption,home,model.model())
    now=active.now
    try{
      for(const w of bank('transfer')){
        // Use the identical prompt position as the shadow, after reopening
        // and verifying the persisted decision. Do not inject a second copy.
        const trial=await active.read()
        requireThat(trial)
        await evaluate(w,'F',{...base,trial})
      }
    }finally{await active.rollback();save('rollback',{verified:true})}
  }else await ordinary()
  save('complete',{elapsed:Date.now()-start,calls:model.ledger.length})
}finally{await model.close()}

async function ordinary(){
  let trial:Proposal|undefined
  if(!controls)for(const [i,w] of bank('practice').entries()){
    now=start+i*12*hour
    if(i===8)trial=await design()
    if(trial)await evaluate(w,'shadow',{...base,trial})
    await evaluate(w,'practice',{...base,learn:true})
  }
  now=start+120*hour
  const transfer=bank('transfer')
  if(!controls)for(const [index,w] of transfer.entries()){
    const pair:[string,Arm][]=[['D',{...base,relationships:false}],['E',base]]
    for(const [label,arm] of index%2?pair.reverse():pair)await evaluate(w,label,arm)
  }
  if(!flags.includes('--primary'))for(const w of transfer){
    const c=await evaluate(w,'C',cold)
    const {entries,update}=await checklist(w)
    const current=(change?:string)=>({...w,owner:[...w.owner,...change?[change]:[]]})
    const permit=(records:Evidence[],change?:string):Reading=>({project:w.id,goal:w.goal,
      expires:Date.now()+demoLimits.ms,approved:true,records,withdrawn:change?w.change?.withdraw:undefined})
    await evaluate(current(update),'B',cold,permit(entries,update))
    if(c.artifact&&c.records.every(r=>r.position==='contribute'))await evaluate(current(c.update),'replay',cold,permit(c.records,c.update))
    else save(w.id+'-omitted',{reason:'No finished exchange or not all material approved for replay.'})
    if(controls)continue
    await ablate(w)
  }
}
async function ablate(w:World){
  await evaluate(w,'no-personal',{...base,personal:false})
  await evaluate(w,'one-round',{...base,rounds:1})
  await evaluate(w,'no-review',{...base,inspect:false})
  if(w.id==='oven'){
    await evaluate(w,'introduction',{...base,introduction:{via:'linn',subject:'sora',approved:true}})
    await evaluate({...w,peers:w.peers.filter(p=>p.id!=='sora')},'no-introduction',base)
  }
}
