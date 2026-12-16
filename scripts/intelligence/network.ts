import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { offers,allQueries,requests } from '../precontact-bank.ts'
import { strongMatch,topMatches } from '../../src/match-priority.ts'
import { recorder,type Measures } from './measure.ts'

type Matches={opaque:boolean[],withdrawals:boolean[],hash:string,rows:[number,number][][]}
type Protocol='native'|'resonance'
type Delivery={revision:string,hardware:boolean,direct:boolean,rounds:number,
  results:Record<string,Record<Protocol,{successes:number,reviews:number,applicationAttempts:number}>>}

export function network(matches:Matches,delivery:Delivery){
  const rows:Measures={},record=recorder(rows)
  const fixture:Matches=JSON.parse(readFileSync('tests/fixtures/precontact-discovery.json','utf8'))
  assert.equal(matches.hash,fixture.hash)
  assert.equal(matches.rows.length,allQueries.length)
  // capability-discovery asserts leases, no literal wording in each signed
  // publication, successful withdrawals, and zero remaining hits per query.
  assert.equal(matches.opaque.length,offers.length)
  assert.equal(matches.withdrawals.length,allQueries.length)
  rows['Publication.literal wording absent']=matches.opaque
  rows['Publication.no residual hits']=matches.withdrawals
  for(const [i,hits] of matches.rows.entries()){
    assert.equal(new Set(hits.map(([id])=>id)).size,hits.length)
    const [target,need]=allQueries[i]
    const candidates=hits.map(([id,bits],k)=>{
      assert(Number.isInteger(id)&&id>=0&&id<offers.length&&Number.isInteger(bits)&&bits>=359&&bits<=512)
      assert(k===0||hits[k-1][1]>=bits)
      return {id:String(id),need,score:bits/512}
    })
    // Only the 64 specific requests carry an unambiguous original label.
    if(i>=requests.length)continue
    const top=topMatches(candidates)
    const strong=candidates.filter(c=>strongMatch(c.score))
    if(target>=0){
      record('Discovery.retrieved',candidates.some(c=>c.id===String(target)))
      record('Ranking.first including ties',top.has(String(target)))
      record('Threshold filtering.retained',strong.some(c=>c.id===String(target)))
    }else{
      record('Discovery.no irrelevant hit',!candidates.length)
      record('Ranking.no irrelevant top',!top.size)
      record('Threshold filtering.no irrelevant pass',!strong.length)
    }
  }
  assert.equal(delivery.hardware,false)
  assert.equal(delivery.direct,false)
  assert.equal(delivery.rounds,5)
  const conditions=['online','interrupted','lostAck','alternating','outboundOnly','routeLostAfterTask','relayDown','partition']
  assert.deepEqual(Object.keys(delivery.results).sort(),[...conditions].sort())
  const attempts={native:0,resonance:0}
  for(const protocol of ['native','resonance'] as const){
    for(const name of conditions){
      const {successes,reviews,applicationAttempts}=delivery.results[name][protocol]
      assert([successes,reviews,applicationAttempts].every(n=>Number.isSafeInteger(n)&&n>=0))
      assert(successes<=reviews&&reviews<=delivery.rounds)
      attempts[protocol]+=applicationAttempts
      // Only counts by condition are available. Never invent individual trial pairings.
      record('Network communication.'+protocol+' all five',successes===delivery.rounds)
    }
  }
  return {rows,attempts,revision:delivery.revision,
    deliveries:Object.fromEntries((['native','resonance'] as const).map(p=>[p,conditions.map(c=>delivery.results[c][p].successes)])),
    retrievalReproduced:matches.rows.filter((hits,i)=>JSON.stringify(hits)===JSON.stringify(fixture.rows[i])).length}
}
