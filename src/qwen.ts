// A private, short-lived inference process. No caller-supplied path, URL or model.
import { createHash } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { createReadStream, lstatSync, mkdtempSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { requireThat } from './policy.ts'
import { exact } from './connection.ts'

export const modelId = 'Qwen3.5-4B-Q4_K_M'
const model = modelId + '.gguf'
const directory = fileURLToPath(new URL('../../models/exp030/',import.meta.url))
// Keep participant files outside the helper's reach. The trusted system
// libraries and Metal driver still need access to system resources.
function sandbox(root:string, weights:string) {
  return `(version 1)
    (allow default)
    (deny network*)
    (allow network* (local unix-socket))
    (deny file-write*)
    (deny file-read-data (subpath "/Users") (subpath "/private/tmp") (subpath "/private/var/folders"))
    (allow file-read-data (literal ${JSON.stringify(weights)}))
    (allow file-read-data file-write* (subpath ${JSON.stringify(root)}))`
}
const string = (description:string) => ({ type:'string', description })
const bool = (description:string) => ({ type:'boolean', description })
const schemas = {
  advice: {
    proposal:string('Concrete answer or proposed action in at most 28 words. Keep any relevant option labels.'),
    evidence:string('One short supporting fact from the supplied data. Say unknown if missing.'),
    question:string('One remaining uncertainty or clarification question. Say none if resolved.')
  },
  challenge: {
    assumption:string('One concrete assumption in the proposal to test, under 15 words.'),
    record:{type:'integer',description:'1-based index of the decisive local record. Use 0 if no record applies.'},
    finding:{type:'string',enum:['conflict','supported','uncertain'],
      description:'Does the proposed approach conflict with a record, have local support, or need a missing fact?'},
    objection:string('In at most 32 words explain the constraint and what it rules out. Include a supported alternative if known or ask a precise question. No joint plan.')
  },
  constraints: {
    record:{type:'integer',description:'Number of the decisive evidence item, starting at 1. Zero if none.'},
    scope:{type:'string',enum:['objective','approach','clear','unknown'],
      description:'objective if the required result is ruled out, approach if only a method fails, clear if no conflict, unknown if critical evidence is missing.'},
    alternative:{type:'integer',description:'For approach only, number of the evidence item providing a viable replacement method. Otherwise zero.'}
  },
  countercheck: {
    assumption:string('One concrete condition needed by the best available approach, under 15 words.'),
    record:{type:'integer',description:'Most relevant private knowledge record, numbered from 1. Zero only if unrelated.'},
    objection:string('In 25 words compare the best available approach with the constraint. State the specific blocker or explain why it works.'),
    finding:{type:'string',enum:['supported','conflict','uncertain'],
      description:'supported if compatible, conflict if a hard constraint still blocks it, uncertain if an essential fact is missing.'}
  },
  resolution: {
    feasible:bool('Can a concrete plan meet ALL constraints using only verified resources? False if impossible or unresolved.'),
    plan:string('One feasible action sequence in at most 36 words. If infeasible leave empty.'),
    check:string('One concrete verification step or a single question about the blocking fact, under 18 words.')
  },
  revision: {
    review:string('Complete the requested review in under 20 words, citing specific facts.'),
    plan:string('One concrete executable plan in at most 36 words. Specify steps in order. If impossible, pause and ask for the missing decision.'),
    check:string('One specific test or fallback in at most 14 words.')
  },
  options: {
    a:bool('Does option A satisfy the supplied evidence?'),
    b:bool('Does option B satisfy the supplied evidence?'),
    c:bool('Does option C satisfy the supplied evidence?'),
    evidence:string('Give the key measurement or reason in under 18 words.')
  },
  relevance: {
    sharedIntent:string('In under 15 words identify both activities and whether the note applies. Shared adjectives alone are insufficient.'),
    relevance:{type:'string',enum:['clearlyRelevant','unrelatedOrUncertain']}
  },
  opening: { choice:{type:'string',enum:['A','B','C','D','S']} },
  shortlist: { choice:{type:'string',enum:['A','B','C','D','E','X']} },
  audit: {
    usesA:bool('Does an action apply observation A beyond quoting it?'),
    usesB:bool('Does an action apply observation B beyond quoting it?'),
    joint:bool('Do the actions work together as one feasible solution using both observations?'),
    check:bool('Is there a specific verification step or fallback?'),
    violation:bool('Does any action explicitly violate a hard constraint? Missing detail alone is insufficient.')
  },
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
  requireThat(typeof instructions==='string' && Buffer.byteLength(instructions)<=1800 && typeof data==='string' && Buffer.byteLength(data)<=3600 &&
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
  requireThat(Array.isArray(reply?.choices) && reply.choices.length === 1)
  const result = reply.choices[0]
  const {prompt_tokens:input,completion_tokens:output} = reply.usage ?? {}
  requireThat(Number.isSafeInteger(input) && input>0 && Number.isSafeInteger(output) && output>0 && output<=192)
  requireThat(result?.finish_reason==='stop' && typeof result.message?.content==='string' &&
    !result.message.tool_calls && !result.message.reasoning_content)
  const value = JSON.parse(result.message.content)
  const {properties,required} = job.response_format.json_schema.schema
  exact(value,[...required].sort().join())
  for (const [k,v] of Object.entries(properties)) {
    requireThat(v.type==='integer' ? Number.isSafeInteger(value[k]) : typeof value[k]===v.type)
    if ('enum' in v) requireThat(Array.isArray(v.enum) && v.enum.includes(value[k]))
  }
  if (job.response_format.json_schema.name === 'options') {
    const labels = ['a','b','c'].filter(k => value[k]).map(k => k.toUpperCase())
    return { text:JSON.stringify({ proposal:labels.join(',') || 'X', evidence:value.evidence,
      question:labels.length===1 ? 'Check against the original records.' : 'Is there enough evidence for one choice?' }),input,output }
  }
  return { text:JSON.stringify(value), input, output }
}

async function verified(name:string,sha:string,signal:AbortSignal) {
  const path = join(directory,name)
  requireThat(lstatSync(path).isFile())
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(path,{signal})) hash.update(bytes)
  requireThat(hash.digest('hex')===sha,'Local Qwen files failed verification. Continue manually.')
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

export type Usage = { promptTokens:number, completionTokens:number, maxCompletion:number, completed:number }

async function launch(signal:AbortSignal, usage?:Usage) {
  requireThat(process.platform==='darwin' && process.arch==='arm64')
  const weights = await verified(model,'00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4',signal)
  const archive = await verified('runtime.tgz','70f1232461e26b002b1fe414e355fb4e5da89aac935632df3f035c683294881b',signal)
  signal.throwIfAborted()
  const root = mkdtempSync('/private/tmp/planetary-qwen-')
  const socket = join(root,'model.sock')
  const env = { PATH:'/usr/bin:/bin',HOME:root,TMPDIR:root }
  try {
    execFileSync('/usr/bin/tar',['-xzf',archive,'-C',root],{env,stdio:'ignore',timeout:5000})
  } catch (e) { rmSync(root,{recursive:true,force:true}); throw e }
  const child = spawn('/usr/bin/sandbox-exec',['-p',sandbox(root,weights),join(root,'llama-b13331','llama-server'),
    '--host',socket,'--offline','--no-webui','--model',weights,'--ctx-size','2048','--parallel','1',
    '--cache-ram','0','--reasoning','off','--no-warmup','--n-predict','192'],
    {env,cwd:root,stdio:'ignore'})
  let closed = false
  const cleanup = () => {
    child.kill('SIGKILL')
    rmSync(root,{recursive:true,force:true})
  }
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
  let busy = false
  return {
    get closed(){return closed},
    async close(){ stop(); await exit },
    async choose(input:unknown, deadline:AbortSignal) {
      deadline.throwIfAborted()
      signal.throwIfAborted()
      requireThat(!closed && !busy)
      const job = formatJob(input)
      busy = true
      deadline.addEventListener('abort',stop,{once:true})
      try {
        const result = decode(job,await call(socket,deadline,job))
        deadline.throwIfAborted()
        signal.throwIfAborted()
        requireThat(!closed)
        if (usage) {
          usage.promptTokens+=result.input
          usage.completionTokens+=result.output
          usage.maxCompletion=Math.max(usage.maxCompletion,result.output)
          usage.completed++
        }
        return result.text
      } finally { busy = false; deadline.removeEventListener('abort',stop) }
    }
  }
}

export async function startQwen(signal:AbortSignal, usage?:Usage) {
  signal.throwIfAborted()
  try { return await launch(signal,usage) }
  catch {
    signal.throwIfAborted()
    requireThat(false,'Offline Qwen is unavailable. Check the verified local model and runtime on an Apple silicon Mac or continue manually.')
  }
}
