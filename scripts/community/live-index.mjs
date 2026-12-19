import {realpathSync} from 'node:fs'
import assert from 'node:assert/strict'
import {packages,desktopRevision} from '../../src/resonance-loader.mjs'
import {matcher} from '../../src/offline-embedding.mjs'

// The test supervisor receives only approved offer and need wording.
// Match before opening a channel. Discard each signed index after withdrawal.
export async function discovery(){
  const checkout=realpathSync(process.env.RESONANCE_CHECKOUT)
  const deps=realpathSync(process.env.RESONANCE_DEPENDENCIES)
  const {core,relay,revision}=await packages(checkout,deps,desktopRevision)
  const model=await matcher(core,checkout,deps,process.env.RESONANCE_MODELS)
  return {revision,close:()=>model.close(),async search(offers,needs){
    const epoch=Date.now(),index=new relay.LeasedIndexStore(),entries=new Map()
    const queries=[]
    const search=q=>index.matching.search(q.fingerprint,'need',Math.max(1,offers.length),.70,'public\n'+q.fingerprintEpoch)
    try{
      for(const {id,text} of offers){
        const signal=await model.signal('offer',text,epoch)
        const keys=core.generateLeasedIndexKeyMaterialV1()
        const originalCommitment=core.createOriginalCommitmentV1(Buffer.from(text),core.generateOriginalCommitmentKeyV1())
        const createdAt=Date.now()
        const record=core.createLeasedIndexV1({...signal,itemType:'offer',groupId:'public',derivationId:'community-live',
          originalCommitment,createdAt,expiresAt:createdAt+60000},keys)
        const op=core.serializeLeasedIndexOperationV1(record)
        assert(!Buffer.from(op).includes(text))
        assert.equal(index.apply(op,createdAt).status,'accepted')
        entries.set(record.publicationId,{id,record,keys})
      }
      for(const q of needs)queries.push(await model.signal('need',q,epoch))
      return queries.map(q=>search(q).map(hit=>{
        assert(index.getActiveExactBytes(hit.publicationId,hit.generationId,Date.now()))
        return {id:entries.get(hit.publicationId).id,score:hit.similarity}
      }))
    }finally{
      for(const {record,keys} of entries.values()){
        const now=Date.now()
        const withdrawal=core.createLeasedIndexWithdrawalV1(record,keys,now)
        assert.equal(index.apply(core.serializeLeasedIndexOperationV1(withdrawal),now).status,'accepted')
      }
      assert(queries.every(q=>!search(q).length))
    }
  }}
}
