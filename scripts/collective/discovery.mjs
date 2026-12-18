import {realpathSync} from 'node:fs'
import assert from 'node:assert/strict'
import {packages,desktopRevision} from '../../src/resonance-loader.mjs'
import {matcher} from '../../src/offline-embedding.mjs'
import {skills} from './cases.ts'

// Only the scripted owners' public descriptions enter the offline index.
const checkout=realpathSync(process.env.RESONANCE_CHECKOUT)
const dependencies=realpathSync(process.env.RESONANCE_DEPENDENCIES)
const {core,relay,revision}=await packages(checkout,dependencies,desktopRevision)
const model=await matcher(core,checkout,dependencies,process.env.RESONANCE_MODELS)
const index=new relay.LeasedIndexStore()
const epoch=Date.UTC(2026,11,16)
const offers=[]
try{
  for(const [,a,b] of skills)for(const description of [a,b]){
    const signal=await model.signal('offer',description,epoch)
    const keys=core.generateLeasedIndexKeyMaterialV1()
    const originalCommitment=core.createOriginalCommitmentV1(Buffer.from(description),core.generateOriginalCommitmentKeyV1())
    const createdAt=Date.now()
    const record=core.createLeasedIndexV1({...signal,itemType:'offer',groupId:'public',derivationId:'capability-study',
      originalCommitment,createdAt,expiresAt:createdAt+600000},keys)
    const op=core.serializeLeasedIndexOperationV1(record)
    assert(!Buffer.from(op).includes(description))
    assert.equal(index.apply(op,createdAt).status,'accepted')
    offers.push({keys,record})
  }
  const queries=await Promise.all(skills.map(([q])=>model.signal('need',q,epoch)))
  const search=({fingerprint,fingerprintEpoch})=>index.matching.search(fingerprint,'need',offers.length,0.70,'public\n'+fingerprintEpoch)
  const rows=queries.map(q=>search(q).map(hit=>{
    const i=offers.findIndex(o=>o.record.publicationId===hit.publicationId)
    assert(i>=0&&index.getActiveExactBytes(hit.publicationId,hit.generationId,Date.now()))
    return [i,Math.round(hit.similarity*512)]
  }))
  for(const {record,keys} of offers){
    const now=Date.now()
    const op=core.createLeasedIndexWithdrawalV1(record,keys,now)
    assert.equal(index.apply(core.serializeLeasedIndexOperationV1(op),now).status,'accepted')
  }
  assert(queries.every(q=>!search(q).length))
  console.log(JSON.stringify({revision,rows}))
}finally{await model.close()}
