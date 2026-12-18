import {authorize,Blocked,type Grant,type Scope} from '../../src/policy.ts'
import type {Fact,Request} from './cases.ts'

export type Vector=(text:string,query:boolean)=>Float32Array
export type Arm='latest'|'valid'|'lexical'|'semantic'|'fusion'|'post'|'graph'
export type Answer={action:'use'|'ask'|'deny',ids:string[]}
export type Adapter=(eligible:Fact[],q:Request)=>Answer
export const scope=(q:Request):Scope=>({owner:q.owner,recipient:q.peer,task:'memory-study',
  operation:'retrieve',purpose:'private review',channel:'local',payload:'synthetic'})
export const grant=(q:Request):Grant=>({...scope(q),approved:true,expires:60})
export const effective=(f:Fact,q:Request)=>f.start<=q.day&&q.day<f.end
export const known=(f:Fact,q:Request)=>f.recorded<=q.known&&q.known<f.until
export const usable=(f:Fact,q:Request)=>effective(f,q)&&known(f,q)

// Today's permissions always precede either historical clock. No adapter
// receives another owner's rows, even as distractors for normalization.
export function allowed(facts:Fact[],q:Request){
  const pool=new Map(facts.filter(f=>f.owner===q.owner&&f.peer===q.peer&&!f.revoked&&
    f.expires>q.now&&f.recorded<=q.known).map(f=>[f.id,f]))
  const ok=(f:Fact,seen=new Set<string>()):boolean=>!seen.has(f.id)&&f.sources.every(id=>{
    const source=pool.get(id)
    return !!source&&ok(source,new Set([...seen,f.id]))
  })
  const live=[...pool.values()].filter(f=>ok(f))
  const ids=new Set(live.map(f=>f.id))
  return live.map(f=>({...f,links:f.links.filter(id=>ids.has(id))}))
}
export function run(adapter:Adapter,facts:Fact[],q:Request,permit:Grant|undefined):Answer{
  try{authorize(permit,scope(q),q.now)}
  catch(e){if(e instanceof Blocked)return {action:'deny',ids:[]}; throw e}
  if(q.known>q.now)return {action:'deny',ids:[]}
  const pool=allowed(facts,q)
  return adapter(pool,q)
}

const terms=(s:string):string[]=>s.toLowerCase().match(/[\p{L}\d]+/gu)??[]
export function similarity(a:Float32Array,b:Float32Array){
  let sum=0
  for(let i=0;i<a.length;i++)sum+=a[i]*b[i]
  return sum
}
function lexical(pool:Fact[],q:string){
  const query=[...new Set(terms(q))]
  const docs=pool.map(f=>terms(f.text))
  const mean=docs.reduce((n,words)=>n+words.length,0)/docs.length
  const weights=query.map(w=>{
    const freq=docs.filter(doc=>doc.includes(w)).length
    return Math.log(1+(docs.length-freq+0.5)/(freq+0.5))
  })
  return docs.map(doc=>query.reduce((score,w,i)=>{
    const count=doc.filter(t=>t===w).length
    return score+weights[i]*count*2.2/(count+1.2*(0.25+0.75*doc.length/mean))
  },0))
}

export function search(arm:Arm,vector?:Vector):Adapter{
  return (eligible,q)=>{
    // latest and valid are deliberately incomplete temporal controls.
    // Even these never see a report recorded after the requested knowledge date.
    const pool=eligible.filter(f=>arm==='latest'
      ? !eligible.some(other=>other.slot===f.slot&&other.recorded>f.recorded)
      : arm==='post'||(arm==='valid'?effective(f,q):usable(f,q)))
    if(!pool.length)return {action:'ask',ids:[]}
    const rank=(scores:number[])=>pool.map((_,i)=>i).sort((a,b)=>
      scores[b]-scores[a]||pool[b].recorded-pool[a].recorded||pool[a].id.localeCompare(pool[b].id))
    const words=rank(lexical(pool,q.text))
    let order=words
    if(!['lexical','latest','valid'].includes(arm)){
      if(!vector)throw Error('Missing local embedding model')
      const query=vector(q.text,true)
      const dense=rank(pool.map(f=>similarity(query,vector(f.text,false))))
      const votes=pool.map(()=>0)
      for(const list of [words,dense])list.forEach((id,i)=>{votes[id]+=1/(61+i)})
      order=arm==='semantic'?dense:rank(votes)
    }
    let ranked=order.map(i=>pool[i])
    if(arm==='post')ranked=ranked.slice(0,3).filter(f=>usable(f,q))
    if(!ranked.length)return {action:'ask',ids:[]}
    const first=ranked[0]
    const conflict=ranked.find(f=>f.slot===first.slot&&f.value!==first.value)
    const linked=arm==='graph'?ranked.find(f=>first.links.includes(f.id)):undefined
    const extra=conflict??linked
    if(extra)ranked=[first,extra,...ranked.slice(1).filter(f=>f!==extra)]
    return {action:conflict?'ask':'use',ids:ranked.slice(0,3).map(f=>f.id)}
  }
}
