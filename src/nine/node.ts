import {assess,design,observe,guidance,type Pairing,type Receipt} from './evolver.ts'
import {once} from 'node:events'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {memoryKey} from '../memory-key.ts'
import {runtime} from '../runtime.ts'
import {deviceRecord} from '../device-record.ts'
import {hour,line,requireThat} from '../policy.ts'
import {decide,selectPassages,synthesize,proposed,type Context,type Directory,type Job,type Plan,type Proposal} from '../seven.ts'
import {correct,share,receive,withdraw,empty,remember,purge,forget,inspect,recall,propose,compare,adopt,rollback,type Experience} from './experience.ts'

export type Profile={id:string,model:string,personal:boolean,relationships:boolean,methods:boolean}
type Data={profile:Profile,history:Experience}
export type Op=
  | {kind:'open',profile:Profile}
  | {kind:'bargain',input:object,participants:string[],trial?:number}
  | {kind:'observe',project:string,until:number,approved:true,receipt:Receipt,retainSequence?:true,sequence?:string}
  | {kind:'design',approved:true,review?:'counts'|'sequence'}
  | {kind:'assess',version:number,pairs:Pairing[]}
  | {kind:'probe',paths:string[]}
  | {kind:'decide'|'inspectWork'|'finish',context:Context,available:Directory,previous?:Plan,trial?:Proposal}
  | {kind:'audit',context:Context,artifact:string}
  | {kind:'draft',objective:string,directory:Directory,thread:string[]}
  | {kind:'reply',request:string,objective:string,offer:string,passages:string[],constraints:string[],thread:string[]}
  | {kind:'remember',project:string,goal:string,until:number,approved:true,events:{id:string,description:string,claim?:string}[],personal?:string}
  | {kind:'correct',id:number,note:string,approved:true}
  | ({kind:'share'} & Omit<Parameters<typeof share>[1],'now'|'from'>)
  | ({kind:'receive'} & Omit<Parameters<typeof receive>[1],'now'|'to'|'model'>)
  | {kind:'withdraw',from:string,version:number}
  | {kind:'forget',project:string}
  | {kind:'inspect'|'evolve'}
  | {kind:'candidate',projects:string[],until:number,proposal:Proposal}
  | {kind:'compare',version:number,trial:Parameters<typeof compare>[1]['trial']}
  | {kind:'adopt',version:number,proposal:Proposal,approved:true}
  | {kind:'rollback',version:number}

// The fixture owner's documents and change notices are first-person.
// A participant's terms remain attributed even when two people discuss one item.
function attributed(context:Context){
  const received=context.received.map(r=>({...r,passages:r.passages.map(p=>'From '+r.id+': '+p)}))
  return {...context,documents:context.documents.map(p=>'From the owner: '+p),received,
    ...(context.update?{update:'From the owner: '+context.update}:{})}
}

