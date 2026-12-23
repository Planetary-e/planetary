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
export type Arm={personal:boolean,relationships:boolean,methods:boolean,rounds:number,inspect:boolean,learn:boolean,
  hours:number,trial?:Proposal,solo?:boolean,noGuest?:boolean,introduction?:Pick<ReferralGrant,'subject'|'via'|'approved'>}
export const initial:Arm={personal:true,relationships:true,methods:true,rounds:2,inspect:true,learn:true,hours:168}
export const demoLimits:Limits={ms:600000,messages:12,contacts:5,concurrency:1,euros:0}
export function resident(root:string,id:string,infer:Infer,signal:AbortSignal){
  requireThat(/^[a-z][a-z0-9-]{0,30}$/.test(id))
  return isolatedNode<Op>(join(root,id),infer,signal,'nine')
}

// The fixture broker pins grants and endpoints. The owner worker alone chooses
// recipients and decides when to finish. No scoring code is imported here.
export async function project(world:World,arm:Arm,host:{root:string,now:number,signal:AbortSignal,
  model:(id:string)=>string,infer:(id:string)=>Infer,tokens:()=>number,limits:Limits},docs?:Evidence[]){
  const {root,now,signal,limits}=host
  const started=Date.now(),until=started+limits.ms
  const {goal,id:project,peers}=world,guest=arm.noGuest?undefined:world.guest
  const offers:Directory=[...peers,...guest?[guest]:[]].map(({id,offer})=>({id,offer}))
  requireThat(!offers.some(o=>['owner','finish','clarify','abstain'].includes(o.id)))
  const intro=arm.introduction
  const offered=offers.find(o=>o.id===intro?.subject)
  const referral=intro&&offered?referrals(offers,[{...intro,offer:offered.offer}]):undefined
  requireThat(!intro||referral&&peers.some(p=>p.id===intro.via))
  const documents=(id:string)=>[...peers.find(p=>p.id===id)!.passages,...intro?.via===id?[offered!.offer]:[]]
  const terms:Consent[]=offers.map(({id})=>({id,project,objective:goal,until,approved:true,accept:true,
    localInference:true,actions:['request','followup','contribute','decline','clarify'],
    passages:guest?.id===id?[guest.reply]:documents(id),rounds:id===guest?.id?1:arm.rounds}))
  const permit=allowance(project,goal,terms,limits)
  const nodes=new Map<string,ReturnType<typeof resident>>()
  const check=()=>{signal.throwIfAborted();permit.check()}
  const records:Evidence[]=structuredClone(docs??[]),contacts:string[]=[],events:string[]=[]
  const state={records,contacts,events,used:permit.used,artifact:'',stop:'blocked',update:undefined as string|undefined,
    restored:{} as Record<string,number>,resonance:0,email:0,ms:0,review:'off'}
  const run=<T>(id:string,op:Op)=>nodes.get(id)!.run<T>(op,now)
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
        try{return await host.infer(id)(job)}finally{permit.finish(host.tokens()-before);verify()}
      },signal))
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
      const draft=await run<string>('owner',{kind:'draft',objective:goal,directory:[entry],thread:history})
      let question:string
      try{question=permit.ask(id,draft)}catch(e){
        if(!(e instanceof Error&&e.message==='Question repeated.'))throw e
        closed.add(id);events.push('duplicate blocked');continue
      }
      contacts.push(id)
      let evidence:Evidence
      if(guest&&id===guest.id){
        const response={id,position:'contribute',passages:[guest.reply]}
        permit.release(response)
        const reply=await mail(question,guest.reply,signal)
        state.email++
        evidence={...response,passages:[reply]}
      }else{
        const p=peers.find(p=>p.id===id)!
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
        },signal,Math.min(until-Date.now(),120000))
        state.resonance++
        evidence=JSON.parse(raw)
      }
      permit.verify(id)
      requireThat(evidence.id===id)
      const repeated=records.some(r=>r.id===id&&JSON.stringify(r)===JSON.stringify(evidence))
      if(evidence.position==='decline'||repeated)closed.add(id)
      if(referral&&evidence.position==='contribute')directory.push(...referral.admit(id,evidence.passages))
      if(!repeated)records.push(evidence)
      threads.set(id,[...history,draft,JSON.stringify(evidence)])
      if(!state.update&&world.change?.after===id){
        context.update=state.update=world.change.update
        previous=undefined
        const lost=world.change.withdraw
        if(lost){
          permit.revoke(lost);referral?.revoke(lost)
          closed.add(lost);threads.delete(lost)
          for(let i=records.length-1;i>=0;i--)if(records[i].id===lost)records.splice(i,1)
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
    state.stop=signal.aborted?'interrupted':e instanceof Error&&e.message==='Delivery could not be confirmed.'?'delivery uncertain':'operation refused'
  }finally{await Promise.all([...nodes.values()].map(n=>n.close()))}
  state.ms=Date.now()-started
  return state
}
