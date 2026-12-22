import { referrals,type ReferralGrant } from './seven-referral.ts'
import { permissions } from './seven-permission.ts'
import { line,requireThat } from '../src/policy.ts'
import type { Directory,Evidence,Plan,Infer } from '../src/seven.ts'
import type { Config } from '../src/seven-node.ts'
import type { Case } from './seven-bank.ts'
import { personalNode } from './seven-process.ts'
import { exchange,mail } from './seven-transport.ts'
import { join } from 'node:path'

export type RecordSet={received:Evidence[],update?:string}
export type Scope={root:string,now:number,signal:AbortSignal,infer:(id:string)=>Infer,config:Config,learn:boolean,approved:string[],retention:string[],introductions?:ReferralGrant[]}
export function sources(data:RecordSet){
  return data.received.filter(r=>r.position==='contribute'&&r.passages.length).map(r=>r.id)
}

// The synthetic owners opt in to one public question per offer and a
// response selected from the current project's pre-cleared excerpts.
// Selection never gives permission to forward someone else's reply.
export async function round(world:Case,scope:Scope,documents?:RecordSet){
  const {root,now,config,learn,infer,signal}=scope
  const started=Date.now(),until=started+10*60_000
  const valid=()=>{signal.throwIfAborted();requireThat(Date.now()>=started&&Date.now()<until)}
  const permit=permissions(world,scope.approved,scope.retention,until)
  if(scope.introductions)requireThat(!learn&&!world.change&&!documents&&!scope.retention.length)
  const introductions=scope.introductions&&referrals(permit.directory,scope.introductions)
  const directory:Directory=documents?[]:introductions?.visible??permit.directory
  const owner=personalNode(join(root,'owner'),infer('owner'),signal)
  const peers=new Map<string,ReturnType<typeof personalNode>>()
  const attempted:string[]=[],decisions:string[]=[]
  let received:Evidence[]=documents?.received??[],update=documents?.update
  let withdrawn:string|undefined,priorSupport=false,previous:Plan|undefined
  const grants=new Map<string,string>()
  const objective=world.goal
  try{
    async function prepare(cards:Directory){
      if(!cards.length)return
      valid()
      const drafts=await owner.run<string[]>({kind:'draft',objective,directory:cards},now)
      cards.forEach(({id},i)=>{
        const q=drafts[i]?.trim()
        if(q&&q.length<=500&&!/[\p{C}\u2028\u2029]/u.test(q))grants.set(id,line(q,500))
      })
    }
    await prepare(directory)
    const context=()=>({objective,documents:world.notes,update,received,config,previous,
      available:directory.filter(p=>grants.has(p.id)&&(p.id==='email'||peers.size<4)).map(p=>({...p,action:'ask_'+p.id,draft:grants.get(p.id)}))})
    // Six choices, one separate public drafting pass, one final synthesis.
    for(let i=0;i<5;i++){
      valid()
      previous=await owner.run<Plan>({kind:'decide',...context()},now)
      valid()
      const id=previous.next
      decisions.push(id)
      if(['abstain','finish','clarify'].includes(id))break
      const draft=grants.get(id)
      requireThat(draft&&context().available.some(p=>p.id===id))
      const question=permit.authorize(id,draft)
      grants.delete(id)
      attempted.push(id)
      if(id==='email'){
        requireThat(world.mail)
        const answer=await mail(question,world.mail.answer,signal)
        received.push({id,position:'contribute',passages:[answer]})
      }else{
        const person=world.people.find(p=>p.id===id)
        requireThat(person&&!peers.has(id))
        const peer=personalNode(join(root,id),infer(id),signal)
        peers.set(id,peer)
        const data=await exchange(id,question,async request=>{
          valid()
          const answer=await peer.run<Omit<Evidence,'id'>>({kind:'reply',request,offer:person.offer,
            passages:person.notes,unavailable:person.unavailable===true,config:{personal:config.personal,relationships:config.relationships}},now)
          valid()
          requireThat(answer.passages.every(text=>person.notes.includes(text))&&(!person.unavailable||!answer.passages.length))
          introductions?.verify(id,answer.passages)
          return JSON.stringify(answer)
        },signal)
        valid()
        const {position,passages}=JSON.parse(data)
        received.push({id,position,passages})
        if(introductions&&position==='contribute'&&peers.size<4){
          const cards=introductions.admit(id,passages)
          // The fresh draft sees ONLY approved card text and public goal.
          await prepare(cards)
          directory.push(...cards)
        }
        if(world.change&&peers.size===world.change.after){
          withdrawn=world.change.withdraw==='first'?[...peers.keys()][0]:world.change.withdraw
          priorSupport=sources({received}).includes(withdrawn)
          update=world.change.update
          received=received.filter(r=>r.id!==withdrawn)
          grants.delete(withdrawn)
          permit.revoke(withdrawn)
          previous=undefined
          // Clear dependent history and plans. No withdrawal text or
          // remaining decisions are fed back as instructions.
          await owner.run({kind:'forget',id:withdrawn},now)
        }
      }
    }
    valid()
    // Reserve the last decision for a blind reading of the current
    // sources, even when the owner spent every communication slot.
    const verification=await owner.run<Record<string,string>>({kind:'inspectWork',...context()},now)
    valid()
    requireThat(['finish','abstain','clarify'].includes(verification.next))
    if(!previous||!['finish','abstain','clarify'].includes(previous.next)){
      previous={next:verification.next,plan:verification.verified,missing:verification.open,why:verification.conflicts}
      decisions.push(previous.next)
    }
    const artifact=await owner.run<string>({kind:'finish',...context(),verification},now)
    valid()
    let saved:unknown
    if(learn&&scope.retention.includes('owner')){
      const observations=received.filter(r=>permit.mayRemember(r.id)&&r.position==='contribute'&&r.passages.length).map(r=>({
        id:r.id,context:world.people.find(p=>p.id===r.id)!.offer,
        event:r.passages.length?'shared evidence':r.position
      }))
      saved=await owner.run({kind:'remember',objective,observations,approved:true,stop:previous.next},now)
      for(const [id,peer] of peers){
        const row=observations.find(r=>r.id===id)
        if(!row||!permit.mayRemember(id))continue
        await peer.run({kind:'recordParticipation',approved:true},now)
      }
    }
    return {artifact,received,update,saved,withdrawn,priorSupport,attempted,decisions,stop:previous.next}
  }finally{await Promise.all([owner,...peers.values()].map(peer=>peer.close()))}
}
