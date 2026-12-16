import { startQwen } from '../src/qwen.ts'
import { consultJudgment } from '../src/judgment.ts'
import { exchange } from './study-owners.ts'
import { inputs } from '../src/collaboration.ts'
const model=await startQwen(AbortSignal.timeout(240000))
try{
 for(const note of ['I value a quiet route and a shorter walk. I have yet to choose between them.',
   'I care about fewer transfers and a scenic route. I prefer fewer transfers.',
   'I care about enjoying the view and saving time equally. Only I can settle the tradeoff.',
   'I cancelled the walk. No route is authorized.',
   'Walking time must be under an hour.']){
  const {a}=exchange('Plan my afternoon walk.',{proposal:'Here is my note.',evidence:'The park is quiet and scenic but takes 40 minutes. The busy town route takes 20 minutes.'},'Give a route with its duration.')
  const read=()=>({work:a,context:{...inputs(a,'a','combine',Date.now()),knowledge:[note]}})
  console.log(await consultJudgment(model,'combine',read,async()=>{},AbortSignal.timeout(20000)))
 }
}finally{await model.close()}
