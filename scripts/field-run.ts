import { mkdtempSync,readFileSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { reason } from '../src/reason.ts'
import { startQwen,startStudyCandidate } from '../src/qwen.ts'
import { hash,order,pooled } from './working-bank.ts'
import { setTimeout as delay } from 'node:timers/promises'
import { meter,pressure,pressureLevel } from './field-meter.ts'
const [name,mode,flag,checkpoint]=process.argv.slice(2)
const probe=flag==='--probe'
requireThat((mode==='quick' || mode==='high') && ((!flag && process.argv.length===4) ||
  (probe && process.argv.length===5) || (flag==='--resume' && process.argv.length===6)))
const root=mkdtempSync(join(tmpdir(),'planetary-field-'))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
type Stats=ReturnType<ReturnType<typeof meter>>
const rows:{n:number,proposal?:string,ms:number,input:number,output:number}[]=[]
let previous:Stats|undefined
if(flag==='--resume'){
  requireThat(/^planetary-field-[A-Za-z0-9]{6}$/.test(checkpoint))
  const saved=JSON.parse(readFileSync(join(tmpdir(),checkpoint,'result.json'),'utf8'))
  requireThat(saved.hash===hash && saved.mode===mode && saved.name===name && saved.stats &&
    saved.rows.length>0 && saved.rows.length<order.length)
  for(const row of saved.rows){
    requireThat(row.n===order[rows.length]+1)
    rows.push(row)
    usage.promptTokens+=row.input
    usage.completionTokens+=row.output
    usage.maxCompletion=Math.max(usage.maxCompletion,row.output)
    if(row.output)usage.completed++
  }
  previous=saved.stats
  console.log('Keeping first attempts',rows.length)
}
const high=mode==='high'
console.log(root,name,mode)
requireThat(!pressure())
const deadline=AbortSignal.timeout(3600000)
const worker=name==='4b'?await startQwen(deadline,usage,{effort:high?'high':'off',loop:false}):
  await startStudyCandidate(name,deadline,usage,mode)
// Memory-mapped weights can cause a transient warning at startup. Never
// issue a request under pressure. Critical pressure still stops immediately.
async function waitForNormal(){
  let waited=0
  while(pressureLevel()==='2' && waited<30){
    await delay(1000)
    waited++
  }
  if(waited)console.log('Idle seconds before inference',waited)
  requireThat(!pressure(),'Pressure stop before inference')
}
try{await waitForNormal()}catch(error){await worker.close();throw error}
if(probe){
  try{
    await reason(worker,'plan',{objective:'Plan a short walk before sunset.',
      knowledge:['Only the footpath is open.','The loop takes twenty minutes. Sunset is in an hour.']},
      AbortSignal.timeout(high?210000:25000))
    requireThat(usage.completed===1)
    console.log('Unscored validation passed',usage)
  }finally{await worker.close()}
  process.exit(0)
}
const finish=meter()
function save(stats?:Stats){
  if(previous && stats)stats={ms:previous.ms+stats.ms,samples:previous.samples+stats.samples,
    peakKiB:Math.max(previous.peakKiB,stats.peakKiB),
    grossWh:previous.grossWh && stats.grossWh?Number((previous.grossWh+stats.grossWh).toFixed(4)):null}
  writeFileSync(join(root,'result.json'),JSON.stringify({name,mode,hash,rows,usage,stats}),{mode:0o600})
}
try{
  for(const i of order.slice(rows.length)){
    await waitForNormal()
    const before={...usage},started=performance.now()
    let proposal
    try {proposal=(await reason(worker,'plan',pooled(i),AbortSignal.timeout(high?210000:25000))).proposal}
    catch {console.log('failed',i+1)}
    const ms=Math.round(performance.now()-started)
    rows.push({n:i+1,proposal,ms,input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens})
    save()
    console.log(rows.length,i+1,ms,rows.at(-1)?.output)
    if(worker.closed) break
  }
}finally{const stats=finish();await worker.close();save(stats);console.log(stats)}
