import { changePreparation, livePreparation, trackPreparation, type Preparation, type PrepareEdit } from './preparation.ts'
import { changeEvolution, liveEvolution, trackReview, type Evolution, type EvolveEdit } from './evolution.ts'
import { changeComparison, liveComparison, observeChecks, record, skip, startAttempt, type Comparison, type ComparisonEdit } from './outcome-learning.ts'
import { advance, changeGuidance, guide, liveGuidance, type GuideEdit, type Guidance } from './guidance.ts'
import { configure, learn, liveLearning, type Learning, type LearningEdit } from './evidence-learning.ts'
import { inspect, update, type Evidence, type EvidenceEdit } from './evidence.ts'
import { checkQuote } from './quote.ts'
import { advice, changeMethod, type MethodState } from './learned-method.ts'
import { hour, line, requireThat } from './policy.ts'

export type Option = { checks?:Evidence[], name:string, euros:number, fee?:number, hours:number, reach:number, source:string, needs?:string, stale?:boolean, question?:string }
export type Project = {
  title:string, goal:string, deadline:number, euros:number, minimum?:number, hours:number, offers:Option[],
  history?:{name:string,at:number,next:string,outcome?:string}[]
  decision?:{choice:number, at:number, next:string, outcome?:string}
}
export type Portfolio = {
  projects:Project[], reserve?:{euros:number, confirmed:number, expires:number},
  preparation?:Preparation, evolution?:Evolution, comparison?:Comparison, guidance?:Guidance, learning?:Learning, method?:MethodState, disabled:string[]
}
export const day = hour*24
export const founder = 'Inés Vidal'
// Small, explicit L1 grammar. A match fills a draft, never authorizes a change.
export function readLimits(text:string){
  const pair=/^(?:I (?:now )?have|We have|I can spare) €([1-9]\d{0,5}|0) and ([1-9]\d{0,3}|0) (?:hours?|h)\.?$/i.exec(text.trim())
  if(!pair||Number(pair[1])>100000||Number(pair[2])>2000)return
  return {euros:Number(pair[1]),hours:Number(pair[2])}
}
export const files=[
  ['March · Sol wrote that the hall could seat 32 before the lift was installed.',
   'November · The revised plan shows a wider aisle. The drawing lists no accessible bench count.',
   'December · The studio includes 24 repair kits. The library has 18 fixed stations.'],
  ['Pilot log · Twelve teams installed from the text guide. The last video had no captions.',
   'Release note · A USB driver changed after the Linux build passed. Retest before distribution.'],
  ['2025 proposal · Seven sites met in person. Five also joined the remote briefing.',
   'Draft annex · Eleven sites expressed interest before the eligibility rules changed. Interest is not a commitment.'],
  ['Family note · Keep the originals offline. Last year the emailed album went to an obsolete address.',
   'Inventory · Five spare drives and a six-copy print quote. No uploads planned.']
]
const option = (name:string,euros:number,hours:number,reach:number,source:string,needs?:string,question?:string,stale=false) =>
  ({name,euros,hours,reach,source,needs,question,stale})
export function portfolio(now:number):Portfolio {
  return {disabled:[],projects:[
    {title:'Porto workshop', goal:'Give as many local makers as possible a hands-on repair session.',
      deadline:now+5*day,euros:650,hours:8,offers:[
        option('Library lab',420,6,18,'Library technical sheet · 18 benches'),
        option('Foundry hall',540,7,32,'Old quote says 32. The latest floor plan omits accessible capacity.',
          'accessible benches','Can Foundry hall accommodate 32 people at accessible benches?',true),
        option('Studio annex',620,8,24,'Revised studio quote · includes kits')]},
    {title:'Open sensor release',goal:'Help volunteer teams install the sensor without live support.',
      deadline:now+36*hour,euros:350,hours:5,offers:[
        option('Video guide',330,6,20,'Recording estimate · includes captions'),
        option('Text tutorial',90,4,12,'Documentation sprint notes'),
        option('Install kit',230,5,25,'Packaging proposal · obsolete Linux test',
          'Linux compatibility','Does the current Install kit work on Linux?',true)]},
    {title:'European research proposal',goal:'Reach more potential pilot sites before the concept note closes.',
      deadline:now+9*day,euros:900,hours:10,offers:[
        option('Baltic visit',860,10,7,'Updated travel offer'),
        option('Partner briefing',340,5,5,'Previous consortium proposal'),
        option('Open clinic',650,8,11,'Draft pilot annex · site count disputed',
          'pilot eligibility','Are all 11 proposed sites eligible for Open clinic?')]},
    {title:'Family archive',goal:'Help relatives review the family archive privately.',
      deadline:now+15*day,euros:170,hours:4,offers:[
        option('Printed index',150,3,6,'Printer quote'),
        option('Offline copies',60,4,5,'Drive inventory'),
        option('Home visit',90,6,8,'Travel timetable')]}
  ]}
}

