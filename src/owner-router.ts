import { contextTokens, gemmaId, thinkingTokens, type Effort } from './effort.ts'
import { rank, type Project } from './first-owner.ts'
import { authorize, requireThat, type Grant, type Scope } from './policy.ts'
import { startGemma } from './qwen.ts'

export type Level=0|1|2|3|4|5
export type Strategy='rules'|'local'|'server'|'subscription'|'api'|'distributed'
export type Assignment={kind:Strategy, model:string, effort:Effort}
export type OwnerPolicy={owner:string, assignments:Partial<Record<Level,Assignment>>,
  maxCalls:number,maxMs:number,maxContext:number,maxOutput:number,maxCents:number,localOnly:boolean}
export function localPolicy(owner:string, effort:Effort):OwnerPolicy {
  return {owner,assignments:{2:{kind:'local',model:gemmaId,effort}},maxCalls:1,maxMs:60000,
    maxContext:contextTokens,maxOutput:192+thinkingTokens[effort],maxCents:0,localOnly:true}
}
export function route(policy:OwnerPolicy,level:Level) {
  requireThat(Number.isInteger(level)&&level>=0&&level<=5&&policy.owner)
  const assignment=policy.assignments[level]
  if(level===0||!assignment||assignment.kind==='rules')return {kind:'rules'} as const
  requireThat(level===2&&assignment.kind==='local'&&assignment.model===gemmaId&&
    Object.hasOwn(thinkingTokens,assignment.effort),'That engine is unavailable. No fallback authorized.')
  const output=192+thinkingTokens[assignment.effort]
  requireThat([policy.maxContext,policy.maxMs,policy.maxCalls,policy.maxOutput,policy.maxCents].every(Number.isSafeInteger)&&
    policy.maxCalls>=1&&policy.maxOutput>=output&&policy.maxContext>=contextTokens&&policy.maxMs>0&&policy.maxCents>=0)
  return {kind:'local',model:gemmaId,effort:assignment.effort,output,ms:Math.min(60000,policy.maxMs)} as const
}

// Project titles, free text, identities, sources and replies never enter the engine.
export function numericView(project:Project,reserve:number,now:number) {
  return {budget:project.euros,reserve,hours:project.hours,expired:now>=project.deadline,
    options:project.offers.map((o,i)=>({letter:'ABC'[i],cost:o.euros,hours:o.hours,reach:o.reach,verified:!o.needs}))}
}
const instructions='Pick one option. X if expired or none eligible. Require verified, cost at most budget minus reserve, hours at most the allowed hours. Maximize reach among eligible options. Break ties by lower cost then earliest letter.'
// The historic numericView and localChoice remain the raw model control.
// A runtime review sees only already eligible candidates and their measures.
export function eligibleView(project:Project,reserve:number,now:number) {
  const {rows}=rank(project,reserve,now)
  return {options:rows.filter(row=>!row.pending&&!row.issues.length)
    .map(row=>({letter:'ABC'[row.i],cost:row.euros,reach:row.reach}))}
}
const reviewInstructions='Pick the eligible letter with highest reach. Break ties by lower cost then earliest letter. X only if the list is empty.'
export function reviewScope(policy:OwnerPolicy,task:string,project:Project,reserve:number,now:number):Scope {
  const engine=route(policy,2)
  requireThat(engine.kind==='local')
  return {owner:policy.owner,operation:'compare/v2',task,recipient:engine.model,channel:engine.kind,
    purpose:'private second opinion',payload:JSON.stringify({engine,instructions:reviewInstructions,data:eligibleView(project,reserve,now)})}
}
export type Answer={choice:number,input:number,output:number,ms:number}
export type Review=Omit<Answer,'choice'>&{choice:number|null}
type Runner=(input:string,effort:Effort,signal:AbortSignal,instructions:string)=>Promise<Answer>
const offline:Runner=async (data,effort,signal,instructions)=>{
  const started=performance.now()
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const engine=await startGemma(signal,usage,{effort,loop:false})
  try{
    const {choice}=JSON.parse(await engine.choose({decision:true,data,instructions},signal))
    return {choice:'ABC'.indexOf(choice),input:usage.promptTokens,output:usage.completionTokens,ms:Math.round(performance.now()-started)}
  } finally {await engine.close()}
}

// Per-owner instance. No queuing, retries, model-initiated jobs or tool authority.
export function reviewer(run:Runner=offline) {
  let busy=false
  const spent=new WeakSet<Grant>()
  return async (policy:OwnerPolicy,task:string,project:Project,reserve:number,grant:Grant,signal:AbortSignal)=>{
    const start=Date.now()
    const engine=route(policy,2)
    requireThat(!busy&&!spent.has(grant)&&engine.kind==='local')
    requireThat(rank(project,reserve,start).best,'There are no verified options to review.')
    const scope=reviewScope(policy,task,project,reserve,start)
    authorize(grant,scope,start)
    const stop=AbortSignal.any([signal,AbortSignal.timeout(Math.min(engine.ms,grant.expires-start))])
    stop.throwIfAborted()
    spent.add(grant)
    busy=true
    try {
      const result=await run(JSON.stringify(eligibleView(project,reserve,start)),engine.effort,stop,reviewInstructions)
      stop.throwIfAborted()
      const now=Date.now()
      authorize(grant,reviewScope(policy,task,project,reserve,now),now)
      requireThat(now-start<engine.ms&&[-1,0,1,2].includes(result.choice)&&
        [result.input,result.output,result.ms].every(Number.isSafeInteger)&&result.input>0&&result.output>0&&
        result.output<=engine.output&&result.input+result.output<=contextTokens&&result.ms>=0)
      const expected=rank(project,reserve,now).best?.i??-1
      return {...result,choice:result.choice===expected?expected:null}
    } finally {busy=false}
  }
}

// Research control uses exactly the same adapter, including its offline sandbox.
// Fixture time can differ from wall time. It does not create an owner grant.
export async function localChoice(project:Project,reserve:number,now:number,signal:AbortSignal) {
  return offline(JSON.stringify(numericView(project,reserve,now)),'off',AbortSignal.any([signal,AbortSignal.timeout(60000)]),instructions)
}
