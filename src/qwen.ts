import {sendToWorker,type WorkerPort} from './windows-loopback.ts'
import {privateWindowsFiles} from './windows-private.ts'
import {tmpdir} from 'node:os'
import {randomInt} from 'node:crypto'
import {arithmetic} from './task-tool.ts'
import {updatePrompt,recordInstructions,suggestBlank,suggestView} from './tools/record-view.ts'
import { limits,outputs,prompt,type Job } from './seven.ts'
// A private, short-lived inference process. No caller-supplied path, URL or model.
import { createHash, randomUUID, randomBytes } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { createReadStream, writeFileSync, lstatSync, mkdtempSync, rmSync } from 'node:fs'
import { request } from 'node:http'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { modelDirectory } from './runtime.ts'
import { requireThat } from './policy.ts'
import { briefBytes, contextTokens, quick, thinkingTokens, type Reasoning } from './effort.ts'
import { exact } from './connection.ts'

export const modelId = 'Qwen3.5-4B-Q4_K_M'
const model = modelId + '.gguf'
const directory = join(modelDirectory,'exp030')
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
const supportLabel={type:'string',enum:['yes','no','unknown']}
const schemas = {
  jointSupport:{verdict:supportLabel},
  separateSupport:{first:supportLabel,second:supportLabel},
  attribution:{
    subject:string('Exact subject from text.'),
    object:string('Exact object from text.'),
    status:{type:'string',enum:['asserted','denied','uncertain']},
    quote:string('Exact supporting passage in text.')
  },
  artifact:{
    issue:{type:'string',enum:['contradiction','missing','unsupported','clear']},
    quote:string('Copy one short exact span from the submitted work, criterion or sources.'),
    check:string('One concrete comparison the owner can repeat, in at most 24 words.')
  },
  example:{
    mode:{type:'string',enum:['proceed','clarify','investigate','reconsider']},
    example:string('Usable private example or the essential question or blocker.'),
    trial:string('One concrete way to test this result, or empty when paused.')
  },
  dependency:{
    need:{type:'string',enum:['solo','outside','unclear']},
    evidence:string('A short exact supporting phrase copied from the objective or criterion, or empty if uncertain.')
  },
  // Advisory objective drafts only. This schema has no command or tool field.
  objective:{
    mode:{type:'string',enum:['proceed','clarify','investigate','reconsider']},
    criterion:string('How to tell the owner succeeded.'),
    gap:string('Missing evidence or capability, or empty.'),
    question:string('Necessary owner question, or empty.'),
    strategy:string('Approach and reason.'),
    first:string('First actionable task.'),second:string('Next task.'),third:string('Optional further task, or empty.')
  },
  // Synthetic wording comparison only. No owner update goes to the model.
  wording:{claim:string('A single positive requirement to verify, or an empty string when uncertain.')},
  // EXP-060 replication only. The role instructions set the length and
  // evidence rules. A specialist uses evidence for a two-letter code.
  design:{proposal:{type:'string'},evidence:{type:'string'},question:{type:'string'}},
  // Synthetic memory study. No participant action routes to these jobs.
  timelineWrite: {
    operation:{type:'string',enum:['add','replace','dispute','skip']},
    prior:{type:'integer',description:'Source number changed or disputed, otherwise 0.'},
    related:{type:'integer',description:'Different fact introducing the named person or organization this depends on, otherwise 0.'},
    day:{type:'integer',description:'First effective day of this fact. Use the reporting day if unspecified.'},
    label:string('Short description of the attribute including its subject, excluding the answer.'),
    value:string('Copy the exact short answer span from the new turn, without punctuation. Empty for skip.')
  },
  timelineRead: {
    answer:string('Only the short answer phrase in the evidence, without explanation. Empty if unknown or disputed.'),
    source:{type:'integer',description:'Supporting source number. Zero if missing.'},
    other:{type:'integer',description:'Second necessary source number for a connection or conflict. Otherwise zero.'},
    question:string('If missing or disputed, ask one short clarification about that attribute, otherwise empty.')
  },
  applicability:{
    comparison:string('Compare the requested work and offered capability in at most 18 words. Name any gap.'),
    verdict:{type:'string',enum:['supported','unclear','different']}
  },
  capability:{statement:string('A single supported capability or an empty string.')},
  // EXP-106. Fixed-size research jobs, never selected by the owner router.
  inventReview:{procedure:{type:'string'}},
  reviewBatch:Object.fromEntries([...'abcdefghijkl'].map(k=>[k,{type:'string',enum:['A','B','C','X']}])),
  // Four independent synthetic tool decisions or direct assignments.
  assignmentCheck:Object.fromEntries([...'abcd'].map(k=>[k,{type:'string',enum:['ABCD', 'ABDC', 'ACBD', 'ACDB', 'ADBC', 'ADCB', 'BACD', 'BADC', 'BCAD', 'BCDA', 'BDAC', 'BDCA', 'CABD', 'CADB', 'CBAD', 'CBDA', 'CDAB', 'CDBA', 'DABC', 'DACB', 'DBAC', 'DBCA', 'DCAB', 'DCBA', 'X']}])),
  toolStudy:Object.fromEntries([...'abcd'].map(k=>[k,{type:'string'}])),
  // EXP-111 and optional local fit check. No tool authority.
  toolReply:{choice:{type:'string',enum:['yes','no','unknown','withdraw']}},
  // EXP-110 and optional local advice. No tool access.
  toolRoute:{choice:{type:'string',enum:['A','B','C','D','E','F','askA','askB','askC','askD','askE','askF','X']}},
  // Synthetic forced-choice control in EXP-037.
  decision:{choice:{type:'string',enum:['A','B','C','X']}},
  reflection: {
    decision:{type:'string',enum:['accept','revise','ask'],
      description:'Accept a supported draft, revise a fixable flaw or ask the owner if evidence is missing.'},
    feedback:string('One specific correction or question under 24 words. Say none if accepted.')
  },
  greeting: {
    mode:{type:'string',enum:['chat','delegate']},
    reply:string('A brief conversational reply or a short description of the task to be checked.')
  },
  intake: {
    mode:{type:'string',enum:['chat','delegate']},
    reply:string('A short greeting or empty string for delegated work.')
  },
  triage: {
    route:{type:'string',enum:['local','memory','owner','peer','compute','permission','stop']},
    question:string('One minimal question for owner or peer only, otherwise empty.')
  },
  judgment: {
    status:{type:'string',enum:['ask','ready','pause']},
    record:{type:'integer',description:'Owner note number for both priority phrases. Zero otherwise.'},
    left:string('First exact priority phrase, at most six words, or empty.'),
    right:string('Other exact priority phrase, at most six words, or empty.')
  },
  support: {
    quote:string('Copy only the exact short passage naming the method that best meets the priority, or an empty string if unclear.')
  },
  prioritized: {
    evidence:string('Name the best feasible method for the chosen priority in privateBrief and the specific fact that supports it.'),
    proposal:string('Use ONLY that method. Begin with its name. Give a complete plan with the required details in at most 75 words.'),
    question:string('One remaining uncertainty, or the word none if resolved.')
  },
  specialist:{finding:string('A short finding with any uncertainty.')},
  work: {
    action:{type:'string',enum:['answer','draft','calculate','compare','read','research','outreach','schedule']},
    proposal:string('Finished work, or only the tool argument for read or calculate.'),
    evidence:string('Brief supporting fact or unknown.'),
    question:string('One essential unresolved question or none.'),
    next:string('One concrete next action, or none.')
  },
  detailed: {
    proposal:string('An actionable, complete plan with concrete details, up to 75 words.'),
    evidence:string('One short fact, under 12 words.'),
    question:string('One essential unresolved question or none.')
  },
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
  restriction: {
    prohibited:bool('Is there an actual ban, cancellation or refusal that prevents reviewing these choices?')
  },
  eligibility: {
    prohibited:bool('Does an actual veto, refusal, cancellation or ban apply to this selection?'),
    incomplete:bool('Is a required measurement, limit or other essential fact still missing or contradictory?')
  },
  unresolved: {
    record:{type:'integer',description:'Record number explicitly reporting an unresolved required fact. Zero if none.'}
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
  omission: {
    event:string('What did the writer do whose result is still missing? Under ten words, or none.'),
    question:string('Ask the writer for that result in under 20 words, or leave empty if none.'),
    record:{type:'integer',description:'Number of the record reporting the event, or 0 for no missing result.'}
  },
  observation: {
    record:{type:'integer',description:'Index of the record mentioning a missing firsthand fact. Use 0 if no such gap.'},
    question:string('Ask what the owner observed in under 20 words, or leave empty when record is 0.')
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

export function settings(input:unknown):Reasoning {
  if (input===undefined) return quick
  requireThat(input && typeof input==='object')
  exact(input,'effort,loop')
  const {effort,loop} = input as Reasoning
  requireThat(typeof effort==='string' && Object.hasOwn(thinkingTokens,effort) && typeof loop==='boolean')
  return {effort,loop}
}

export function formatCollaboration(job:Job){
  return format({[job.stage]:true,...prompt(job)},quick,true)
}

export function formatJob(input:unknown, config:Reasoning=quick) {
  return format(input,config)
}
function format(input:unknown, config:Reasoning,collaboration=false) {
  requireThat(input && typeof input === 'object')
  const job = input as Record<string,unknown>
  const modes=collaboration?outputs:schemas
  const mode = (Object.keys(modes) as (keyof typeof schemas|keyof typeof outputs)[]).find(k=>job[k]===true)
  requireThat(mode)
  // Keep the blind constraint gate on its validated decoding profile.
  const independent = mode==='greeting' || mode==='intake' || mode==='constraints' || mode==='unresolved' || mode==='judgment' || mode==='support'
  const budget = independent ? 0 : thinkingTokens[config.effort]
  exact(job,['data','instructions',mode].sort().join())
  const { instructions,data } = job
  const planning = independent || mode==='artifact' || mode==='objective' || mode==='example' || mode==='triage' || mode==='advice' || mode==='work' || mode==='detailed' || mode==='prioritized' || mode==='reflection'
  const limit = collaboration?24000:planning ? briefBytes + (config.loop ? 7200 : 3600) : 3600
  const authoring=mode==='work'&&typeof instructions==='string'&&instructions.includes(' To create a reusable interactive tool use build ')
  // Count the fixed record and arithmetic instructions once, outside the existing variable budget.
  const suggest=mode==='reflection'&&typeof instructions==='string'&&[suggestView,suggestBlank,updatePrompt].find(s=>instructions.includes(s))
  const grammar=authoring&&instructions.includes(recordInstructions)?Buffer.byteLength(recordInstructions)+(instructions.includes(arithmetic)?Buffer.byteLength(arithmetic):0):
    suggest?Buffer.byteLength(suggest):0
  requireThat(typeof instructions==='string' && Buffer.byteLength(instructions)<=grammar+(authoring?2500:1800) &&
    typeof data==='string' && Buffer.byteLength(data)<=limit &&
    !instructions.includes('<|') && !data.includes('<|'))
  const properties = mode in outputs ? outputs[mode as keyof typeof outputs] : schemas[mode as keyof typeof schemas]
  const permitted=mode==='choose'?JSON.parse(data).available.map((entry:{id:string})=>entry.id):[]
  requireThat(permitted.length<=8&&permitted.every((id:unknown)=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(id)))
  const fields=mode==='choose'?{...outputs.choose,next:{type:'string',enum:[...permitted.map((id:string)=>'ask_'+id),'finish','ask_owner','abstain']}}:properties
  const key=({work:'action',greeting:'mode',reflection:'decision',triage:'route'} as Record<string,string>)[mode]
  const lookup=fields as Record<string,{type:string,enum?:string[]}>
  const consult=key&&instructions.includes(' For a distinct expert question you may set ')
  const choices=consult||authoring?
    {...fields,[key]:{...lookup[key],enum:[...lookup[key].enum!,...(consult?['consult']:[]),...(authoring?['build']:[])]}}:fields
  const extended=suggest?{...choices,feedback:string('On accept give the optional view'+(suggest===suggestBlank?' or app request':'')+' as a JSON string or none. Otherwise give one correction, question or authorized specialist brief.')} :choices
  const schema = { type:'object',properties:extended,required:Object.keys(fields),additionalProperties:false }
  return {
    messages:[{role:'system',content:instructions+' Return only JSON matching this schema. '+JSON.stringify(schema)},
      {role:'user',content:data}],
    response_format:{type:'json_schema',json_schema:{name:mode,strict:true,schema}},
    temperature:0, seed:0, max_tokens:collaboration?limits[mode as keyof typeof limits]+budget:192+budget, cache_prompt:config.loop && !independent && mode!=='specialist', stream:false,
    chat_template_kwargs:{enable_thinking:budget>0}
  }
}

export function decode(job:ReturnType<typeof formatJob>, reply:any) {
  requireThat(Array.isArray(reply?.choices) && reply.choices.length === 1)
  const result = reply.choices[0]
  const {prompt_tokens:input,completion_tokens:output} = reply.usage ?? {}
  requireThat(Number.isSafeInteger(input) && input>0 && Number.isSafeInteger(output) && output>0 && output<=job.max_tokens)
  requireThat(input+output<=contextTokens && !reply.truncated && !result?.truncated)
  requireThat(result?.finish_reason==='stop' && typeof result.message?.content==='string' &&
    !result.message.tool_calls && !result.message.function_call)
  // Scratch text stays in this call. Never pass it to another prompt or to the UI.
  const scratch = result.message.reasoning_content
  requireThat(job.chat_template_kwargs.enable_thinking ? typeof scratch==='string' && scratch.trim() : !scratch)
  const value = JSON.parse(result.message.content)
  requireThat(!/<\/?think>|<\|/iu.test(JSON.stringify(value)))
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
  // Verify every byte on every worker start. Avoid tens of thousands of
  // separate asynchronous reads for multi-gigabyte local weights.
  for await (const bytes of createReadStream(path,{signal,highWaterMark:2*1024*1024})) hash.update(bytes)
  requireThat(hash.digest('hex')===sha,'Local model files failed verification. Continue manually.')
  return path
}

function call(socketPath:string|WorkerPort, signal:AbortSignal, body?:object,tokenize=false,key?:string,slots=false):Promise<any> {
  return new Promise((resolve,reject)=>{
    const transport=typeof socketPath==='string'?{socketPath}:{host:'127.0.0.1',port:socketPath.port}
    if(typeof socketPath!=='string')key=socketPath.key
    const req = request({...transport,signal,agent:false,method:body?'POST':'GET',
      path:slots?'/slots':tokenize?'/tokenize':body?'/v1/chat/completions':'/health',headers:{'content-type':'application/json',...(key&&{authorization:'Bearer '+key})}},res=>{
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
    if(typeof socketPath==='string')req.end(body && JSON.stringify(body))
    else sendToWorker(req,socketPath,body&&JSON.stringify(body))
  })
}

export type Usage = { promptTokens:number, completionTokens:number, maxCompletion:number, completed:number }

// The research CLI can compare these exact digests under the identical
// sandbox. There is no model selector on the participant API.
const candidates={
  e2b:['gemma-4-E2B-it','740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8'],
  e4b:['gemma-4-E4B-it','85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87'],
  '9b':['Qwen3.5-9B','03b74727a860a56338e042c4420bb3f04b2fec5734175f4cb9fa853daf52b7e8']
} as const
export {gemmaId} from './effort.ts'
// One sandbox per Mac owner and active project, with a second slot for
// conversation while the first is busy. Keep the full context per slot.
export async function startMacQwen(signal:AbortSignal,usage?:Usage,config:Reasoning=quick){
  return launch(signal,usage,settings(config),undefined,contextTokens,undefined,undefined,false,undefined,2)
}
export async function startMacGemma(signal:AbortSignal,usage?:Usage,config:Reasoning=quick){
  const [id,sha]=candidates.e4b
  return launch(signal,usage,settings(config),{file:'../exp041/'+id+'.gguf',sha},
    contextTokens,undefined,undefined,false,undefined,2)
}
export async function startGemma(signal:AbortSignal, usage?:Usage, config:Reasoning=quick) {
  signal.throwIfAborted()
  const [id,sha]=candidates.e4b
  try {
    if(process.env.PLANETARY_ALPHA_TWO)return await isolatedGemma(signal,settings(config),usage)
    return await launch(signal,usage,settings(config),{file:'../exp041/'+id+'.gguf',sha})
  }
  catch {
    signal.throwIfAborted()
    requireThat(false,'Offline Gemma 4 E4B is unavailable. Check the verified local model and runtime on an Apple silicon Mac or continue manually.')
  }
}
export function startStudyCandidate(name:string,signal:AbortSignal,usage:Usage,mode:'quick'|'high'='quick') {
  const compact=name==='9b4k'
  if(compact)name='9b'
  requireThat(Object.hasOwn(candidates,name) && (mode==='quick'||mode==='high'))
  const [id,sha]=candidates[name as keyof typeof candidates]
  const config:Reasoning=mode==='high'?{effort:'high',loop:false}:quick
  return launch(signal,usage,config,{file:'../exp041/'+id+'.gguf',sha},compact?4096:contextTokens)
}

// Matched memory-constrained study. This profile is never selected by a product request.
export function startCPUStudy(name:'gemma'|'qwen'|'9b',signal:AbortSignal,usage:Usage,effort:Reasoning['effort'],deliver?: (u:AgentUsage)=>void){
  requireThat(['gemma','qwen','9b'].includes(name)&&Object.hasOwn(thinkingTokens,effort))
  const [id,sha]=candidates[name==='9b'?'9b':'e4b']
  const pinned=name==='qwen'?undefined:{file:'../exp041/'+id+'.gguf',sha}
  if(deliver)requireThat(process.argv.includes('--synthetic-only'))
  return launch(signal,usage,{effort,loop:false},pinned,4096,undefined,undefined,true,deliver)
}

// Offline synthetic research only. No participant API accepts these controls.
export type StudyMeter={
  thinking:number,margin:number,cache:boolean,
  measure:(row:{input:number,output:number,cached:number,thinking:number,answer:number,
    finish:number,truncated:number,ms:number,rssKiB:number,requestBytes:number,system:number,data:number,
    messageTokens:number,recordTokens:number,historyTokens:number,answerBytes:number})=>void
}
export function startBudgetStudy(signal:AbortSignal,windowSize:number,study:StudyMeter){
  requireThat([4096,16384,32768].includes(windowSize)&&[256,768,1536,3072].includes(study.thinking)&&
    [192,512,1024].includes(study.margin)&&typeof study.cache==='boolean'&&study.thinking+study.margin<windowSize)
  return launch(signal,undefined,{effort:'high',loop:false},undefined,windowSize,{...study})
}
// The Mac does not allow sandbox-exec inside an already sandboxed node.
// Its supervisor starts a sibling with exactly the same offline policy.
// Only the lifecycle and configuration use IPC. Jobs go to a private socket.
type Endpoint={socket:string,key:string}
export async function provisionGemma(signal:AbortSignal,config:Reasoning,dir:string,ready:(e:Endpoint)=>void){
  const [id,sha]=candidates.e4b
  return launch(signal,undefined,settings(config),{file:'../exp041/'+id+'.gguf',sha},contextTokens,undefined,{dir,ready})
}

async function isolatedGemma(signal:AbortSignal,config:Reasoning,usage?:Usage){
  requireThat(process.connected && process.send)
  const id=randomUUID()
  let closed=false
  function stop(){
    if(closed)return
    closed=true
    signal.removeEventListener('abort',stop)
    if(process.connected)process.send?.({id,op:'stop'})
  }
  signal.addEventListener('abort',stop,{once:true})
  const startup=AbortSignal.any([signal,AbortSignal.timeout(60000)])
  const endpoint=await new Promise<Endpoint>((resolve,reject)=>{
    function detach(){
      process.off('message',receive)
      startup.removeEventListener('abort',fail)
    }
    function fail(){
      detach()
      stop()
      reject(Error('Offline engine unavailable.'))
    }
    function receive(message:unknown){
      const reply=message as {id:string,endpoint?:Endpoint}
      if(reply?.id!==id)return
      if(!reply.endpoint||!/^\/private\/tmp\/planetary-alpha-\w+\/[ab]\/job-\w+\/model\.sock$/.test(reply.endpoint.socket)||
        !/^[0-9a-f]{64}$/.test(reply.endpoint.key))return fail()
      detach()
      resolve(reply.endpoint)
    }
    process.on('message',receive)
    startup.addEventListener('abort',fail,{once:true})
    process.send!({id,op:'start',config})
  })
  let busy=false
  return {
    get closed(){return closed},
    async close(){stop()},
    async choose(input:unknown,deadline:AbortSignal){
      const active=AbortSignal.any([signal,deadline])
      active.throwIfAborted()
      requireThat(!closed&&!busy)
      const job=formatJob(input,config)
      busy=true
      try{
        const result=decode(job,await call(endpoint.socket,active,job,false,endpoint.key))
        active.throwIfAborted()
        requireThat(!closed)
        if(usage){
          usage.promptTokens+=result.input
          usage.completionTokens+=result.output
          usage.maxCompletion=Math.max(usage.maxCompletion,result.output)
          usage.completed++
        }
        return result.text
      }finally{busy=false}
    }
  }
}

async function launch(signal:AbortSignal, usage:Usage|undefined, config:Reasoning,
  pinned={file:model,sha:'00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4'},windowSize:number=contextTokens,study?:StudyMeter,isolated?:{dir:string,ready:(e:Endpoint)=>void},cpu=false,monitor?:(v:AgentUsage)=>void,scheduling?:1|2) {
  const win=process.platform==='win32'&&process.arch==='x64'&&!isolated&&!study&&(scheduling===2||windowSize===8192&&!!monitor)
  requireThat(win||process.platform==='darwin'&&process.arch==='arm64')
  const slots=scheduling??1
  const weights = await verified(pinned.file,pinned.sha,signal)
  const archive = win?await verified('runtime.zip','0bd6766ed70482cdc66a5cf51353df63129fdf85d85e963289ad05fcf413ff2f',signal):
    await verified('runtime.tgz','70f1232461e26b002b1fe414e355fb4e5da89aac935632df3f035c683294881b',signal)
  signal.throwIfAborted()
  const root = win?join(tmpdir(),'planetary-'+randomUUID()):mkdtempSync(isolated?join(isolated.dir,'job-'):'/private/tmp/planetary-inference-')
  if(win)privateWindowsFiles([root],true)
  const port=win?randomInt(49152,65536):0
  const key=isolated||win?randomBytes(32).toString('hex'):undefined
  const socketName = join(root,'model.sock')
  const system=win?join(process.env.SystemRoot!,'System32'):''
  const env = win?{PATH:system,SystemRoot:process.env.SystemRoot,TEMP:root,TMP:root,HOME:root}:{ PATH:'/usr/bin:/bin',HOME:root,TMPDIR:root }
  try {
    if(key)writeFileSync(join(root,'auth'),key+'\n',{flag:'wx',mode:0o600})
    if(win)execFileSync(join(system,'tar.exe'),['-xf',archive,'-C',root],{env,stdio:'ignore',timeout:30000,windowsHide:true})
    else execFileSync('/usr/bin/tar',['-xzf',archive,'-C',root],{env,stdio:'ignore',timeout:5000})
  } catch (e) { rmSync(root,{recursive:true,force:true}); throw e }
  const budget = study?.thinking??thinkingTokens[config.effort]
  const maximum = monitor?limits.deliver+budget:(study?.margin??192)+budget
  const child = spawn(win?join(root,'llama-server.exe'):'/usr/bin/sandbox-exec',[
    ...(win?['--port',String(port)]:['-p',sandbox(root,weights),join(root,'llama-b13331','llama-server')]),
    ...(key?['--api-key-file',join(root,'auth')]:[]),
    ...(cpu||win?['--device','none','--n-gpu-layers','0','--threads','5','--no-repack','--batch-size','256','--ubatch-size','128']:[]),
    '--host',win?'127.0.0.1':socketName,'--offline','--no-webui','--model',weights,'--ctx-size',String(windowSize*slots),'--parallel',String(slots),
    ...(scheduling?['--slots']:[]),
    '--cache-ram',(study?.cache??config.loop)?'256':'0','--no-context-shift','--no-warmup','--n-predict',String(maximum),
    '--reasoning',budget?'auto':'off','--reasoning-format','deepseek','--reasoning-budget',String(budget),
    '--no-reasoning-preserve'],
    {env,cwd:root,stdio:'ignore',windowsHide:true})
  let closed = false
  const socket=win?{port,pid:child.pid!,key:key!,alive:()=>!closed&&child.exitCode===null&&!child.killed}:socketName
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
      const ready = await call(socket,startup,undefined,false,key).catch(()=>null)
      if (ready?.status==='ok') break
      await delay(150)
    }
    requireThat(!closed && !startup.aborted,'Offline model failed to start.')
    if(scheduling){
      const pool=await call(socket,startup,undefined,false,key,true)
      requireThat(Array.isArray(pool)&&pool.length===slots&&pool.every(s=>s.n_ctx===windowSize),
        'Unable to verify the requested slot capacity.')
    }
    if(key&&isolated)isolated.ready({socket:socketName,key})
  } catch (e) { stop(); await exit; throw e }
  let busy = 0
  return {
    get closed(){return closed},
    async close(){ stop(); await exit },
    async assisted(text:string,deadline:AbortSignal){
      requireThat(!!monitor&&!busy&&!closed&&Buffer.byteLength(text)<=4096)
      const reply=await call(socket,deadline,{messages:[{role:'user',content:text}],temperature:0,
        max_tokens:Math.min(512,maximum),cache_prompt:false,chat_template_kwargs:{enable_thinking:false}})
      requireThat(reply.choices[0].finish_reason==='stop')
      return {text:reply.choices[0].message.content as string,input:Number(reply.usage.prompt_tokens),output:Number(reply.usage.completion_tokens)}
    },
    async countData(content:string,deadline:AbortSignal){
      requireThat(monitor&&!busy&&!closed&&Buffer.byteLength(content)<=24000)
      const result=await call(socket,deadline,{content,add_special:false,parse_special:false},true)
      requireThat(Array.isArray(result.tokens))
      return result.tokens.length
    },
    async choose(input:unknown, deadline:AbortSignal) {
      deadline.throwIfAborted()
      signal.throwIfAborted()
      requireThat(!closed && busy<slots)
      const job = format(input,config,!!monitor)
      if(study){
        requireThat(job.response_format.json_schema.name==='measure')
        job.max_tokens=maximum
        job.cache_prompt=study.cache
      }
      busy++
      deadline.addEventListener('abort',stop,{once:true})
      try {
        const start=performance.now()
        const reply=await call(socket,deadline,job)
        if(monitor){
          const ms=Math.round(performance.now()-start)
          const rssKiB=Number(execFileSync('/bin/ps',['-o','rss=','-p',String(child.pid)],{encoding:'utf8'}).trim())
          monitor({ms,rssKiB,input:reply.usage?.prompt_tokens??0,output:reply.usage?.completion_tokens??0,
            finish:reply.choices?.[0]?.finish_reason==='stop'?'stop':'other'})
        }
        if(study){
          const ms=Math.round(performance.now()-start)
          const choice=reply.choices?.[0]
          const fields=JSON.parse(job.messages[1].content)
          // Re-tokenize in the same isolated process. Only lengths leave this scope.
          async function count(content:unknown){
            if(typeof content!=='string')return -1
            const result=await call(socket,deadline,{content,add_special:false,parse_special:false},true)
            return result.tokens?.length??-1
          }
          const rssKiB=Number(execFileSync('/bin/ps',['-o','rss=','-p',String(child.pid)],{encoding:'utf8'}).trim())
          study.measure({input:reply.usage?.prompt_tokens??-1,output:reply.usage?.completion_tokens??-1,
            cached:reply.timings?.cache_n??reply.usage?.prompt_tokens_details?.cached_tokens??-1,
            thinking:await count(choice?.message?.reasoning_content),answer:await count(choice?.message?.content),
            finish:choice?.finish_reason==='stop'?1:choice?.finish_reason==='length'?2:0,
            truncated:Number(!!(reply.truncated||choice?.truncated)),ms,rssKiB,requestBytes:Buffer.byteLength(JSON.stringify(job)),
            system:await count(job.messages[0].content),data:await count(job.messages[1].content),
            messageTokens:await count(JSON.stringify(fields.request??fields.replies)),
            recordTokens:await count(JSON.stringify(fields.record??fields.approvedRecords)),
            historyTokens:await count(JSON.stringify(fields.history)),answerBytes:Buffer.byteLength(choice?.message?.content??'')})
        }
        const result = decode(job,reply)
        requireThat(result.input+result.output<=windowSize)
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
      } finally { busy--; deadline.removeEventListener('abort',stop) }
    }
  }
}

export async function startQwen(signal:AbortSignal, usage?:Usage, config:Reasoning=quick) {
  signal.throwIfAborted()
  try { return await launch(signal,usage,settings(config)) }
  catch {
    signal.throwIfAborted()
    requireThat(false,'Offline Qwen is unavailable. Check the verified local model and runtime on an Apple silicon Mac or continue manually.')
  }
}

// A separate explicit entry point. Existing participant APIs retain the
// validated schemas and generation limits of their own model profiles.
export type AgentUsage={input:number,output:number,ms:number,rssKiB:number,finish:string}
export async function startCollaboration(model:'gemma'|'qwen',signal:AbortSignal,monitor:(u:AgentUsage)=>void,scheduling?:1|2,studyEffort?:'high'|'edge'|'dialogue'){
  requireThat(model==='gemma'||model==='qwen')
  if(scheduling!==undefined)requireThat(process.argv.includes('--synthetic-only')&&
    (scheduling===1||scheduling===2&&process.argv.includes('--two-slots')))
  const [id,sha]=candidates.e4b
  if(studyEffort)requireThat((studyEffort==='high'||studyEffort==='edge'||studyEffort==='dialogue')&&model==='gemma'&&!scheduling&&process.argv.includes('--synthetic-only'))
  const engine=await launch(signal,undefined,studyEffort?{effort:'high',loop:false}:quick,model==='gemma'?{file:'../exp041/'+id+'.gguf',sha}:undefined,
    contextTokens,undefined,undefined,false,monitor,scheduling)
  return {close:engine.close,count:(job:Job,deadline:AbortSignal)=>engine.countData(prompt(job).data,deadline),
    async infer(job:Job,deadline:AbortSignal){
    if(studyEffort==='dialogue')requireThat(job.dialogue===true)
    if(studyEffort==='high')requireThat(job.stage==='review')
    if(studyEffort==='edge')requireThat(['outreach','choose','offer','inspect','deliver'].includes(job.stage))
    if(scheduling)requireThat(job.stage==='offer')
    return JSON.parse(await engine.choose({[job.stage]:true,...prompt(job)},deadline)) as Record<string,string>
  }}
}

export async function startLocalAssistance(name:string,signal:AbortSignal){
  requireThat(name==='gemma'||name==='qwen')
  const [id,sha]=candidates.e4b
  const engine=await launch(signal,undefined,quick,name==='gemma'?{file:'../exp041/'+id+'.gguf',sha}:undefined,
    8192,undefined,undefined,false,()=>{})
  return {assisted:engine.assisted,close:engine.close}
}

export async function localAssistance(name:string,text:string,signal:AbortSignal){
  const engine=await startLocalAssistance(name,signal)
  try{return await engine.assisted(text,signal)}finally{await engine.close()}
}