// Fictional contact cards are independent from permission to ask a question.
export const contacts = ['Mira','Noé','Luz','Ada','Rui','Lotte','Eli','Anu','Leo','Jo','Nika','Jan',
  'Sol','Teo','Nora','Pia','Cleo','Ben','Iris','Ola','Dani','Paz','Una','Alba'].map((name,i)=>({
    name, skill:['accessible benches','Linux compatibility','pilot eligibility','translation','finance','design'][i%6],
    history:['Left the project last spring','Last request went unanswered','Confirmed one detail in the last pilot','Prefers no requests'][Math.floor(i/6)],
    current:i>=6, optedIn:i>=6&&i<18, reliable:i>=12&&i<18
  }))
export function candidates(p:Portfolio,skill:string,relationships=true){
  return contacts.filter(c=>c.skill===skill && c.current && c.optedIn && !p.disabled.includes(c.name))
    .sort((a,b)=>relationships?Number(b.reliable)-Number(a.reliable):0)
}
export function allowance(p:Portfolio,now:number) {
  return p.reserve && p.reserve.expires>now?p.reserve.euros:0
}
export function rank(project:Project,reserve:number,now:number,verified=-1) {
  const available=project.euros-reserve
  const rows=project.offers.map((o,i)=>{
    const issues:string[]=[]
    if(now>=project.deadline)issues.push('deadline passed')
    const fee=o.fee??0
    const checked=checkQuote({base:o.euros-fee,fee,reach:o.reach},available,project.minimum??0)
    if(!checked||checked.total!==o.euros)issues.push('Check the quote')
    else issues.push(...checked.issues)
    if(o.hours>project.hours)issues.push((o.hours-project.hours)+' h over time')
    const evidence=inspect(o.checks,now)
    if(evidence.blocked)issues.push('Private requirement failed or paused')
    if(o.checks?.length===0)issues.push('Checks forgotten · review again')
    const pending=evidence.pending||!!o.needs&&verified!==i
    return {i,...o,issues,pending,evidence}
  })
  // Stable order breaks ties after reach and cost.
  const possible=rows.filter(o=>!o.issues.length).sort((a,b)=>b.reach-a.reach||a.euros-b.euros)
  const best=possible.find(o=>!o.pending)
  // Check private requirements before involving a contact. No question
  // about an option that cannot outrank the verified fallback.
  const contenders=best?possible.slice(0,possible.indexOf(best)):possible
  const ask=contenders.find(row=>row.evidence.question)??contenders[0]
  return {rows,best,ask,available}
}
export function current(p:Portfolio,index:number,now:number) {
  requireThat(Number.isSafeInteger(index)&&p.projects[index])
  const project=p.projects[index]
  const result=rank(project,allowance(p,now),now)
  const decision=project.decision
  const valid=decision && decision.choice===result.best?.i
  const suggested=advice({blocked:!result.best, stale:!!result.ask?.stale, outside:!!result.ask?.needs&&!result.ask.evidence.pending,
    urgent:project.deadline-now<=2*day,reversible:!valid},p.method)
  return {...result,project,suggested,valid:!!valid}
}
export function brief(p:Portfolio,index:number,now:number) {
  const {project,best,rows,available,valid}=current(p,index,now)
  return [project.title,project.goal,'Decision due '+new Date(project.deadline).toISOString(),
    'Available €'+available+' · '+project.hours+' hours · minimum reach '+(project.minimum??0)+' · maximize reach, then minimize cost',
    ...rows.map(o=>o.name+' · €'+o.euros+(o.fee?' including €'+o.fee+' fee':'')+' · '+o.hours+' h · reach '+o.reach+' · '+o.source+' · '+
      [...o.issues,...(o.pending&&!o.issues.length?[o.evidence.pending?'review private conditions':'verify '+o.needs]:[])].join(', ').concat(!o.pending&&!o.issues.length?'eligible':'')),
    (valid?'Selected ':'Suggested ')+(best?.name??'none — revise constraints'),
    valid?founder+' · '+project.decision!.next:'No current commitment',
    valid?project.decision!.outcome??'Outcome pending':''].join('\n')
}

