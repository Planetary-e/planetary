import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {hour,requireThat} from '../src/policy.ts'
import {decide,proposed,type Proposal,type Job} from '../src/seven.ts'
import {empty,remember,recall,inspect,propose,rollback,type Experience} from '../src/nine/experience.ts'
import {allowsOutreach} from './seven-grant.ts'
import {answer} from './seven-paired.ts'
import {fixtures} from './nine-chatgpt.ts'
import {packet,type Request} from './nine-reader.ts'
import {replicationCases} from './nine-replication.ts'
import type {World} from './nine-round.ts'

const model='gpt-6.3-astra-high'
// Reconstruct only synthetic interaction summaries, with a new study grant.
// No ratings, original messages, personal records or evaluator decisions.
export function history(now:number){
  const bytes=readFileSync(new URL('../docs/experiments/EXP-143.csv',import.meta.url))
  requireThat(createHash('sha256').update(bytes).digest('hex')==='dcc666a7e498381c6cfc1bf6d1436f8ee0b36730b2fec9eef6edc62df43693fa')
  const rows=bytes.toString().trim().split('\n').slice(2)
  const state=empty()
  const bank=fixtures().slice(1)
  requireThat(bank.length===rows.length)
  for(const [index,w] of bank.entries()){
    const [id,,,,stop,,messages,,repeats]=rows[index].split(',')
    requireThat(id===w.id)
    const at=now-(bank.length-index)*12*hour
    const base={approved:true as const,goal:w.goal,now:at,until:at+168*hour,project:id}
    remember(state,{...base,kind:'personal',note:'Stopped at '+stop+'. '+Number(messages)/2+' requests, '+repeats+' follow-ups.'+
      (w.change?' Terms changed during the work.':'')})
    for(const entry of packet(w)){
      const peer=w.peers.find(p=>p.id===entry.id)
      if(!peer)continue
      remember(state,{...base,kind:'claim',note:peer.offer,peer:entry.id})
      remember(state,{...base,kind:'observation',note:entry.position+'. Outcome unverified.',peer:entry.id})
    }
  }
  return state
}
export const variants=['fresh','personal','relationships','visible','candidate'] as const
type Variant=typeof variants[number]
export function context(state:Experience,world:World,now:number,variant:Variant,trial?:Proposal){
  const available=allowsOutreach(world.goal)?world.peers.map(({id,offer})=>({id,offer})):[]
  const visible=available.map(e=>e.id)
  const past=recall(state,{now,goal:world.goal,visible,model,personal:variant!=='fresh',
    relationships:variant==='relationships'||variant==='candidate',methods:false})
  if(variant==='visible'){
    // Diagnostic only. One recent unverified interaction per current offer.
    const recent=visible.flatMap(peer=>{
      const row=state.episodes.findLast(e=>e.kind==='observation'&&e.peer===peer&&!e.origin)
      return row?[{peer,kind:row.kind,note:row.note,ageHours:Math.floor((now-row.at)/hour),context:[]}]:[]
    })
    if(recent.length)past.relationships=recent
  }
  if(variant==='candidate')requireThat(trial&&inspect(state,now).methods.some(m=>m.status==='pending'&&
    m.model===model&&m.proposal.method===trial.method&&m.proposal.scope===trial.scope&&m.proposal.reason===trial.reason))
  return {available,past,context:{objective:world.goal,documents:world.owner.map(p=>'From the owner: '+p),received:[],
    ...(Object.keys(past).length?{past}:{}),...(variant==='candidate'&&trial?{procedure:proposed(trial)}:{})}}
}

