import { execFile,spawn,spawnSync } from 'node:child_process'
import { mkdtempSync,writeFileSync,rmSync } from 'node:fs'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createInterface } from 'node:readline'
import { setTimeout as wait } from 'node:timers/promises'
import { formatCollaboration,formatJob,type Usage } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'
import { run } from './alpha-five-writer.ts'
import { inputs } from './alpha-five-models.ts'

// Research only. No application inputs, endpoints, credentials or automatic fallback.
const model='gpt-6.3-astra',effort='high'
const env={HOME:process.env.HOME,PATH:process.env.PATH,TMPDIR:process.env.TMPDIR}
export function withinAllowance(result:unknown){
  if(!result||typeof result!=='object'||!('ordinaryUsageAllowed' in result)||result.ordinaryUsageAllowed!==true||
    !('rateLimitsByLimitId' in result))return false
  const buckets=result.rateLimitsByLimitId
  if(!buckets||typeof buckets!=='object'||!('codex' in buckets))return false
  const l=buckets.codex
  const below=(w:unknown)=>!!w&&typeof w==='object'&&'usedPercent' in w&&
    typeof w.usedPercent==='number'&&w.usedPercent>=0&&w.usedPercent<100
  return !!l&&typeof l==='object'&&'primary' in l&&below(l.primary)&&
    'secondary' in l&&(l.secondary===null||below(l.secondary))&&
    'rateLimitReachedType' in l&&l.rateLimitReachedType===null&&
    'spendControlReached' in l&&(l.spendControlReached===false||l.spendControlReached===null)
}
async function check(cwd:string){
  const srv=spawn('codex',['app-server','--listen','stdio://'],{
    cwd,env,stdio:['pipe','pipe','ignore'],timeout:20000})
  const send=(id:number|undefined,method:string,params?:unknown)=>
    srv.stdin.write(JSON.stringify({id,method,params})+'\n')
  try{
    send(1,'initialize',{clientInfo:{name:'planetary_research',title:'Planetary research',version:'1'}})
    for await(const line of createInterface({input:srv.stdout})){
      const {id,result}=JSON.parse(line)
      if(id===1){
        send(undefined,'initialized')
        send(2,'account/rateLimits/read',{supportsLunaReserve:false,excludeResetCreditDetails:true})
      }
      if(id===2){
        requireThat(withinAllowance(result),'Included usage unavailable')
        return
      }
    }
    throw Error('Cannot verify included usage')
  }finally{srv.kill()}
}

async function included(cwd:string){
  for(let n=0;;n++){
    try{return await check(cwd)}
    catch(e){
      if(n===2)throw e
      await wait(15000)
    }
  }
}

async function isolated(root:string,job:{messages:{content:string}[],response_format:{json_schema:{schema:object}}},signal:AbortSignal,
  profile:{model:string,effort:string}={model,effort}){
  const {schema}=job.response_format.json_schema
  const cwd=mkdtempSync(join(root,'case-')),path=join(cwd,'schema.json')
  writeFileSync(path,JSON.stringify(schema),{mode:0o600})
  const flags=['exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','-s','read-only',
    ...['hooks','apps','plugins','shell_tool','memories','multi_agent','in_app_browser'].flatMap(x=>['--disable',x]),
    '-c','web_search="disabled"','-c','project_doc_max_bytes=0','-c','model_reasoning_effort="'+profile.effort+'"',
    '-m',profile.model,'--json','--output-schema',path,'-']
  const pending=promisify(execFile)('codex',flags,{cwd,env,encoding:'utf8',timeout:120000,
    killSignal:'SIGKILL',maxBuffer:2**20,signal})
  pending.child.stdin!.end(job.messages.map(x=>x.content).join('\n\n'))
  const res=await pending.catch(()=>{throw Error('Isolated request failed')})
  const events=res.stdout.trim().split('\n').filter(Boolean).map(s=>JSON.parse(s))
  const rows=events.filter(e=>e.type==='item.completed'&&e.item.type==='agent_message')
  const u=events.find(e=>e.type==='turn.completed')?.usage
  if(process.argv[2]?.startsWith('eleven-levels')||process.argv[2]==='ten-numbers'||['eleven-fresh','eleven-updates','eleven-handoffs','eleven-training','eleven-strategy','eleven-practice','eleven-scrutiny','eleven-target','eleven-faults'].includes(process.argv[2]))console.error(JSON.stringify({messages:rows.length,
    other:events.filter(e=>e.item&&!['agent_message','reasoning'].includes(e.item.type)).length,
    input:u?.input_tokens,output:u?.output_tokens,complete:!!u}))
  requireThat(rows.length===1&&u&&
    events.every(e=>!e.item||['agent_message','reasoning'].includes(e.item.type))&&
    [u.input_tokens,u.output_tokens].every(x=>Number.isSafeInteger(x)&&x>0),'Incomplete isolated run')
  return {raw:rows[0].item.text,input:u.input_tokens,output:u.output_tokens}
}

