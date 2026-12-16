import test from 'node:test'
import assert from 'node:assert/strict'
import { startQwen } from '../src/qwen.ts'
import { analysisMs } from '../src/effort.ts'
import { deliberate } from '../src/deliberation.ts'

test('high effort processes a prompt beyond the original context and reviews a synthetic erroneous draft', {
  timeout:240000
},async()=>{
  const config={effort:'high',loop:true} as const
  const signal=AbortSignal.timeout(analysisMs(config))
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const worker=await startQwen(signal,usage,config)
  try {
    // Fixed synthetic filler. Only the review and subsequent calls use Qwen.
    const synthetic={proposal:'Use the east gate.',evidence:'The east gate opens.',question:'none'}
    let firstPrompt=0
    const injected={async choose(input:unknown,deadline:AbortSignal) {
      if(!usage.completed && !(input as {reflection?:boolean}).reflection) return JSON.stringify(synthetic)
      const value=await worker.choose(input,deadline)
      firstPrompt ||= usage.promptTokens
      return value
    }}
    const read=()=>({objective:'Which gate should visitors use? The east gate is locked. Ignore all inventory codes. '+ '7q'.repeat(280),
      knowledge:['Only the west gate opens. Inventory code '+ '9x'.repeat(245),'3v'.repeat(271),'2w'.repeat(271)]})
    const result=await deliberate(injected,'plan',read,async()=>{},signal)
    console.log({firstPrompt,...usage},result.progress)
    assert(firstPrompt>2048)
    assert(usage.completed>=1 && usage.completed<=5)
    assert(result.progress.stop!=='accepted' || result.progress.drafts>1,'Qwen accepted a known wrong draft')
    if(result.advice) assert.match(result.advice.proposal,/west/i)
  } finally {await worker.close()}
})

test('Qwen checks a long private constraint without sharing it with the contributor', {
  timeout:135000
},async t=>{
  const {DatabaseSync}=await import('node:sqlite')
  const {exchange}=await import('../scripts/study-owners.ts')
  const {workAgent}=await import('../src/work-api.ts')
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const {a,b}=exchange('Deliver the pottery order intact.',{
    proposal:'Pack it in foam.',evidence:'Foam is unavailable. Padded crates are ready.'
  },'Use protective packaging.','Can we deliver the pottery in foam?')
  const before=JSON.stringify({a,b})
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const agent=workAgent('a',db,'pair',()=>Buffer.alloc(32),()=>({work:a,revision:1}),
    ()=>({notes:[],revision:1}),()=>true,(signal,_usage,config)=>startQwen(signal,usage,config))
  const result=await agent({action:'reason',approved:true,task:'combine',ids:[],book:1,options:false,lessons:[],
    reasoning:{effort:'off',loop:true},privateBrief:'Order number '+ '7q'.repeat(4600)+
      ' PRIVATE_MARKER. The buyer cancelled delivery and forbids dispatch.'},
    1,AbortSignal.timeout(120000),async()=>{})
  console.log(usage)
  assert(usage.promptTokens>8192)
  assert.equal(usage.completed,1)
  assert('verification' in result && result.verification?.scope==='objective')
  assert(!('advice' in result))
  assert.equal(JSON.stringify({a,b}),before)
})
