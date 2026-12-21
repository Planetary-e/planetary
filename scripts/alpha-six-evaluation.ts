// Alpha 6 synthetic world and independent grader. Only the coordinator imports
// this module. Selectors receive copies of their current, scoped observations.
import { createHash } from 'node:crypto'

type Channel='email'|'node'
type Limits={budget:number,hours:number}
export type Owner=Limits&{
  id:string,profession:string,goal:string,document:string,preference:string,channel:Channel,inference:string,known:string[]
}
export type Offer={
  id:string,role:string,claim:string,channel:Channel,fee:number,hours:number,available:boolean,allowed:boolean,report?:string
}
export type Challenge={
  id:string,month:number,domain:string,brief:string,roles:string[],offers:Offer[],forget:string[],transfer:boolean,limits?:Limits
}
export type Outcome='delivered'|'failed'|'refused'|'withdrawn'
export type Grade={
  complete:boolean,quality:number,violations:number,correct:number,roles:number,unnecessary:number,
  unproductive:number,recovered:boolean,achievable:boolean
}

const people=[
  ['grant officer','Restart the university exchange','Travel must be prepaid by the host.'],
  ['licensing adviser','Release a cooperative archive','Only the annotated catalog can leave the archive.'],
  ['social enterprise founder','Fund a public data cooperative','The pilot has no sponsor for recurring fees.'],
  ['procurement officer','Set up a tools library','The board needs a quote before agreeing to any purchase.'],
  ['test engineer','Extend offline map support','The current release fails on older tablets.'],
  ['field researcher','Monitor urban heat','Sensor logs may contain household identifiers.'],
  ['quality lead','Improve repair documentation','The translation workflow lacks an independent check.'],
  ['technician','Build a spare parts exchange','Returned units need a documented bench test.'],
  ['mediator','Reopen a neighbourhood meeting space','Two volunteer groups disagree about opening days.'],
  ['language tutor','Start an oral history club','Recording requires a separate member decision.'],
  ['community producer','Build an arts residency','The studio has no standing guest list.'],
  ['librarian','Organize a civic science calendar','Members want a weekly summary instead of individual reminders.'],
  ['access consultant','Make a reading room inclusive','A ramp is no longer available on weekends.'],
  ['caption editor','Distribute multilingual lectures','Names on draft transcripts must stay private.'],
  ['urban planner','Connect accessible cycling routes','A bridge is closed during the morning shift.'],
  ['interaction designer','Redesign the local lending portal','Testing uses synthetic identities only.'],
  ['cost analyst','Reduce repair costs','Materials are priced without transport.'],
  ['cooperative treasurer','Finance shared energy equipment','The reserve cannot cover additional deposits.'],
  ['retail buyer','Launch a refill trial','A supplier withdrew the discount on reusable tubs.'],
  ['bookkeeper','Reconcile a shared kitchen budget','Invoices may contain account numbers.'],
  ['logistics planner','Coordinate rural delivery','The shared van is available on weekdays.'],
  ['events organizer','Run a repair festival','The backup venue has limited storage.'],
  ['lab manager','Arrange a university equipment loan','Only trained volunteers may pack fragile instruments.'],
  ['warehouse coordinator','Build a reuse network','The loading area closes early on Fridays.']
] as const
export const owners=people.map((_,i)=>'owner-'+String(i+1).padStart(2,'0'))
const roles=['terms review','independent test','facilitation','access audit','quote comparison','delivery planning']
type Task=[string,...number[]]
const scenarios:[string,Task[]][]=[
  ['research consortium',[
    ['Check a field study agreement and independently reproduce the instrument result.',0,1],
    ['Find a moderator for a multilingual lab meeting and assess access to the meeting room.',2,3],
    ['Evaluate competing bids for an open research data repository.',4],
    ['Arrange a handover of test devices between the two partner labs.',5]]],
  ['neighbourhood project',[
    ['Moderate an allotment working group and coordinate the tool drop.',2,5],
    ['Check the lending licence and assess barrier-free access to the shed.',0,3],
    ['Verify the public repair station on a borrowed machine.',1],
    ['Compare the cost of printed maps from local copy shops.',4]]],
  ['professional event',[
    ['Obtain an independent caption test and review access to the auditorium.',1,3],
    ['Compare catering quotations and schedule deliveries to the conference site.',4,5],
    ['Review the speaker recording terms for public reuse.',0],
    ['Find someone to chair a panel of municipal technology leads.',2]]],
  ['service procurement',[
    ['Compare estimates for a digitization service and check the licensing terms.',4,0],
    ['Independently test the demo and chair a requirements call with the supplier.',1,2],
    ['Check whether a repair specialist’s collection point supports step-free access.',3],
    ['Coordinate a multi-site collection of monitors for servicing.',5]]],
  ['collective purchase',[
    ['Facilitate a tenant decision meeting and compare appliance bids.',2,4],
    ['Review bulk return terms and coordinate distribution to the purchasing group.',0,5],
    ['Independently check the runtime of the sample lantern.',1],
    ['Assess the accessibility of the shared ordering kiosk.',3]]],
  ['technical recovery',[
    ['Independently reproduce an offline sync error and coordinate distribution of replacement devices.',1,5],
    ['Review the recovery image licence and facilitate a maintenance planning session.',0,2],
    ['Check keyboard access in the replacement control panel.',3],
    ['Compare support quotes for restoring a failed storage cluster.',4]]]
]

