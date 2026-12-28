import {ApplicationFailure,eventInput,screen} from './application.ts'
import {computedViews,recordInstructions} from './record-view.ts'
import {append} from './records.ts'
import {run} from './software-host.ts'
import {requireThat} from '../policy.ts'
import {shape} from './contract.ts'

export type Inputs=Record<string,string|number|boolean>
export type State=Record<string,unknown>
export type Result={text:string,state:State}
export type Definition={version:1,runtime:string,name:string,fields:Record<string,'string'|'boolean'|'number'>,code:string}
export type Preview={routine?:import('../eight/induction.ts').Routine,learnedFrom?:string[],program:Definition,example:Inputs,text:string}
const bytes=(s:string)=>Buffer.byteLength(s)
const object=(o:unknown)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype
function validState(state:State){
  requireThat(object(state)&&bytes(JSON.stringify(state))<=16384)
  const check=(v:unknown,d:number)=>{
    requireThat(d<=12)
    if(v&&typeof v==='object'){
      for(const [k,x] of Object.entries(v)){
        requireThat(!['__proto__','constructor','prototype'].includes(k))
        check(x,d+1)
      }
    }else requireThat(typeof v!=='number'||Number.isFinite(v))
  }
  check(state,0)
}

function validate(program:Definition,input:Inputs){
  shape(program,'code,fields,name,runtime,version')
  const {name,code,fields}=program
  requireThat(program.version===1&&typeof name==='string'&&name.trim()&&bytes(name)<=100&&
    typeof code==='string'&&code.trim()&&bytes(code)<=6144&&object(fields)&&object(input))
  const keys=Object.keys(fields)
  requireThat(keys.length>=1&&keys.length<=5&&keys.length===Object.keys(input).length&&bytes(JSON.stringify(input))<=8192)
  for(const key of keys){
    requireThat(/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(key)&&!(key in Object.prototype)&&key!=='prototype'&&
      ['string','number','boolean'].includes(fields[key])&&Object.hasOwn(input,key)&&typeof input[key]===fields[key]&&
      (fields[key]!=='number'||Number.isFinite(input[key])))
  }
}

const defaultRuntime='quickjs-1'
export const author=' To create a reusable interactive tool use build with question set to python (when requested, Monty subset, math/json only, def tool(data,state): returning {"text":"...","state":{...}}) or javascript (default, one function expression (data,state)=>({text:"...",state:{...}})). Put pure code under 6000 bytes in proposal, no markdown, APIs, time or random. Set next to its short name, evidence to a JSON string containing one realistic example input object (1-5 simple ASCII field names, max 24 chars, string/number/boolean values, defines field types). State starts as {} and carries over. Handle missing data. ' + recordInstructions + 'After preview answer separately or correct the tool.'

export function runtimeFor(language:unknown){
  requireThat(typeof language==='string')
  switch(language.trim().toLowerCase()){
    case 'app':return 'app-1'
    case 'records':return 'records-1'
    case 'python':return 'monty-1'
    case '':case 'none':case 'javascript':return defaultRuntime
    default:throw Error('Unsupported tool language.')
  }
}

export async function execute(program:Definition,input:Inputs,state:State,signal?:AbortSignal):Promise<Result>{
  return dispatch(program,input,state,signal)
}

export async function transition(program:Definition,state:State,action:'tick'|'resume',signal?:AbortSignal){
  requireThat(program.runtime==='app-1')
  return dispatch(program,{action,values:'{}'},state,signal,action)
}

async function dispatch(program:Definition,input:Inputs,state:State,signal?:AbortSignal,internal?:'tick'|'resume'):Promise<Result>{
  validate(program,input)
  validState(state)
  const timeout=AbortSignal.timeout(3000)
  const stop=signal?AbortSignal.any([signal,timeout]):timeout
  stop.throwIfAborted()
  if(program.runtime==='records-1')return append(program,input,state)
  const app=program.runtime==='app-1'
  const data=app?eventInput(input,state,internal):input
  const raw=await run(app?defaultRuntime:program.runtime,JSON.stringify({code:program.code,input:data,state}),stop)
  stop.throwIfAborted()
  const result=JSON.parse(raw)
  shape(result,'state,text')
  requireThat(typeof result.text==='string'&&result.text.trim()&&bytes(result.text)<=4096)
  validState(result.state)
  if(Object.hasOwn(result.state,'planetaryView'))computedViews(result.state.planetaryView)
  if(app){
    try{screen(result.state)}catch{throw new ApplicationFailure('Return a valid screen on every step, with typed examples and unique action ids.')}
    if(internal==='resume'){
      const data=({screen,planetaryView,...rest}:State)=>JSON.stringify(rest)
      requireThat(data(state)===data(result.state),'This update would change saved data. Keep the existing app or use another name.')
    }
  }
  return result
}

export async function preview(code:string,name:string,example:Inputs,signal?:AbortSignal,runtime=defaultRuntime):Promise<Preview>{
  requireThat(object(example))
  const fields=Object.fromEntries(Object.entries(example).map(([k,v])=>[k,typeof v])) as Definition['fields']
  const program:Definition={version:1,runtime,code,name,fields}
  const a=await execute(program,example,{},signal)
  const b=await execute(program,example,{},signal)
  requireThat(JSON.stringify(a)===JSON.stringify(b))
  if(runtime==='app-1'){
    // Simulate two successive user actions and an optional clock event on
    // throwaway data. Only the small trace goes to the author and reviewer.
    const trace=[a.text.slice(0,480)]
    let prior=a
    for(const step of ['first','next','tick']){
      const timed=step==='tick'
      if(timed&&!screen(a.state).timed)continue
      const first=screen(prior.state).actions[0]
      const values=Object.fromEntries(first.fields.map(f=>[f.key,f.example]))
      const input={action:first.id,values:JSON.stringify(values)}
      try{
        const test=()=>timed?transition(program,a.state,'tick',signal):execute(program,input,prior.state,signal)
        const x=await test(),y=await test()
        requireThat(JSON.stringify(x)===JSON.stringify(y))
        trace.push((timed?'Automatic update on opening screen':first.label)+' → '+x.text.slice(0,240))
        prior=x
      }catch{
        signal?.throwIfAborted()
        throw new ApplicationFailure(timed?'The background tick failed.':'The '+step+' action failed with its own examples. Check data.values and the next screen.')
      }
    }
    return {program,example,text:trace.join('\n')}
  }
  return {program,example,text:a.text}
}

// Structural inspection only. Never invoke imported code as a side effect
// of opening a backup, viewing a paused tool or inspecting its saved data.
export function checkStored(program:Definition,result?:Result){
  requireThat(['quickjs-1','monty-1','records-1','app-1'].includes(program.runtime))
  const sample=Object.fromEntries(Object.entries(program.fields).map(([field,type])=>
    [field,type==='number'?0:type==='boolean'?false:'Example']))
  validate(program,sample)
  if(program.runtime==='app-1'){
    shape(program.fields,'action,values')
    requireThat(program.fields.action==='string'&&program.fields.values==='string')
    if(result){
      screen(result.state)
      if(Object.hasOwn(result.state,'planetaryView'))computedViews(result.state.planetaryView)
    }
  }
  if(result){
    shape(result,'state,text')
    validState(result.state)
    requireThat(typeof result.text==='string'&&bytes(result.text)<=4096)
  }
}
