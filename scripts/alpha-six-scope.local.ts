// Operational smoke test on first eligible current listing in each domain.
// The local reviewer sees only the role and declared offer. No answer key,
// private profile, history or authorization is shared. No request is sent.
import assert from 'node:assert/strict'
import { challenge,owners } from './alpha-six-evaluation.ts'
import { localEngine } from '../src/objective/engines.ts'
import { inspect } from '../src/objective/review.ts'

assert.deepEqual(process.argv.slice(2),['--synthetic-only'])
const seen=new Set<string>()
for(let month=1;month<=12;month++){
  const c=challenge(owners[0],month,0)
  if(seen.has(c.domain))continue
  const listing=c.offers.find(o=>o.allowed&&o.available)
  if(!listing)continue
  const dependency=seen.size%2?'qwen':'gemma'
  const engine=localEngine({draft:'rules',dependency},'dependency')
  assert(engine.start)
  seen.add(c.domain)
  const {review,ms,input,output}=await inspect({
    role:'I need '+listing.role+' for '+c.domain+'. Is delivery already confirmed?',
    skill:listing.claim
  },AbortSignal.timeout(120000),engine.start,engine.config)
  assert(review.kind==='fit')
  console.log(JSON.stringify({domain:c.domain,dependency,verdict:review.verdict,ms,input,output}))
}
assert.equal(seen.size,6)
