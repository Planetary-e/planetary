import {tested} from './reader-evidence.ts'
import {designed} from './designed-reader.ts'
import {executeReader,induce,possible} from './quality.ts'
// The only inputs are current, authorized owner turns. Neither the stored
// conversation nor the model gets to install code or choose an action.
import {hint,learnWording,readWording,type Frame,type Hint,type Sample} from './language.ts'
import {digest} from '../tools/runner.ts'

export type Observation={id:string,content?:string,hint?:Hint,until:number,fingerprint:string}
type Trial={rule:Frame,proof:string[],id:string}
export type Discovery={skipped:string[],active?:Trial,withdrawn?:true}
type Evidence={sample:Sample,ref:string}
export type Offer=Trial&{examples:Sample[],tested:boolean}

function example(src:Observation):Evidence|undefined{
  const {content:text,hint:span}=src
  if(!src.id.startsWith('turn-')||!span||!text||Buffer.byteLength(text)>480)return
  const {nameAt,nameLength,itemAt,itemLength,direction,signal}=span
  const person=text.slice(nameAt,nameAt+nameLength),item=text.slice(itemAt,itemAt+itemLength)
  const claim={person,item,direction,signal}
  const exact=hint(text,claim,true)
  if(!exact||digest(exact)!==digest(span))return
  // Only use the single sentence containing both spans. Keep a reference
  // to the full turn so that corrections and removal invalidate the trial.
  const sentence=text.split(/\r?\n|(?<=[.!?])\s+/u).find(s=>s.includes(person)&&s.includes(item))?.trim()
  if(!sentence||/\b(?:correction|instead|retract|withdraw|cancel|disregard|ignore|mistake|actually|no longer)\b/i.test(text))return
  return {sample:{...claim,sentence},ref:digest([src.fingerprint,span])}
}

const identity=(rule:Frame)=>digest([rule.first,rule.before,rule.between,rule.after])
const key=(x:string)=>x.normalize('NFKC').toLowerCase()

export function discover(sources:Observation[],state:Discovery,existing:Frame[]=[]):Offer|undefined{
  const observations=sources.filter(x=>x.id.startsWith('turn-')).slice(-40).map(example)
    .filter((x):x is Evidence=>!!x)
  if(observations.length<3)return
  // Enumerate possible shapes without the last observation. Below, each
  // must be reproducible from its first two hits alone, before its third.
  const history=observations.slice(0,-1).map(x=>x.sample)
  const candidates=state.active?[state.active.rule]:[
    ...possible(designed,history).filter(tested),...learnWording(history).filter(f=>!tested(f))
  ].filter(rule=>!state.skipped.includes(identity(rule))&&!existing.some(f=>identity(f)===identity(rule)))
  for(const rule of candidates){
    const qualified=tested(rule)
    const matches:Evidence[]=[]
    let conflict=false
    for(const event of observations){
      const s=event.sample
      const legacy=qualified?undefined:readWording(s.sentence,[rule])
      const result=qualified?executeReader(designed,rule,s.sentence):legacy?.used?legacy.result:undefined
      if(result===undefined)continue
      if(!result||result==='review'||result.direction!==s.direction||result.signal!==s.signal||
        result.person!==s.person||result.item!==s.item.replace(/^(?:the|an?) /i,'')){
        conflict=true
        break
      }
      if(matches.some(m=>m.ref===event.ref||key(m.sample.person)===key(s.person)||key(m.sample.item.replace(/^(?:the|an?) /i,''))===key(result.item)))continue
      matches.push(event)
    }
    if(conflict||matches.length<3)continue
    const examples=matches.slice(0,3).map(m=>m.sample)
    const pair=examples.slice(0,2)
    if(!(qualified?induce(designed,pair):learnWording(pair)).some(f=>digest(f)===digest(rule)))continue
    const proof=matches.slice(0,3).map(m=>m.ref)
    const id=digest(qualified?['reader-1',designed,rule,proof]:['private-wording-v1',rule,proof])
    if(state.active&&id!==state.active.id)continue
    return {rule,id,proof,examples,tested:qualified}
  }
}

export function dismiss(state:Discovery,rule:Frame){
  state.skipped=[...state.skipped,identity(rule)].slice(-40)
  delete state.active
}