async function verification(set:'verify'|'qualify'|'preflight'|'limits'){
  const runBank=set==='limits'?(await import('./alpha-five-limits.ts')).runLimits:
    set==='preflight'?(await import('./alpha-five-preflight.ts')).runPreflight:set==='verify'?(await import('./alpha-five-verification.ts')).verifyBank:
    (await import('./alpha-five-qualification.ts')).qualifyBank
  const limit=set==='limits'||set==='preflight'?96:set==='verify'?32:20
  const root=mkdtempSync(join(tmpdir(),'planetary-astra-'))
  let attempts=0
  try{
    const auth=spawnSync('codex',['login','status'],{env,cwd:root,encoding:'utf8'})
    requireThat(auth.status===0&&/^Logged in using ChatGPT\s*$/m.test(auth.stdout+'\n'+auth.stderr))
    await runBank(async input=>{
      const job=formatJob(input)
      const allowed=set==='limits'?['jointSupport','separateSupport']:
        set==='preflight'?['timelineRead','attribution','artifact','applicability']:['timelineRead']
      requireThat(allowed.includes(job.response_format.json_schema.name)&&++attempts<=limit)
      await included(root)
      const began=performance.now()
      const result=await isolated(root,job,AbortSignal.timeout(120000))
      return {...result,ms:Math.round(performance.now()-began)}
    })
  }finally{rmSync(root,{recursive:true,force:true})}
}

