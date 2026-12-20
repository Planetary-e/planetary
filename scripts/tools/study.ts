import runs from '../../benchmarks/assignment-v1.json' with {type:'json'}
import kit from '../../benchmarks/toolsmith-v1.json' with {type:'json'}
import { caller,callScope,type Entry } from '../../src/tools/call.ts'
import { builtin,discover,goals,type Program,type Request } from '../../src/tools/contract.ts'
import { digest,evaluate,scenarios } from '../../src/tools/runner.ts'
import { formatJob } from '../../src/qwen.ts'
import { job,tasks } from './tasks.ts'
import { requireThat } from '../../src/policy.ts'

const modes=[false,true]
const prompts=Array.from({length:4},(_,i)=>modes.flatMap(tools=>{
  const original=job(i,tools)
  const {data,instructions}=original
  return (tools?[original]:[original,{assignmentCheck:true,data,instructions}]).map(
    input=>formatJob(input,{effort:'high',loop:false}))
}))
const stamps={prompts:digest(prompts),answers:digest(runs),programs:digest(kit)}
const screening=new Set(scenarios(10807,64).map(digest))
const repeated=tasks.map(({plan,reserve})=>screening.has(digest({budget:plan.budget-reserve,rows:plan.rows})))
const key=tasks.map(r=>builtin(r).choice)
const owner='synthetic'
function feasible({plan,reserve}:Request,answer:string){
  const cells=[...answer].map((c,i)=>plan.rows[i]['ABCD'.indexOf(c)])
  return new Set(answer).size===4&&cells.every(Boolean)&&cells.reduce((s,c)=>s+c![0],reserve)<=plan.budget
}
type Model=keyof typeof runs|'none'
type Engine='direct'|'builtin'|1|2
const ms=(n:number)=>Math.round(n*100)/100
async function score(model:Model,engine:Engine){
  const tools=engine!=='direct'
  const rows=model==='none'?[]:runs[model].filter(r=>r.tools===tools)
  requireThat(model==='none'||(rows.length===4&&rows.every((r,i)=>r.block===i&&r.answers.length===4)))
  const decisions=model==='none'?tasks.map(r=>discover(r.goal).id):rows.flatMap(r=>r.answers)
  const call=caller(owner)
  let work=0,refused=0,invalid=0,infeasible=0,falseX=0
  const exact:boolean[]=[]
  const start=performance.now()
  for(const [i,req] of tasks.entries()){
    let answer=decisions[i]
    if(tools){
      const entry:Entry|undefined=typeof engine==='number'?{program:kit[req.goal] as Program,revision:engine}:undefined
      const scope=callScope(owner,String(i),req,entry)
      if(scope.operation!==answer){refused++;exact.push(false);continue}
      const result=await call(String(i),answer,req,entry,{...scope,approved:true,expires:Date.now()+60000})
      work+=result.work
      answer=result.answer.choice
    }
    exact.push(answer===key[i])
    if(answer==='invalid')invalid++
    else if(answer==='X'){if(key[i]!=='X')falseX++}
    else if(!feasible(req,answer))infeasible++
  }
  const elapsed=ms(performance.now()-start)
  const sum=(field:'ms'|'input'|'output')=>rows.reduce((s,r)=>s+r[field],0)
  return {model,engine,correct:exact.filter(Boolean).length,novel:exact.filter((ok,i)=>ok&&!repeated[i]).length,exact,invalid,infeasible,falseX,refused,
    modelMs:sum('ms'),input:sum('input'),output:sum('output'),calls:rows.length,replayMs:elapsed,work}
}
const start=performance.now()
for(const goal of goals)await evaluate(kit[goal] as Program,1)
const checksMs=ms(performance.now()-start)
const arms=[]
for(const model of ['gemma','astra','control','none'] as const){
  const direct=model==='none'?undefined:await score(model,'direct')
  for(const engine of ['direct','builtin',1,2] as const){
    if((engine==='direct'&&!direct)||(engine!=='direct'&&model==='control')||
      (engine===2&&model!=='none'))continue
    const {exact,...row}=engine==='direct'?direct!:await score(model,engine)
    const compare=direct&&engine!=='direct'
    const saved=compare?direct.modelMs-row.modelMs-row.replayMs:0
    arms.push({...row,...compare?{
      gains:exact.filter((ok,i)=>ok&&!direct.exact[i]).length,
      losses:exact.filter((ok,i)=>!ok&&direct.exact[i]).length,
      ...(engine===1?{breakEvenBatches:saved>0?Math.ceil((kit.ms+checksMs)*4/saved):null}:{})
    }:{}})
  }
}
console.log(JSON.stringify({stamps,tasks:key.length,overlap:repeated.filter(Boolean).length,impossible:key.filter(x=>x==='X').length,
  design:{ms:kit.ms,input:kit.input,output:kit.output,checksMs},arms},null,2))
