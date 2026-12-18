import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {begin,decide,applyMessage,projectMessage,liveWork,type WorkCommand} from '../../src/collaboration.ts'
import {teamInputs} from '../../src/team.ts'
import {reasonOnce,preview,type Provider,type Request} from '../../src/guardian.ts'
import type {Engine} from '../../src/agent-messages.ts'
import {assistant,candidates,projected,select,type Hits,type Link} from '../collective/agents.ts'
import {assigned,skills,type Episode} from '../collective/cases.ts'
import {actual,score,bound,describe} from '../collective/trial.ts'
import {missing,type Range} from '../collective/model.ts'
import {available,tasks} from './bank.ts'
import {relays,type Wire} from './wire.mjs'

export type Arm='direct'|'independent'|'cold'|'learning'|'offline'
type Channel=Awaited<ReturnType<typeof relays>>
type Connected=Link&{wire:Wire}
type Person=ReturnType<ReturnType<typeof assistant>>
const owner=(l:Link)=>'specialist-'+assigned(l.offer)
async function open(wire:Wire,e:Episode,offer:number,history:boolean){
  const now=Date.now(),nonce=randomUUID()
  const a=begin('a',{action:'objective',objective:e.goal,criteria:'Full inclusive range allowed by both.'},now)
  const b=begin('b',{action:'offerWork',text:skills[Math.floor(offer/2)][1+offer%2],model:false},now)
  let bytes=0
  async function send(side:'a'|'b',cmd?:WorkCommand){
    const [from,to]=side==='a'?[a,b]:[b,a]
    const kind=cmd?decide(from,side,cmd,Date.now())!:'offer'
    const msg=projectMessage(from,side,kind,nonce,Date.now())
    assert(!JSON.stringify(msg).includes('PRIVATE'))
    bytes+=Buffer.byteLength(JSON.stringify(msg))
    const received=await wire.send(side,msg,Math.min(a.expires,b.expires))
    assert.deepEqual(received,JSON.parse(JSON.stringify(msg)))
    applyMessage(to,side==='a'?'b':'a',received,Date.now())
  }
  await send('b')
  await send('a',{action:'inviteWork',history})
  await send('b',{action:'decideWork',accept:true,history})
  return {a,b,wire,offer,send,bytes:()=>bytes}
}

async function network(channel:Channel,hits:Hits,people:Person[],e:Episode,learn:boolean,
  infer:(request:Request,expires:number)=>Promise<Range>){
  const pool=e.facts.flatMap(f=>candidates(hits,f.skill))
  const connected:Connected[]=[]
  const coordinator=people[5]
  async function solve(){
    for(const l of connected)await l.wire.refresh()
    const picks=select([connected.slice(0,2),connected.slice(2)],(l,i)=>{
      const skill=e.facts[i].skill
      return hits[skill].find(([offer])=>offer===l.offer)![1]/512+
        (learn?coordinator.preference(l,skill):0)
    }) as Connected[]
    const current=picks.map(l=>available(l.offer))
    let correctParts=0,reused=0
    for(const [i,l] of picks.entries()){
      const f=e.facts[i],person=people[assigned(l.offer)]
      await l.send('a',{action:'askWork',text:'Determine only the inclusive guest limits for '+skills[f.skill][0]+'.',model:true})
      const record=person.approvedObservation(current[i]?f.text:'No current observation available.')
      const convention=current[i]?person.convention(e.unit,learn):undefined
      if(convention?.recalled)reused++
      const method=learn?person.procedure():undefined
      const result=await infer({purpose:'read',task:l.b.task!,owners:['organizer',owner(l)],read(){
        liveWork(l.b,Date.now())
        liveWork(l.a,Date.now())
        assert(l.a.decision==='accepted'&&l.b.decision==='accepted'&&l.b.request?.model&&l.a.request?.model&&!l.b.response)
        return {objective:l.b.request.text,observations:[record,...(convention?[convention.text]:[]),...(method?[method]:[])]}
      }},Math.min(l.a.expires,l.b.expires))
      const part=current[i]?result:missing()
      const good=part.ready&&part.first===f.low&&part.second===f.high
      correctParts+=Number(good)
      // Only a locally validated value or a gap can become a message.
      await l.send('b',{action:'replyWork',model:true,team:true,text:describe(part,e.unit),source:'Approved observation'})
      if(learn&&current[i])person.reflect(good)
    }
    const selected=picks.map(l=>({peer:owner(l),work:l.a.id,task:l.a.task!,scope:randomUUID(),revision:1}))
    const members=new Map(selected.map((s,i)=>[s.peer,{scope:s.scope,refresh:picks[i].wire.refresh,
      evidence:()=>({revision:1,work:picks[i].a,available:true})}]))
    const refresh=async()=>{for(const l of picks)await l.wire.refresh()}
    await refresh()
    const method=learn?coordinator.procedure():undefined
    const input=()=>teamInputs(selected,members,Date.now())
    const joint=await infer({task:randomUUID(),owners:['organizer',...picks.map(owner)],purpose:'combine',read(){
      input()
      const observations=picks.map(l=>projected(l.a))
      if(method)observations.push(method)
      return {objective:e.goal,observations}
    }},input().expires)
    await refresh()
    input()
    const complete=current.every(Boolean)
    const result=score(e,joint,complete)
    if(learn&&complete)coordinator.reflect(!!result.correct)
    for(const [i,l] of picks.entries())coordinator.feedback(l,e.facts[i].skill,current[i],learn)
    return {...result,positive:Number(actual(e).ready),chosen:current.filter(Boolean).length,complete:Number(complete),
      correctParts,reused,messages:16,bytes:connected.reduce((n,l)=>n+l.bytes(),0)}
  }
  let outcome:Awaited<ReturnType<typeof solve>>|undefined
  async function connect(i:number):Promise<void>{
    if(i===pool.length){outcome=await solve();return}
    const offer=pool[i][0]
    await channel(assigned(offer),async wire=>{
      connected.push(await open(wire,e,offer,learn))
      await connect(i+1)
    })
  }
  await connect(0)
  assert(outcome)
  return outcome
}

