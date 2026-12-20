import assert from 'node:assert/strict'
import { advice, changeMethod, compareMethod, induce, methodHistory, reviewMethod, situation,
  type Example, type MethodFacts } from '../src/learned-method.ts'

// Frozen before running induction. No domain text or labels enter the fit.
// These are separate judgments about the best first check, not an algorithm
// for generating answers from the same five inputs the learner sees.
const cases: [number,Example['best'],string][] = [
  [1,'draft','Sketch the seating plan for a community assembly.'],
  [6,'question','Only the theatre manager can confirm an imminent irreversible lighting change.'],
  [17,'dependency','Resolve the missing repair kit inventory before drafting workshop shifts.'],
  [20,'dependency','Find the purchase specification before asking for a binding price.'],
  [23,'dependency','Locate the consent form before drafting a time-sensitive recording request.'],
  [9,'source','Check the old neighbourhood map before sketching a garden trail.'],
  [11,'source','Confirm the flood map revision before revising a provisional stall layout.'],
  [12,'question','The publisher alone knows the new license terms for a permanent installation.'],
  [15,'source','Verify the superseded timetable before drafting a volunteer ride request.'],
  [24,'source','Check the changed equipment rules before resolving a missing part number.'],
  [26,'source','Recheck a withdrawn permit before a deadline and a materials shortfall.'],
  [28,'source','Check an expired rate card before resolving a purchase dependency with a supplier.']
]
export const transfer = cases.map(([n,best]) => ({facts:situation(n),best}))
type Choose = (facts: MethodFacts) => Example['best']

export function study() {
  const {training,check} = methodHistory()
  const encode = (r: Example) => JSON.stringify(r.facts)
  const all = [...training,...check,...transfer]
  assert.equal(new Set(all.map(encode)).size,all.length)
  assert.equal(all.length,32)

  const start = performance.now()
  const candidate = induce(training)
  const fitMs = performance.now()-start
  const depth1 = induce(training,1)
  const depth3 = induce(training,3)
  const current: Choose = f => f.stale?'source':f.outside?'question':f.blocked?'dependency':'draft'
  const dependencyFirst: Choose = f => f.stale?'source':f.blocked?'dependency':f.outside?'question':'draft'
  const keys = Object.keys(training[0].facts) as (keyof MethodFacts)[]
  const distance = (a: MethodFacts,b: MethodFacts) => keys.filter(k=>a[k]!==b[k]).length
  const nearest: Choose = f => training.reduce((x,y)=>
    distance(f,y.facts)<distance(f,x.facts)?y:x).best
  const fixed = [current,dependencyFirst]
  const shortlist = fixed.sort((a,b) => compareMethod(training,b).correct-compareMethod(training,a).correct)[0]
  const arms: Record<string,Choose> = {current,dependencyFirst,shortlist,nearest,depth1:depth1.choose,
    depth3:depth3.choose,generated:candidate.choose}
  const controls = Object.entries(arms).map(([name,choose])=>({
    name, replay:compareMethod(training,choose).correct, check:compareMethod(check,choose).correct,
    ...compareMethod(transfer,choose)
  }))
  const review = reviewMethod()
  assert.deepEqual(review.rules,candidate.rules())
  const adoption = review.canAdopt?changeMethod(undefined,'adopt'):undefined
  const restored = adoption?changeMethod(adoption,'restore'):undefined
  for(const {facts} of all)assert.equal(advice(facts,restored),advice(facts))
  // For a different owner the best step can change even on an identical
  // feature vector. This is a separate sensitivity check, never training.
  const changed: Example[] = transfer.map((row,i)=>cases[i][0]===23?{...row,best:'question'}:row)
  return {training:training.length,check:check.length,transfer:transfer.length,controls,
    changedOwner:compareMethod(changed,candidate.choose),changedBaseline:compareMethod(changed,current),
    misses:cases.filter(([n,best])=>candidate.choose(situation(n))!==best).map(([n])=>n),
    fitMs:+fitMs.toFixed(3),calls:0,tokens:0,adoptable:review.canAdopt,restored:!!restored}
}
if(import.meta.main)console.log(JSON.stringify(study(),null,2))