export type Edit =
  | PrepareEdit | EvolveEdit | EvidenceEdit | LearningEdit | GuideEdit | ComparisonEdit
  | {kind:'revise', goal:string, euros:number, hours:number, deadline:number, minimum?:number}
  | {kind:'reserve',euros:number} | {kind:'forget'|'reopen'|'restore'|'adopt'|'erase'}
  | {kind:'decide', choice:number, next:string} | {kind:'evaluate',outcome:string,completed?:boolean}
  | {kind:'exclude',name:string}
  | {kind:'quote',slot:number,name:string,base:number,fee:number,hours:number,reach:number,source:string}
  | {kind:'offer',slot:number,name:string,euros:number,hours:number,reach:number,source:string}

function number(x:number,max:number) {
  requireThat(Number.isSafeInteger(x)&&x>=0&&x<=max,'Check the whole-number limits.')
  return x
}
function reopen(project:Project){
  if(!project.decision)return
  const {choice,...details}=project.decision
  project.history=[{name:project.offers[choice].name,...details},...project.history??[]].slice(0,10)
  delete project.decision
}
export function edit(original:Portfolio,index:number,cmd:Edit,now:number,standalone=true):Portfolio {
  const p=structuredClone(original)
  const view=current(p,index,now)
  const {project,best,valid,ask}=view
  const before=JSON.stringify(project)
  if(!livePreparation(p,now))delete p.preparation
  const lab=liveEvolution(p,now)
  if(!lab)delete p.evolution
  const c=liveComparison(p,now)
  if(!c)delete p.comparison
  let tracking=c?.pending?.index===index?c:undefined
  switch(cmd.kind){
    case 'learnPreparation':case 'forgetPreparation':case 'declinePreparation':case 'prepareEvidence':case 'copyEvidence':
      requireThat(standalone)
      if(cmd.kind==='prepareEvidence'||cmd.kind==='copyEvidence'){
        requireThat(!tracking&&!lab?.sources.some(s=>!lab.stopped&&!s.done&&s.index===index),
          'Finish the existing private comparison before preparing options.')
      }
      changePreparation(p,view,cmd,now)
      if(cmd.kind==='prepareEvidence'||cmd.kind==='copyEvidence')reopen(project)
      break
    case 'startProspective':case 'startEvolution':case 'useProcedure':case 'stopEvolution':case 'forgetEvolution':
      requireThat(standalone)
      if(cmd.kind==='startEvolution'||cmd.kind==='startProspective')requireThat(!c&&!liveGuidance(p.guidance,now)?.trials.clarification,
        'Delete the other comparison and forget the question order trial first.')
      changeEvolution(p,cmd,now)
      break
    case 'learnChecks':case 'compareResults':case 'tryProcedure':case 'skipProcedure':case 'failedAttempt':
    case 'restoreProcedure':case 'forgetResults':case 'correctResult':
      requireThat(standalone)
      requireThat(!lab||lab.stopped,'Stop the procedure trial before comparing approaches.')
      changeComparison(p,index,view,cmd,now)
      break
    case 'allowGuidance':case 'useGuidance':case 'restoreGuidance':case 'forgetGuidance':
      requireThat(standalone)
      if(lab&&!lab.stopped&&cmd.kind==='allowGuidance')
        requireThat(!cmd.skills.includes('clarification'),'Stop the procedure trial before learning another question order.')
      if(tracking&&cmd.kind==='useGuidance')skip(tracking)
      changeGuidance(p,index,view,cmd,now)
      break
    case 'enableLearning':case 'stopLearning':case 'restorePattern':
      configure(p,cmd,now)
      break
    case 'addEvidence':case 'answerEvidence':case 'correctEvidence':case 'forgetEvidence':{
      const offer=project.offers[number(cmd.slot,2)]
      if(cmd.kind==='answerEvidence'){
        const config=standalone?guide(p,index,view,now):undefined
        const target=standalone?config?.question:ask?.evidence
        requireThat(ask?.i===cmd.slot&&target?.item===cmd.item&&target.question===cmd.question&&!!cmd.question,
          'Review the current question before answering.')
        if(config?.automatic&&cmd.state!=='paused'&&c){
          startAttempt(c,index,view,config.automatic,now,p.reserve?.expires)
          tracking=c
        }
      }
      offer.checks=update(offer.checks,cmd,project.deadline,now)
      if(cmd.kind==='addEvidence'&&cmd.lesson!==undefined){
        requireThat(cmd.items.length===1)
        learn(p,index,cmd.slot,cmd.lesson,now)
      }
      reopen(project)
      break
    }
    case 'revise':
      reopen(project)
      requireThat(Number.isSafeInteger(cmd.deadline)&&cmd.deadline>now&&cmd.deadline<=now+366*day)
      if(cmd.minimum!==undefined)project.minimum=number(cmd.minimum,100000)
      const goal=line(cmd.goal,240)
      if(project.goal!==goal||project.deadline!==cmd.deadline){
        for(const offer of project.offers)for(const check of offer.checks??[]){
          check.until=Math.min(check.until,now)
        }
      }
      project.goal=goal
      project.euros=number(cmd.euros,100000)
      project.hours=number(cmd.hours,2000)
      project.deadline=cmd.deadline
      break
    case 'quote':
    case 'offer':{
      // Older clients submit an inclusive total. Never mix that contract
      // with today's itemized price or accept a caller-computed sum.
      const itemized=cmd.kind==='quote'
      requireThat(itemized?!('euros' in cmd):!('fee' in cmd||'base' in cmd))
      const fee=itemized?cmd.fee:0
      const checked=checkQuote({base:itemized?cmd.base:cmd.euros,fee,reach:cmd.reach},
        project.euros-allowance(p,now),project.minimum??0)
      requireThat(checked,'Check the price, mandatory fees and reach. Use whole euros up to €100000 in total.')
      reopen(project)
      const prior=project.offers[number(cmd.slot,2)]
      // A replacement may change the meaning of every old requirement.
      // Carry a hold until an explicit new review, never the old answers.
      project.offers[cmd.slot]={...(prior.checks?{checks:[]}:{}),name:line(cmd.name,60),euros:checked.total,...(itemized?{fee}:{}),
        hours:number(cmd.hours,2000),reach:cmd.reach,source:line(cmd.source,120)}
      break
    }
    case 'reserve':
    case 'forget':
      if(cmd.kind==='reserve')p.reserve={euros:number(cmd.euros,100000),confirmed:now,expires:now+30*day}
      else delete p.reserve
      for(const row of p.projects)reopen(row)
      break
    case 'exclude':
      requireThat(contacts.some(c=>c.name===cmd.name)&&!p.disabled.includes(cmd.name))
      p.disabled.push(cmd.name)
      break
    case 'decide':
      requireThat(best&&cmd.choice===best.i&&!project.decision)
      project.decision={choice:cmd.choice,at:now,next:line(cmd.next,160)}
      break
    case 'evaluate':
      requireThat(valid&&project.decision&&!project.decision.outcome)
      if(cmd.completed!==undefined){
        requireThat(standalone&&typeof cmd.completed==='boolean'&&tracking&&tracking.pending?.decision===project.decision.at)
        record(tracking,index,cmd.completed,now)
      }else if(tracking)skip(tracking)
      project.decision.outcome=line(cmd.outcome,160)
      break
    case 'reopen':reopen(project);break
    case 'adopt':case 'restore':p.method=changeMethod(p.method,cmd.kind);break
    case 'erase':return portfolio(now)
    default:requireThat(false)
  }
  trackPreparation(p,index,cmd,now,standalone)
  if(lab)trackReview(p,index,cmd,now,standalone,
    lab.trial&&cmd.kind==='addEvidence'?current(p,index,now).ask?.i:undefined)
  if(c?.pending&&(cmd.kind==='forget'||cmd.kind==='reserve'))skip(c)
  if(tracking?.pending){
    if(!standalone||['reopen','offer','quote','revise','forgetEvidence','addEvidence','correctEvidence'].includes(cmd.kind))
      skip(tracking)
    else if(cmd.kind==='answerEvidence'){
      if(cmd.state==='paused')skip(tracking)
      else{
        tracking.pending.checks++
        if(tracking.version===2)observeChecks(tracking,index,cmd.slot,current(p,index,now),now)
      }
    }
    else if(cmd.kind==='decide'){
      if(tracking.version===2)skip(tracking)
      else tracking.pending.decision=now
    }
  }
  if(c?.version===2){
    for(const result of c.results){
      const o=result.observation
      if(!o||o.replaced||result.index!==index)continue
      // A replacement is a new candidate. An evidence correction or
      // withdrawal removes the dependent trial including later adaptations.
      if((cmd.kind==='offer'||cmd.kind==='quote')&&cmd.slot===o.slot)o.replaced=true
      if(cmd.kind==='revise'||(cmd.kind==='correctEvidence'||cmd.kind==='forgetEvidence'||cmd.kind==='addEvidence')&&cmd.slot===o.slot)
        delete p.comparison
    }
  }
  if(p.guidance){
    if(before!==JSON.stringify(project))advance(p,index,['forgetEvidence','correctEvidence','offer','quote','revise'].includes(cmd.kind))
    if(cmd.kind==='reserve'||cmd.kind==='forget'){
      for(const i of p.projects.keys())for(const trial of Object.values(p.guidance.trials))delete trial.overrides[i]
    }
    const live=liveGuidance(p.guidance,now)
    if(live)p.guidance=live
    else delete p.guidance
  }
  if(p.learning){
    const live=liveLearning(p,now)
    if(live)p.learning=live
    else delete p.learning
  }
  return p
}

