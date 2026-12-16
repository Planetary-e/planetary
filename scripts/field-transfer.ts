// Exploratory follow-up. Freeze the original quick contributor and blind
// verification before raising the final drafting budget in either condition.
import { mkdtempSync,readFileSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cases,criterion,hash,order } from './working-bank.ts'
import { reviews } from './working-history.ts'
import { updates } from './working-updates.ts'
import { owner,requested,screen } from './study-owners.ts'
import { inputs,text } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { reason } from '../src/reason.ts'
import { beforeSynthesis } from './study-verification.ts'
import { requireThat } from '../src/policy.ts'
import { meter,pressure } from './field-meter.ts'
import type { Results } from './working-score.ts'

const old:Results=JSON.parse(readFileSync(new URL('../tests/fixtures/working-scores.json',import.meta.url),'utf8'))
requireThat(old.hash===hash && !pressure())
const root=mkdtempSync(join(tmpdir(),'planetary-transfer-'))
console.log(root)
const deadline=AbortSignal.timeout(1800000)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const shared=new Map<number,{reply:string,check:string,job:string,input:number,output:number,ms:number}>()
const first=await startQwen(deadline,usage)
const done=meter()
try{
  for(const i of order){
    requireThat(!pressure())
    const c=cases[i],a=owner('a')(c.a),b=owner('b')(c.b),pair=requested(c.goal,criterion)
    const before={...usage},started=performance.now()
    const model={async choose(job:unknown,signal:AbortSignal){
      return screen(await first.choose(screen(job),AbortSignal.any([signal,AbortSignal.timeout(25000)])))
    }}
    const signal=AbortSignal.timeout(75000)
    const reply=text((await reason(model,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),knowledge:[b()]},signal)).proposal)
    pair.send('b',{action:'replyWork',text:reply,source:text(b(),140),model:true})
    let check='',job=''
    const gate=await beforeSynthesis({async choose(data,signal){
      job=JSON.stringify(screen(data))
      check=await model.choose(data,signal)
      return check
    }},()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()]}}),async()=>{},signal)
    requireThat(check && job && usage.completed-before.completed===2 &&
      Boolean(gate.worker)===(old.results.evolving.grades[i]!=='H'))
    shared.set(i,{check,job,reply,input:usage.promptTokens-before.promptTokens,
      output:usage.completionTokens-before.completionTokens,ms:Math.round(performance.now()-started)})
  }
}finally{await first.close()}
const prep=done()
console.log('Frozen decisions',usage.completed,prep)
const second=await startQwen(deadline,usage,{effort:'high',loop:false})
const finish=meter()
const rows=[]
try{
  for(const i of order){
    requireThat(!pressure())
    const c=cases[i],entry=shared.get(i)!
    const memory=reviews(c.pair,c.round || c.veto?updates[c.pair]:undefined)
    try{
      for(const arm of (i%2?['fixed','evolving']:['evolving','fixed']) as ('fixed'|'evolving')[]){
        const a=owner('a')(c.a),b=owner('b')(c.b),pair=requested(c.goal,criterion)
        const source=text(b(),140)
        pair.send('b',{action:'replyWork',text:entry.reply,source,model:true})
        const read=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()],
          ...memory.use(arm,!!pair.a.mutual)}})
        const before={...usage},start=performance.now()
        let checked=false
        const signal=AbortSignal.timeout(210000)
        const gate=await beforeSynthesis({async choose(job,signal){
          if(!checked){
            requireThat(JSON.stringify(screen(job))===entry.job)
            checked=true
            return entry.check
          }
          return screen(await second.choose(screen(job),signal))
        }},read,async()=>{},signal)
        requireThat(checked && Boolean(gate.worker)===(old.results[arm].grades[i]!=='H'))
        let proposal
        if(gate.worker){
          try{proposal=(await reason(gate.worker,'combine',read().context,signal)).proposal}
          catch(e){if(!(e instanceof Error)||e.message.includes('Private marker')||second.closed)throw e}
        }
        rows.push({n:i+1,arm:'high-'+arm,proposal,state:proposal?'draft':gate.worker?'failure':'hold',
          input:entry.input+usage.promptTokens-before.promptTokens,output:entry.output+usage.completionTokens-before.completionTokens,
          calls:2+Number(Boolean(gate.worker)),bytes:Buffer.byteLength(source+entry.reply),ms:entry.ms+Math.round(performance.now()-start)})
      }
    }finally{memory.close()}
    console.log(rows.length/2,i+1,usage.completed)
  }
}finally{
  const draft=finish()
  await second.close()
  const stats={ms:prep.ms+draft.ms,peakKiB:Math.max(prep.peakKiB,draft.peakKiB),samples:prep.samples+draft.samples,
    grossWh:prep.grossWh&&draft.grossWh?Number((prep.grossWh+draft.grossWh).toFixed(4)):null}
  writeFileSync(join(root,'result.json'),JSON.stringify({name:'4b',mode:'transfer',hash,rows,usage,stats}),{mode:0o600})
  console.log(stats)
}
