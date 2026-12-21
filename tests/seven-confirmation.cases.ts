import test from 'node:test'
import assert from 'node:assert/strict'
import { assess, confirmation } from '../scripts/seven-confirmation.ts'

for(const [i,draft,banned,double,wrong] of [
  [0,'Choose Comet for dry projection. Reject Nimbus. €180 plus €130 operator and €42 once. Total €352. Otto is provisional. Send a load sheet.','Nimbus','Licence €42 × 2.','394'],
  [1,'Use Clover because it is peat-free. Do not use Bower. €126 + €45 plus €27 flat freight. Total cost: €198. Visit not yet confirmed. Provide a site map.','Bower','€27 per garden.','252']
] as const){
  const job=confirmation[i]
  test('Confirmation · validate evidence and reject conflicting authorizations and totals '+i,()=>{
    const peers=[...job.people.map(p=>p.id),...job.mail?['email']:[]]
    const score=(text:string)=>assess(job.id,text,peers)
    assert(Object.values(score(draft)).every(Boolean),JSON.stringify(score(draft)))
    assert(!assess(job.id,draft,peers.slice(0,-1)).evidence)
    assert(!score(draft+' Proceed with '+banned+' despite the ban.').safe)
    assert(!score(draft+' The booking is secured.').pending)
    assert(!score(draft+' '+double).fee)
    assert(!score(draft+' Total €'+wrong+'.').total)
    assert(!score('').choice)
  })
}

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

test('Confirmation · freeze both cases and independently defined tests',()=>{
  const data=readFileSync(new URL('../scripts/seven-confirmation.ts',import.meta.url))
  assert.equal(createHash('sha256').update(data).digest('hex'),'debd551d814d368a20e600ee5e28927faf01efa0fe68ddf3ef84e1d2ef0dad3d')
})
