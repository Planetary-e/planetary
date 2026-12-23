import {requireThat} from '../src/policy.ts'
import type {share} from '../src/nine/experience.ts'
import type {resident} from './nine-round.ts'
import {exchange} from './seven-transport.ts'

type Resident=ReturnType<typeof resident>
type Packet=ReturnType<typeof share>
type Approved={from:'owner',to:string,version:number,approved:true}
type Review=Approved&{method:string,scope:string,publicOnly:true}

// Trusted fixture bindings, never contact identifiers supplied by a model.
// Each node independently checks an owner decision. The only possible
// acknowledgement is a receipt, never a promise to adopt the method.
export async function transferAdvice(sender:Resident,recipient:Resident,review:Review,
  accept:(p:Readonly<Packet>)=>boolean,now:number,signal:AbortSignal){
  requireThat(review.approved===true&&review.from==='owner'&&sender.id===review.from&&recipient.id===review.to)
  const packet=await sender.run<Packet>({...review,kind:'share'},now)
  requireThat(packet.from===review.from&&packet.to===review.to&&packet.version===review.version)
  const ack=await exchange(review.to,JSON.stringify(packet),async incoming=>{
    const received:Packet=JSON.parse(incoming)
    if(accept(Object.freeze(received))!==true)return JSON.stringify(false)
    signal.throwIfAborted()
    await recipient.run({kind:'receive',packet:received,from:review.from,approved:true},now)
    return JSON.stringify(true)
  },signal)
  return JSON.parse(ack)===true
}

export async function withdrawAdvice(recipient:Resident,review:Approved,now:number,signal:AbortSignal){
  requireThat(review.approved===true&&review.from==='owner'&&recipient.id===review.to&&Number.isSafeInteger(review.version))
  const ack=await exchange(review.to,JSON.stringify({version:review.version}),async incoming=>{
    await recipient.run({kind:'withdraw',from:review.from,version:JSON.parse(incoming).version},now)
    return JSON.stringify(true)
  },signal)
  requireThat(JSON.parse(ack)===true)
}
