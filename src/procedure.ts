// Harness Evolution v6. A procedure only returns indices into this list.
// No functions, expressions, variable text, data access or side effects.
export const topics=['permission','people','resources','timing','other'] as const
export const selectors=['first','last','middle',...topics] as const
export const contexts=['always','outside','urgent','stale','long'] as const
export type Topic=typeof topics[number]
type Pick=typeof selectors[number]
type Condition=typeof contexts[number]
export type Pair=[Pick,Pick]
export type Procedure={when:Condition,yes:Pair,no:Pair}
export type Situation={outside:boolean,urgent:boolean,stale:boolean,topics:Topic[]}
export type Example=Situation&{answers:('yes'|'no'|'unseen')[]}

export function topic(text:string):Topic{
  if(/\b(approval|permission|consent|permit|licen[cs]e|access|eligibility|eligible|authorized)\b/i.test(text))return 'permission'
  if(/\b(volunteers?|partner|crew|staff|reviewer|mentor|facilitator|maintainer|contributor|host|team|attendees?)\b/i.test(text))return 'people'
  if(/\b(cost|fees?|price|budget|room|equipment|kits?|funding|funds|tools?|supplies|materials?|capacity|venue)\b/i.test(text))return 'resources'
  if(/\b(date|hours?|schedule|timing|deadline|delivery|slot|time|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(text))return 'timing'
  return 'other'
}
export function parseProcedure(input:unknown):Procedure{
  const v=input as Procedure
  const pair=(x:Pair)=>Array.isArray(x)&&x.length===2&&selectors.includes(x[0])&&selectors.includes(x[1])
  if(!v||Object.keys(v).sort().join()!=='no,when,yes'||!contexts.includes(v.when)||!pair(v.yes)||!pair(v.no))
    throw Error('Unsupported procedure')
  return {when:v.when,yes:[...v.yes],no:[...v.no]}
}
export function fixed(...yes:Pair):Procedure{return {when:'always',yes,no:yes}}
export const original=fixed('first','first'),ends=fixed('first','last')
function matches(when:Condition,x:Situation){
  return when==='always'||(when==='long'?x.topics.length>=5:x[when])
}
export function order(plan:Procedure,x:Situation):[number,number]{
  const pair=matches(plan.when,x)?plan.yes:plan.no
  const items=x.topics.map((_,i)=>i)
  const take=(s:Pick)=>{
    const at=s==='last'?items.length-1:s==='middle'?Math.floor((items.length-1)/2):
      s==='first'?0:Math.max(0,items.findIndex(i=>x.topics[i]===s))
    return items.splice(at,1)[0]
  }
  return [take(pair[0]),take(pair[1])]
}
// A positional fallback in replay is not evidence that an unfamiliar
// checklist supports a learned branch. Check both choices after removal.
export function supports(plan:Procedure,x:Situation,training:Example[]){
  const unknown=(v:Situation)=>v.topics.filter(t=>t==='other').length
  if(unknown(x)>Math.max(...training.map(unknown)))return false
  const indices=order(plan,x)
  return (matches(plan.when,x)?plan.yes:plan.no).every((choice,i)=>
    choice==='first'||choice==='last'||choice==='middle'||choice===x.topics[indices[i]])
}
export function describe(p:Procedure){
  const pair=(x:Pair)=>x.join(' → ')
  const label={outside:'outside confirmation needed',urgent:'due within 48 hours',stale:'outdated source',long:'five or more checks',always:''}
  return p.when==='always'?pair(p.yes):'If '+label[p.when]+', '+pair(p.yes)+'. Otherwise '+pair(p.no)+'.'
}
export function simulate(p:Procedure,x:Example){
  const [a,b]=order(p,x)
  const hit=x.answers[a]==='no'
  return {settled:hit||x.answers[b]==='no'||x.answers.length===2,questions:hit?1:2}
}
export function compare(plan:Procedure,baseline:Procedure,rows:Example[]){
  let settled=0,gains=0,losses=0,questions=0,priorQuestions=0
  for(const x of rows){
    // Give the candidate credit only for confirmed failures. Give a
    // different control every possible advantage from unanswered checks.
    const a=simulate(plan,x)
    const b=simulate(baseline,x)
    if(x.answers.includes('unseen')&&describe(plan)!==describe(baseline)){
      const [i,j]=order(baseline,x)
      if(x.answers[i]==='unseen')b.questions=1
      if(x.answers[i]==='unseen'||x.answers[j]==='unseen')b.settled=true
    }
    if(a.settled)settled++
    if(a.settled&&!b.settled)gains++
    if(!a.settled&&b.settled)losses++
    questions+=a.questions
    priorQuestions+=b.questions
  }
  return {settled,total:rows.length,gains,losses,questions,priorQuestions}
}
// Among equally accurate candidates, prefer explicit topics over position
// before minimizing questions. An absent topic also falls back to position.
const priority:Pick[]=[...topics,'first','last','middle']
const family=priority.flatMap(a=>priority.map(b=>fixed(a,b)))
function best(plans:Procedure[],rows:Example[]){
  const scores=plans.map(plan=>{
    const positional=rows.reduce((n,x)=>{
      const [a,b]=matches(plan.when,x)?plan.yes:plan.no
      const remaining=x.topics.slice()
      remaining.splice(order(plan,x)[0],1)
      return n+Number(!x.topics.some(t=>t===a))+Number(!remaining.some(t=>t===b))
    },0)
    return {plan,positional,...compare(plan,original,rows)}
  })
  return scores.sort((a,b)=>b.settled-a.settled||a.losses-b.losses||a.positional-b.positional||a.questions-b.questions)[0].plan
}
// First fit uniform procedures. Localize errors by context and recombine
// branch winners. Require support for both branches and prefer simpler ties.
export function design(rows:Example[],parents:Procedure[]=[]){
  if(rows.length<4||rows.length>24||parents.length>6)throw Error('Outside search budget')
  const simple=best(family,rows)
  const archive=[simple,...parents]
  for(const when of contexts.slice(1)){
    const a=rows.filter(x=>matches(when,x)),b=rows.filter(x=>!matches(when,x))
    if(Math.min(a.length,b.length)<2)continue
    if(![...a,...b].some(x=>!simulate(simple,x).settled||simulate(simple,x).questions>1))continue
    const yes=best(family,a).yes,no=best(family,b).yes
    if(yes.join()!==no.join())archive.push({when,yes,no})
  }
  const plan=best(archive,rows)
  return {plan,simple,archive:archive.filter((p,i)=>archive.findIndex(q=>describe(p)===describe(q))===i)}
}
// A known blocker outside the pair proves a miss only if both selected
// answers are yes. Other incomplete outcomes remain unidentified.
export function diagnose(rows:Example[],plan=original){
  let impossible=0,avoidable=0,settled=0,unidentified=0
  for(const x of rows){
    if(simulate(plan,x).settled)settled++
    else if(order(plan,x).some(i=>x.answers[i]==='unseen'))unidentified++
    else if(!x.answers.includes('no'))impossible++
    else avoidable++
  }
  return {settled,impossible,avoidable,unidentified}
}
// Generate adversarial reorderings of each reviewed checklist. Preserve
// the label beside its topic. These are sensitivity tests, never new samples.
export function stress(plan:Procedure,rows:Example[]){
  let probes=0,broken=0
  for(const x of rows){
    if(!simulate(plan,x).settled)continue
    for(let i=1;i<x.topics.length;i++){
      const rotated={...x,topics:x.topics.slice(i).concat(x.topics.slice(0,i)),
        answers:x.answers.slice(i).concat(x.answers.slice(0,i))}
      probes++
      if(!simulate(plan,rotated).settled)broken++
    }
  }
  return {probes,broken}
}

export function audit(plan:Procedure,simple:Procedure,rows:Example[]){
  const comparisons=[original,ends,fixed('last','last'),simple].map(control=>compare(plan,control,rows))
  const supported=plan.when==='always'||rows.some(x=>matches(plan.when,x))&&rows.some(x=>!matches(plan.when,x))
  const stability=stress(plan,rows)
  const accepted=rows.every(x=>supports(plan,x,rows))&&!stability.broken&&rows.length>=4&&diagnose(rows,plan).avoidable<=1&&supported&&comparisons.every((c,i)=>
    !c.losses&&c.questions<=c.priorQuestions&&(c.gains>0||i===3&&describe(plan)===describe(simple)))
  return {accepted,comparisons,stability}
}
