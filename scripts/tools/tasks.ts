import { describe,discover,goals,type Request } from '../../src/tools/contract.ts'
import { scenarios } from '../../src/tools/runner.ts'
import { requireThat } from '../../src/policy.ts'

export const tasks:Request[]=scenarios(10891,16).map((plan,i)=>({
  plan,goal:goals[(i%4+Math.floor(i/4))%2],reserve:plan.budget?i%5:0
}))
const keys=[...'abcd']
export function job(block:number,tools:boolean){
  requireThat(Number.isInteger(block)&&block>=0&&block<4)
  const cases=tasks.slice(4*block,4*block+4)
  const data=Object.fromEntries(cases.map(({plan,goal,reserve},i)=>[keys[i],{...plan,reserve,objective:describe(goal)}]))
  const instructions='Solve four independent fictional volunteer assignments. Four simultaneous activities must each have one different team. Rows are activities and columns are teams A B C D. Each cell gives [cost,attendance] or null for unavailable. Total cost plus reserve must not exceed budget. Follow the objective, breaking ties by lower cost then alphabetical assignment. '+
    (tools?'Choose the single local tool to call for each case. Return its exact id only. The host supplies the original data. Available tools '+JSON.stringify(goals.map(discover)):
      'Solve without tools. Return four letters per case in activity order or X if infeasible.')
  return {toolStudy:true,instructions,data:JSON.stringify(data)}
}
export function choices(answer:Record<string,unknown>,tools:boolean){
  requireThat(Object.keys(answer).sort().join()===keys.join())
  return keys.map(k=>{
    const v=answer[k]
    return typeof v==='string'&&(tools?goals.some(g=>discover(g).id===v):/^(?:X|[A-D]{4})$/.test(v))?v:'invalid'
  })
}
export type Response={input:number,output:number,ms:number,answers:string[]}
export async function collect(ask:(task:ReturnType<typeof job>,tools:boolean)=>Promise<Response>){
  for(let block=0;block<4;block++){
    for(const tools of block%2?[true,false]:[false,true]){
      console.log(JSON.stringify({block,tools,...await ask(job(block,tools),tools)}))
    }
  }
}