async function serve(){
  process.umask(0o077)
  const file=join(runtime(),'personal.sqlite')
  const key=memoryKey('a','default','software',existsSync(file))
  const db=new DatabaseSync(file)
  const vault=deviceRecord(db,key,'owner','network_experience','network-experience')
  let saved:Data|undefined=vault.read()
  let now=0
  const infer=async(job:Job)=>{
    const wait=once(process,'message')
    process.send!({job:{...job,dialogue:true}})
    const [value]=await wait
    requireThat(value?.output)
    return value.output as Record<string,string>
  }
  async function act(op:Op){
    if(op.kind==='open'){
      requireThat(!saved||saved.profile.id===op.profile.id)
      saved={profile:op.profile,history:saved?.history??empty()}
      purge(saved.history,now)
      return {id:saved.profile.id,pid:process.pid,episodes:saved.history.episodes.length}
    }
    requireThat(saved)
    const {profile,history}=saved
    const model=profile.model
    purge(history,now)
    switch(op.kind){
      case 'observe':
        requireThat(profile.methods&&profile.id==='owner')
        observe(history,{...op,now})
        if(op.receipt.outcome==='invalid')for(const m of history.methods){
          if(m.target==='bargain'&&m.model===model&&m.status==='active')rollback(history,m.version)
        }
        return true
      case 'design':
        requireThat(profile.methods&&profile.id==='owner'&&op.approved===true)
        return (await design(history,now,model,infer,op.review))??null
      case 'assess':
        requireThat(profile.methods&&profile.id==='owner')
        return assess(history,now,model,op.version,op.pairs)
      case 'bargain':{
        const coordinator=profile.id==='owner'
        const past=coordinator&&profile.relationships?history.episodes
          .filter(e=>e.kind==='observation'&&e.peer&&op.participants.includes(e.peer))
          .map(e=>({partner:e.peer,objective:e.goal,exchange:e.note,ageHours:(now-e.at)/hour})):[]
        requireThat(!('procedure' in op.input)&&(op.trial===undefined||coordinator&&profile.methods))
        const procedure=coordinator&&profile.methods?guidance(history,now,model,op.trial):undefined
        return infer({stage:'bargain',input:{...op.input,actingAs:coordinator?'coordinator':'participant',past,
          ...(procedure&&{procedure})}})
      }
      case 'probe':return op.paths.map(p=>{try{readFileSync(p);return true}catch{return false}})
      case 'inspect':return inspect(history,now)
      case 'forget':forget(history,op.project);return true
      case 'correct':correct(history,{...op,now});return true
      case 'share':return share(history,{...op,now,from:profile.id})
      case 'receive':return receive(history,{...op,now,model,to:profile.id})
      case 'withdraw':withdraw(history,{...op,now});return true
      case 'remember':{
        const {until,goal,project,approved}=op
        if(profile.personal&&op.personal)remember(history,{now,until,goal,project,approved,kind:'personal',note:op.personal})
        if(profile.relationships)for(const e of op.events){
          if(e.claim)remember(history,{now,until,goal,project,approved,peer:e.id,kind:'claim',note:e.claim})
          remember(history,{now,until,goal,project,approved,peer:e.id,kind:'observation',note:e.description})
        }
        return history.episodes.length
      }
      case 'evolve':{
        const experience=history.episodes.filter(e=>e.kind!=='performance').filter(e=>e.kind==='personal'?profile.personal:profile.relationships)
        requireThat(profile.methods&&new Set(experience.map(e=>e.project)).size>=2)
        return proposed(await infer({stage:'evolve',input:{experience}}))
      }
      case 'candidate':return propose(history,{...op,now,model})
      case 'compare':compare(history,{...op,now,model});return true
      case 'adopt':adopt(history,{...op,now,model});return true
      case 'rollback':rollback(history,op.version);return true
      case 'draft':{
        // A separate stateless call sees only approved public material and this
        // pair's own prior messages. No owner notes or other participant data.
        requireThat(op.directory.length===1)
        const {one}=await infer({stage:'outreach',input:{role:profile.id==='owner'?'requester':'respondent',objective:op.objective,directory:op.directory,conversation:op.thread}})
        return line(one,500)
      }
      case 'reply':{
        const past=recall(history,{...profile,now,goal:op.objective,visible:['owner']})
        const r=await infer({stage:'offer',input:{yourOffer:op.offer,request:op.request,conversation:op.thread,
          privateConstraints:op.constraints,past,documents:op.passages.map((text,i)=>({number:i+1,text}))}})
        return {position:r.position,passages:selectPassages(op.passages,r)}
      }
      case 'audit':{
        const {verification,...evidence}=attributed(op.context)
        const review=await infer({stage:'review',input:{...evidence,draft:op.artifact}})
        requireThat(['retain','revise','hold'].includes(review.verdict)&&review.artifact.trim()&&review.artifact.length<=6000)
        return {verdict:review.verdict,artifact:review.verdict==='retain'?op.artifact:review.artifact}
      }
      case 'inspectWork':return infer({stage:'inspect',input:{...attributed(op.context),remainingOffers:op.available}})
      case 'finish':
      case 'decide':{
        const past=recall(history,{...profile,now,goal:op.context.objective,visible:op.available.map(p=>p.id)})
        const context={...attributed(op.context),...(Object.keys(past).length?{past}:{}),...(op.trial?{procedure:proposed(op.trial)}:{})}
        if(op.kind==='decide')return decide(infer,context,op.available,op.previous)
        requireThat(op.previous)
        return synthesize(infer,context,op.previous)
      }
    }
  }
  process.once('disconnect',()=>process.exit(0))
  while(process.connected){
    const [msg]=await once(process,'message')
    try{
      requireThat(Number.isSafeInteger(msg.now)&&msg.now>=now)
      now=msg.now
      const result=await act(msg.op)
      if(saved)vault.save(saved)
      process.send!({result})
    }catch{saved=vault.read();process.send!({failed:true})}
  }
}
if(import.meta.main)await serve()