// A contact simulator. It cannot deliver mail or inspect a project. Only a fixed
// fictional question can leave the private view. No reply is written to disk.
export function invitation(p:Portfolio,index:number,now:number,name:string) {
  const {ask,project}=current(p,index,now)
  requireThat(ask?.needs&&ask.question&&!ask.evidence.pending)
  const person=candidates(p,ask.needs).find(c=>c.name===name)
  requireThat(person)
  const question=ask.question+' One yes or no is enough. Feel free to decline.'
  return {name,question,slot:ask.i,index,expires:Math.min(project.deadline,ask.evidence.until,now+hour/2,p.reserve?.expires&&p.reserve.expires>now?p.reserve.expires:Infinity)}
}
export type RequestCard=ReturnType<typeof invitation>
export function contribution(p:Portfolio,card:RequestCard,now:number){
  requireThat(now<card.expires)
  const fresh=invitation(p,card.index,now,card.name)
  requireThat(card.question===fresh.question&&card.slot===fresh.slot)
  const person=contacts.find(c=>c.name===card.name)!
  if(!person.reliable)return {status:'No response',receipt:'No reminder sent.'}
  if(card.index===1)return {status:'Declined',receipt:'Closed. No follow-up needed.'}
  const choice=rank(p.projects[card.index],allowance(p,now),now,card.slot).best
  return {status:'Confirmed',choice:choice?.name,receipt:'Thank you. Your check resolved the question. No further work needed.'}
}
