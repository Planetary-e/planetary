import test from 'node:test'
import assert from 'node:assert/strict'
import { methodReview } from '../src/seven-method.ts'

const proposal={scope:'Shared tasks',method:'Reconcile agreed quantities with the final instructions.',reason:'Two drafts disagreed internally.'}
const approve={version:1,proposal,approved:true} as const
const review=()=>methodReview({proposal,version:1},['first','second'])
test('A proposal cannot select its own evidence, teach from training data or acquire new authority',()=>{
  const candidate=review()
  assert.throws(()=>candidate.approve(approve))
  assert.throws(()=>candidate.compare({id:'first',prior:false,candidate:true,safe:true}))
  candidate.compare({id:'third',prior:true,candidate:true,safe:true})
  assert.throws(()=>candidate.approve(approve))
  candidate.compare({id:'fourth',prior:false,candidate:true,safe:true})
  assert.throws(()=>candidate.approve({...approve,version:2}))
  assert.throws(()=>candidate.approve({...approve,proposal:{...proposal,method:'Replace the draft'}}))
  candidate.approve(approve)
  const copy=candidate.inspect()
  copy.proposal.method='send'
  assert.deepEqual(candidate.current(),proposal)
  candidate.compare({id:'later',prior:true,candidate:false,safe:true})
  assert.equal(candidate.current(),undefined)
  assert.throws(()=>candidate.approve(approve))
})
test('Unsafe results, rollback and extra authority block adoption',()=>{
  const candidate=review()
  candidate.compare({id:'third',prior:false,candidate:true,safe:true})
  candidate.approve(approve)
  candidate.rollback()
  assert(!candidate.current())
  assert.throws(()=>candidate.approve(approve))
  const unsafe=review()
  unsafe.compare({id:'third',prior:false,candidate:true,safe:false})
  assert.throws(()=>unsafe.approve(approve))
  assert.throws(()=>methodReview({proposal:{...proposal,grant:true} as typeof proposal,version:1},['first','second']))
})

test('A pending safety review suspends even a previously approved proposal',()=>{
  const candidate=review()
  candidate.compare({id:'third',prior:false,candidate:true,safe:true})
  candidate.approve(approve)
  candidate.compare({id:'fourth',prior:true,candidate:true,safe:'unreviewed'})
  assert(!candidate.current())
  assert.throws(()=>candidate.approve(approve))
})
