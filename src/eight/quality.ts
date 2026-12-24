// The Evolver can narrow local matching. It cannot provide code, a pattern,
// a destination or the decision to use an external service.
import {shape} from '../tools/contract.ts'
import {requireThat} from '../policy.ts'
import {frames,matchFrame,hint,type Claim,type Frame,type Sample} from './language.ts'

type Branch={mode:'exact'|'deadline',signals:Claim['signal'][],words:number,exclude:string[]}
export type Program={branches:Branch[]}
export function compileReader(value:unknown){
  shape(value,'branches')
  const {branches}=value as Program
  requireThat(Array.isArray(branches)&&branches.length<=2)
  const seen=new Set<string>()
  for(const branch of branches){
    shape(branch,'exclude,mode,signals,words')
    const {mode,signals,words,exclude}=branch
    requireThat((mode==='exact'||mode==='deadline')&&!seen.has(mode))
    seen.add(mode)
    requireThat(Number.isSafeInteger(words)&&words>=1&&words<=6&&
      Array.isArray(signals)&&signals.length>=1&&signals.length<=3&&new Set(signals).size===signals.length&&
      signals.every(s=>['promise','request','update'].includes(s))&&
      Array.isArray(exclude)&&exclude.length<=16&&exclude.every(w=>typeof w==='string'&&/^[a-z]{1,20}$/.test(w)))
  }
  return structuredClone({branches})
}

// No expressions from the program are evaluated as code. Failure to
// identify a unique, grounded claim means defer, never "nothing owed".
function sentence(text:string,mode:Branch['mode']){
  if(text.length>480||/[\p{C}\n\r]/u.test(text))return ''
  const s=text.trim().replace(/ +/g,' ').replace(/’/g,"'").replace(/\.$/,'')
  if(mode==='exact')return s
  return s.replace(/ (?:by |before |on )?(?:today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)$/i,'')
}

export function executeReader(program:Program,frame:Frame,text:string):Claim|undefined{
  for(const branch of program.branches){
    if(!branch.signals.includes(frame.signal))continue
    const claim=matchFrame(frame,sentence(text,branch.mode))
    if(!claim||!hint(text,claim,true))continue
    const words=claim.item.split(' ')
    if(words.length>branch.words||words.some(w=>!/^[\p{Ll}][\p{Ll}\p{M}-]*$/u.test(w)||
      branch.exclude.includes(w)))continue
    if(/\b(?:except|and|rather|via|for|by|on|at|before|after|this|next|today|tonight|tomorrow|yesterday|until|then|unless|with|to|please|cancel|instead|also|only|asking|including|without|from|about)\b/i.test(claim.item))continue
    return claim
  }
}

export function agrees(sample:Sample,value?:Claim){
  return !!value&&sample.person===value.person&&sample.item.replace(/^(?:the|an?) /i,'')===value.item&&
    sample.direction===value.direction&&sample.signal===value.signal
}

// Generate variable slots from a pair, never from test answers.
export function induce(program:Program,pair:Sample[]){
  if(pair.length!==2)return []
  const result:Frame[]=[]
  for(const {mode} of program.branches){
    const inputs=pair.map(x=>({...x,sentence:sentence(x.sentence,mode)}))
    for(const frame of frames(inputs)){
      if(pair.every(s=>agrees(s,executeReader(program,frame,s.sentence)))&&
        !result.some(f=>JSON.stringify(f)===JSON.stringify(frame)))result.push(frame)
    }
  }
  return result
}

export type Decision='defer'|'gain'|'replace'|'loss'|'unsafe'
export function qualify(evidence:Decision[],required:number){
  return required>0&&evidence.length===required&&
    Array.from(evidence).every(x=>x==='defer'||x==='gain'||x==='replace')&&
    evidence.some(x=>x==='gain'||x==='replace')
}

// A deferral does not dispatch. Keep the existing owner-selected route.
export function routeReader(program:Program,frame:Frame|undefined,text:string,enabled:boolean){
  if(enabled&&frame)return executeReader(program,frame,text)
}

// Enumerate shapes across the history. The caller must still prove a
// shape from its first pair, then verify a distinct later example.
export function possible(program:Program,history:Sample[]){
  return program.branches.flatMap(({mode})=>frames(history.map(x=>({...x,sentence:sentence(x.sentence,mode)}))))
}