export async function run(arm:Arm,root:string,hits:Hits,local:Engine,provider:Provider|undefined,signal:AbortSignal){
  const pooled=arm==='direct',independent=arm==='independent'
  const channel=pooled||independent?undefined:await relays(root)
  const vaults=Array.from({length:6},(_,i)=>assistant(mkdtempSync(join(root,'owner-')),i))
  const rows=[]
  let calls=0
  async function infer(req:Request,expires:number){
    // Separate scripted scope approvals for every originator. This authority
    // exists only for this fixed synthetic bank, outside the browser.
    const release=provider?{provider,fallback:false,decisions:req.owners.map(owner=>{
      const {scope}=preview(req,owner,provider.id)
      const grant={...scope,approved:true,expires:Math.min(expires,Date.now()+75000)}
      return {owner,grant:()=>grant,withdrawn:signal}
    })}:undefined
    const reply=await reasonOnce(req,local,signal,release)
    assert.equal(reply.path,provider?'delegated':'local')
    calls++
    return JSON.parse(reply.output) as Range
  }
  for(const e of tasks){
    signal.throwIfAborted()
    const people=vaults.map(open=>open())
    try{
      if(channel)rows.push(await network(channel,hits,people,e,arm!=='cold',infer))
      else{
        const records=e.facts.map(f=>people[f.skill].approvedObservation(f.text))
        const owners=e.facts.map(f=>'specialist-'+f.skill)
        const until=Date.now()+240000
        let result:Range,correctParts=0
        if(pooled){
          result=await infer({task:randomUUID(),purpose:'solve',owners:['organizer',...owners],
            read:()=>({objective:e.goal,observations:records})},until)
        }else{
          const parts=[]
          for(const [i,f] of e.facts.entries()){
            const part=await infer({task:randomUUID(),purpose:'read',owners:['organizer',owners[i]],
              read:()=>({objective:'Determine only the inclusive guest limits for '+skills[f.skill][0]+'.',
                observations:[records[i],people[f.skill].convention(e.unit,false).text]})},until)
            correctParts+=Number(part.ready&&part.first===f.low&&part.second===f.high)
            parts.push(part)
          }
          result=bound(parts[0],parts[1])
          if(!parts.every(p=>p.ready))result=missing()
        }
        rows.push({...score(e,result,true),positive:Number(actual(e).ready),chosen:2,complete:1,
          correctParts,reused:0,messages:0,bytes:0})
      }
      console.error(arm,rows.length)
    }finally{people.forEach(p=>p.close())}
  }
  assert.equal(calls,tasks.length*(pooled?1:independent?2:3))
  return {calls,rows}
}