async function trial(set:'transfer'|'replay',lane:number,lanes:number,resume:boolean){
  const {histories,rubric}=inputs(set)
  const root=mkdtempSync(join(tmpdir(),'planetary-astra-'))
  let attempts=0
  const ceiling=resume?(set==='transfer'?17:28):(set==='transfer'?30:36)
  try{
    const auth=spawnSync('codex',['login','status'],{env,cwd:root,encoding:'utf8'})
    requireThat(auth.status===0&&/^Logged in using ChatGPT\s*$/m.test(auth.stdout+'\n'+auth.stderr))
    for(const [index,c] of histories.entries()){
      if(index%lanes!==lane||resume&&set==='transfer'&&index<2)continue
      const readerOnly=resume&&(set==='transfer'?index===2:index<4)
      console.error('Starting',set,index,readerOnly?'read':'both')
      const result=await run({histories:[c],rubric,readerOnly,conditions:['corrected'],before:()=>included(root),
        start:async(signal,usage?:Usage)=>{
          requireThat(usage)
          let closed=false
          return {
            get closed(){return closed},
            async close(){closed=true},
            async choose(input:unknown){
              closed=true
              const job=formatJob(input),{name}=job.response_format.json_schema
              requireThat((name==='attribution'||name==='timelineRead')&&++attempts<=ceiling)
              const {raw,input:prompt,output}=await isolated(root,job,signal)
              usage.completed++
              usage.promptTokens+=prompt
              usage.completionTokens+=output
              usage.maxCompletion=Math.max(usage.maxCompletion,output)
              closed=false
              return raw
            }
          }
        }})
      console.log(JSON.stringify({set,model,effort,index,...result}))
    }
  }finally{rmSync(root,{recursive:true,force:true})}
}
if(import.meta.main){
  const [set,permission,mode]=process.argv.slice(2)
  const studies={
    'nine-hard':{limit:156,load:async()=>(await import('./nine-evolver.ts')).replicateHard},
    'nine-semantic':{limit:158,load:async()=>(await import('./nine-evolver.ts')).semantic},
    'nine-evolver':{limit:105,load:async()=>(await import('./nine-evolver.ts')).evolution},
    'nine-bargain-supplement':{limit:13,load:async()=>(await import('./nine-bargain.ts')).supplemental},
    'nine-bargain-remaining':{limit:78,load:async()=>(await import('./nine-bargain.ts')).remaining},
    'nine-bargain':{limit:142,load:async()=>(await import('./nine-bargain.ts')).bargain},
    nine:{limit:180,load:async()=>(await import('./nine-chatgpt.ts')).network},
    'nine-reader':{limit:8,load:async()=>(await import('./nine-reader.ts')).readers},
    'nine-replication':{limit:90,load:async()=>(await import('./nine-replication.ts')).replicate},
    'nine-routing':{limit:21,load:async()=>(await import('./nine-routing.ts')).routing},
    'nine-stop':{limit:12,load:async()=>(await import('./nine-routing.ts')).stopping},
    'nine-initial':{limit:4,load:async()=>(await import('./nine-replication.ts')).initialReaders}
  }
  const ordinary=set==='ten-ordinary'||set==='ten-ordinary-b'
  const language=ordinary||set==='ten-parity'||set==='ten-language'||set==='ten-replication'
  const selective=set==='eleven-faults'||set==='eleven-target'||set==='eleven-practice'||set==='eleven-scrutiny'
  const matrix=['eleven-levels-practice','eleven-levels-design','eleven-levels'].includes(set)
  const emergence=set==='twelve-emergence'
  const strategy=set==='twelve-integrated'||set==='twelve-conversation'||emergence||matrix||selective||set==='eleven-training'||set==='eleven-strategy'||set==='twelve-direct'||set==='twelve-applications'||set==='twelve-discovery'
  if((language||strategy||set==='eleven-handoffs'||set==='eleven-updates'||set==='eleven-fresh'||set==='eleven-prose'||set==='eleven-personal'||set==='eleven-controls'||set==='eleven-guest'||set==='eleven-next'||set==='eleven-compare'||set==='eleven-discovery'||set==='ten-software'||set==='ten-python'||set==='ten-discover'||set==='ten-numbers'||set==='ten-design'||Object.hasOwn(studies,set))&&process.argv.length===4&&['--check-allowance','--send-synthetic-only'].includes(permission)){
    const root=mkdtempSync(join(tmpdir(),'planetary-astra-'))
    try{
      const auth=spawnSync('codex',['login','status'],{env,cwd:root,encoding:'utf8'})
      requireThat(auth.status===0&&/^Logged in using ChatGPT\s*$/m.test(auth.stdout+'\n'+auth.stderr))
      if(permission==='--check-allowance'){
        await check(root)
        console.log('ChatGPT allowance check passed. No inference.')
      }else if(set==='twelve-integrated'){
        const {integrated}=await import('./twelve-integrated.ts')
        let attempts=0
        await integrated(async job=>{
          requireThat(++attempts<=10,'Study ceiling reached')
          await check(root)
          job.messages[0].content='One final JSON result only. No commentary or tools. '+job.messages[0].content
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)))
      }else if(set==='twelve-conversation'){
        const {compare,ceiling}=await import('./twelve-conversation.ts')
        let attempts=0
        await compare(async job=>{
          requireThat(++attempts<=ceiling,'Study ceiling reached')
          await check(root)
          job.messages[0].content='One final JSON result only. No commentary or tools. '+job.messages[0].content
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)))
      }else if(emergence||set==='twelve-discovery'){
        const {discoverApps}=await import('./twelve-discovery.ts')
        let attempts=0
        await discoverApps(async job=>{
          requireThat(++attempts<=(emergence?72:54),'Study ceiling reached')
          await check(root)
          job.messages[0].content='One final JSON result only. No commentary or tools. '+job.messages[0].content
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)),emergence)
      }else if(set==='twelve-direct'||set==='twelve-applications'){
        const apps=set==='twelve-applications'
        const directly=apps?(await import('./twelve-applications.ts')).applications:(await import('./twelve-direct.ts')).directly
        let attempts=0
        await directly(async job=>{
          requireThat(++attempts<=(apps?10:30))
          await check(root)
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)))
      }else if(matrix){
        const {study}=await import('./eleven-levels.ts')
        const ceiling=set==='eleven-levels-practice'?18:set==='eleven-levels-design'?1:360
        let attempted=0,stopped=false
        await study(set,(profile)=>async job=>{
          requireThat(!stopped,'Study stopped')
          try{
            requireThat(++attempted<=ceiling,'Study ceiling reached')
            await check(root)
            requireThat(!stopped,'Study stopped')
            job.messages[0].content='One final JSON result only. No commentary or tools. '+job.messages[0].content
            return await isolated(root,job,AbortSignal.timeout(120000),profile)
          }catch(error){stopped=true;throw error}
        },row=>console.log(JSON.stringify(row)))
      }else if(strategy){
        const {practice,compare}=selective?await import('./eleven-scrutiny.ts'):await import('./eleven-strategy.ts')
        const training=set==='eleven-training'||set==='eleven-practice'
        const run=set==='eleven-faults'?(await import('./eleven-scrutiny.ts')).faults:set==='eleven-target'?(await import('./eleven-scrutiny.ts')).target:training?practice:compare
        const ceiling=set==='eleven-faults'?32:set==='eleven-target'?140:selective?(training?10:100):(training?8:160)
        let attempts=0
        await run(async job=>{
          requireThat(++attempts<=ceiling,'Study ceiling reached')
          await check(root)
          job.messages[0].content='One final JSON result only. No commentary or tools. '+job.messages[0].content
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)),{model,effort})
      }else if(set==='eleven-handoffs'||set==='eleven-updates'||set==='eleven-controls'||set==='eleven-personal'||set==='eleven-prose'||set==='eleven-fresh'){
        const trial=set==='eleven-handoffs'?(await import('./eleven-routing.ts')).routing:set==='eleven-updates'?(await import('./eleven-updates.ts')).updates:set==='eleven-fresh'?(await import('./eleven-personal.ts')).freshProse:set==='eleven-prose'?(await import('./eleven-personal.ts')).prose:set==='eleven-controls'?(await import('./eleven-preserve.ts')).controls:(await import('./eleven-personal.ts')).personal
        let attempts=0
        await trial(async job=>{
          if(set==='eleven-handoffs')requireThat(++attempts<=150,'Study ceiling reached')
          await check(root)
          if(set==='eleven-handoffs'||set==='eleven-updates'||set==='eleven-fresh')job.messages[0].content='One final JSON result only. No commentary or tools. '+job.messages[0].content
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)))
      }else if(set==='eleven-compare'||set==='eleven-next'){
        const {compare,repeat}=await import('./eleven-compare.ts')
        const trial=set==='eleven-next'?repeat:compare
        let attempts=0
        await trial(async job=>{
          requireThat(++attempts<=(set==='eleven-next'?12:39))
          await check(root)
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)))
      }else if(set==='eleven-discovery'||set==='eleven-guest'){
        const {pilot,guestTrial}=await import('./eleven-discovery.ts')
        const trial=set==='eleven-guest'?guestTrial:pilot
        let attempts=0
        await trial(async job=>{
          requireThat(++attempts<=(set==='eleven-guest'?5:48))
          await check(root)
          return isolated(root,job,AbortSignal.timeout(120000))
        },row=>console.log(JSON.stringify(row)))
      }else if(set==='ten-software'||set==='ten-python'||set==='ten-discover'){
        const {software}=await import('./ten-software.ts')
        let attempts=0
        await software(async job=>{
          requireThat(++attempts<=(set==='ten-discover'?16:25))
          await check(root)
          return isolated(root,job,AbortSignal.timeout(120000))
        },set==='ten-python',set==='ten-discover')
      }else if(set==='ten-numbers'){
        const {numbers}=await import('./ten-numbers.ts')
        let attempts=0
        await numbers(async job=>{
          requireThat(++attempts<=13)
          await check(root)
          return isolated(root,job,AbortSignal.timeout(120000))
        })
      }else if(set==='ten-design'){
        const {design}=await import('./ten-design.ts')
        const {compileReader}=await import('../src/eight/quality.ts')
        const start=performance.now()
        await check(root)
        const {raw,input,output}=await isolated(root,design,AbortSignal.timeout(120000))
        console.log(JSON.stringify({input,output,ms:Math.round(performance.now()-start),program:compileReader(JSON.parse(raw))}))
      }else if(language){
        const study=set==='ten-parity'?(await import('./ten-parity.ts')).parity:
          ordinary?(await import('./ten-ordinary.ts')).ordinary:(await import('./ten-semantic.ts')).study
        let attempts=0
        await study(async job=>{
          requireThat(++attempts<=(set==='ten-parity'?40:ordinary?44:set==='ten-replication'?24:48))
          await check(root)
          return isolated(root,job,AbortSignal.timeout(120000))
        },set==='ten-replication'||set==='ten-ordinary-b')
      }else{
        const study=studies[set as keyof typeof studies]
        const runStudy=await study.load()
        let attempts=0
        await runStudy(async(job,signal)=>{
          requireThat(++attempts<=study.limit)
          const formatted=formatCollaboration(job)
          await check(root)
          signal.throwIfAborted()
          return isolated(root,formatted,signal)
        })
      }
    }finally{rmSync(root,{recursive:true,force:true})}
  }else if((set==='scale'||set==='scale-remaining')&&permission==='--send-synthetic-only'&&mode&&process.argv.length===5){
    const {externalStudy}=await import('./seven-scale.ts')
    const root=mkdtempSync(join(tmpdir(),'planetary-astra-'))
    let attempts=0
    try{
      const auth=spawnSync('codex',['login','status'],{env,cwd:root,encoding:'utf8'})
      requireThat(auth.status===0&&/^Logged in using ChatGPT\s*$/m.test(auth.stdout+'\n'+auth.stderr))
      await externalStudy(mode,async (job,profile,signal)=>{
        requireThat(++attempts<=144&&['timelineRead','attribution','artifact','applicability','deliver'].includes(job.response_format.json_schema.name))
        await included(root)
        signal.throwIfAborted()
        return isolated(root,job,signal,profile)
      },set==='scale-remaining')
    }finally{rmSync(root,{recursive:true,force:true})}
  }else if((set==='seven'||set==='routed'||set==='routed-solo')&&permission==='--send-synthetic-only'&&mode&&process.argv.length===5){
    const {paired}=await import('./seven-paired.ts')
    const root=mkdtempSync(join(tmpdir(),'planetary-astra-'))
    let attempts=0
    try{
      const auth=spawnSync('codex',['login','status'],{env,cwd:root,encoding:'utf8'})
      requireThat(auth.status===0&&/^Logged in using ChatGPT\s*$/m.test(auth.stdout+'\n'+auth.stderr))
      if(set==='routed'||set==='routed-solo'){
        const solo=set==='routed-solo'
        const {routed,limit}=await import('./seven-routed.ts')
        await routed(mode,async(job,profile,signal)=>{
          requireThat(++attempts<=(solo?8:limit))
          const formatted=formatCollaboration(job)
          await included(root)
          signal.throwIfAborted()
          return isolated(root,formatted,signal,profile)
        },solo)
      }else await paired(mode,async(job,signal)=>{
        requireThat(++attempts<=78&&['outreach','choose','offer','inspect','deliver'].includes(job.stage))
        const formatted=formatCollaboration(job)
        await included(root)
        signal.throwIfAborted()
        return isolated(root,formatted,signal)
      })
    }finally{rmSync(root,{recursive:true,force:true})}
  }else if((set==='verify'||set==='qualify'||set==='preflight'||set==='limits')&&permission==='--send-synthetic-only'&&process.argv.length===4)await verification(set)
  else{
    requireThat((set==='transfer'||set==='replay')&&permission==='--send-synthetic-only'&&(process.argv.length===4||mode==='--exp120-recovery'&&process.argv.length===5))
    const lanes=set==='replay'?2:1
    await Promise.all(Array.from({length:lanes},(_,lane)=>trial(set,lane,lanes,mode==='--exp120-recovery')))
  }
}
