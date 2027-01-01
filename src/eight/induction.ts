import {hour} from '../policy.ts'
import {execute,preview,type Inputs,type Preview} from '../tools/software.ts'
import {splitRequest,type Pattern} from '../tools/repeat.ts'
import {batch,reviewView} from './tool-discovery.ts'
import type {ProjectTurn} from './mac-roles.ts'
import {fingerprint} from './sheets.ts'

export type Routine={pattern:Pattern,formula:string,derived?:true,bounds?:number[][],combined?:true,changed?:number}
type Sample={x:number,y:number,answer:number}
type Fit={formula:string,body:string,apply:(x:number,y:number)=>number}

// Fit on prior examples only. A third answer can veto a fit, never select one.
// The only generated literals are bounded safe integers. No prompt fragments,
// tool names, imported state, network operations or model text become code.
function fit(samples:Sample[],arity:number):Fit|undefined{
  const [a,b]=samples
  if(a.x===b.x)return
  if(arity===1){
    const slope=(b.answer-a.answer)/(b.x-a.x),offset=a.answer-slope*a.x
    if(!slope||slope===1&&offset===0||![slope,offset].every(n=>Number.isSafeInteger(n)&&Math.abs(n)<=1000000))return
    return {formula:'x × '+slope+' + '+offset,body:'data.x*('+slope+')+('+offset+')',apply:x=>x*slope+offset}
  }
  if(a.y===b.y)return
  const candidates:Fit[]=[
    {formula:'x + y',body:'data.x+data.y',apply:(x,y)=>x+y},
    {formula:'x − y',body:'data.x-data.y',apply:(x,y)=>x-y},
    {formula:'y − x',body:'data.y-data.x',apply:(x,y)=>y-x},
    {formula:'x × y',body:'data.x*data.y',apply:(x,y)=>x*y},
    {formula:'x ÷ y rounded up',body:'Math.ceil(data.x/data.y)',apply:(x,y)=>Math.ceil(x/y)},
    {formula:'x ÷ y rounded down',body:'Math.floor(data.x/data.y)',apply:(x,y)=>Math.floor(x/y)}
  ]
  const valid=candidates.filter(c=>samples.every(s=>c.apply(s.x,s.y)===s.answer))
  return valid.length===1?valid[0]:undefined
}

// Intervening work need not erase a pattern. Compare only the invariant
// request text and field names, never a predicted answer or a desired score.
export function recentSeries(history:ProjectTurn[]){
  const signature=(text:string)=>{
    const rows=batch(text)
    if(!rows)return splitRequest(text)?.words
    const open=text.indexOf('[')
    const question=open>=0?text.slice(0,open)+text.slice(text.lastIndexOf(']')+1):
      text.slice(0,text.indexOf(Object.keys(rows[0]).join(',')))
    return {question,fields:Object.keys(rows[0])}
  }
  const last=history.at(-1)
  if(!last)return []
  const key=JSON.stringify(signature(last.message))
  if(!key)return []
  return history.slice(-12).filter(turn=>JSON.stringify(signature(turn.message))===key).slice(-3)
}

export function eligibleSeries(turns:ProjectTurn[],time:number){
  const last=turns.at(-1)
  return turns.length===3&&!!last&&turns.every((t,i)=>!t.paused&&t.at<=time&&t.at+168*hour>time&&
    (!i||t.at>turns[i-1].at)&&!t.draftAt&&!t.sources?.length&&!t.work?.propose&&!t.work?.research&&t.work?.kind!=='draft'&&
    t.source===last.source&&(t.source==='local'||!!last.route&&t.route===last.route))&&
    new Set(turns.map(t=>t.message)).size===3
}
function fitSeries(turns:ProjectTurn[]){
  if(turns.length!==3)return
  const first=splitRequest(turns[0].message)
  if(!first||first.numbers.length>2)return
  const samples:Sample[]=[]
  for(const t of turns){
    const request=splitRequest(t.message),answer=Number(t.answer)
    if(!request||JSON.stringify(request.words)!==JSON.stringify(first.words)||
      !Number.isSafeInteger(answer)||String(answer)!==t.answer.trim()||
      !request.numbers.every(Number.isSafeInteger))return
    const [x,y=0]=request.numbers
    samples.push({x,y,answer})
  }
  if(new Set(samples.map(s=>JSON.stringify([s.x,s.y]))).size!==3)return
  const arity=first.numbers.length
  const rule=fit(samples.slice(0,2),arity)
  if(!rule||!samples.every(s=>rule.apply(s.x,s.y)===s.answer))return
  const keys=['x','y'].slice(0,arity)
  const bounds=keys.map(k=>{
    const values=samples.map(s=>k==='x'?s.x:s.y)
    return [Math.min(...values),Math.max(...values)]
  })
  return {rule,samples,arity,pattern:{parts:first.words,keys},bounds}
}

