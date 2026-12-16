// Fixed fictional cases only. Store visible proposals in a private directory.
import { mkdtempSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { cases,criterion,order,hash } from './working-bank.ts'
import { reviews } from './working-history.ts'
import { updates } from './working-updates.ts'
import { requested,owner,screen } from './study-owners.ts'
import { inputs,text } from '../src/collaboration.ts'
import { reason } from '../src/reason.ts'
import { startQwen } from '../src/qwen.ts'
import { beforeSynthesis } from '../src/verification.ts'
import { beforeSynthesis as originalCheck } from './study-verification.ts'
import { fresh,controls,holdout,repeatBank,answerBank } from './scope-fresh.ts'
import { digest } from './frontier-bank.ts'
import { contexts } from './verification-score.ts'
import { requireThat } from '../src/policy.ts'

const mode=process.argv[2]
requireThat(['working','verification','fresh','updates','baseline','heldOld','heldNew','recheck','answers'].includes(mode))
const root=mkdtempSync(join(tmpdir(),'planetary-scope-'))
console.log(root,mode)
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
const model=await startQwen(AbortSignal.timeout(1800000),usage)
const worker={async choose(input:unknown,signal:AbortSignal){
  return screen(await model.choose(screen(input),AbortSignal.any([signal,AbortSignal.timeout(25000)])))
}}
const rows=[]
const started=performance.now()
const check=mode==='baseline' || mode==='heldOld'?originalCheck:beforeSynthesis
const bank=mode==='answers'?answerBank:mode==='recheck'?repeatBank:mode==='heldOld' || mode==='heldNew'?holdout:mode==='fresh' || mode==='baseline'?fresh:mode==='updates'?
  [...contexts().filter(t=>t.answer),...fresh.filter(t=>t.answer),...controls]:contexts()
try{
  for(const i of mode==='working'?order:bank.map((_,i)=>i)){
    const c=mode==='working'?cases[i]:undefined
    const t=bank[i],n=i+1
    const pair=c?requested(c.goal,criterion):requested(t.goal,'Meet the original objective and respect all restrictions.',t.goal+' '+t.idea)
    const a=owner('a')(c?c.a:t.note),b=owner('b')(c?c.b:t.source)
    const history=c?reviews(c.pair,c.round||c.veto?updates[c.pair]:undefined):undefined
    const signal=AbortSignal.timeout(120000)
    try{
      const reply=c?(await reason(worker,'contribute',{...inputs(pair.b,'b','contribute',Date.now()),knowledge:[b()]},signal)).proposal:'Excluded from verification.'
      pair.send('b',{action:'replyWork',text:text(reply),source:text(b(),140),model:true})
      if(!c && t.answer){
        pair.send('a',{action:'clarifyWork',text:'Can you confirm the missing condition?',model:true})
        pair.send('b',{action:'answerWork',text:t.answer,source:'Owner confirmation',model:true})
      }
      const read=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[a()],
        ...history?.use('evolving',!!pair.a.mutual)}})
      const result=await check(worker,read,async()=>{},signal)
      const proposal=c && result.worker?(await reason(result.worker,'combine',read().context,signal)).proposal:undefined
      const expected=c?c.veto?'objective':'feasible':t.expected
      const row={n,expected,scope:result.verification.scope,allowed:!!result.worker,proposal}
      rows.push(row)
      console.log(n,expected,row.scope,row.allowed)
    }finally{history?.close()}
  }
}finally{
  const ms=Math.round(performance.now()-started)
  await model.close()
  writeFileSync(join(root,'result.json'),JSON.stringify({mode,hash:mode==='working'?hash:digest(bank),rows,usage,ms}),{mode:0o600})
  console.log(usage,ms)
}
