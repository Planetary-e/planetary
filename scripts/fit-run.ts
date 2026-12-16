import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { startQwen,modelId } from '../src/qwen.ts'
import { reviewFit } from '../src/applicability.ts'
import { strongMatch } from '../src/team.ts'
import { offers as freshOffers, allQueries } from './precontact-bank.ts'
import * as original from './team-bank.ts'
import * as replication from './fit-bank.ts'
const fresh=process.argv.includes('--precontact')
const fit=process.argv.includes('--fit')
const {offers,requests}=fresh?{offers:freshOffers,requests:allQueries}:fit?replication:original

const fixture=readFileSync(new URL(fresh?'../tests/fixtures/precontact-discovery.json':fit?'../tests/fixtures/fit-discovery.json':'../tests/fixtures/team-discovery.json',import.meta.url))
const {rows,hash}=JSON.parse(fixture.toString())
const digest=(bytes:Buffer)=>createHash('sha256').update(bytes).digest('hex')
assert.equal(hash,digest(readFileSync(new URL(fresh?'./precontact-bank.ts':fit?'./fit-bank.ts':'./team-bank.ts',import.meta.url))))
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const signal=AbortSignal.timeout(1800000)
const second=process.argv.includes('--second')
const effort=second?'medium':'off'
const quick=second?JSON.parse(readFileSync(new URL(fresh?'../tests/fixtures/precontact-review.json':fit?'../tests/fixtures/fit-new.json':'../tests/fixtures/fit-original.json',import.meta.url),'utf8')):undefined
if(second)assert.equal(quick.fixture,digest(fixture))
const worker=await startQwen(signal,usage,{effort,loop:false})
const results:string[][]=[]
try{
  for(const [n,[,need]] of requests.entries()){
    const decisions:string[]=[]
    for(const [i,[id,bits]] of rows[n].entries()){
      // Only a highest-ranked hit can be selected in this study. Include ties.
      if(fresh&&bits!==rows[n][0][1]){
        decisions.push('skip')
        continue
      }
      if(second&&(!strongMatch(bits/512)||quick.results[n][i]==='supported')){
        decisions.push('skip')
        continue
      }
      const {verdict}=await reviewFit(worker,need,offers[id],signal)
      decisions.push(verdict)
    }
    results.push(decisions)
    console.error(n,decisions.join(' '))
  }
}finally{await worker.close()}
console.log(JSON.stringify({modelId,effort,fixture:digest(fixture),usage,results}))
