import { mkdtempSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { tasks,hash,packet } from './frontier-bank.ts'
import { releases } from './frontier-releases.ts'
import { inputs,text } from '../src/collaboration.ts'
import { experience,selectLessons } from '../src/experience.ts'
import { reason } from '../src/reason.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { startQwen,modelId } from '../src/qwen.ts'
import { overlap } from '../src/choices.ts'
import { requireThat } from '../src/policy.ts'
import { owner,screen,requested } from './study-owners.ts'

function history(role:'a'|'b'){
  const db=new DatabaseSync(':memory:')
  const key=randomBytes(32)
  const memory=experience(db,()=>key,'synthetic-pair')
  const lesson=memory.learn({type:'relationship',approved:true,outcome:'rejected',
    reason:'We chose several incompatible routes in a previous collaboration.',
    text:role==='a'?'My partner checks the maximum. Intersect their eligible labels with my minimum. Stop if a limit is missing or the owner cancelled.':
      'I check the maximum and report every eligible label to this partner. They handle the minimum. Never assume a missing maximum.'},true,Date.now())
  return {use:(mutual:boolean)=>selectLessons(memory.list(Date.now()),[lesson.id],mutual,Date.now()),close:()=>db.close()}
}
requireThat(releases.local.length===tasks.length)
const dir=mkdtempSync(join(tmpdir(),'planetary-local-study-'))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await startQwen(AbortSignal.timeout(2400000),usage)
const historyA=history('a'),historyB=history('b')
const arms=['pooled','independent','cold','consulted','history','upfront']
const resume=Number(process.argv[2]??1)
requireThat(Number.isInteger(resume) && resume>0 && resume<=tasks.length)
const rows=[]
console.log(dir,hash)
try {
  for(const [i,c] of tasks.entries()){
    if(i+1<resume) continue
    const jobs=new Map<string,{raw:string,input:number,output:number,ms:number}>()
    const offset=i%arms.length
    for(const arm of [...arms.slice(offset),...arms.slice(0,offset)]){
      const row={n:i+1,arm,choice:'!',calls:0,input:0,output:0,ms:0,bytes:0,blocked:false}
      rows.push(row)
      try {
        const model={async choose(job:unknown,signal:AbortSignal){
          const id=JSON.stringify(screen(job))
          let hit=jobs.get(id)
          if(!hit){
            const before={...usage},start=performance.now()
            const raw=screen(await worker.choose(job,AbortSignal.any([signal,AbortSignal.timeout(25000)])).catch(error=>{
              row.calls++
              row.ms+=Math.round(performance.now()-start)
              throw error
            }))
            hit={raw,input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens,
              ms:Math.round(performance.now()-start)}
            jobs.set(id,hit)
          }
          row.calls++
          row.ms+=hit.ms
          row.input+=hit.input
          row.output+=hit.output
          return hit.raw
        }}
        const mask=arm==='cold'?'':arm==='consulted'||arm==='history'?releases.local[i]:'ab'
        const data=packet(c,mask)
        const pair=requested(data.objective,data.criterion,data.objective)
        const a=owner('a')(data.a),b=owner('b')(data.b)
        const signal=AbortSignal.timeout(80000)
        const mutual=!!pair.a.mutual && !!pair.b.mutual
        const learned=arm==='history'
        if(arm==='pooled'){
          row.bytes=Buffer.byteLength(data.a+data.b)
          row.choice=(await reason(model,'plan',{...inputs(pair.a,'a','plan',Date.now()),knowledge:[a(),b()]},signal,true)).proposal
          continue
        }
        const right=await reason(model,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),
          knowledge:[b()],...learned?historyB.use(mutual):{}},signal,true)
        const source=arm==='independent'?'Local check':text(b(),140)
        pair.send('b',{action:'replyWork',text:right.proposal,source,model:true})
        row.bytes=Buffer.byteLength(right.proposal+source)
        if(arm==='independent'){
          const left=await reason(model,'contribute',{...inputs(pair.a,'a','check',Date.now()),knowledge:[a()]},signal,true)
          const shared=overlap(left.proposal,right.proposal)
          requireThat(shared)
          row.choice=shared.join(',')||'X'
          continue
        }
        const read=()=>({...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()],...learned?historyA.use(mutual):{}})
        const gate=await beforeSynthesis(model,()=>({work:pair.a,context:read()}),async()=>{},signal)
        if(!gate.worker){row.choice='X';row.blocked=true;continue}
        row.choice=(await reason(gate.worker,'combine',read(),signal,true)).proposal
      } catch(error) {
        if(!(error instanceof Error) || error.message.includes('Private marker') || worker.closed) throw error
        console.log('Failure',i+1,arm,error.name)
      }
    }
    writeFileSync(join(dir,'result.json'),JSON.stringify({hash,model:modelId,usage,rows}),{mode:0o600})
    console.log(i+1,usage.completed)
  }
} finally {historyA.close();historyB.close();await worker.close()}
