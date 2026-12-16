// Opt-in external comparison restricted to the frozen, fictional bank.
// No free-form prompt, key, file input or endpoint from a user or model.
import { mkdtempSync,writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { prompt as plan } from '../src/reason.ts'
import { natural,naturalHash } from './frontier-natural.ts'
import { bank as limits,digest as limitHash } from './limit-bank.ts'
import { prompts as working,hash as workingHash } from './working-bank.ts'
import { decisionInstructions } from './frontier-prompt.ts'
import { tasks,hash as choiceHash,packet } from './frontier-bank.ts'

const [mode,permission]=process.argv.slice(2)
requireThat(permission==='--send-synthetic-only' && ['questions','pooled','consulted','natural','limits','working'].includes(mode))
const open=mode==='natural' || mode==='working'
const brief=mode==='working'?working:natural
const hash=mode==='working'?workingHash:open?naturalHash:mode==='limits'?limitHash:choiceHash
const questions=mode==='questions'
const masks=mode==='consulted'?(await import('./frontier-releases.ts')).releases.frontier:undefined
function planSchema(){
  return {proposal:{type:'string',description:'Concrete answer or proposed action in at most 28 words. Keep any relevant option labels.'},
    evidence:{type:'string',description:'One short supporting fact from the supplied data. Say unknown if missing.'},
    question:{type:'string',description:'One remaining uncertainty or clarification question. Say none if resolved.'}}
}
const root=mkdtempSync(join(tmpdir(),'planetary-frontier-'))
const model='gpt-6.3-astra'
const schema=join(root,'response.json')
const properties=open?planSchema():questions?{a:{type:'string'},b:{type:'string'}}:
  {choice:{type:'string',enum:['A','B','C','X']}}
writeFileSync(schema,JSON.stringify({type:'object',properties,required:Object.keys(properties),additionalProperties:false}),{mode:0o600})
const flags=['exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','-s','read-only',
  ...['hooks','apps','plugins','shell_tool','memories','multi_agent','in_app_browser'].flatMap(x=>['--disable',x]),
  '-c','web_search="disabled"','-c','project_doc_max_bytes=0','-c','model_reasoning_effort="low"',
  '-m',model,'--json','--output-schema',schema,'-']
const instruction=questions?'Synthetic decision. Use no tools, files or external information. Use only the following data. '+
  'Before deciding, ask each owner a single question about a missing fact they know in their own note. Under 14 words per question. If complete, prohibited or unavailable, use an empty string.':
  decisionInstructions
const rows=[]
console.log(root,mode,hash)
for(let i=0;i<(open?brief:mode==='limits'?limits:tasks).length;i++){
  const job=open?plan('plan',brief[i]):undefined
  const prompt=job?'Synthetic exercise. Use no tools or files. '+job.instructions+'\n'+job.data:
    instruction+'\n'+JSON.stringify(mode==='limits'?limits[i]:packet(tasks[i],questions?'':masks?masks[i]:'ab'))
  const cwd=mkdtempSync(join(root,'case-'))
  const start=performance.now()
  const run=spawnSync('codex',flags,{cwd,input:prompt,encoding:'utf8',timeout:25000,killSignal:'SIGKILL',
    env:{HOME:process.env.HOME,PATH:process.env.PATH,TMPDIR:process.env.TMPDIR}})
  const ms=Math.round(performance.now()-start)
  const events=run.stdout.trim().split('\n').filter(Boolean).map(s=>JSON.parse(s))
  const actions=events.filter(e=>e.item && !['agent_message','reasoning'].includes(e.item.type))
  requireThat(!actions.length,'Unexpected tool activity. Stop study.')
  const messages=events.filter(e=>e.type==='item.completed' && e.item.type==='agent_message')
  const usage=events.find(e=>e.type==='turn.completed')?.usage
  const ok=run.status===0 && messages.length===1 && usage && Number.isInteger(usage.output_tokens)
  const output=ok?JSON.parse(messages[0].item.text):undefined
  const failure=!ok?'incomplete':ms>25000 || usage.output_tokens>192?'budget':undefined
  const row={n:i+1,ms,bytes:Buffer.byteLength(prompt),usage,output,failure}
  rows.push(row)
  writeFileSync(join(root,'result.json'),JSON.stringify({hash,model,mode,rows}),{mode:0o600})
  console.log(i+1,ms,usage?.output_tokens,questions?output:'',failure??'')
  if(!ok && !run.error && !run.signal) {
    console.error('CLI failure',run.status,events.map(e=>e.type),events.find(e=>e.type==='error')?.message?.slice(0,200))
    break
  }
}
