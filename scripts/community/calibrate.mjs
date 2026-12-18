import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {services} from './wording.ts'
import {packages,desktopRevision} from '../../src/resonance-loader.mjs'
import {matcher} from '../../src/offline-embedding.mjs'
import {inspectNeed} from '../../src/precontact.ts'
import {startQwen} from '../../src/qwen.ts'

assert.deepEqual(process.argv.slice(2),['--synthetic-local'])
const checkout=realpathSync(process.env.RESONANCE_CHECKOUT)
const dependencies=realpathSync(process.env.RESONANCE_DEPENDENCIES)
const {core,relay,revision}=await packages(checkout,dependencies,desktopRevision)
const model=await matcher(core,checkout,dependencies,process.env.RESONANCE_MODELS)
const index=new relay.LeasedIndexStore()
const epoch=Date.UTC(2026,11,18)
const offers=services.flatMap(s=>s[1]),questions=services.flatMap(s=>s[2])
const issued=[],queries=[],bits=[],ask=[]
try{
  for(const wording of offers){
    const signal=await model.signal('offer',wording,epoch)
    const keys=core.generateLeasedIndexKeyMaterialV1()
    const originalCommitment=core.createOriginalCommitmentV1(Buffer.from(wording),core.generateOriginalCommitmentKeyV1())
    const now=Date.now()
    const record=core.createLeasedIndexV1({...signal,itemType:'offer',groupId:'public',derivationId:'community-study',
      originalCommitment,createdAt:now,expiresAt:now+600000},keys)
    const bytes=core.serializeLeasedIndexOperationV1(record)
    assert(!Buffer.from(bytes).includes(wording))
    assert.equal(index.apply(bytes,now).status,'accepted')
    issued.push({record,keys})
  }
  const search=({fingerprint,fingerprintEpoch})=>index.matching.search(fingerprint,'need',issued.length,0.70,'public\n'+fingerprintEpoch)
  for(const text of questions){
    const q=await model.signal('need',text,epoch)
    queries.push(q)
    const row=offers.map(()=>0)
    for(const hit of search(q)){
      const i=issued.findIndex(o=>o.record.publicationId===hit.publicationId)
      assert(i>=0&&index.getActiveExactBytes(hit.publicationId,hit.generationId,Date.now()))
      row[i]=Math.round(hit.similarity*512)
    }
    bits.push(row)
  }
  for(const {record,keys} of issued){
    const now=Date.now()
    const withdrawal=core.createLeasedIndexWithdrawalV1(record,keys,now)
    assert.equal(index.apply(core.serializeLeasedIndexOperationV1(withdrawal),now).status,'accepted')
  }
  assert(queries.every(q=>!search(q).length))
}finally{await model.close()}
console.log('Signed offer classes added and withdrawn',offers.length,'queries',queries.length)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const signal=AbortSignal.timeout(480000)
const worker=await startQwen(signal,usage,{effort:'off',loop:false})
try{
  for(const text of questions)ask.push((await inspectNeed(worker,text,signal))!=='S')
}finally{await worker.close()}
assert.equal(usage.completed,questions.length)
const data={revision,bits,ask,calls:usage.completed,input:usage.promptTokens,output:usage.completionTokens,
  wording:createHash('sha256').update(JSON.stringify(services)).digest('hex')}
const file=mkdtempSync('/private/tmp/planetary-city-')+'/signals.json'
writeFileSync(file,JSON.stringify(data)+'\n',{mode:0o600,flag:'wx'})
console.log('Scores only',file,usage)
