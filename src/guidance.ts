import { evolvedQuestion } from './evolution.ts'
import { liveComparison, assessment, canTry } from './outcome-learning.ts'
import type { current, Portfolio } from './first-owner.ts'
import { questionFor, status } from './evidence.ts'
import { hour, requireThat } from './policy.ts'

export const skills=['routing','retrieval','clarification','decomposition'] as const
export type Skill=typeof skills[number]
export const names={
  routing:'Where to start',retrieval:'Which records to open',
  clarification:'Which private question comes first',decomposition:'How to divide the work'
}
export const options={
  compare:'Compare options',recall:'Review records',plan:'Plan the work',
  file:'Project file',quotes:'Current sources',history:'Previous decisions',
  first:'First unresolved',last:'Last unresolved',conflict:'Conflicting evidence',
  sequence:'Step by step',parallel:'Separate workstreams'
}
export type Choice=keyof typeof options
type View=ReturnType<typeof current>
type Example={project:number,round:number,urgent:boolean,choice:Choice}
type Procedure={normal:Choice,urgent:Choice}
type Attempt={
  examples:Example[],rule?:Procedure,checks:number,hits:number,gains:number,losses:number,
  stop?:'disagreement'|'no gain'|'inconsistent'|'restored'
}
export type Trial={start:number,until:number,attempt:Attempt,previous?:Attempt,
  overrides:Partial<Record<number,Choice>>}
export type Guidance={version:1,rounds:number[],trials:Partial<Record<Skill,Trial>>}
export type GuideEdit=
  | {kind:'allowGuidance',skills:Skill[],approved:true}
  | {kind:'forgetGuidance',skill:Skill|'all'}
  | {kind:'restoreGuidance',skill:Skill}
  | {kind:'useGuidance',skill:Skill,choice:Choice,urgent:boolean}

function empty():Attempt{return {examples:[],checks:0,hits:0,gains:0,losses:0}}
export function active(a:Attempt){
  return !a.stop&&!!a.rule&&a.checks===2&&a.hits===2&&a.gains>0&&!a.losses
}
export function liveGuidance(g:Guidance|undefined,now:number){
  if(g?.version!==1)return
  const trials:Guidance['trials']={}
  for(const skill of skills){
    const t=g.trials[skill]
    if(t&&t.start<=now&&now<t.until&&t.until<=t.start+24*hour)trials[skill]=t
  }
  if(Object.keys(trials).length)return {...g,trials}
}

// A frozen two-example constant or deadline-dependent procedure. The next
// two choices score the procedure against original order before activation.
function observe(t:Trial,e:Example,allowed:Choice[]){
  let a=t.attempt
  if(a.stop==='restored')return
  const seen=(attempt?:Attempt)=>attempt?.examples.some(r=>r.project===e.project&&r.round===e.round)
  if(active(a)){
    const predicted=e.urgent?a.rule!.urgent:a.rule!.normal
    if(allowed.includes(predicted)&&e.choice!==predicted)a.stop='disagreement'
    return // agreement with a visible suggestion earns no credit
  }
  if(seen(a)||seen(t.previous))return
  if(a.stop){
    // Matching the default again is not a reason to spend the only retry.
    if(t.previous||(a.stop==='no gain'&&e.choice===allowed[0]))return
    t.previous=a
    t.attempt=a=empty()
  }
  if(!a.rule){
    a.examples.push(e)
    if(a.examples.length<2)return
    const [x,y]=a.examples
    if(x.choice!==y.choice&&x.urgent===y.urgent){a.stop='inconsistent';return}
    a.rule={normal:x.urgent?y.choice:x.choice,urgent:x.urgent?x.choice:y.choice}
    return
  }
  const prediction=e.urgent?a.rule.urgent:a.rule.normal
  if(!allowed.includes(prediction))return
  if(a.rule.normal!==a.rule.urgent&&a.examples.slice(2).some(r=>r.urgent===e.urgent))return
  a.examples.push(e)
  a.checks++
  const baseline=e.choice===allowed[0]
  if(prediction===e.choice){
    a.hits++
    if(!baseline)a.gains++
  }else{
    if(baseline)a.losses++
    a.stop='disagreement'
  }
  if(a.checks===2&&!a.gains&&!a.stop)a.stop='no gain'
}

