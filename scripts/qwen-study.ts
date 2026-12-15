// Experiment only. No application route or user-selectable endpoint.
import { createHash } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { createReadStream, lstatSync, mkdtempSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { requireThat } from '../src/policy.ts'
import { exact } from '../src/connection.ts'

const model = 'Qwen3.5-4B-Q4_K_M.gguf'
const directory = fileURLToPath(new URL('../../models/exp030/',import.meta.url))
const sandbox = '(version 1)(allow default)(deny network*)(allow network* (local unix-socket))'
const schemas = {
  gap: {
    missing:{type:'boolean',description:'Is a specific necessary fact missing from the answer?'},
    question:{type:'string',description:'One short question asking only for the missing fact, or an empty string if complete.'}
  },
  measure: {
    ready:{type:'boolean',description:'Are both requested quantities determined by the evidence? False if any required fact is missing.'},
    first:{type:'integer',description:'First requested integer, zero when unknown.'},
    second:{type:'integer',description:'Second requested integer, zero when unknown.'}
  },
  equation: {
    relation:{type:'string',enum:['sum','difference','product','unknown'],
      description:'Which relationship gives the private quantity? sum for a combined total, difference for an interval, product for equal groups. Use unknown if unclear.'},
    given:{type:'string',enum:['first','second','unknown'],
      description:"Which of the two requested quantities is specified numerically in the contributor's fact?"}
  }
}

export function formatJob(input:unknown) {
  requireThat(input && typeof input === 'object')
  const job = input as Record<string,unknown>
  const mode = (Object.keys(schemas) as (keyof typeof schemas)[]).find(k=>job[k]===true)
  requireThat(mode)
  exact(job,['data','instructions',mode].sort().join())
  const { instructions,data } = job
  requireThat(typeof instructions==='string' && typeof data==='string' && Buffer.byteLength(data)<=3600 &&
    !instructions.includes('<|') && !data.includes('<|'))
  const properties = schemas[mode]
  const schema = { type:'object',properties,required:Object.keys(properties),additionalProperties:false }
  return {
    messages:[{role:'system',content:instructions+' Return only JSON matching this schema. '+JSON.stringify(schema)},
      {role:'user',content:data}],
    response_format:{type:'json_schema',json_schema:{name:mode,strict:true,schema}},
    temperature:0, seed:0, max_tokens:192, cache_prompt:false, stream:false,
    chat_template_kwargs:{enable_thinking:false}
  }
}

export function decode(job:ReturnType<typeof formatJob>, reply:any) {
  const result = reply.choices?.[0]
  const {prompt_tokens:input,completion_tokens:output} = reply.usage ?? {}
  requireThat(Number.isSafeInteger(input) && input>0 && Number.isSafeInteger(output) && output>0 && output<=192)
  requireThat(result?.finish_reason==='stop' && typeof result.message.content==='string' &&
    !result.message.tool_calls && !result.message.reasoning_content)
  const value = JSON.parse(result.message.content)
  const {properties,required} = job.response_format.json_schema.schema
  exact(value,[...required].sort().join())
  for (const [k,v] of Object.entries(properties)) {
    requireThat(v.type==='integer' ? Number.isSafeInteger(value[k]) : typeof value[k]===v.type)
    if ('enum' in v) requireThat(Array.isArray(v.enum) && v.enum.includes(value[k]))
  }
  return { text:JSON.stringify(value), input, output }
}

async function verified(name:string,sha:string) {
  const path = join(directory,name)
  requireThat(lstatSync(path).isFile())
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path)) hash.update(bytes)
  requireThat(hash.digest('hex')===sha,'Unexpected local benchmark artifact.')
  return path
}

function call(socketPath:string, signal:AbortSignal, body?:object):Promise<any> {
  return new Promise((resolve,reject)=>{
    const req = request({socketPath,signal,agent:false,method:body?'POST':'GET',
      path:body?'/v1/chat/completions':'/health',headers:{'content-type':'application/json'}},res=>{
      let value = ''
      res.setEncoding('utf8')
      res.on('error',reject)
      res.on('data',chunk=>{
        value += chunk
        if (value.length>65536) req.destroy(Error('Oversized model response'))
      })
      res.on('end',()=>{
        if (res.statusCode!==200) return reject(Error('Local model status '+res.statusCode))
        try { resolve(JSON.parse(value)) } catch { reject(Error('Invalid model response')) }
      })
    })
    req.on('error',reject)
    req.end(body && JSON.stringify(body))
  })
}

export const usage = { promptTokens:0, completionTokens:0, maxCompletion:0, completed:0 }

export async function startQwen(signal:AbortSignal) {
  requireThat(process.platform==='darwin' && process.arch==='arm64')
  const weights = await verified(model,'00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4')
  const archive = await verified('runtime.tgz','70f1232461e26b002b1fe414e355fb4e5da89aac935632df3f035c683294881b')
  signal.throwIfAborted()
  const root = mkdtempSync('/private/tmp/planetary-qwen-')
  const socket = join(root,'study.sock')
  const env = { PATH:'/usr/bin:/bin',HOME:root,TMPDIR:root }
  try {
    execFileSync('/usr/bin/tar',['-xzf',archive,'-C',root],{env})
  } catch (e) { rmSync(root,{recursive:true,force:true}); throw e }
  const child = spawn('/usr/bin/sandbox-exec',['-p',sandbox,join(root,'llama-b13331','llama-server'),
    '--host',socket,'--offline','--no-webui','--model',weights,'--ctx-size','2048','--parallel','1',
    '--cache-ram','0','--reasoning','off','--no-warmup','--n-predict','192'],
    {env,cwd:root,stdio:'ignore'})
  let closed = false
  const cleanup = () => { child.kill('SIGKILL') }
  process.once('exit',cleanup)
  const exit = new Promise<void>(resolve=>child.once('close',()=>{
    process.removeListener('exit',cleanup)
    closed = true
    signal.removeEventListener('abort',stop)
    rmSync(root,{recursive:true,force:true})
    resolve()
  }))
  function stop() {
    if (closed) return
    closed = true
    child.kill()
    const timer = setTimeout(()=>child.kill('SIGKILL'),2000)
    exit.then(()=>clearTimeout(timer))
  }
  child.on('error',stop)
  signal.addEventListener('abort',stop,{once:true})
  const startup = AbortSignal.any([signal,AbortSignal.timeout(60000)])
  try {
    while (!closed && !startup.aborted) {
      const ready = await call(socket,startup).catch(()=>null)
      if (ready?.status==='ok') break
      await delay(150)
    }
    requireThat(!closed && !startup.aborted,'Offline model failed to start.')
  } catch (e) { stop(); await exit; throw e }
  return {
    get closed(){return closed},
    async close(){ stop(); await exit },
    async choose(input:unknown, deadline:AbortSignal) {
      deadline.throwIfAborted()
      signal.throwIfAborted()
      requireThat(!closed)
      const job = formatJob(input)
      deadline.addEventListener('abort',stop,{once:true})
      try {
        const result = decode(job,await call(socket,deadline,job))
        usage.promptTokens+=result.input
        usage.completionTokens+=result.output
        usage.maxCompletion=Math.max(usage.maxCompletion,result.output)
        usage.completed++
        return result.text
      } finally { deadline.removeEventListener('abort',stop) }
    }
  }
}
