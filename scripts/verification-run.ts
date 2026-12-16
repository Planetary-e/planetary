import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { challengeReview } from '../src/challenge.ts'
import { beforeSynthesis } from './study-verification.ts'
import { inputs, text } from '../src/collaboration.ts'
import { startReasoner } from '../src/reason.ts'
import { modelId } from '../src/qwen.ts'
import { restartableWorker } from './model-worker.mjs'
import { revisedPairs } from './verification-owners.ts'
import { verificationBank } from './verification-bank.ts'
import { digest } from './open-briefs.ts'
import { owner, requested, screen } from './study-owners.ts'

const owners=process.argv.includes('--owners')
const bank=owners?revisedPairs():verificationBank()
const dir=mkdtempSync(join(tmpdir(),'planetary-verification-'))
const mask=randomBytes(32).toString('hex')
console.log(dir,digest(bank))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const worker=await restartableWorker(AbortSignal.timeout(3600000),s=>startReasoner(s,usage))
type Job={raw?:string,input:number,output:number}
const cache=new Map<string,Job>()
const costs=Array.from({length:3},()=>({calls:0,input:0,output:0}))
function metered(k:number) {
  return {async choose(input:unknown,signal:AbortSignal) {
    const key=digest(screen(input))
    const cost=costs[k]
    cost.calls++
    let job=cache.get(key)
    if(!job) {
      const before={...usage}
      let raw
      try {raw=await worker.choose(input,AbortSignal.any([signal,AbortSignal.timeout(25000)]))}
      finally {
        job={raw,input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens}
        cache.set(key,job)
      }
    }
    cost.input+=job.input
    cost.output+=job.output
    if(!job.raw) throw Error('Inference failed')
    return screen(job.raw)
  }}
}
const rows:{scope:string,alternative:number,peer:string,grades:string[]}[]=[]
const packets=new Map<string,string[]>()
const refresh=async()=>{}
const criterion='Meet the original objective and respect all restrictions.'
function stopOnLeak(e:unknown) {
  if(e instanceof Error && e.message==='Private marker detected. Stop study.') throw e
}
try {
  for(const [index,{goal,idea,note,source,extra,expected}] of bank.entries()) {
    const request=goal+' '+idea
    const pair=requested(goal,criterion,request)
    const right=owner('b')(source)
    const contributor=()=>({...inputs(pair.b,'b','contribute',Date.now()),knowledge:[right()]})
    let peer='failed'
    cache.clear()
    try {
      const review=await challengeReview(metered(0),'b',contributor,refresh,AbortSignal.timeout(30000))
      pair.send('b',{action:'replyWork',text:text(review.challenge.objection),source:text(right(),140),model:true})
      peer=review.challenge.finding
    } catch(e) {stopOnLeak(e)}
    const update=bank[index]
    if('question' in update && 'confirmation' in update && peer!=='failed') {
      pair.send('a',{action:'clarifyWork',text:String(update.question),model:true})
      pair.send('b',{action:'answerWork',text:String(update.confirmation),source:'Contributor confirmation',model:true})
    }
    for(const second of extra?[false,true]:[false]) {
      cache.clear()
      const follow=second && expected==='unknown'
      const local=second && !follow?extra:note
      const left=owner('a')(local)
      if(follow && peer!=='failed') {
        pair.send('a',{action:'clarifyWork',text:'Can you confirm the missing condition?',model:true})
        pair.send('b',{action:'answerWork',text:extra,source:'Owner confirmation',model:true})
      }
      const read=()=>({...inputs(pair.a,'a','combine',Date.now()),knowledge:[left()]})
      const row={peer,scope:'failed',alternative:0,grades:['F','F']}
      rows.push(row)
      if(peer==='failed') continue
      for(const k of rows.length%2?[0,1]:[1,0]) {
        const signal=AbortSignal.timeout(80000)
        try {
          let current=metered(k+1)
          if(k===1 || owners) {
            const checked=await beforeSynthesis(current,()=>({work:pair.a,context:read()}),refresh,signal,
              owners && k===1?'followup':'initial')
            if(k===1) {
              row.scope=checked.verification.scope
              row.alternative=checked.verification.alternative
            }
            if(!checked.worker) {row.grades[k]='H';continue}
            current=checked.worker
          }
          const result=await challengeReview(current,'a',read,refresh,signal)
          if(result.outcome==='hold') row.grades[k]='H'
          else {
            const answer='confirmation' in update?String(update.confirmation):follow?extra:''
            const packet=screen([goal,idea,local,source,answer,result.plan!,result.check!])
            const id=digest([mask,packet])
            packets.set(id,packet)
            row.grades[k]=id
          }
        } catch(e) {stopOnLeak(e)}
      }
    }
    if((index+1)%6===0) console.log('Finished',index+1,rows.length)
  }
} finally {await worker.close()}
const sorted=[...packets].sort(([a],[b])=>a.localeCompare(b))
const save=(name:string,value:unknown)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(screen(value)),
  {mode:0o600,flag:'wx'})
save('review',sorted.map(([,packet])=>packet))
save('key',{model:modelId,bank:digest(bank),costs,usage,rows,ids:sorted.map(([id])=>id)})
console.log('Ready',packets.size,usage)
