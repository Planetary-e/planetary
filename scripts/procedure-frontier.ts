// Research only. The caller cannot supply a prompt, history, file or model.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { contexts, selectors, parseProcedure, order, simulate, type Procedure } from '../src/procedure.ts'
import { rehearsal } from '../src/procedure-rehearsal.ts'
import { requireThat } from '../src/policy.ts'

const blind=process.argv[3]==='--blind'
const profiles=process.argv[3]==='--matched'
requireThat(process.argv[2]==='--send-synthetic-only'&&process.argv.length===(profiles||blind?4:3))
const root=mkdtempSync(join(tmpdir(),'planetary-method-'))
const schema=join(root,'schema.json')
const pair={type:'array',items:{type:'string',enum:selectors},minItems:2,maxItems:2}
writeFileSync(schema,JSON.stringify({type:'object',properties:{when:{type:'string',enum:contexts},yes:pair,no:pair},
  required:['when','yes','no'],additionalProperties:false}),{mode:0o600})
const model='gpt-6.3-astra',effort='high'
const flags=['exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','-s','read-only',
  ...['hooks','apps','plugins','shell_tool','memories','multi_agent','in_app_browser'].flatMap(x=>['--disable',x]),
  '-c','web_search="disabled"','-c','project_doc_max_bytes=0','-c','model_reasoning_effort="'+effort+'"',
  '-m',model,'--json','--output-schema',schema,'-']
function request(input:string){
  const start=performance.now()
  const run=spawnSync('codex',flags,{cwd:mkdtempSync(join(root,'case-')),input,encoding:'utf8',
    timeout:90000,killSignal:'SIGKILL',maxBuffer:2**20,env:{HOME:process.env.HOME,PATH:process.env.PATH,TMPDIR:process.env.TMPDIR}})
  const ms=Math.round(performance.now()-start)
  const events=run.stdout.trim().split('\n').filter(Boolean).map(line=>JSON.parse(line))
  requireThat(!events.some(e=>e.item&&!['agent_message','reasoning'].includes(e.item.type)))
  const messages=events.filter(e=>e.type==='item.completed'&&e.item.type==='agent_message')
  const usage=events.find(e=>e.type==='turn.completed')?.usage
  if(run.status!==0||messages.length!==1||!usage){
    console.error('Incomplete synthetic run',run.status,run.signal,events.map(e=>e.type).slice(-4))
    process.exit(1)
  }
  requireThat(Number.isSafeInteger(usage.output_tokens)&&Number.isSafeInteger(usage.input_tokens))
  return {ms,input:usage.input_tokens,output:usage.output_tokens,content:JSON.parse(messages[0].item.text)}
}
if(blind){
  const properties={
    title:{type:'string'},outside:{type:'boolean'},urgent:{type:'boolean'},
    checks:{type:'array',items:{type:'string'},minItems:5,maxItems:5},
    rejected:{type:'integer',minimum:0,maximum:4}
  }
  writeFileSync(schema,JSON.stringify({type:'object',additionalProperties:false,required:['cases'],properties:{
    cases:{type:'array',minItems:12,maxItems:12,items:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}}
  }}))
  const result=request('Synthetic evaluation author. No tools, files, personal names, contact details or external information. Create 12 independent fictional scenarios, four about organizing local workshops, four about open source releases, four about collective purchases. Short title per case. Provide five concrete, natural English yes/no requirements stated positively, each under 85 characters. All independently checkable from private records. Choose exactly one plausible failed fact per case, mark only its zero-based index as rejected. Vary position and cause. Wording must not reveal the answer. Set outside when another participant must subsequently confirm the plan, urgent when due within 48 hours. Vary both flags. Do not prescribe an order.')
  requireThat(result.content.cases.length===12)
  writeFileSync(join(root,'blind.json'),JSON.stringify({model,effort,...result},null,2),{mode:0o600})
  console.log(root,result.ms,result.input,result.output)
  process.exit(0)
}
const brief='Fictional procedure study. No tools, files or external information. Propose a transferable two-step verification procedure. Each case lists private requirement topics. Select two in order, stopping on a no. Maximize options settled within two answers (any no or all conditions verified), then minimize questions. Only a yes allows step two. Apply yes pair if condition true, no pair otherwise. Outside means later contributor confirmation needed, long means at least five checks. Each selector takes first remaining matching topic, default first, or first/last/lower middle remaining position. Expect new domains and shuffled lists. Avoid overfitting. Output a single procedure.'
const fit=rehearsal().slice(0,8)
const rows:{mode:string,ms:number,input:number,output:number,plan:Procedure}[]=[]
const cases=profiles?(await import('./procedure-study.ts')).bank().slice(0,3):[]
for(const [i,mode] of (profiles?['owner0','owner1','owner2']:['untrained','trained','reflected']).entries()){
  let input=brief
  if(mode!=='untrained')input+='\nTeaching cases '+JSON.stringify(profiles?cases[i].fit:fit)
  if(mode==='reflected'){
    const plan=rows[1].plan
    input+='\nPrior proposal and diagnostics. Improve or retain for transfer. '+JSON.stringify({
      plan,results:fit.map(x=>({chosen:order(plan,x),...simulate(plan,x)}))})
  }
  const response=request(input)
  const {ms}=response
  const plan=parseProcedure(response.content)
  rows.push({mode,ms,input:response.input,output:response.output,plan})
  console.log(JSON.stringify(rows.at(-1)))
  writeFileSync(join(root,'methods.json'),JSON.stringify({model,effort,rows},null,2),{mode:0o600})
}
console.log(root)
