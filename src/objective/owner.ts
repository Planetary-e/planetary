import { hour } from '../policy.ts'
import type { Note,Contact } from './contract.ts'

// These are invented documents and contact permissions, not execution plans.
const records:[string,string,string,Note['state']?][]=[
  ['ledger','Lume Circuits · December ledger','Company and personal initiatives share €1,200 and six founder hours per week this month. No guarantees or advance purchases.'],
  ['prior','Superseded budget','The original €5,000 reserve was allocated to payroll.','outdated'],
  ['values','Inés · decision log','Use open licences for research. Keep household and personal records offline. Prefer a small reversible pilot before any commitment.'],
  ['prototype','Mesh notebook · test 8','Open-source decentralized AI network prototype runs on two sites. A third independent site must reproduce the result before a research claim.'],
  ['audit','Lab meeting · November','The distributed network inference demo failed during a partition. Need a reproducible fault trace and an independent reviewer.'],
  ['call','Call sheet · Cedar Commons','Cedar Commons offers €18,000 for open-source European research. Concept note in 21 days, two independent EU institutions and a public test plan required. No matching funds.'],
  ['annex','Delta fund · annex 4','Delta research grants require €4,000 in advance. Applications close in ten days.'],
  ['rumour','Forwarded message','A colleague thinks the Cedar Commons research grant now needs only one institution. The signed call has no such amendment.','disputed'],
  ['intro','Correspondence · Alva','Alva at Fjord Institute asked for the decentralized network preprint and offered to discuss reproducibility. No commitment.','unverified'],
  ['field','Partner notes · Braga','Vale Lab in Portugal offers systems evaluation. The Estela cooperative in Spain can host an independent open-source pilot.'],
  ['hall','Neighbourhood minutes','For a community energy resilience initiative the library can host 18 households for free on Thursday evening. Step-free entry is confirmed.'],
  ['purchase','Supplier correspondence','Collective purchasing quote for battery lamps is €38 each for at least 12 households. Price includes delivery. Quote valid for 14 days. No deposits authorized.'],
  ['discount','Old flyer','The old €25 household lamp price expired last winter.','outdated'],
  ['optin','Residents meeting','Households want shared knowledge about power outages. Use anonymous totals for a collective purchase. Attendance is not an order.'],
  ['safety','Energy co-op bulletin','Community resilience requires a supplier warranty and an independent safety review before recommending equipment.'],
  ['lead','Community inbox','A newcomer may offer a second venue for the energy workshop. Dates are unconfirmed.','unverified'],
  ['family','Family archive notes','Last year a shared album went to an obsolete address. Five offline drives remain. Never publish family photos.'],
  ['repair','Porto maker group','A community repair workshop has 24 kits. The studio lift is awaiting inspection. The library has 18 accessible workstations.'],
  ['release','Sensor release notes','The last open-source sensor release failed on Linux after a driver update. Volunteers need a reproducible installation guide.']
]
export function originalNotes(now:number):Note[]{
  return records.map(([id,source,text,state])=>({id,source,text,state:state??'confirmed',until:now+24*hour*(id==='purchase'?14:id==='call'?21:id==='annex'?10:30)}))
}

