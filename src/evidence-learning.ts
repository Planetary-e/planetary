import { drafts, type Draft } from './evidence.ts'
import type { Portfolio } from './first-owner.ts'
import { hour, requireThat } from './policy.ts'

// A finite editing language. Only the subject of the CURRENT input can be
// copied. No training example, free-form output, status or code is a rule.
const words=new Set(('still waiting for on to from pending confirmation of has have not yet needs need '+
  'signoff approval ready available may already be included been committed replied confirmed signed '+
  'approved accepted verified received response no reply under review awaiting is are was requested '+
  'we rent check please verify before release delivery').split(' '))
const endings=['is available','is confirmed','is ready','is approved','is complete','is included',
  'is booked','is eligible','is supported','is signed','are available','are confirmed','are ready']
const limit=4
export type Lesson={pattern:string,aligned:boolean,assisted:boolean}
type Source={index:number,slot:number,item:number,at:number,until:number}
type Generation={ending:string,sources:Source[]}
type Rule=Generation&{pattern:string,prior?:Generation,stop?:'disagreement'|'restored'}
export type Learning={version:1,start:number,until:number,rules:Rule[]}
export type LearningEdit=
  | {kind:'enableLearning',approved:true}
  | {kind:'stopLearning'}
  | {kind:'restorePattern',pattern:string}

function valid(pattern:string){
  if(typeof pattern!=='string'||pattern.length>90)return false
  const parts=pattern.split(' ')
  return parts.length>=3&&parts.length<=8&&parts.filter(p=>p==='*').length===1&&
    parts.every(p=>words.has(p)||p==='*')
}
function template(text:string){
  const tokens=text.normalize('NFC').trim().replace(/\.$/,'').split(/\s+/)
  if(tokens.length>10||tokens.some(t=>!/^\p{L}+$/u.test(t)))return
  const lower=tokens.map(t=>t.toLowerCase())
  const left=lower.findIndex(t=>!words.has(t))
  const right=lower.findLastIndex(t=>!words.has(t))
  if(left<0||right-left>2||lower.slice(left,right+1).some(t=>words.has(t)))return
  const subject=tokens.slice(left,right+1).join(' ')
  // Do not learn across attribution, scope, negation, or a new qualifier.
  if(!/^(?:the )?[\p{L}]+(?: [\p{L}]+)?$/iu.test(subject)||
    /\b(if|or|and|but|unless|never|old|previous|last|former|none|neither|nobody|they|he|she|it|I|said|says|except|only|the$)\b/i.test(subject))return
  const pattern=[...lower.slice(0,left),'*',...lower.slice(right+1)].join(' ')
  if(valid(pattern))return {pattern,subject:subject[0].toUpperCase()+subject.slice(1)}
}
const norm=(s:string)=>s.normalize('NFC').trim().replace(/\s+/g,' ').replace(/\.$/,'').toLowerCase()
function split(claim:string){
  const line=norm(claim)
  const ending=endings.find(e=>line.endsWith(' '+e))
  return ending?{ending,subject:line.slice(0,-ending.length-1)}:undefined
}

export function phase(rule:Rule){
  return rule.stop??(rule.sources.length===4?'active':rule.sources.length>=2?'testing':'learning')
}
function source(p:Portfolio,s:Source){
  return p.projects[s.index]?.offers[s.slot]?.checks?.[s.item]
}
// No reliance on a timer firing. Check all source leases on every use.
export function liveLearning(p:Portfolio,now:number):Learning|undefined{
  const state=p.learning
  if(!state||state.version!==1||now<state.start||now>=state.until||state.until>state.start+24*hour)return
  const supported=(r:Generation)=>{
    return endings.includes(r.ending)&&
    r.sources.length>0&&r.sources.length<=4&&r.sources.every(s=>{
      const c=source(p,s)
      return c&&(c.source==='review'?c.at===s.at:c.source==='answer'&&c.at>=s.at)&&
        s.at>=state.start&&now>=s.at&&now<Math.min(c.until,s.until)&&split(c.claim)?.ending===r.ending
    })
  }
  const rules=state.rules.filter(r=>valid(r.pattern)&&supported(r)&&(!r.prior||supported(r.prior)))
  return {...state,rules}
}

// Browser only. No raw update or subject is added to the learning event.
export function propose(text:string,learning?:Learning){
  const items=drafts(text)
  if(!learning||items.length!==1||items[0].claim||items[0].state!=='unknown')return {items}
  const parsed=template(text)
  if(!parsed)return {items}
  const {pattern,subject}=parsed
  const rule=learning.rules.find(r=>r.pattern===pattern)
  if(rule?.stop==='restored'||(rule?.stop&&rule.prior)||(!rule&&learning.rules.length>=limit))return {items}
  const assisted=!!rule&&phase(rule)==='active'
  if(assisted)items[0].claim=subject+' '+rule.ending
  const lesson=(review:Draft):Lesson=>({
    pattern,assisted,aligned:split(review.claim)?.subject===norm(subject)
  })
  return {items,assisted,lesson}
}

// The owner grants permission for this slot-filling operation only.
// A trial has two fitting examples followed by two unseen, unaided edits.
export function learn(p:Portfolio,index:number,slot:number,lesson:Lesson,now:number){
  const live=liveLearning(p,now)
  requireThat(live&&lesson&&valid(lesson.pattern)&&typeof lesson.aligned==='boolean'&&
    typeof lesson.assisted==='boolean','Review the current learning settings and try again.')
  p.learning=live
  const checks=p.projects[index].offers[slot].checks!
  const item=checks.length-1
  const ref={index,slot,item,at:now,until:checks[item].until}
  const actual=split(checks[item].claim)
  const rule=live.rules.find(r=>r.pattern===lesson.pattern)
  requireThat(lesson.assisted===(!!rule&&phase(rule)==='active'),'This draft changed. Review it again.')
  if(!rule){
    if(lesson.aligned&&actual&&actual.subject&&live.rules.length<limit)
      live.rules.push({pattern:lesson.pattern,ending:actual.ending,sources:[ref]})
    return
  }
  const repeated=(generation:Generation)=>generation.sources.some(s=>
    split(source(p,s)!.claim)?.subject===actual?.subject)
  if(rule.stop){
    // Retire one failed generation. Start again only on a later unaided
    // example. A manual restore is final for this pattern.
    if(rule.stop==='disagreement'&&!rule.prior&&lesson.aligned&&actual?.subject&&!repeated(rule)){
      rule.prior={ending:rule.ending,sources:rule.sources}
      rule.ending=actual.ending
      rule.sources=[ref]
      delete rule.stop
    }
    return
  }
  if(!lesson.aligned||actual?.ending!==rule.ending){
    rule.stop='disagreement'
    return
  }
  // An accepted suggestion is never evidence for itself. Repeating a
  // subject in another project cannot satisfy the independent check.
  if(lesson.assisted||repeated(rule)||(rule.prior&&repeated(rule.prior)))return
  rule.sources.push(ref)
}

export function configure(p:Portfolio,command:LearningEdit,now:number){
  if(command.kind==='stopLearning'){
    delete p.learning
    return
  }
  const state=liveLearning(p,now)
  if(command.kind==='enableLearning'){
    requireThat(!state&&command.approved===true)
    p.learning={version:1,start:now,until:now+24*hour,rules:[]}
    return
  }
  const rule=state?.rules.find(r=>r.pattern===command.pattern)
  requireThat(rule&&rule.stop!=='restored')
  rule.stop='restored'
  p.learning=state
}
