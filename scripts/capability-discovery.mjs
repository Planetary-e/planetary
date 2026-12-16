import assert from 'node:assert/strict'
import { readFileSync, realpathSync } from 'node:fs'
import { packages,desktopRevision } from '../src/resonance-loader.mjs'
import { matcher } from '../src/offline-embedding.mjs'
import { offers as freshOffers, allQueries } from './precontact-bank.ts'
import * as original from './team-bank.ts'
import * as replication from './fit-bank.ts'
import {transfer} from './capability-transfer.ts'
import { histories, challenges } from './capability-bank.ts'
import { createHash } from 'node:crypto'

const bank=readFileSync(new URL('./capability-bank.ts',import.meta.url))
const hash=createHash('sha256').update(bank).digest('hex')
assert.equal(hash,'e6754d5da9c0ecf0a26704881d286d9113f4efaddbaecd023268140783c0b6f0')
const check=process.argv.includes('--transfer')
const fit=process.argv.includes('--fit')
const fresh=process.argv.includes('--precontact')
const audit=process.argv.includes('--audit')
const withdrawals=[],opaque=[]
const team=fresh||fit||process.argv.includes('--team')
const {offers:newOffers,requests}=fresh?{offers:freshOffers,requests:allQueries}:fit?replication:original
const teamHash=createHash('sha256').update(readFileSync(new URL(fresh?'./precontact-bank.ts':fit?'./fit-bank.ts':'./team-bank.ts',import.meta.url))).digest('hex')
if(team)assert.equal(teamHash,fresh?'b4031eb7b0fc5de5e393367f6414ef23cd5857923a1e84f994d78e9517c662ee':fit?'3ef14bea231701a772a6865e6a0a765d5c83d6588787d69b409bc2e181c32fc4':'249b5022be9a0e5ee8dd31afd343fba30613c632769e82ec1cde90706321d14d')
const transferHash=createHash('sha256').update(readFileSync(new URL('./capability-transfer.ts',import.meta.url))).digest('hex')
assert.equal(transferHash,'ce746ffa34dd09bd5567ffbe86e2feaa372cfbf5e45dcafff5f1b1529632b8f3')
const proposals=JSON.parse(readFileSync(new URL('../tests/fixtures/capability-proposals.json',import.meta.url)))
assert.equal(proposals.length,histories.length)
const checkout=realpathSync(process.env.RESONANCE_CHECKOUT)
const dependencies=realpathSync(process.env.RESONANCE_DEPENDENCIES)
const {core,relay}=await packages(checkout,dependencies,desktopRevision)
const model=await matcher(core,checkout,dependencies,process.env.RESONANCE_MODELS)
// Freeze the projection for offline replay. The real browser uses the current month.
const epochAt=Date.UTC(2026,11,16)
async function publish(wording,index){
  const signal=await model.signal('offer',wording,epochAt)
  const keys=core.generateLeasedIndexKeyMaterialV1()
  const originalCommitment=core.createOriginalCommitmentV1(Buffer.from(wording),core.generateOriginalCommitmentKeyV1())
  const createdAt=Date.now()
  const record=core.createLeasedIndexV1({...signal,itemType:'offer',groupId:'public',derivationId:'capability-study',
    originalCommitment,createdAt,expiresAt:createdAt+600000},keys)
  const data=core.serializeLeasedIndexOperationV1(record)
  opaque.push(!Buffer.from(data).includes(wording))
  assert(opaque.at(-1))
  assert.equal(index.apply(data,createdAt).status,'accepted')
  return {id:record.publicationId,withdraw(){
    const now=Date.now()
    const op=core.createLeasedIndexWithdrawalV1(record,keys,now)
    assert.equal(index.apply(core.serializeLeasedIndexOperationV1(op),now).status,'accepted')
  }}
}
try{
  const queries=[]
  for(const [,wording] of team?requests:check?transfer:challenges)queries.push(await model.signal('need',wording,epochAt))
  const scores={}
  // Each scripted owner approves one new description for each independent run.
  // An abstention leaves the existing daily description unchanged.
  for(const arm of team?['team']:['onboarding','daily','review']){
    const index=new relay.LeasedIndexStore()
    const offers=[]
    const texts=team?newOffers:histories.map(([intro,daily],i)=>
      arm==='onboarding'?intro:arm==='daily'?daily:proposals[i]||daily)
    for(const wording of texts)offers.push(await publish(wording,index))
    const search=({fingerprint,fingerprintEpoch})=>index.matching.search(fingerprint,'need',offers.length,0.70,'public\n'+fingerprintEpoch)
    const rows=queries.map(q=>search(q).map(hit=>{
      const i=offers.findIndex(o=>o.id===hit.publicationId)
      assert(i>=0&&index.getActiveExactBytes(hit.publicationId,hit.generationId,Date.now()))
      return team?[i,Math.round(hit.similarity*512)]:i
    }))
    for(const offer of offers)offer.withdraw()
    for(const query of queries){
      withdrawals.push(search(query).length===0)
      assert(withdrawals.at(-1))
    }
    scores[arm]=rows
  }
  console.log(JSON.stringify(team?{hash:teamHash,rows:scores.team,...(audit?{withdrawals,opaque}:{})}:{hash,transferHash:check?transferHash:undefined,scores}))
}finally{await model.close()}