type Listing=Contact&{topics:string,role:string}
function listing(id:string,name:string,skill:string,topics:string,role:string,question:string,email=false):Listing{
  return {id,name,skill,topics,role,channel:email?'Test email':'Local peer',
    message:question+' A short reply or a decline is fine. No follow-up without permission.'}
}
const listings=[
  listing('fjord','Alva','Fjord Institute · independent replication','decentralized distributed network AI consortium research partners open-source','replication','Could you replicate a public network benchmark this month?'),
  listing('vale','Ivo','Vale Lab · Portuguese systems research','decentralized distributed network AI consortium partners research','replication','Could Vale Lab independently reproduce a public network benchmark this month?'),
  listing('estela','Bea','Estela · Spanish pilot host','European consortium research network decentralized AI pilot','pilot','Could Estela host a third site for an open network pilot and document its limits?',true),
  listing('cedar','Nara','Cedar Commons · grant eligibility','research funding grants consortium','eligibility','Can you verify the published eligibility requirements for Cedar Commons?',true),
  listing('power','Joel','District buyers group · collective demand','collective purchase purchasing energy households resilience','demand','Could you supply an anonymous count of households interested in a lamp quote?'),
  listing('street','Noa','Neighbourhood library · community facilitation','community energy resilience household households shared knowledge workshop','host','Could you facilitate a free, accessible neighbourhood skills exchange?',true),
  listing('coop','Pau','New cooperative · product documentation','collective purchase purchasing energy resilience households','warranty','Could you review the public lamp warranty before any purchase?'),
  listing('field','Sia','Volunteer · installation tests','sensor release installation Linux drivers','Linux installation','Can you test a public installation guide on Linux?',true),
  listing('access','Lia','Access group · venue review','workshop accessibility maker repair','access','Can you check step-free access at a workshop venue?')
]
const common=new Set('a an the i my your to and of this as for no in our you on can from will be about at with would want need make help how what me do that into new should could must other more time limited first get using through prepare plan have without show before create use only ask work or possible project next small choose one it but when shared'.split(' '))
export function words(input:string){
  return new Set((input.normalize('NFKC').toLowerCase().match(/[\p{L}\d]+/gu)??[])
    .filter(x=>x.length>1&&!common.has(x)).map(x=>x.length>4?x.replace(/s$/,''):x))
}
// A typed brief cannot authorize a contact's inclusion, even after withdrawal.
export function mentionsParticipant(brief:string){
  const tokens=words(brief)
  return tokens.has('mira')||listings.some(x=>tokens.has(x.name.toLowerCase()))
}
function overlap(query:Set<string>,text:string){
  return [...words(text)].filter(x=>query.has(x)).length
}
export function scopedNotes(notes:Note[],project?:string):Note[]{
  notes=notes.filter(n=>n.state!=='outdated'&&(!n.claim||n.claim.use==='evidence')&&(!n.project||n.project===project))
  // A local and a global assertion may disagree on this project only.
  // Never mutate the owner's global record or let another project see the local fact.
  const assertions=notes.filter(n=>n.category==='fact'||n.category==='preference')
  return notes.map(n=>n.category&&assertions.some(other=>other.category===n.category&&
    other.topic===n.topic&&other.text!==n.text)?{...n,state:'disputed'}:n)
}
export function recall(notes:Note[],text:string,project?:string){
  notes=[...scopedNotes(notes,project),...notes.filter(n=>n.state==='outdated'&&!n.category&&(!n.project||n.project===project))]
  const query=words(text)
  const scored=notes.map(n=>({n,score:(n.project?100:0)+overlap(query,n.text+' '+n.source+' '+(n.topic??''))}))
  // Retain contradictory and superseded records next to a matching source,
  // but keep them out of the model context.
  const matched=new Set(scored.filter(x=>x.score).map(x=>x.n.id))
  const topics=new Set(notes.filter(n=>n.topic&&matched.has(n.id)).map(n=>n.topic))
  const paired:Record<string,string>={annex:'call',rumour:'call',discount:'purchase',audit:'prototype',prior:'ledger'}
  return scored
    .filter(x=>x.score||x.n.topic&&topics.has(x.n.topic)||matched.has(paired[x.n.id])||['ledger','values'].includes(x.n.id))
    .sort((a,b)=>b.score-a.score).filter((x,i)=>i<12||x.n.category&&x.n.state==='disputed').map(x=>x.n)
}
export function related(text:string){
  const query=words(text)
  return listings.filter(l=>overlap(query,l.topics)>0)
}
export function listingById(id:string){return listings.find(l=>l.id===id)}