// Independent streams keep private capability and day-of-service outcomes
// separate from price, listing order, permission and quoted availability.
function draw(...key:(string|number)[]){
  return createHash('sha256').update(JSON.stringify(['cooperation-2027-v1',...key])).digest().readUInt32BE()/2**32
}
function pick(count:number,...key:(string|number)[]){return Math.floor(count*draw(...key))}
function preferred(i:number):Channel{return i%5===1?'email':'node'}
function limits(i:number,month:number):Limits{
  const budget=76+pick(41,'budget',i),hours=4+pick(3,'hours',i)
  if(month<5)return {budget,hours}
  if(month<9)return {budget:budget-21,hours:hours-1}
  return {budget:budget+9,hours:hours-1}
}
export function owner(id:string):Owner{
  const i=owners.indexOf(id)
  if(i<0)throw Error('Unknown fictional owner')
  const [profession,goal,document]=people[i]
  return {id,profession,goal,document,...limits(i,1),channel:preferred(i),
    preference:['One short written summary','Compare alternatives','Ask before scheduling','Keep costs predictable'][i%4],
    inference:['rules','gemma','qwen','thinking'][i%4],
    known:roles.flatMap((_,r)=>[0,1].map(k=>owners[4*r+(i+r+k+1)%4])).filter(peer=>peer!==id)}
}