// Only reorder questions that are already material for the same contender.
// No other option, external question or suppressed check enters this list.
function questions(view:View,now:number){
  const row=view.ask
  const entries:Partial<Record<Choice,number>>={}
  if(!row?.evidence.question||view.valid)return entries
  const pending=(row.checks??[]).map((c,i)=>({i,state:status(c,now)}))
    .filter(c=>['unknown','conflict','expired'].includes(c.state))
  if(pending.length){
    entries.first=pending[0].i
    if(pending.length>1)entries.last=pending.at(-1)!.i
    const conflict=pending.find(c=>c.state==='conflict')
    if(conflict&&!Object.values(entries).includes(conflict.i))entries.conflict=conflict.i
  }
  return entries
}
export function guide(p:Portfolio,index:number,view:View,now:number){
  const {project}=view
  const urgent=project.deadline-now<=48*hour
  const open=now<project.deadline
  const trials=liveGuidance(p.guidance,now)?.trials
  const entries=questions(view,now)
  const comparison=liveComparison(p,now)
  const trying=comparison?.pending?.index===index?comparison.pending.method:undefined
  // The owner permits automatic starts only for question order. An
  // explicit preference for this revision has priority over automation.
  const automatic=comparison?.adaptive&&!trials?.clarification?.overrides[index]&&canTry(comparison,index,view,now)?
    assessment(comparison).next:undefined
  const advised=open&&comparison&&assessment(comparison).promoted&&!comparison.pending&&!view.project.decision?
    comparison.alternative:undefined
  const choices:Record<Skill,Choice[]>={
    routing:['compare','recall','plan'],
    retrieval:project.history?.length?['file','quotes','history']:['file','quotes'],
    clarification:Object.keys(entries) as Choice[],
    decomposition:['sequence','parallel']
  }
  const select=(skill:Skill)=>{
    const allowed=choices[skill]
    const t=open?trials?.[skill]:undefined
    const manual=t?.overrides[index]
    if(comparison?.skill===skill&&trying&&allowed.includes(trying))return trying
    if(skill==='clarification'&&automatic&&allowed.includes(automatic))return automatic
    if(!manual&&comparison?.skill===skill&&advised&&allowed.includes(advised))return advised
    const learned=t&&active(t.attempt)?(urgent?t.attempt.rule!.urgent:t.attempt.rule!.normal):undefined
    return manual&&allowed.includes(manual)?manual:learned&&allowed.includes(learned)?learned:allowed[0]
  }
  const evolved=evolvedQuestion(p,view,now)
  const item=evolved?.item??entries[select('clarification')]
  const check=item===undefined?undefined:view.ask?.checks?.[item]
  const question=check&&item!==undefined?{item,question:questionFor(check.claim)}:undefined
  return {open,urgent,evolved,trials,choices,select,question,comparison,trying,automatic,advised,time:now}
}

export function changeGuidance(p:Portfolio,index:number,view:View,command:GuideEdit,now:number){
  const g=liveGuidance(p.guidance,now)??{version:1,rounds:p.projects.map(()=>0),trials:{}}
  p.guidance=g
  if(command.kind==='allowGuidance'){
    const selected=command.skills
    requireThat(command.approved===true&&Array.isArray(selected)&&selected.length>0&&selected.length<=skills.length)
    for(const skill of selected){
      requireThat(skills.includes(skill)&&!g.trials[skill])
      g.trials[skill]={start:now,until:now+24*hour,attempt:empty(),overrides:{}}
    }
    return
  }
  if(command.kind==='forgetGuidance'&&command.skill==='all'){delete p.guidance;return}
  const skill=command.skill
  requireThat(skill!=='all'&&skills.includes(skill))
  const t=g.trials[skill]
  requireThat(t)
  if(command.kind==='forgetGuidance'){
    delete g.trials[skill]
    if(!Object.keys(g.trials).length)delete p.guidance
  }else if(command.kind==='restoreGuidance'){
    t.attempt.stop='restored'
    t.overrides={}
  }else{
    const {open,urgent,choices}=guide(p,index,view,now)
    const allowed=choices[skill]
    requireThat(t.attempt.stop!=='restored'&&open&&urgent===command.urgent&&allowed.length>=2&&allowed.includes(command.choice),
      'This choice is no longer available. Review your project again.')
    t.until=Math.min(t.until,view.project.deadline)
    if(skill==='clarification')for(const check of view.ask?.checks??[]){
      if(check.until>now)t.until=Math.min(t.until,check.until)
    }
    // Opening another tool after starting a task is normal navigation.
    // It must not be interpreted as a correction to the preferred start.
    if(t.overrides[index]===undefined)
      observe(t,{project:index,round:g.rounds[index],urgent,choice:command.choice},allowed)
    t.overrides[index]=command.choice
  }
}

// Count one observation per capability and project revision. Toggling a
// display, opening a second tab or changing learning settings never counts.
export function advance(p:Portfolio,index:number,forgetChecks=false){
  const g=p.guidance
  if(!g)return
  g.rounds[index]++
  for(const skill of skills){
    const t=g.trials[skill]
    if(t)delete t.overrides[index]
  }
  const trial=g.trials.clarification
  if(forgetChecks&&trial&&[trial.attempt,trial.previous].some(a=>a?.examples.some(e=>e.project===index)))
    delete g.trials.clarification
}

export function breakdown(view:View,mode:Choice){
  const {project,best,ask,available,valid}=view
  const due=new Date(project.deadline).toISOString().slice(0,10)
  const limits='Check the €'+available+' limit including fees, '+project.hours+' hours and minimum reach '+(project.minimum??0)+'.'
  const prepare=best?'List materials and time for '+best.name+' (€'+best.euros+', '+best.hours+' h, reach '+best.reach+').':
    'Identify the first failed limit on each option before revising the shortlist.'
  const verify=ask&&!valid?'Check the unresolved requirements for '+ask.name+' before including it.':
    'Recheck the dates and sources of the shortlisted offers.'
  const finish=valid?'Review progress against your saved next step by '+due+'.':
    'By '+due+', review the verified shortlist yourself. Hold the decision if nothing qualifies.'
  return mode==='parallel'?
    [{title:'Evidence',steps:[verify]},{title:'Resources',steps:[limits,prepare]},
      {title:'After both checks',steps:[finish]}]:
    [{title:'In order',steps:[limits,verify,prepare,finish]}]
}
