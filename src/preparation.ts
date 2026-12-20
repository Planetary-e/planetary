import type { Portfolio, Edit, current } from './first-owner.ts'
import { update, type Finding } from './evidence.ts'
import { hour, requireThat } from './policy.ts'

// Owner-only references. No duplicated wording, decision, answer, or peer data.
export type Source={index:number,slot:number}
export type Preparation={
  version:1,start:number,until:number,last:number,sources:Source[],uses:number,stopped?:'different'|'declined'|'limit'
}
export type Target={slot:number,name:string,answers:Finding[]}
export type PrepareEdit=
  | {kind:'learnPreparation',approved:true}
  | {kind:'forgetPreparation'} | {kind:'declinePreparation'}
  | {kind:'prepareEvidence',approved:true,claims:string[],extra?:string,targets:Target[]}
  | {kind:'copyEvidence',source:Source,approved:true,claims:string[],extra?:string,targets:Target[]}

export function livePreparation(p:Portfolio,now:number){
  const m=p.preparation
  if(m?.version===1&&m.start<=now&&m.last<=now&&now<m.until&&m.until<=m.start+24*hour&&
    m.sources.every(({index,slot})=>{
      const project=p.projects[index],checks=project?.offers[slot]?.checks
      return project?.deadline>=m.until&&checks&&checks.length>=2&&
        checks.every(c=>c.at>=m.start&&c.at<=now&&c.until>=m.until)
    }))return m
}
function words(p:Portfolio,source:Source){
  return p.projects[source.index].offers[source.slot].checks!.map(c=>c.claim)
}
// Freeze the exact intersection after two distinct manual lists. The third
// list must match it independently. Do not display a cue while collecting.
function common(p:Portfolio,m:Preparation){
  const [a,b]=m.sources
  const other=words(p,b)
  return words(p,a).filter(claim=>other.includes(claim))
}
export function readyPreparation(p:Portfolio,now:number){
  const m=livePreparation(p,now)
  if(!m||m.stopped||m.sources.length!==3)return
  const claims=common(p,m),third=words(p,m.sources[2])
  if(claims.length>=2&&claims.every(c=>third.includes(c)))return claims
}
export function trackPreparation(p:Portfolio,index:number,cmd:Edit,now:number,standalone:boolean){
  const m=p.preparation
  if(!m)return
  const relevant=m.sources.filter(s=>s.index===index)
  if(cmd.kind==='revise'&&relevant.length){delete p.preparation;return}
  if(!('slot' in cmd))return
  const slot=cmd.slot
  if(relevant.some(s=>s.slot===slot)){
    if(['quote','offer','addEvidence','forgetEvidence','correctEvidence'].includes(cmd.kind))
      delete p.preparation
    return
  }
  if(!standalone||m.stopped||cmd.kind!=='addEvidence'||cmd.items.length<2)return
  const project=p.projects[index],checks=project.offers[slot].checks!
  if(checks.length!==cmd.items.length)return
  m.last=now
  if(m.sources.length===3){
    const claims=common(p,m)
    if(!claims.every(c=>checks.some(item=>item.claim===c)))m.stopped='different'
    return
  }
  m.sources.push({index,slot})
  m.until=Math.min(m.until,project.deadline,...checks.map(c=>c.until))
  if(m.sources.length===2&&common(p,m).length<2||m.sources.length===3&&!readyPreparation(p,now))
    m.stopped='different'
}

// The owner can also select a current list once with no background learning.
export function copySources(p:Portfolio,now:number){
  return p.projects.flatMap((project,index)=>project.offers.flatMap((o,slot)=>
    project.deadline>now&&o.checks&&o.checks.length>=2&&o.checks.every(c=>c.at<=now&&now<c.until)
      ?[{index,slot,label:project.title+' · '+o.name,claims:o.checks.map(c=>c.claim)}]:[]))
}
type View=ReturnType<typeof current>
export function availableTargets(view:View){
  return view.rows.filter(o=>!o.issues.length&&o.checks===undefined)
}
// Apply as a single private owner edit. The reviewed words may be reused.
// Every status must be provided separately, even for the same requirement.
export function changePreparation(p:Portfolio,view:View,cmd:PrepareEdit,now:number){
  const m=livePreparation(p,now)
  if(cmd.kind==='forgetPreparation'){delete p.preparation;return}
  if(cmd.kind==='learnPreparation'){
    requireThat(!m&&cmd.approved===true)
    p.preparation={version:1,start:now,until:now+24*hour,last:now,sources:[],uses:0}
    return
  }
  if(cmd.kind==='declinePreparation'){
    requireThat(m&&readyPreparation(p,now))
    m.stopped='declined'
    return
  }
  const claims=cmd.kind==='copyEvidence'?
    (!m||m.stopped)&&copySources(p,now).find(s=>s.index===cmd.source?.index&&s.slot===cmd.source?.slot)?.claims:
    readyPreparation(p,now)
  requireThat(claims,'Review the current private procedure.')
  requireThat(cmd.approved===true&&JSON.stringify(cmd.claims)===JSON.stringify(claims)&&
    Array.isArray(cmd.targets)&&cmd.targets.length>=1&&cmd.targets.length<=3&&
    new Set(cmd.targets.map(t=>t.slot)).size===cmd.targets.length)
  requireThat(cmd.extra===undefined||typeof cmd.extra==='string')
  const reviewed=cmd.extra===undefined?claims:[...claims,cmd.extra]
  const eligible=availableTargets(view)
  const writes=cmd.targets.map(({slot,name,answers})=>{
    requireThat(eligible.some(o=>o.i===slot&&o.name===name)&&Array.isArray(answers)&&answers.length===reviewed.length,
      'Review the current options and every condition.')
    const items=reviewed.map((claim,i)=>({claim,state:answers[i]}))
    const checks=update(undefined,{kind:'addEvidence',slot,items,approved:true},view.project.deadline,now)
    return {slot,checks}
  })
  for(const {slot,checks} of writes)view.project.offers[slot].checks=checks
  if(m&&cmd.kind==='prepareEvidence'){
    m.last=now
    if(++m.uses>=4)m.stopped='limit'
  }
}
