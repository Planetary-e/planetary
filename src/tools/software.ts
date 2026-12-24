import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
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

// Only installed host adapters can execute a definition. Nothing in a tool
// supplies a command, package, permission, storage path or host callback.
async function javascript(request:string,signal:AbortSignal){
  const paths=['./software-child.mjs','../../node_modules/@jitl','../../node_modules/quickjs-emscripten-core']
    .map(p=>fileURLToPath(new URL(p,import.meta.url)))
  const child=spawn(process.execPath,['--permission','--max-old-space-size=64',...paths.map(p=>'--allow-fs-read='+p),paths[0]],{
    cwd:paths[1],env:{},stdio:['pipe','pipe','ignore'],signal,killSignal:'SIGKILL'
  })
  const finished=new Promise<boolean>(resolve=>{
    child.once('error',()=>resolve(false))
    child.once('close',code=>resolve(code===0))
  })
  child.stdin.on('error',()=>child.kill('SIGKILL'))
  child.stdin.end(request)
  const chunks:Buffer[]=[]
  let size=0
  try{
    for await(const part of child.stdout){
      size+=part.length
      requireThat(size<=32768)
      chunks.push(part)
    }
    requireThat(await finished,'This tool did not finish safely. Nothing was saved.')
    return Buffer.concat(chunks).toString('utf8')
  }finally{if(child.exitCode===null)child.kill('SIGKILL')}
}
export async function execute(program:Definition,input:Inputs,state:State,signal?:AbortSignal):Promise<Result>{
  validate(program,input)
  validState(state)
  requireThat(program.runtime==='quickjs-1','This tool needs an unavailable runtime.')
  const timeout=AbortSignal.timeout(3000)
  const stop=signal?AbortSignal.any([signal,timeout]):timeout
  stop.throwIfAborted()
  const raw=await javascript(JSON.stringify({code:program.code,input,state}),stop)
  stop.throwIfAborted()
  const result=JSON.parse(raw)
  shape(result,'state,text')
  requireThat(typeof result.text==='string'&&result.text.trim()&&bytes(result.text)<=4096)
  validState(result.state)
  return result
}

export const author=' To create a reusable interactive tool use build with proposal a single JavaScript function expression (input,state)=>({text:"...",state:{...}}) under 6000 bytes, no markdown. Set next to its short name, evidence to a JSON string containing one realistic example input object (1-5 simple ASCII field names, max 24 chars, string/number/boolean values, defines field types), question to none. State starts as {} and carries over. Synchronous, pure, no APIs, time or random. Handle missing data. After seeing the preview finish with a separate answer or correct the tool.'
export async function preview(code:string,name:string,example:Inputs,signal?:AbortSignal):Promise<Preview>{
  requireThat(object(example))
  const fields=Object.fromEntries(Object.entries(example).map(([k,v])=>[k,typeof v])) as Definition['fields']
  const program:Definition={version:1,runtime:'quickjs-1',code,name,fields}
  const a=await execute(program,example,{},signal)
  const b=await execute(program,example,{},signal)
  requireThat(JSON.stringify(a)===JSON.stringify(b))
  return {program,example,text:a.text}
}
