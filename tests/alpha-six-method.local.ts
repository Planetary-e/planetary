// Voluntary sharing rehearsal. The sender reveals a preference for a
// public reminder sequence. Neither learning state crosses the channel.
// This probe does not add a remote import surface to the application.
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { localChannel } from '../scripts/objective-pair.ts'
import { begin,describe,manage,observe,recommend,type Check,type Learning } from '../src/objective/learning.ts'
import { requireThat } from '../src/policy.ts'

const sequence:Check[]=['fallback','source','limits','consent','review']
const initial:Check[]=['source','limits','consent','fallback','review']
const joint={outside:true,uncertain:true,constrained:false}
const published=Object.freeze({method:'review-fallback-first',version:1,scope:'outside'})
function release(sender:Learning,approved:boolean,now:number){
  requireThat(approved&&isDeepStrictEqual(recommend(sender,joint,now),sequence))
  return {...published}
}
function adopt(received:unknown,own:Learning,approved:boolean,now:number){
  requireThat(approved&&isDeepStrictEqual(received,published))
  const candidate=describe(own,now).candidate
  requireThat(candidate?.ready&&!candidate.active&&isDeepStrictEqual(candidate.order,sequence)&&
    own.candidate?.scope.outside)
  return manage(own,{kind:'approve',version:candidate.version,approved:true},now)
}
function observed(state:Learning,now:number){
  return observe(state,randomUUID(),joint,sequence,true,now)
}

test('Share only a public method on a mutually approved channel and test against independent evidence',
  {timeout:110000},async()=>{
  const checkout=process.env.RESONANCE_CHECKOUT,deps=process.env.RESONANCE_DEPENDENCIES
  requireThat(checkout&&deps)
  const now=Date.now()
  let sender=begin(now),recipient=begin(now)
  for(let i=0;i<3;i++)sender=observed(sender,now)
  assert.throws(()=>release(sender,true,now))
  sender=manage(sender,{kind:'approve',version:1,approved:true},now)
  assert.throws(()=>release(sender,false,now))
  // Scripted grants, separate from ordinary contributions. Provenance is
  // the enrolled owner on this live pair. No sender field is trusted.
  const offer={connect:true,share:true},receiver={connect:true,review:true}
  requireThat(offer.connect&&receiver.connect&&receiver.review)
  const channel=localChannel(checkout,deps)
  let reviewed=false
  await channel(async link=>{
    const packet=release(sender,offer.share,Date.now())
    assert.deepEqual(Object.keys(packet).sort(),['method','scope','version'])
    const received=await link.send('owner',packet,Math.min(link.until,now+60000))
    assert.deepEqual(received,published)
    assert.throws(()=>adopt(received,recipient,true,Date.now()))
    recipient=observed(observed(recipient,now),now)
    assert.throws(()=>adopt(received,recipient,true,Date.now()))
    recipient=observed(recipient,now)
    assert(!recipient.rows.some(r=>sender.rows.some(s=>s.id===r.id)))
    assert.throws(()=>adopt({...published,permission:'contact'},recipient,true,Date.now()))
    assert.throws(()=>adopt({...published,version:2},recipient,true,Date.now()))
    assert.throws(()=>adopt(received,recipient,false,Date.now()))
    assert.deepEqual(recommend(recipient,joint,Date.now()),initial)
    const local=manage(recipient,{kind:'approve',version:1,approved:true},Date.now())
    const adopted=adopt(received,recipient,true,Date.now())
    assert.deepEqual(adopted,local)
    assert.deepEqual(recommend(adopted,joint,Date.now()),sequence)
    assert.deepEqual(recommend(adopted,{...joint,outside:false},Date.now()),initial)
    assert.deepEqual(recommend(manage(adopted,{kind:'undo'},Date.now()),joint,Date.now()),initial)
    assert.deepEqual(recommend(observe(adopted,randomUUID(),joint,sequence,false,Date.now()),joint,Date.now()),initial)
    assert.deepEqual(recommend(sender,joint,Date.now()),sequence)
    reviewed=true
  },AbortSignal.timeout(100000))
  assert(reviewed)
})