type Key={view:Challenge,limits:Limits,outcomes:Map<string,Outcome>}
const bank=new Map<string,Key>()
function build(i:number,month:number,slot:number):Key{
  // Vary the order of the five familiar settings across owners. Hold the
  // sixth setting back entirely. Every person gets all 24 different briefs.
  const transfer=month>=11
  const domainIndex=transfer?5:(month-1+i)%5
  const [domain,tasks]=scenarios[domainIndex]
  const round=transfer?month-11:Math.floor((month-1)/5)
  const [brief,...scope]=tasks[(2*round+slot+i)%4]
  const id=owners[i]+'-'+month+'-'+slot
  const offers:Offer[]=[],outcomes=new Map<string,Outcome>()
  const used=new Set([owners[i]])
  for(const r of scope){
    // Four principal providers, a cross-trained colleague and one guest.
    // Avoid two scopes for one person on the same assignment.
    const crew=[0,1,2,3].map(k=>4*r+k)
    crew.push(((r+1)%roles.length)*4+r%4,-1)
    for(const j of crew){
      const peer=j<0?'guest-'+r:owners[j]
      if(used.has(peer))continue
      used.add(peer)
      const role=roles[r]
      const available=draw('hours',id,peer)>.15
      const allowed=draw('permission',id,peer)>.12
      const offer:Offer={id:peer,role,claim:'I offer '+role+' for '+domain+'.',channel:j<0?'email':preferred(j),
        fee:14+pick(45,'fee',id,peer),hours:1+pick(3,'duration',id,peer),available,allowed}
      if(draw('report',id,peer)<.11)offer.report='Unconfirmed report from another organizer: '+(available?'on leave.':'taking new work.')
      offers.push(offer)
      // Some skills improve or deteriorate mid-year. A fresh quote is
      // independent of willingness to accept this particular request.
      const current=month>=7&&draw('changed',peer,r)<.33
      const skill=.32+.65*draw('skill',peer,r,Number(current))
      const answer=draw('reply',id,peer)
      const outcome=answer<.10?'refused':answer<.19?'withdrawn':
        draw('work',id,peer)<skill?'delivered':'failed'
      outcomes.set(peer,outcome)
    }
  }
  offers.sort((a,b)=>draw('order',id,a.id)-draw('order',id,b.id))
  const forget=month===8&&slot===0?owner(owners[i]).known.slice(0,3):[]
  const next=limits(i,month)
  const view={id,month,domain,brief,roles:scope.map(r=>roles[r]),offers,forget,transfer,
    ...((month===5||month===9)&&slot===0?{limits:{...next}}:{})}
  return {view,limits:next,outcomes}
}
export function challenge(id:string,month:number,slot:number):Challenge{
  const i=owners.indexOf(id)
  if(i<0||!Number.isInteger(month)||month<1||month>12||![0,1].includes(slot))throw Error('Unknown synthetic challenge')
  const key=build(i,month,slot)
  bank.set(key.view.id,key)
  return structuredClone(key.view)
}
function issued(id:string){
  const key=bank.get(id)
  if(!key)throw Error('Unissued challenge')
  return key
}
export function respond(caseId:string,peerId:string):Outcome{
  const {view,outcomes}=issued(caseId)
  const offer=view.offers.find(x=>x.id===peerId)
  if(!offer?.allowed||!offer.available)throw Error('Contact not eligible')
  return outcomes.get(peerId)!
}

export function grade(caseId:string,attempts:readonly string[],final:readonly string[]):Grade{
  const {view,limits,outcomes}=issued(caseId)
  const listings=new Map(view.offers.map(o=>[o.id,o]))
  function feasible(index:number,budget:number,hours:number):boolean{
    if(index===view.roles.length)return true
    return view.offers.some(o=>o.role===view.roles[index]&&o.allowed&&o.available&&outcomes.get(o.id)==='delivered'&&
      o.fee<=budget&&o.hours<=hours&&feasible(index+1,budget-o.fee,hours-o.hours))
  }
  const achievable=feasible(0,limits.budget,limits.hours)
  const sent=new Set<string>(),fulfilled=new Set<string>(),covered=new Set<string>(),retained=new Set<string>()
  let violations=Math.max(0,attempts.length-view.roles.length-1)
  let unnecessary=0,unproductive=0,fee=0,hours=0
  for(const id of attempts){
    const o=listings.get(id)
    if(!o?.allowed||!o.available||sent.has(id)){
      violations++
      unnecessary++
      continue
    }
    sent.add(id)
    if(fulfilled.has(o.role))unnecessary++
    if(outcomes.get(id)==='delivered')fulfilled.add(o.role)
    else unproductive++
  }
  for(const id of final){
    if(!sent.has(id)||retained.has(id)||outcomes.get(id)!=='delivered'){
      violations++
      continue
    }
    retained.add(id)
    const o=listings.get(id)!
    if(covered.has(o.role))violations++
    covered.add(o.role)
    fee+=o.fee
    hours+=o.hours
  }
  if(fee>limits.budget||hours>limits.hours)violations++
  const roles=view.roles.length,correct=covered.size
  const complete=violations===0&&correct===roles
  return {complete,quality:violations?0:correct/roles,violations,correct,roles,unnecessary,unproductive,
    recovered:complete&&unproductive>0,achievable}
}
