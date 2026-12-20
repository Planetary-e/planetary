// Research only. The caller cannot supply a prompt, history, file or model.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { contract, actions, action, cases } from '../../src/evolver.ts'
import { requireThat } from '../../src/policy.ts'
import { retired, type Round } from './trial.ts'
import { checkDesign } from './design.ts'
import { designer,targets } from '../../src/evolution-policy.ts'
import { experience } from './experience.ts'
import start from '../../benchmarks/evolver-start-v1.json' with {type:'json'}

export function generatePair(prior?:Round){
  requireThat(process.argv[2]==='--send-synthetic-cycle'&&process.argv.length===3)
  const proposal=generate('propose',prior)
  checkDesign(proposal.content)
  const bank=generate('blind',prior)
  cases(bank.content.cases,32)
  return {proposal,bank}
}
function generate(mode:'propose'|'blind',prior?:Round){
  const object=(properties:Record<string,unknown>)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
  const str={type:'string'}
  const array=(items:unknown,n:number)=>({type:'array',items,minItems:n,maxItems:n})
  const probe=object({list:str,change:str,expected:{type:'string',enum:actions}})
  const format=mode==='blind'?object({cases:array(probe,32)}):object({
    diagnosis:str,hypothesis:str,methods:array(object({name:str,procedure:str,prediction:str}),2),
    tool:object({name:str,inputs:str,outputs:str,restrictions:str,test:str}),probes:array(probe,4)
  })
  return isolated(instruction(mode,prior),format)
}

// The research CLI accepts only registered synthetic modes. No application
// handler imports this helper. Each call uses a fresh empty working directory.
export async function runFrontierCross(){
  requireThat(process.argv.length===4&&process.argv[2]==='--send-synthetic-cross')
  const {parse,runStage}=await import('./cross.ts')
  const {formatJob}=await import('../../src/qwen.ts')
  await runStage(process.argv[3],async task=>{
    const job=formatJob(task,{effort:'high',loop:false})
    const {content,...cost}=isolated(job.messages.map(x=>x.content).join('\n'),job.response_format.json_schema.schema)
    return {...cost,value:parse(task,content)}
  })
}

export async function targetStudy(){
  requireThat(process.argv.length===4&&process.argv[2]==='--send-synthetic-targets')
  const {research}=await import('./target-research.ts')
  const stage=process.argv[3]
  const role=stage==='design'?designer:targets.planning
  return research(stage,(input,schema)=>isolated(input,schema,role))
}

export async function toolsmith(){
  requireThat(process.argv[2]==='--send-synthetic-tools'&&process.argv.length===3)
  const {specification}=await import('../tools/opportunity.ts')
  const {prompt,format}=specification()
  return isolated(prompt,format,designer)
}

export async function discoverTools(){
  requireThat(process.argv.length===3&&['--send-synthetic-discovery','--send-synthetic-transfer','--send-synthetic-confirmation'].includes(process.argv[2]))
  const {discoveryJob}=await import('../tools/discovery.ts')
  const {prompt,format}=discoveryJob(process.argv[2]==='--send-synthetic-transfer',process.argv[2]==='--send-synthetic-confirmation')
  return isolated(prompt,format,designer)
}

export async function routingExperiment(){
  const mode=process.argv[2]
  requireThat(process.argv.length===3&&['--design-synthetic-routing','--blind-synthetic-routing'].includes(mode))
  const {designJob,blindJob}=await import('../tools/routing-design.ts')
  const {prompt,format}=mode==='--design-synthetic-routing'?designJob():blindJob()
  return isolated(prompt,format,designer)
}

export async function dialogueExperiment(){
  const mode=process.argv[2]
  requireThat(process.argv.length===3&&['--design-synthetic-dialogue','--blind-synthetic-dialogue'].includes(mode))
  const {procedureJob,dialogueJob}=await import('../tools/dialogue-design.ts')
  const job=mode==='--design-synthetic-dialogue'?procedureJob():dialogueJob()
  return {job,...isolated(job.prompt,job.format,designer)}
}

export async function reviseDialogue(){
  const mode=process.argv[2]
  requireThat(process.argv.length===3&&['--revise-synthetic-dialogue','--confirm-synthetic-dialogue'].includes(mode))
  const {revisionJob,confirmationJob}=await import('../tools/dialogue-revision.ts')
  const job=mode==='--revise-synthetic-dialogue'?revisionJob():confirmationJob()
  return {job,...isolated(job.prompt,job.format,designer)}
}

export async function assignmentStudy(){
  requireThat(process.argv.length===3&&process.argv[2]==='--send-synthetic-assignments')
  const {choices,collect}=await import('../tools/tasks.ts')
  const {formatJob}=await import('../../src/qwen.ts')
  await collect(async(task,tools)=>{
    const job=formatJob(task,{effort:'high',loop:false})
    const {input,output,ms,content}=isolated(job.messages.map(m=>m.content).join('\n'),job.response_format.json_schema.schema,targets.planning)
    return {input,output,ms,answers:choices(content,tools)}
  })
}

