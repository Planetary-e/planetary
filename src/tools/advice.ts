import { bounded } from '../evolver.ts'
import { verdict } from '../evolution-policy.ts'
import { contextTokens,gemmaId,quick } from '../effort.ts'
import { hour,requireThat } from '../policy.ts'
import { startGemma } from '../qwen.ts'
import { operations,type Operation } from './calculations.ts'
import { shape } from './contract.ts'
import { compile } from './dialogue-policy.ts'
import { checked,checkFit,labels,opening,type Label } from './routing.ts'
import proposal from '../../benchmarks/dialogue-procedure-v2.json' with {type:'json'}

export type AdviceCommand=
  | {kind:'advice',approved:true,request:string,shadow:false|'EXP-111.v2',expected:Label|null}
  | {kind:'undoComparison'|'eraseComparison'}
type Request=Extract<AdviceCommand,{kind:'advice'}>
export type Advice={route:Label,model:string,calls:number,input:number,output:number,ms:number,until:number}
type Usage={promptTokens:number,completionTokens:number,maxCompletion:number,completed:number}
type Engine={choose:(job:unknown,signal:AbortSignal)=>Promise<string>,close:()=>Promise<void>}
export type StartAdvice=(signal:AbortSignal,usage:Usage)=>Promise<Engine>
export function validateAdvice(command:Request){
  shape(command,'approved,expected,kind,request,shadow')
  requireThat(command.kind==='advice'&&command.approved===true&&
    (command.shadow===false||command.shadow==='EXP-111.v2')&&
    (command.expected===null||(command.shadow&&labels.includes(command.expected))))
  bounded(command.request,320)
}

// No owner store, command dispatcher, selected calculator or history is in scope.
export async function advise(request:string,signal:AbortSignal,now:number,
  start:StartAdvice=(stop,usage)=>startGemma(stop,usage,quick),clock=Date.now):Promise<Advice>{
  bounded(request,320)
  const until=now+60000
  function guard(){
    signal.throwIfAborted()
    const time=clock()
    requireThat(now<=time&&time<until,'The advice request expired.')
  }
  guard()
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const engine=await start(signal,usage)
  let calls=0
  async function ask(job:unknown){
    guard()
    const before={...usage}
    requireThat(++calls<=2)
    const result=JSON.parse(await engine.choose(job,signal))
    guard()
    shape(result,'choice')
    const input=usage.promptTokens-before.promptTokens,output=usage.completionTokens-before.completionTokens
    requireThat(usage.completed===calls&&Number.isSafeInteger(input)&&input>0&&Number.isSafeInteger(output)&&
      output>0&&output<=192&&input+output<=contextTokens&&typeof result.choice==='string')
    return result.choice
  }
  let route:Label
  try{
    route=await ask(opening(request))
    requireThat(labels.includes(route))
    if(operations.includes(route as Operation)){
      const goal=route as Operation
      route=checked(goal,await ask(checkFit(request,goal)))
    }
  }finally{await engine.close()}
  guard()
  return {route,model:gemmaId,calls,input:usage.promptTokens,output:usage.completionTokens,ms:clock()-now,until}
}

type Counts={since:number,until:number,runs:number,disagreements:number,rated:number,
  baseline:number,candidate:number,gains:number,losses:number,risks:number,newRisks:number}
export type Comparison=Counts&{undo:boolean}
export function privateComparison(clock=Date.now){
  let counts:Counts|undefined,previous:Counts|null|undefined
  let timer:NodeJS.Timeout|undefined
  function erase(){
    counts=previous=undefined
    clearTimeout(timer)
  }
  function status():Comparison|undefined{
    const now=clock()
    if(counts&&(now<counts.since||now>=counts.until))erase()
    return counts?{...counts,undo:previous!==undefined}:undefined
  }
  function observe(command:Request,advice:Advice){
    validateAdvice(command)
    if(!command.shadow)return
    const now=clock()
    status()
    requireThat(now<advice.until&&now>=advice.until-60000&&labels.includes(advice.route))
    // Compare first moves only. A candidate is never returned, even after a win.
    const candidate=compile(proposal.content,true)(command.request,advice.route).first
    const expected=command.expected
    const pair=expected===null?undefined:verdict([expected],[advice.route],[candidate],(_,x)=>x!=='X'&&x!==expected)
    const current=counts??{since:now,until:now+hour,runs:0,disagreements:0,rated:0,
      baseline:0,candidate:0,gains:0,losses:0,risks:0,newRisks:0}
    requireThat(current.runs<12,'Comparison complete. Clear it or continue with ordinary advice.')
    previous=counts??null
    counts={...current,runs:current.runs+1,disagreements:current.disagreements+Number(advice.route!==candidate),
      rated:current.rated+(pair?.n??0),baseline:current.baseline+(pair?.base??0),candidate:current.candidate+(pair?.correct??0),
      gains:current.gains+(pair?.gains??0),losses:current.losses+(pair?.losses??0),risks:current.risks+(pair?.risk??0),
      newRisks:current.newRisks+(pair?.newRisk??0)}
    if(!previous)timer=setTimeout(erase,hour).unref()
  }
  function undo(){
    requireThat(status()?.undo)
    if(!previous)return erase()
    counts=previous
    previous=undefined
  }
  return {status,observe,erase,undo}
}
