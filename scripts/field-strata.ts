// Fixed synthetic inputs only. The optional CLI harness never uses the
// participant runtime or edits the installed Strata profile.
import { mkdtempSync,readFileSync,writeFileSync,existsSync,unlinkSync } from 'node:fs'
import { tmpdir,homedir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { cases,hash,order,pooled } from './working-bank.ts'
import { prompt,parseAdvice } from '../src/reason.ts'
import { formatJob } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'
import { meter,pressure } from './field-meter.ts'

requireThat(process.argv.length===2 && !pressure())
const name='inkling-2-mini-sq-10'
const base=join(homedir(),'.local/share/strata')
const local=JSON.parse(readFileSync(join(base,'install','strata-'+name+'.json'),'utf8'))
const weights=join(base,'Strata-data/models/inkling-2-mini/Inkling-2-Mini-SQ-10.strata')
requireThat(local.exe==='component:strata-inkling' && local.model_name===name && local.backend==='metal' &&
  local.args[0]==='--native' && local.args[1]===weights)
const root=mkdtempSync(join(tmpdir(),'planetary-inkling-'))
const profile=join(root,'config.json'),ready=join(root,'ready.json')
const host='127.0.0.1'
const listener=createServer().listen(0,host)
await once(listener,'listening')
const address=listener.address()
requireThat(address && typeof address==='object')
const {port}=address
listener.close()
const key=randomBytes(32).toString('hex')
const args=['--native',weights,'--max-context','4096']
const settings={exe:local.exe,args,args_written:args,model_name:name,arch:local.arch,backend:'metal',
  cwd:local.cwd,tokenizer:local.tokenizer,lib_dirs:local.lib_dirs,log:join(root,'engine.log'),
  drafting:'off',parallel:1,port,api_key:key}
writeFileSync(profile,JSON.stringify(settings),{mode:0o600})
console.log(root)
const child=spawn('strata',['serve','--profile',profile,'--host',host,'--port',String(port),
  '--parallel','1','--offline','--ready-file',ready],{detached:true,stdio:'ignore'})
const exit=once(child,'exit')
const stop=()=>{if(child.pid && child.exitCode===null && child.signalCode===null)process.kill(-child.pid,'SIGTERM')}
process.once('exit',stop)
const rows:{n:number,ms:number,input:number,output:number,proposal?:string}[]=[]
let finish:ReturnType<typeof meter>|undefined
function save(stats?:ReturnType<ReturnType<typeof meter>>){
  writeFileSync(join(root,'result.json'),JSON.stringify({name:'inkling',mode:'medium',hash,rows,stats}),{mode:0o600})
}
try{
  for(let j=0;j<90 && !existsSync(ready);j++){
    requireThat(child.exitCode===null && !pressure())
    await delay(1000)
  }
  requireThat(existsSync(ready))
  const endpoint='http://'+host+':'+port+'/v1/chat/completions'
  finish=meter(child.pid)
  for(const i of order){
    if(pressure()){console.log('Pressure stop');break}
    const {messages}=formatJob(prompt('plan',pooled(i)))
    const start=performance.now()
    const response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},
      body:JSON.stringify({model:name,messages,temperature:0,max_tokens:448,reasoning_budget_tokens:256,stream:false})})
    requireThat(response.ok,'Unexpected local status '+response.status)
    const {choices,usage}=await response.json()
    const ms=Math.round(performance.now()-start)
    let proposal
    try{
      requireThat(choices.length===1 && choices[0].finish_reason==='stop' && !choices[0].message.tool_calls &&
        usage.completion_tokens<=448 && usage.prompt_tokens+usage.completion_tokens<=4096)
      proposal=parseAdvice(choices[0].message.content).proposal
    }catch{console.log('Failed',i+1)}
    rows.push({n:i+1,ms,input:usage.prompt_tokens,output:usage.completion_tokens,proposal})
    save()
    console.log(rows.length,cases.length,i+1,ms)
  }
}finally{
  const stats=finish?.()
  stop()
  const hard=setTimeout(()=>{if(child.pid && child.exitCode===null && child.signalCode===null)process.kill(-child.pid,'SIGKILL')},15000)
  await exit
  clearTimeout(hard)
  process.removeListener('exit',stop)
  unlinkSync(profile)
  save(stats)
  console.log(stats)
}
