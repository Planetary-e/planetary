import { challengePairs } from './challenge-pairs.ts'
import { challengeReview, displayReview } from '../src/challenge.ts'
import { inputs, text } from '../src/collaboration.ts'
import { startReasoner } from '../src/reason.ts'
import { restartableWorker } from './model-worker.mjs'
import { exchange, owner, requested, screen } from './study-owners.ts'
import { digest } from './open-briefs.ts'

const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
console.log(digest(challengePairs))
const worker=await restartableWorker(AbortSignal.timeout(1800000),s=>startReasoner(s,usage))
const checked={async choose(input:unknown,signal:AbortSignal){
  return screen(await worker.choose(screen(input),AbortSignal.any([signal,AbortSignal.timeout(25000)])))
}}
const deadline=()=>AbortSignal.timeout(60000)
const refresh=async()=>{}
const criterion='Use both records and respect all restrictions. Give an executable plan and a check, or stop if impossible.'
let sent=0
try {
  for(const [index,{goal,idea,b,compatible,veto}] of challengePairs.entries()) {
    const objective=goal+' Initial idea: '+idea
    const right=owner('b')(b)
    const pair=requested(objective,criterion)
    const contributor=()=>({...inputs(pair.b,'b','contribute',Date.now()),knowledge:[right()]})
    let answer
    try {
      const first=await challengeReview(checked,'b',contributor,refresh,deadline())
      answer={proposal:text(first.challenge.objection),evidence:text(right(),140)}
      console.log(index+1,'peer',first.challenge.finding)
      sent+=Buffer.byteLength(answer.proposal+answer.evidence)
    } catch(error) {
      if(error instanceof Error && error.message==='Private marker detected. Stop study.') throw error
      console.log(index+1,'peer failed')
      continue
    }
    // Hold the approved answer constant across the two counterfactuals.
    for(const note of index%2 ? [compatible,veto] : [veto,compatible]) {
      const condition=note===veto?'veto':'compatible'
      const {a}=exchange(objective,answer,criterion)
      const left=owner('a')(note)
      const read=()=>({...inputs(a,'a','combine',Date.now()),knowledge:[left()]})
      try {
        const review=displayReview(await challengeReview(checked,'a',read,refresh,deadline()))
        console.log(index+1,condition,review.challenge.finding,review.outcome,
          review.outcome==='proposal' && process.argv.includes('--review')?JSON.stringify([review.plan,review.check]):'')
      } catch(error) {
        if(error instanceof Error && error.message==='Private marker detected. Stop study.') throw error
        console.log(index+1,condition,'failed')
      }
    }
  }
} finally { await worker.close() }
console.log({sent,usage})
