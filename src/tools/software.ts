import * as quickjs from './quickjs.ts'
import {requireThat} from '../policy.ts'
import {shape} from './contract.ts'

export type Inputs=Record<string,string|number|boolean>
export type State=Record<string,unknown>
export type Result={text:string,state:State}
export type Definition={version:1,runtime:string,name:string,fields:Record<string,'string'|'boolean'|'number'>,code:string}
export type Preview={program:Definition,example:Inputs,text:string}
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

// A runtime is packaged by Planetary. Definitions cannot install one.
const adapters=new Map([['quickjs-1',quickjs]])
const defaultRuntime='quickjs-1'
export const author=quickjs.author

export async function execute(program:Definition,input:Inputs,state:State,signal?:AbortSignal):Promise<Result>{
  validate(program,input)
  validState(state)
  const adapter=adapters.get(program.runtime)
  requireThat(adapter,'This tool needs an unavailable runtime.')
  const timeout=AbortSignal.timeout(3000)
  const stop=signal?AbortSignal.any([signal,timeout]):timeout
  stop.throwIfAborted()
  const raw=await adapter.run(JSON.stringify({code:program.code,input,state}),stop)
  stop.throwIfAborted()
  const result=JSON.parse(raw)
  shape(result,'state,text')
  requireThat(typeof result.text==='string'&&result.text.trim()&&bytes(result.text)<=4096)
  validState(result.state)
  return result
}

export async function preview(code:string,name:string,example:Inputs,signal?:AbortSignal):Promise<Preview>{
  requireThat(object(example))
  const fields=Object.fromEntries(Object.entries(example).map(([k,v])=>[k,typeof v])) as Definition['fields']
  const program:Definition={version:1,runtime:defaultRuntime,code,name,fields}
  const a=await execute(program,example,{},signal)
  const b=await execute(program,example,{},signal)
  requireThat(JSON.stringify(a)===JSON.stringify(b))
  return {program,example,text:a.text}
}
