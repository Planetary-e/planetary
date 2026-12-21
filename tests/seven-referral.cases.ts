import test from 'node:test'
import assert from 'node:assert/strict'
import { referrals } from '../scripts/seven-referral.ts'

test('Introductions require the sharing party, the subject’s exact offer and fresh authority for each hop',()=>{
  const entries=['a','b','c'].map(id=>({id,offer:'Offer '+id}))
  const one={via:'a',subject:'b',offer:'Offer b',approved:true} as const
  const two={via:'b',subject:'c',offer:'Offer c',approved:true} as const
  const broker=referrals(entries,[one,two])
  assert.deepEqual(broker.visible,[entries[0]])
  assert.throws(()=>broker.admit('b',['Offer c']))
  assert.throws(()=>broker.verify('a',['Offer c']))
  assert.throws(()=>broker.verify('a',['Offer b!']))
  assert.deepEqual(broker.admit('a',['Other']),[])
  const revoked=referrals(entries,[one,two])
  revoked.revoke('b')
  assert.throws(()=>revoked.verify('a',['Offer b']))
  assert.deepEqual(broker.admit('a',['Offer b']),[entries[1]])
  assert.deepEqual(broker.admit('a',['Offer b']),[])
  assert.deepEqual(broker.admit('b',['Offer c']),[entries[2]])
  assert.throws(()=>referrals(entries,[{...one,offer:'altered'}]))
  assert.throws(()=>referrals(entries.slice(0,2),[one,two]))
  assert.throws(()=>referrals(entries,[one,one]))
})
