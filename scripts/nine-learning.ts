import {hour,requireThat} from '../src/policy.ts'
import {projectSequence} from '../src/nine/semantic.ts'
import {performanceReceipt} from '../src/nine/performance.ts'
import type {Proposal} from '../src/seven.ts'
import {resident} from './nine-round.ts'
import {play,type Case} from './nine-bargain.ts'
import {answer} from './seven-paired.ts'
import type {Request} from './nine-reader.ts'

// Trusted synthetic supervisor. Trial runs deliberately bypass this wrapper
// so that no test example becomes training material during a comparison.
export type LearningGrant={project:string,approved:true,until:number,retainSequence?:true,design?:{approved:true,until:number,request:Request,review?:'counts'|'sequence'}}
export async function learningProject(c:Omit<Case,'practice'>,home:string,request:Request,grant:LearningGrant){
  // The host binds this route to the Astra research profile. A separate
  // designer grant permits one request only, never a silent inference retry.
  const start=Date.now(),permission=grant.design,review=permission?.review,retain=grant.retainSequence
  const until=grant.until,deadline=permission?.until,send=permission?.request
  const allowed=()=>permission&&grant.design===permission&&permission.approved===true&&
    permission.until===deadline&&permission.request===send&&
    permission.review===review&&Date.now()<permission.until
  const check=()=>requireThat(grant.approved===true&&grant.project===c.id&&
    grant.until===until&&until<=start+168*hour&&Date.now()>=start&&Date.now()<grant.until)
  check()
  const result=await play(c,'network',home,request,{})
  const receipt=performanceReceipt(c.peers,c.cap,result.log,result.decision as 'finish'|'hold'|'invalid',result.ledger.length)
  let attempted=false
  const stop=AbortSignal.timeout(120000)
  const owner=resident(home,'owner',async job=>{
    check()
    requireThat(!attempted&&job.stage==='evolve'&&permission&&allowed())
    attempted=true
    const signal=AbortSignal.any([stop,AbortSignal.timeout(Math.max(0,Math.min(permission.until,grant.until)-Date.now()))])
    const {raw}=await permission.request(job,signal)
    check()
    signal.throwIfAborted()
    requireThat(allowed())
    return answer(job,raw)
  },stop)
  try{
    check()
    const profile={id:'owner',model:'gpt-6.3-astra-high',personal:false,relationships:false,methods:true}
    await owner.run({kind:'open',profile},Date.now())
    check()
    await owner.run({kind:'observe',project:c.id,approved:true,until:grant.until,receipt,
      ...(retain===true&&grant.retainSequence===true&&{retainSequence:true,sequence:projectSequence(c.peers,c.cap,result.log)})},Date.now())
    if(!allowed())return {result,learning:'observed'}
    check()
    const pending=await owner.run<{version:number,proposal:Proposal}|null>({kind:'design',approved:true,review},Date.now())
    return {result,learning:pending?'pending':'observed',pending}
  }catch{
    // Do not discard completed work or replay negotiation if learning fails.
    return {result,learning:'unavailable'}
  }finally{await owner.close()}
}