export async function inferCalculation(turns:ProjectTurn[],signal:AbortSignal,prior?:ProjectTurn[]){
  const fit=fitSeries(turns)
  if(!fit)return
  const {rule,samples,arity,pattern,bounds}=fit
  const routine:Routine={pattern,formula:rule.formula,derived:true,bounds}
  let body=rule.body
  const sources=turns.slice(0,2).map(fingerprint)
  if(prior){
    const old=fitSeries(prior)
    if(!old||JSON.stringify(old.pattern)!==JSON.stringify(pattern))return
    const changed=old.samples.filter(s=>rule.apply(s.x,s.y)!==s.answer).length
    const [a,b]=old.bounds[0], [c,d]=bounds[0]
    if(changed&&arity===1&&(b<c||d<a)){
      // Preserve two separately supported regions. Never invent a threshold
      // between them, or copy code supplied by the existing program.
      body='data.x>='+a+'&&data.x<='+b+'?('+old.rule.body+'):data.x>='+c+'&&data.x<='+d+'?('+rule.body+'):NaN'
      routine.formula=a+'–'+b+' → '+old.rule.formula+' · '+c+'–'+d+' → '+rule.formula
      routine.combined=true
      delete routine.bounds
      samples.push(...old.samples)
      sources.push(...prior.map(fingerprint))
    }else if(changed)routine.changed=changed
  }
  const code='(data,state)=>{const n='+body+'; if(!Number.isSafeInteger(n))throw Error();return {text:String(n),state:{}}}'
  const name='Calculate · '+Array.from(patternTitle(routine.pattern)).slice(0,20).join('')
  const inputs=({x,y}:Sample):Inputs=>arity===1?{x}:{x,y}
  const tool=await preview(code,name,inputs(samples[2]),signal)
  for(const s of samples){
    const answer=await execute(tool.program,inputs(s),{},signal)
    if(answer.text!==String(s.answer)||Object.keys(answer.state).length)return
  }
  return {tool:{...tool,learnedFrom:sources},routine}
}

// Infer an equality predicate from selected identifiers. Never use an identifier
// as its own predicate. Both positive and negative evidence must recur.
export async function inferView(turns:ProjectTurn[],signal:AbortSignal):Promise<Preview|undefined>{
  const examples=turns.slice(0,2).map(t=>({rows:batch(t.message),names:t.answer.split(',').map(s=>s.trim())}))
  const initial=examples[0].rows
  if(!initial||Object.keys(initial[0]).length>5)return
  const [id,...fields]=Object.keys(initial[0])
  if(!fields.length)return
  const candidates=fields.flatMap(field=>{
    const yes=initial.find(row=>examples[0].names.includes(String(row[id])))
    const value=yes?.[field]
    if(typeof value!=='boolean'&&typeof value!=='string')return []
    if(!examples.every(({rows,names})=>rows&&rows.length>names.length&&names.length>0&&
      JSON.stringify(rows.filter(row=>row[field]===value).map(r=>r[id]))===JSON.stringify(names)))return []
    return [{field,value}]
  })
  if(candidates.length!==1)return
  const {field,value}=candidates[0]
  return reviewView(turns.slice(0,2),turns[2].message,turns[2].answer,
    JSON.stringify({name:'By '+field,id,field,op:'is',value}),signal)
}

export function patternTitle(pattern:Pattern){
  return pattern.parts.map((word,i)=>word+(pattern.keys[i]??'')).join('').slice(0,64)
}
