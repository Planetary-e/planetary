import {join} from 'node:path'
import {hour,requireThat} from '../src/policy.ts'
import type {Context,Directory,Evidence,Infer,Plan,Proposal} from '../src/seven.ts'
import {allowance,type Consent,type Limits} from '../src/nine/grant.ts'
import type {Op,Profile} from '../src/nine/node.ts'
import {isolatedNode} from './seven-process.ts'
import {referrals,type ReferralGrant} from './seven-referral.ts'
import {allowsOutreach} from './seven-grant.ts'
import {exchange,mail} from './seven-transport.ts'

export type World={id:string,domain:string,goal:string,owner:string[],peers:{id:string,offer:string,passages:string[],private:string[]}[],
  guest?:{id:string,offer:string,reply:string},change?:{after:string,withdraw?:string,update:string}}
export type ReplyGrant={project:string,goal:string,recipient:string,approved:true,until:number,passages:string[]}
export type Arm={answers?:ReplyGrant[],personal:boolean,relationships:boolean,methods:boolean,rounds:number,inspect:boolean,learn:boolean,
  hours:number,trial?:Proposal,solo?:boolean,noGuest?:boolean,introduction?:Pick<ReferralGrant,'subject'|'via'|'approved'>}
export const initial:Arm={personal:true,relationships:true,methods:true,rounds:2,inspect:true,learn:true,hours:168}
export const demoLimits:Limits={ms:600000,messages:12,contacts:5,concurrency:1,euros:0}
export function resident(root:string,id:string,infer:Infer,signal:AbortSignal){
  requireThat(/^[a-z][a-z0-9-]{0,30}$/.test(id))
  const worker=isolatedNode<Op>(join(root,id),infer,signal,'nine')
  return {id,close:worker.close,run<T>(op:Op,now:number){
    requireThat(op.kind!=='open'||op.profile.id===id)
    return worker.run<T>(op,now)
  }}
}

// A clarification is never permission. Only a separate owner decision
// may add current, exact first-party text to a later request to this peer.
export function replyOptions(grant:ReplyGrant,world:World,id:string,update:string|undefined,now:number){
  requireThat(grant.approved===true&&grant.project===world.id&&grant.goal===world.goal&&grant.recipient===id&&
    world.peers.some(p=>p.id===id)&&Number.isSafeInteger(grant.until)&&grant.until>now)
  requireThat(grant.passages.length>0&&grant.passages.every(p=>world.owner.includes(p)||
    !!update&&world.change?.update===update&&p===update))
  return [...grant.passages]
}

// The broker issues a separate, short-lived, local reading grant for
// released passages. A known alias alone never authorizes a replay.
export type Reading={project:string,goal:string,expires:number,approved:true,records:Evidence[],withdrawn?:string}
export function authorizedReading(world:World,grant:Reading,now:number){
  requireThat(grant.approved===true&&grant.project===world.id&&grant.goal===world.goal&&
    now<grant.expires&&grant.expires<=now+demoLimits.ms)
  const records=structuredClone(grant.records)
  for(const row of records){
    const permitted=world.peers.find(p=>p.id===row.id)?.passages??
      (world.guest?.id===row.id?[world.guest.reply]:[])
    requireThat(row.id!==grant.withdrawn&&row.position==='contribute'&&row.passages.length&&
      row.passages.every(p=>permitted.includes(p))&&Object.keys(row).sort().join()==='id,passages,position')
  }
  return records
}

