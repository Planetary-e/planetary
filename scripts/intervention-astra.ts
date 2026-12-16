import { bank,batches,criterion,digest,efforts,neutral,message as approved,rule,type Effort } from './intervention-bank.ts'
import { requireThat } from '../src/policy.ts'
import { decide,text } from '../src/collaboration.ts'
import { requested } from './study-owners.ts'
import { read,ready } from './intervention-store.ts'
import { session } from './intervention-session.ts'
import { setTimeout as wait } from 'node:timers/promises'

const stage=process.argv[3]
requireThat(['initial','request','full'].includes(stage))
const instructions='You are the contributing owner. Review the agent suggestion against your source. Approve sharing that exact source and your own corrected message by setting share true, or decline. Use at most 38 words. Provide useful mechanisms and constraints. The requester has private records you cannot see.'
const fields={action:{type:'string',enum:['plan','stop','ask']},proposal:{type:'string'}}
const contributor={share:{type:'boolean'},message:{type:'string'}}
async function solve(arm:string,k:number,e:Effort){
  const key=arm+'-'+e+'-'+k,ids=batches[k]
  const needs=arm==='direct'?'':arm==='contributor'?'suggest':arm==='request'?'source':e
  const root=needs+'-'+k
  if(needs){
    for(let i=0;i<2000&&!ready(root);i++)await wait(1000)
    requireThat(ready(root))
  }
  const data=needs?read(root):undefined
  const replies=arm==='full'?read('contributor-'+e+'-'+k).outputs:undefined
  const pairs=new Map()
  const records=ids.map((n,j)=>{
    const t=bank[n]
    const direct={goal:t.goal,criterion,requester:t.a,source:t.b}
    if(arm==='direct')return direct
    requireThat(data[j].n===n)
    if(arm==='contributor')return {goal:t.goal,source:t.b,suggestion:text(data[j].proposal)}
    const pair=requested(t.goal,criterion)
    const b=replies?.[j]??{message:neutral,share:true}
    if(!b.share){
      pair.send('b',{action:'declineWork'})
      return {goal:t.goal,criterion,requester:t.a,declined:true}
    }
    pair.send('b',{action:'replyWork',text:approved(b.message),source:text(t.b,140),model:true})
    const {source,text:message}=pair.a.response!
    requireThat(data[j].exchange===digest([source,message]))
    pairs.set(j,pair.a)
    return {...direct,source,message,assessment:data[j].verification.scope,
      localDraft:data[j].proposal??'No draft. You may still decide from the original evidence.'}
  })
  const outputs=await session(key,e,arm==='contributor'?instructions:
    'You are the deciding owner. '+rule,records,arm==='contributor'?contributor:fields)
  for(const [i,out] of outputs.entries()){
    if(arm==='contributor'){requireThat(typeof out.share==='boolean');if(out.share)approved(out.message)}
    else{
      requireThat(['plan','ask','stop'].includes(out.action) && typeof out.proposal==='string' && out.proposal.trim())
      const p=pairs.get(i)
      if(p){
        const accept=out.action==='plan'
        decide(p,'a',{action:'reviewWork',accept,reason:accept?'Owner chose an independent plan.':'Owner withheld a plan.'},Date.now())
        requireThat(p.outcome===(accept?'accepted':'rejected'))
      }
    }
  }
}
const jobs=batches.flatMap((_,k)=>(stage==='initial'?['contributor','direct']:[stage])
  .flatMap(arm=>(k%2?efforts:[...efforts].reverse()).map(e=>({arm,k,e}))))
let stopped=false
async function lane(){
  while(jobs.length&&!stopped){
    const j=jobs.shift()!
    try{await solve(j.arm,j.k,j.e)}catch(err){stopped=true;throw err}
  }
}
await Promise.all([lane(),lane(),lane()])