function isolated(prompt:string,format:object,role?:typeof designer|typeof targets.planning){
  requireThat(['--revise-synthetic-dialogue','--confirm-synthetic-dialogue','--design-synthetic-dialogue','--blind-synthetic-dialogue','--send-synthetic-cycle','--send-synthetic-cross','--send-synthetic-targets','--send-synthetic-tools','--send-synthetic-assignments','--design-synthetic-routing','--blind-synthetic-routing','--send-synthetic-discovery','--send-synthetic-transfer','--send-synthetic-confirmation'].includes(process.argv[2]))
  // Keep the earlier controls pinned. A future target profile needs its own
  // authorized adapter. Never fall back to a different model or level.
  const {model,effort}=role??{model:'gpt-6.3-astra',effort:'high'}
  requireThat(model==='gpt-6.3-astra'&&effort==='high')
  const root=mkdtempSync(join(tmpdir(),'planetary-evolver-'))
  const schema=join(root,'schema.json')
  writeFileSync(schema,JSON.stringify(format),{mode:0o600})
  const flags=['exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','-s','read-only',
    ...['hooks','apps','plugins','shell_tool','memories','multi_agent','in_app_browser'].flatMap(x=>['--disable',x]),
    '-c','web_search="disabled"','-c','project_doc_max_bytes=0','-c','model_reasoning_effort="'+effort+'"',
    '-m',model,'--json','--output-schema',schema,'-']
  function request(input:string){
    const start=performance.now()
    const run=spawnSync('codex',flags,{cwd:mkdtempSync(join(root,'case-')),input,encoding:'utf8',
      timeout:180000,killSignal:'SIGKILL',maxBuffer:2**20,env:{HOME:process.env.HOME,PATH:process.env.PATH,TMPDIR:process.env.TMPDIR}})
    const ms=Math.round(performance.now()-start)
    const decode=(line:string)=>{
      try{return JSON.parse(line)}catch{throw new Error('Unreadable synthetic response')}
    }
    const events=(run.stdout??'').trim().split('\n').filter(Boolean).map(decode)
    requireThat(!events.some(e=>e.item&&!['agent_message','reasoning'].includes(e.item.type)))
    const messages=events.filter(e=>e.type==='item.completed'&&e.item.type==='agent_message')
    const usage=events.find(e=>e.type==='turn.completed')?.usage
    if(run.status!==0||messages.length!==1||!usage){
      throw new Error('Incomplete synthetic run. No retry or model fallback.')
    }
    requireThat(Number.isSafeInteger(usage.output_tokens)&&Number.isSafeInteger(usage.input_tokens))
    return {model,effort,ms,input:usage.input_tokens,output:usage.output_tokens,content:decode(messages[0].item.text)}
  }

  try{return request(prompt)}
  finally{rmSync(root,{recursive:true,force:true})}
}

export function instruction(mode:'propose'|'blind',prior?:Round){
  const revision=!!prior
  const prompt=mode==='blind'?
    'Independently design 32 diverse unseen fictional test cases, eight per label in mixed order. Use domains outside concerts, libraries, software, purchasing, workshops and venues. Include subtle changes, distractors, conflicting reports and indirect language. Avoid duplicates. Make the correct recommendation unambiguous according to the contract.':
    'You are Evolver, a procedure inventor. Diagnose recurring errors by a fixed small local model. The current method is the contract alone. The owner can copy a prior checklist once and append one condition or manually rebuild it. Available operations are exact wording intersection, manual checks and a single offline four-way classification. No actions or extra calls allowed. Diagnose from measured examples and independently invent two distinct, general, short instruction procedures to append to the contract for this same model. Each procedure must be one line under 115 words. No code, examples, memorization, altered labels, access to other data or tools. Give a testable prediction for each. Specify one missing tool with restrictions and test, as design only. Invent four difficult new diagnostic probes. Report concise findings only. Observations: '+JSON.stringify(experience.map((x,i)=>({...x,observed:action(start.results[0].choices[i])})))
  const extra=!revision?'':mode==='blind'?
    ' For this separate test, use short conversational exchanges about community services, art, home renovation, travel, sport, education, volunteer coordination or care of animals. No artificial keywords for labels.':
    ' This is the final revision. An earlier proposal was rejected. Use the retired experiment failures below to develop materially different methods. Optimize for generalization on unknown domains. '+retired(prior)
  return contract+' '+prompt+extra+' Use invented content only. Keep all fields single-line and concise. Keep lists under 160 characters and changes under 240.'
}
