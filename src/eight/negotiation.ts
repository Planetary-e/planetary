import {requireThat} from '../policy.ts'

// A model can describe a possible package, never attest to consent. Numbers
// are aliases within a single tool call, not contact or project identifiers.
export type Mode='off'|'observe'|'counts'|'reserve'
export type Check={status:'fits'|'short'|'over'|'incompatible',needed:number,remaining:number,total:number,cap:number}
export type Estimate=Check&{mode:Mode,cheaper?:{total:number,needed:number}}
export const version='packages-v1'
export const method='Test each change against the whole package. Prefer changes that resolve a conflict without creating another.'
export const reserve='Before exploring an alternative, save enough requests to get every outstanding acceptance. If that is impossible, explain the gap.'
export function guidance(mode:Mode){
  return mode==='counts'?method:mode==='reserve'?reserve:''
}

type Bid=[number,number,number,number,number]
const integer=(n:unknown):n is number=>Number.isSafeInteger(n)&&Number(n)>=0&&Number(n)<=1_000_000_000
export function compareOffers(argument:string){
  requireThat(Buffer.byteLength(argument)<=600)
  const input=JSON.parse(argument)
  requireThat(Array.isArray(input)&&input.length===3)
  const [cap,remaining,offers]=input
  requireThat(integer(cap)&&integer(remaining)&&Array.isArray(offers)&&offers.length>=2&&offers.length<=12)
  const people=new Map<number,number>()
  const keys=new Set<string>()
  const bids:Bid[]=offers.map(b=>{
    requireThat(Array.isArray(b)&&b.length===5&&b.every(integer))
    const [person,role,slot,fee,accepted]=b
    requireThat((role===1||role===2)&&(accepted===1||accepted===0)&&
      (!people.has(person)||people.get(person)===role))
    people.set(person,role)
    const key=person+':'+slot
    requireThat(!keys.has(key))
    keys.add(key)
    return [person,role,slot,fee,accepted]
  })
  const pairs=bids.flatMap(([p,r,s,c,a],i)=>bids.flatMap(([q,t,u,d,b],j)=>{
    if(i>=j||p===q||r===t||s!==u)return []
    const needed=2-a-b,total=c+d
    const status:Check['status']=total>cap?'over':needed>remaining?'short':'fits'
    return [{pair:[i+1,j+1],status,needed,total,remaining,cap}]
  }))
  const rank={fits:0,short:1,over:2,incompatible:3}
  // Preserve an already fitting package before chasing a lower price.
  pairs.sort((a,b)=>rank[a.status]-rank[b.status]||a.needed-b.needed||a.total-b.total)
  const best=pairs[0]??{pair:[],status:'incompatible' as const,needed:0,total:0,remaining,cap}
  // Keep the cost of preserving assent visible. The owner may prioritize price.
  const cheaper=pairs.filter(p=>p.status==='fits'&&p.total<best.total).sort((a,b)=>a.total-b.total)[0]
  return {argument:JSON.stringify(input),result:best,...(cheaper&&{cheaper})}
}

export type Learning={project:string,mode:Exclude<Mode,'off'>,previous?:Exclude<Mode,'off'>,
  version:string,until:number,checks:number,risks:number}
export function review(entry?:Learning){
  const mode:Mode=entry?.mode??'off'
  const {checks=0,risks=0,previous,until}=entry??{}
  return {mode,checks,risks,previous,until,method,reserve,version,
    ...(risks>=2&&mode!=='reserve'&&{suggestion:'reserve' as const})}
}
