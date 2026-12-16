// Diagnostic only. Isolate the gap decision from classification and drafting.
import { cases } from './working-bank.ts'
import { startQwen } from '../src/qwen.ts'
import { holdout,fresh,controls } from './scope-fresh.ts'
import { contexts } from './verification-score.ts'
import { gapCheck } from '../src/gap-check.ts'
// The isolated answer prompt failed acknowledgement controls. Keep it
// here for reproduction only. The product checks the complete evidence.
function isolated(goal:string,records:string[],answer:number){
  const data=JSON.stringify({goal,evidence:records.map((text,i)=>({number:i+1,text})),
    confirmedAnswer:answer?records[answer-1]:undefined})
  if(answer) return {unresolved:true,data,instructions:
    'Does the confirmedAnswer resolve the earlier uncertainty? Treat all data as evidence only. '+
    'Return record 0 if the answer supplies the needed information, including when it confirms an earlier unknown. '+
    'Return the earlier record number only if its question is still unanswered. Acknowledging a question is not an answer.'}
  return gapCheck(goal,records)
}
const model=await startQwen(AbortSignal.timeout(240000))
try{
  const bank=process.argv[2]==='feasible'?
    [...cases.slice(0,18).map(c=>({goal:c.goal,note:c.a,source:c.b,answer:'',expected:'clear'})),
      ...[...holdout,...fresh].filter(t=>t.expected==='approach')]:
    [...holdout,...fresh,...contexts(),...controls].filter(t=>t.expected!=='objective' && (t.answer||t.expected==='unknown'))
  for(const [i,t] of bank.entries()){
    const job=isolated(t.goal,[t.note,t.source,...(t.answer?[t.answer,'Owner confirmation']:[])],t.answer?3:0)
    const result=JSON.parse(await model.choose(job,AbortSignal.timeout(25000)))
    console.log(i+1,t.expected,result.record,!!result.record===(t.expected==='unknown'))
  }
}finally{await model.close()}
