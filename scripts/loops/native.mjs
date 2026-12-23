// Diagnostic for the actual Mac local grammar, budget and four-role dispatcher.
// Kept separate from the matched raw text comparison.
import assert from 'node:assert/strict'
import {startMacGemma} from '../../src/qwen.ts'
import {dispatch,shared} from '../../src/dispatch.ts'
import {cases,score} from './cases.mjs'
import {analysisMs} from '../../src/effort.ts'
assert.deepEqual(process.argv.slice(2),['--synthetic-only'])
const config={effort:'high',loop:true}
const meter={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const now=()=>Math.round(performance.now())
const begin=now()
const engine=await startMacGemma(AbortSignal.timeout(1200000),meter,config)
console.log(JSON.stringify({mode:'native',startup:now()-begin}))
try{
  for(const test of cases.slice(0,8)){
    const {id,objective}=test
    const stages=[],prior={...meter},start=now()
    let reply='',reason='ok'
    try{
      const answer=await dispatch(shared(engine),()=>({objective,knowledge:[]}),AbortSignal.timeout(analysisMs(config)),
        stage=>stages.push(stage),undefined,undefined,{message:objective,reply(){}})
      reply=[answer.text,answer.question].filter(Boolean).join(' ')
    }catch{reason='dispatcher-rejected'}
    console.log(JSON.stringify({id,arm:'native',reason,stages,calls:meter.completed-prior.completed,
      input:meter.promptTokens-prior.promptTokens,output:meter.completionTokens-prior.completionTokens,
      elapsed:now()-start,...score(test,reply,'')}))
  }
}finally{await engine.close()}