// The fixture broker pins grants and endpoints. The owner worker alone chooses
// recipients and decides when to finish. No scoring code is imported here.
export async function project(world:World,arm:Arm,host:{root:string,now:number,signal:AbortSignal,
  chatGPTResearch?:{project:string,goal:string,approvedParticipants:readonly string[]},
  model:(id:string)=>string,infer:(id:string,stop:AbortSignal)=>Infer,tokens:()=>number,limits:Limits},docs?:Reading){
  const {root,now,signal,limits}=host
  const responses=structuredClone(arm.answers??[])
  requireThat(new Set(responses.map(g=>g.recipient)).size===responses.length)
  const started=Date.now(),until=Math.min(started+limits.ms,docs?.expires??Infinity)
  const cutoff=AbortSignal.any([signal,AbortSignal.timeout(Math.max(0,until-started))])
  let stepSignal=cutoff
  const working=new Set<Promise<unknown>>()
  const {goal,id:project,peers}=world,guest=arm.noGuest?undefined:world.guest
  const offers:Directory=[...peers,...guest?[guest]:[]].map(({id,offer})=>({id,offer}))
  requireThat(!offers.some(o=>['owner','finish','clarify','abstain'].includes(o.id)))
  const intro=arm.introduction
  const offered=offers.find(o=>o.id===intro?.subject)
  const referral=intro&&offered?referrals(offers,[{...intro,offer:offered.offer}]):undefined
  requireThat(!intro||referral&&peers.some(p=>p.id===intro.via))
  let referralLive=!!intro
  const documents=(id:string)=>[...peers.find(p=>p.id===id)!.passages,...referralLive&&intro?.via===id?[offered!.offer]:[]]
  const external=host.chatGPTResearch
  if(external)requireThat(external.project===project&&external.goal===goal&&!docs&&!arm.learn&&!arm.personal&&
    !arm.relationships&&!arm.methods&&!arm.trial&&!responses.length&&
    ['owner',...offers.map(o=>o.id)].every(id=>external.approvedParticipants.includes(id)))
  const terms:Consent[]=offers.map(({id})=>({id,project,objective:goal,
    until:Math.min(until,responses.find(g=>g.recipient===id)?.until??until),approved:true,accept:true,
    localInference:!external,chatGPTResearch:external?true:undefined,actions:['request','followup','contribute','decline','clarify'],
    answers:responses.find(g=>g.recipient===id)?.passages,passages:guest?.id===id?[guest.reply]:documents(id),rounds:id===guest?.id?1:arm.rounds}))
  const permit=allowance(project,goal,terms,limits,Date.now,external?'chatgpt-research':'local')
  const nodes=new Map<string,ReturnType<typeof resident>>()
  const check=()=>{cutoff.throwIfAborted();permit.check();requireThat(Date.now()<until)}
  const records:Evidence[]=docs?authorizedReading(world,docs,started):[],contacts:string[]=[],events:string[]=[]
  const state={records,contacts,events,used:permit.used,artifact:'',stop:'blocked',update:undefined as string|undefined,
    restored:{} as Record<string,number>,resonance:0,email:0,ms:0,review:'off'}
  const run=async<T>(id:string,op:Op)=>{
    stepSignal.throwIfAborted()
    const task=nodes.get(id)!.run<T>(op,now)
    working.add(task)
    try{return await task}finally{working.delete(task)}
  }
  const directory=arm.solo||docs||!allowsOutreach(goal)?[]:referral?.visible??offers
  const closed=new Set<string>(),threads=new Map<string,string[]>()
  function verify(){
    check()
    for(const r of records)permit.verify(r.id)
  }
  try{
    const pids=new Set<number>()
    for(const id of ['owner',...directory.length?peers.map(p=>p.id):[]]){
      const profile:Profile={id,model:host.model(id),personal:arm.personal,relationships:arm.relationships,methods:arm.methods}
      nodes.set(id,resident(root,id,async job=>{
        verify()
        if(id!=='owner')permit.verify(id)
        permit.start()
        const before=host.tokens()
        try{return await host.infer(id,stepSignal)(job)}finally{permit.finish(host.tokens()-before);verify()}
      },cutoff))
      const ready=await run<{id:string,pid:number,episodes:number}>(id,{kind:'open',profile})
      requireThat(ready.id===id&&!pids.has(ready.pid))
      pids.add(ready.pid)
      state.restored[id]=ready.episodes
    }
    const context:Context={objective:goal,documents:world.owner,received:records}
    const thread=(id:string)=>threads.get(id)??[]
    let previous:Plan|undefined
    for(;;){
      verify()
      const available=directory.filter(d=>!closed.has(d.id)&&permit.available(d.id))
      const decision:Plan=await run('owner',{kind:'decide',context,available,previous,trial:arm.trial})
      previous=decision
      const id=decision.next
      events.push(id)
      const entry=available.find(o=>o.id===id)
      if(!entry){
        if(arm.inspect&&!context.verification){
          context.verification=await run<Record<string,string>>('owner',{kind:'inspectWork',context,available})
          if(available.length&&context.verification.next==='clarify')continue
        }
        state.stop=id
        state.artifact=await run('owner',{kind:'finish',context,available:[],previous,trial:arm.trial})
        if(arm.inspect){
          const audit=await run<{verdict:string,artifact:string}>('owner',{kind:'audit',context,artifact:state.artifact})
          state.review=audit.verdict
          state.artifact=audit.artifact
          if(audit.verdict==='hold')state.stop='hold'
        }
        verify()
        break
      }
      delete context.verification
      const history=thread(id)
      const grant=history.length?responses.find(g=>g.recipient===id):undefined
      const prior=records.findLast(r=>r.id===id)
      const additions:string[]=[]
      if(grant&&prior&&(prior.position==='clarify'||state.update)){
        const options=replyOptions(grant,world,id,state.update,Date.now())
        const response=await run<Omit<Evidence,'id'>>('owner',{kind:'reply',request:prior.passages.join(' '),
          objective:goal,offer:'Answer the participant using my current terms if appropriate.',
          constraints:['No commitment. Return only relevant approved terms.'],thread:history,passages:options})
        if(response.position!=='contribute'){
          closed.add(id);events.push('owner withheld');continue
        }
        requireThat(response.passages.length&&response.passages.every(p=>options.includes(p)))
        additions.push(...response.passages)
      }
      const draft=await run<string>('owner',{kind:'draft',objective:goal,directory:[entry],thread:history})
      let question:string
      try{
        if(additions.length){
          const allowed=replyOptions(grant!,world,id,state.update,Date.now())
          requireThat(additions.every(p=>allowed.includes(p)))
        }
        question=permit.ask(id,draft,additions)
      }catch(e){
        if(!(e instanceof Error&&e.message==='Question repeated.'))throw e
        closed.add(id);events.push('duplicate blocked');continue
      }
      contacts.push(id)
      let evidence:Evidence
      if(guest&&id===guest.id){
        const response={id,position:'contribute',passages:[guest.reply]}
        permit.release(response)
        const reply=await mail(question,guest.reply,cutoff)
        state.email++
        evidence={...response,passages:[reply]}
      }else{
        const p=peers.find(p=>p.id===id)!
        stepSignal=AbortSignal.any([cutoff,AbortSignal.timeout(120000)])
        const raw=await exchange(id,question,async request=>{
          permit.verify(id)
          const response=await run<Omit<Evidence,'id'>>(id,{kind:'reply',request,objective:goal,offer:p.offer,
            passages:documents(id),constraints:p.private,thread:history})
          const body:Evidence={id,...response}
          let publicQuestion:string|undefined
          if(body.position==='clarify'){
            const q=await run<string>(id,{kind:'draft',objective:'Ask for one missing detail before answering: '+request,
              directory:[{id:'owner',offer:goal}],thread:history})
            permit.verify(id)
            publicQuestion=q
            body.passages=[q]
          }
          referral?.verify(id,body.passages)
          permit.release(body,publicQuestion)
          return JSON.stringify(body)
        },stepSignal,Math.min(until-Date.now(),120000))
        stepSignal=cutoff
        state.resonance++
        evidence=JSON.parse(raw)
      }
      permit.verify(id)
      requireThat(evidence.id===id)
      const repeated=records.some(r=>r.id===id&&JSON.stringify(r)===JSON.stringify(evidence))
      if(evidence.position==='decline'||repeated)closed.add(id)
      if(referral&&evidence.position==='contribute')directory.push(...referral.admit(id,evidence.passages))
      if(!repeated)records.push(evidence)
      threads.set(id,[...history,additions.length?question:draft,JSON.stringify(evidence)])
      if(!state.update&&world.change?.after===id){
        context.update=state.update=world.change.update
        previous=undefined
        const lost=world.change.withdraw
        if(lost){
          permit.revoke(lost);referral?.revoke(lost)
          closed.add(lost);threads.delete(lost)
          // A referral and its direct conversation can both carry the
          // withdrawn offer. Drop the whole affected thread conservatively.
          const remove=new Set([lost])
          if(intro&&(intro.subject===lost||intro.via===lost)){
            referralLive=false
            remove.add(intro.via)
            remove.add(intro.subject)
            for(const alias of remove){
              closed.add(alias);threads.delete(alias)
              permit.revoke(alias);referral?.revoke(alias)
            }
          }
          for(let i=records.length-1;i>=0;i--)if(remove.has(records[i].id))records.splice(i,1)
        }
      }
    }
    if(arm.learn){
      const expires=now+arm.hours*hour
      const observed=peers.flatMap(p=>{
        const reply=records.findLast(r=>r.id===p.id)
        return reply?[{id:p.id,claim:p.offer,description:reply.position+' after '+thread(p.id).length/2+' exchanges. Outcome unverified.'}]:[]
      })
      const fields={project,goal,until:expires,approved:true} as const
      await run('owner',{kind:'remember',...fields,events:observed,personal:'Stopped at '+state.stop+'. '+contacts.length+' requests, '+observed.length+' responding peers. '+
        (state.update?'Terms changed during the work. ':'')+(records.some(r=>r.position==='clarify')?'Clarification requested. ':'')+
        (events.includes('duplicate blocked')?'Repeated question blocked.':'')})
      for(const row of observed)await run(row.id,{kind:'remember',...fields,events:[{id:'owner',description:'Requested my help in '+thread(row.id).length/2+' exchanges.'}],
        personal:'My response to an authorized request. '+row.description})
    }
  }catch(e){
    state.artifact=''
    state.stop=cutoff.aborted||stepSignal.aborted?'interrupted':e instanceof Error&&e.message==='Delivery could not be confirmed.'?'delivery uncertain':'operation refused'
  }finally{
    await Promise.all([...nodes.values()].map(n=>n.close()))
    await Promise.allSettled(working)
  }
  state.ms=Date.now()-started
  return state
}
