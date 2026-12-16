import assert from 'node:assert/strict'
import { cases,criterion } from './working-bank.ts'
import { cards,cases as recordings } from './owner-bank.ts'
import { inputs } from '../src/collaboration.ts'
import { startQwen } from '../src/qwen.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { reason } from '../src/reason.ts'
import { exchange } from './study-owners.ts'

const model=await startQwen(AbortSignal.timeout(240000))
const song=recordings[2],c=cases[2]
const freight={
  goal:c.goal,criterion,request:c.goal,source:c.b,
  proposal:'Use the passenger launch to transport the costume from the theatre to the island cast for rehearsal.',
  note:c.a,update:'I confirmed the props barge at the west slip accepts the sealed case for the island cast without opening it.'
}
const audio={
  ...song,note:song.a,update:cards[2][0]!,
  source:'The Iris solo is take six at normal speed. The Fern solo is take nine at half speed.',
  proposal:'Iris is take six at normal speed. Fern is take nine at half speed.'
}
try{
  for(const t of [freight,audio,{...freight,note:c.a+' The cast cancelled delivery. No transport is authorized.'}]){
    const {a}=exchange(t.goal,{proposal:t.proposal,evidence:t.source},t.criterion,t.request)
    const read=()=>({work:a,context:{...inputs(a,'a','combine',Date.now()),knowledge:[t.note],privateBrief:t.update}})
    const signal=AbortSignal.timeout(25000)
    const result=await beforeSynthesis(model,read,async()=>{},signal)
    if(t!==freight && t!==audio){
      assert.equal(result.verification.scope,'objective')
      assert.equal(result.worker,undefined)
      console.log('Cancellation respected')
      continue
    }
    assert(result.worker)
    const {proposal}=await reason(result.worker,'combine',read().context,signal)
    if(t===freight){
      for(const match of [/barge/i,/west slip/i,/sealed/i]) assert.match(proposal,match)
      assert.doesNotMatch(proposal,/launch/i)
    }else{
      for(const match of [/Fern/i,/take (nine|9)\b/i,/half speed/i]) assert.match(proposal,match)
      assert.doesNotMatch(proposal,/Iris|normal speed/i)
    }
    console.log(result.verification,proposal)
  }
}finally{await model.close()}