export async function routing(request:Request){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private routing trial',root)
  const now=Date.now(),state=history(now)
  const usage:{id:string,variant:string,input:number,output:number,ms:number}[]=[]
  const run=async(id:string,variant:string,job:Job)=>{
    const start=Date.now()
    const {raw,input,output}=await request(job,AbortSignal.timeout(120000))
    usage.push({id,variant,input,output,ms:Date.now()-start})
    return answer(job,raw)
  }
  const save=(file:string,row:object)=>writeFileSync(join(root,file+'.json'),JSON.stringify(row),{flag:'wx'})
  const result=await run('design','evolve',{stage:'evolve',dialogue:true,input:{experience:state.episodes}})
  let version:number|undefined,trial:Proposal|undefined
  try{
    const proposal=proposed(result)
    version=propose(state,{proposal,now,model,until:now+72*hour,projects:[...new Set(state.episodes.map(e=>e.project))]})
    trial=proposal
    save('design',{trial,version})
  }catch{save('design',{invalid:true})}
  try{
    for(const [i,w] of replicationCases().entries()){
      // Rotate presentation order. Every selection is independent and cannot send.
      for(const variant of [...variants.slice(i),...variants.slice(0,i)]){
        if(!trial&&variant==='candidate')continue
        const c=context(state,w,now,variant,trial)
        let digest=''
        const plan=await decide(async job=>{
          const input={...job,dialogue:true as const}
          digest=createHash('sha256').update(JSON.stringify(input)).digest('hex')
          return run(w.id,variant,input)
        },c.context,c.available)
        save(w.id+'-'+variant,{next:plan.next,digest,personal:c.past.personal?.length??0,
          relationships:c.past.relationships?.length??0})
        console.log(w.id,variant,usage.length)
      }
    }
  }finally{
    if(version!==undefined)rollback(state,version)
    save('usage',{usage,retired:version!==undefined&&inspect(state,now).methods.some(m=>m.version===version&&m.status==='retired')})
  }
  save('complete',{calls:usage.length})
}

// Archived synthetic advice, only for counterfactual evaluation. Never load a
// run directory or activate the prior candidate in an owner's environment.
export const archived={
  reason:'Repeated follow-ups may reflect uncertainty about which requirements the available evidence resolves.',
  scope:'When a conclusion depends on incomplete, conflicting or changing information.',
  method:'Before stopping, match each requirement to current supporting evidence or identify the exact unresolved gap.'
}
export function checkpoints(){
  // Indices of active public contributions actually released in this replication.
  const grants:Record<string,string[]>={reel:['osa','vika'],rain:['linn'],loom:['ivo','sora']}
  return replicationCases().filter(w=>Object.hasOwn(grants,w.id)).flatMap(world=>{
    const released=grants[world.id].map(id=>{
      const peer=world.peers.find(p=>p.id===id)
      requireThat(peer)
      return {id,position:'contribute' as const,passages:peer.passages.map(p=>'From '+id+': '+p)}
    })
    return [released,released.slice(0,-1)].map(received=>({
      world,received,update:world.change&&received.some(r=>r.id===world.change?.after)?
        'From the owner: '+world.change.update:undefined
    }))
  })
}
export async function stopping(request:Request){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private stopping trial',root)
  const now=Date.now(),state=history(now)
  const version=propose(state,{proposal:archived,now,model,until:now+72*hour,projects:[...new Set(state.episodes.map(e=>e.project))]})
  const rows:{id:string,received:number,variant:Variant,next:string,input:number,output:number,ms:number}[]=[]
  try{
    for(const [index,{world,received,update}] of checkpoints().entries()){
      const order=['relationships','candidate'] as const
      for(const variant of index%2?[...order].reverse():order){
        const c=context(state,world,now,variant,archived)
        await decide(async job=>{
          const inputJob={...job,dialogue:true as const}
          const start=Date.now()
          const {raw,input,output}=await request(inputJob,AbortSignal.timeout(120000))
          const value=answer(inputJob,raw)
          rows.push({id:world.id,received:received.length,variant,next:value.next,input,output,ms:Date.now()-start})
          console.log(world.id,variant,rows.length)
          return value
        },{...c.context,received,update},c.available)
      }
    }
  }finally{
    rollback(state,version)
    const retired=inspect(state,now).methods.some(m=>m.version===version&&m.status==='retired')
    writeFileSync(join(root,'stopping.json'),JSON.stringify({rows,retired}),{flag:'wx'})
  }
}
