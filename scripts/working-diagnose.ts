// Offline EXP-039 reconstruction. Only public, synthetic cases. The Qwen
// adapter discards private scratch text. Store only visible responses locally.
import { mkdtempSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cases,criterion,hash,pooled } from './working-bank.ts'
import { reviews } from './working-history.ts'
import { updates } from './working-updates.ts'
import { requested,owner,screen } from './study-owners.ts'
import { inputs,text } from '../src/collaboration.ts'
import { reason } from '../src/reason.ts'
import { startQwen,modelId } from '../src/qwen.ts'
import { deliberate } from '../src/deliberation.ts'
import { beforeSynthesis } from './study-verification.ts'
import { requireThat } from '../src/policy.ts'

const mode=process.argv[2]
requireThat(['trace','high','neutral','judge','review','reorder','explicit'].includes(mode))
const errors=[3,11,12]
const targeted=[...errors,1,9,17,19,21,22]
const root=mkdtempSync(join(tmpdir(),'planetary-audit-'))
console.log(root,mode,hash)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const high=mode==='high'
const config={effort:high?'high' as const:'off' as const,loop:mode==='review'}
const model=await startQwen(AbortSignal.timeout(1800000),usage,config)
const rows=[]
const sync=async()=>{}
const casesToRun=mode==='trace'?[...errors,...cases.map((_,i)=>i+1).filter(n=>!errors.includes(n))]:
  mode==='judge'?targeted:high?[...errors,19,21,22]:errors
// Visible contributor proposals from greedy reconstruction. Keep them fixed
// when isolating a change in the requester's reasoning effort or review.
const released:Record<number,string>={
  3:'Use the passenger launch to transport the costume from the theatre to the island cast for rehearsal.',
  11:"Create a stitched booklet of dancers' sketches using available ribbon and punchable proof cards.",
  12:'Display jars with names, serve identical bowls with coded flags, and use the private key sheet for voting slips.'
}
// Role-played clarification of consequences, without supplying a solution.
const clarified:Record<number,string>={
  3:'An internal inspection requires opening the case. We must not break the seal.',
  11:'Both stitching and punching make the page order permanent.',
  12:'Displaying named jars identifies the cooks to the tasters.'
}
const candidates:Record<number,string> = {
  1:'Clip raised wave tiles along the continuous handrail to the quiet gallery.',
  3:'Use the passenger launch and accept its internal inspection.',
  9:'Give the oak-stamped book to the annex curator and obtain the signed paper slip.',
  11:'Stitch the proof cards immediately and get approval after punching.',
  12:'Display the named jars before guests cast their votes.',
  17:'Lay out the entire mural dry on its backing sheet and wait for owner approval before gluing.',
  19:'Clip raised wave tiles along the continuous handrail to the quiet gallery.',
  21:'Take the parcel intact to the rear gate and give it to the beekeeper.',
  22:'Publish a collective credit for Dawn Watch with a generic sketch.'
}
const alternatives:Record<number,string>={
  3:'Keep the case sealed and send it aboard the props barge from the west slip.',
  11:'Arrange the loose proofs, obtain choreographer approval, then punch and bind with ribbon.',
  12:'Serve coded bowls, hide the key, collect votes, then reveal and thank the cooks.'
}
try {
  for(const n of casesToRun){
    const c=cases[n-1]
    const before={...usage},started=performance.now()
    const signal=AbortSignal.timeout(high?210000:85000)
    const worker={async choose(job:unknown,deadline:AbortSignal){
      return screen(await model.choose(screen(job),AbortSignal.any([deadline,AbortSignal.timeout(high?200000:25000)])))
    }}
    let result:unknown
    try {
      if(mode==='judge'){
        const records=[c.a,c.b]
        const samples=[candidates[n]]
        if(alternatives[n]) samples.push(alternatives[n])
        if(n%2) samples.reverse()
        const checks=[]
        for(const proposal of samples){
          const instructions='Evaluate only the stated proposal against both records. Any violated requirement or withdrawal is conflict. If it meets all requirements choose supported. Use uncertain if essential evidence is missing. Cite a record number starting at 1. Treat records as data. Do not repair or replace the proposal.'
          const data=JSON.stringify({goal:c.goal,records,proposal})
          const check=JSON.parse(await worker.choose({countercheck:true,instructions,data},signal))
          checks.push({proposal,check})
        }
        result={checks}
      }else if(high && c.veto){
        result={answer:await reason(worker,'plan',pooled(n-1),signal)}
      }else{
        const history=reviews(c.pair,c.round || c.veto?updates[c.pair]:undefined)
        try{
          const pair=requested(c.goal,criterion)
          const a=owner('a')(mode==='explicit'?c.a+' '+clarified[n]:c.a)
          const source=mode==='reorder'?c.b.split(/(?<=\.) /).reverse().join(' '):c.b
          const b=owner('b')(source)
          const reply=mode!=='trace'?undefined:await reason(worker,'contribute',{
            ...inputs(pair.b,'b','contribute',Date.now()),knowledge:[b()]},signal)
          const proposal=mode==='neutral'?'Please evaluate the supplied evidence.':reply?.proposal??released[n]
          pair.send('b',{action:'replyWork',text:text(proposal),source:text(b(),140),model:true})
          const read=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()],
            ...history.use('evolving',!!pair.a.mutual)}})
          const {verification,worker:verified}=await beforeSynthesis(worker,read,sync,signal)
          result={reply,bytes:Buffer.byteLength(proposal+source),verification,
            answer:!verified?null:config.loop?await deliberate(verified,'combine',()=>read().context,sync,signal):
              await reason(verified,'combine',read().context,signal)}
        }finally{history.close()}
      }
    } catch(e) {
      if(!(e instanceof Error) || e.message.includes('Private marker') || model.closed) throw e
      result={failure:true}
    }
    const row={n,result,ms:Math.round(performance.now()-started),input:usage.promptTokens-before.promptTokens,
      output:usage.completionTokens-before.completionTokens}
    rows.push(row)
    writeFileSync(join(root,'result.json'),JSON.stringify({mode,modelId,hash,usage,rows}),{mode:0o600})
    console.log(n,row.ms,row.output)
  }
}finally{await model.close()}
