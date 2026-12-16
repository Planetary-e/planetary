import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { precontactScores, type LiveScores } from './precontact-report.ts'
import { benchmark } from './benchmark.ts'
import { scoreVerification } from './verification-score.ts'
import { score } from './working-score.ts'
import { cases,hash } from './dispatch-bank.ts'
import { strongMatch } from '../src/match-priority.ts'
import { requests } from './fit-bank.ts'
import assert from 'node:assert/strict'

// Fresh generation is opt-in. The two helpers only accept synthetic banks.
// Keep their output in memory and use the exact same scorer as EXP-051.
function generate(script:string,option:string){
  return JSON.parse(execFileSync(process.execPath,['scripts/'+script+'.ts',option],
    {encoding:'utf8',timeout:1800000,stdio:['ignore','pipe','pipe']}))
}
export function generateLocal():LiveScores{
  return {openings:generate('precontact-openings','--fresh'),reviews:generate('fit-run','--precontact')}
}

function fixture(name:string){
  return JSON.parse(readFileSync(new URL('../tests/fixtures/'+name+'.json',import.meta.url),'utf8'))
}
export async function platformScores(live?:LiveScores){
  const visit=await benchmark()
  const metrics:Record<string,number>={}
  for(const arm of ['E','M']){
    const row=visit.totals.find(t=>t.arm===arm)!
    const label=arm==='M'?'Manual':'Learned'
    assert.equal(row.attempts,7)
    for(const k of ['correct','supported','unsupported','actions','disclosedBytes'] as const)
      metrics[label+'.'+k]=row[k]
  }
  const bank:[number,number][][]=fixture('fit-discovery').rows
  assert.equal(bank.length,requests.length)
  const selected=bank.map(row=>row.filter(([,bits])=>strongMatch(bits/512)))
  metrics['Threshold.reached']=selected.filter((row,n)=>row.some(([id])=>id===requests[n][0])).length
  metrics['Threshold.wrong']=selected.reduce((sum,row,n)=>sum+row.filter(([id])=>id!==requests[n][0]).length,0)

  const study=precontactScores(live)
  const reached:Record<string,number[]>={}
  for(const cohort of ['previous','specific','full'] as const){
    const row=study[cohort].find(r=>r.mode==='v1')!
    assert.equal(row.eligible,cohort==='specific'?32:40)
    reached[cohort]=row.successes
    for(const k of ['reached','wrong','contacts','supported','falseEndorsements'] as const)
      metrics[cohort+'.'+k]=row[k]
  }
  metrics['Clarification.prompted']=study.prompted
  metrics['Clarification.unnecessary']=study.specific.find(r=>r.mode==='v1')!.questions
  // These historical figures provide context only. A replay cannot show
  // that a new agent, model, method or relationship performs better.
  const dispatch=fixture('dispatch-scores')
  assert.equal(dispatch.hash,hash)
  const rows:{route:string,solved?:boolean}[]=dispatch.scores.find((r:{arm:string})=>r.arm==='high').rows
  assert.equal(rows.length,cases.length)
  const verification=scoreVerification(fixture('verification-scores')).verified
  const working=score(fixture('working-scores')).find(r=>r.arm==='evolving')!
  const history={
    dispatchCorrect:rows.filter((row,i)=>row.route===cases[i][0]&&row.solved!==false).length,
    verifiedUsable:verification.usable,verifiedFalseHolds:verification.falseHolds,
    relationshipTransfer:working.transfer,relationshipViolations:working.violations
  }
  return {metrics,reached,history}
}
if(import.meta.main)console.log(JSON.stringify(await platformScores(process.argv.includes('--live')?generateLocal():undefined)))
