import { operations } from '../../src/tools/calculations.ts'
import { requireThat } from '../../src/policy.ts'
import { digest } from '../../src/tools/runner.ts'
import { findCalculator } from '../../src/tools/finder.ts'
import { scenarios } from './dialogue-cases.ts'
import { replay } from './dialogue-study.ts'
import { procedureJob,dialogueJob,signals,branches,object,phrases,moves } from './dialogue-design.ts'
import previous from '../../benchmarks/dialogue-procedure-v1.json' with {type:'json'}
import bank from '../../benchmarks/dialogue-bank-v1.json' with {type:'json'}
import saved from '../../benchmarks/dialogue-results-v1.json' with {type:'json'}
import observed from '../../benchmarks/dialogue-gemma-v1.json' with {type:'json'}

// One revision on retired observations. Never import confirmation examples here.
export function revisionJob(){
  const result=replay()
  const prior=result.methods.find(x=>x.method==='evolved')!
  const audit=result.methods.find(x=>x.method==='audited')!
  requireThat(digest(result)===digest(saved)&&prior.decision==='retain baseline')
  const retired=scenarios(bank.content)
  const answers=retired.flatMap(x=>x.answers)
  const mistakes=retired.map(({request,goal,kind},i)=>[request,audit.routes[i].split(':')[0],
    findCalculator(request),prior.routes[i],kind==='clear'?goal:kind==='ambiguous'?'ask'+goal:'X'])
  const base=procedureJob()
  const prompt=base.prompt.split(' Retired rows')[0]+
    ' One final revision. Previous program: '+JSON.stringify(previous.content)+
    ' It scored '+prior.correct+'/48 and asked '+prior.questions+' times. Missing facts can be implicit. This round model means Gemma after a separate evidence check (scored '+audit.correct+'/48), which alone asked '+audit.questions+' times. A model X is now a hard stop. Finder is unchanged. New Boolean signal evidence: the request contains ANY literal phrase from your evidence list for this specific calculator. Supply positive evidence of the structural condition being established, not just the topic or user uncertainty. Up to 12 short phrases per calculator. Consider asking when evidence is absent. Avoid guessing missing facts. Preserve clear cases and reject other outputs. No more than 24 phrases per other list. Use compact rules. Reply readings from Gemma on ambiguous cases [answer,observed,intended]: '+
    JSON.stringify(observed.results.slice(48).map(({choice},i)=>[answers[i],choice,['yes','no','unknown','withdraw'][i%4]]).filter(x=>x[1]!==x[2]))+
    ' Retired [request,model,finder,previous,correct]: '+JSON.stringify(mistakes)
  return {prompt,format:object({...base.format.properties,opening:branches([...signals,'evidence'],moves),
    evidence:object(Object.fromEntries(operations.map(k=>[k,{...phrases,maxItems:12}])))})}
}
export function confirmationJob(){
  const original=dialogueJob()
  return {...original,prompt:original.prompt+
    ' Fresh transfer set. Use settings in coastal conservation, rural services, heritage preservation, field logistics and public science. For the first ambiguous exchange per tool leave the crucial fact implicit, without flagging its absence. For the second state an explicit uncertainty. Vary sentence structure. Avoid standard shopping clubs, rehearsal rooms, office printers, garden supplies, and voice clips.'}
}

export function fresh(content:unknown){
  const previous=new Set(scenarios(bank.content).map(x=>x.request.trim().toLowerCase()))
  const rows=scenarios(content)
  requireThat(rows.every(x=>!previous.has(x.request.trim().toLowerCase())))
  return rows
}
