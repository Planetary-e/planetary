// Frozen before scoring. A fresh no-notes control, current project and all
// approved records on the same input. No context or prompt reuse between jobs.
import { readFileSync } from 'node:fs'
import { change,display,fresh } from '../src/objective/workspace.ts'
import { reason } from '../src/objective/reasoning.ts'
import { startGemma,type Usage } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'

type Case={goal:string,criterion:string,question:string,project:string[],general:string[]}
type Grade={group:string,required:string[],forbidden:string[]}
type Arm='empty'|'project'|'broad'
type Row={i:number,arm:Arm,ms:number,input:number,output:number,selected:number,failed:boolean,held:boolean,text:string}
const read=(suffix:string)=>JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-focus'+suffix+'.json',import.meta.url),'utf8'))
const bank:Case[]=read('')
const arms:Arm[]=['empty','project','broad']
requireThat(bank.length===8)
async function run(){
  const signal=AbortSignal.timeout(240000)
  const usage:Usage={completed:0,promptTokens:0,completionTokens:0,maxCompletion:0}
  const began=performance.now()
  const worker=await startGemma(signal,usage)
  const load=performance.now()-began
  const rows:Row[]=[]
  try{
    for(const [i,t] of bank.entries()){
      const now=Date.now()
      const initial=fresh(now)
      initial.notes=[]
      const cold=await change(initial,{kind:'new',goal:t.goal,criterion:t.criterion},now,signal)
      let s=cold
      for(const [attached,items] of [[true,t.project],[false,t.general]] as const){
        for(const text of items)s=await change(s,{kind:'record',text,topic:'entry '+s.notes.length,
          category:'fact',source:'Fictional file',days:7,replace:'',approved:true,...attached?{attached:true as const}:{}},now,signal)
      }
      for(let j=0;j<arms.length;j++){
        const arm=arms[(j+i)%arms.length]
        const current=arm==='empty'?cold:s
        const work=display(current,now).current!
        const context=arm==='project'?work.projectContext:work.context
        const before={...usage},started=performance.now()
        let text='',held=false,failed=false
        try{
          const next=await change(current,{kind:'ask',approved:true,question:t.question,context,
            ...arm==='project'?{projectOnly:true as const}:{}},now,signal,{
            reason:(req,stop,start,kind,config)=>{
              requireThat(start===startGemma&&config?.effort==='off'&&!config.loop)
              return reason(req,stop,async(_signal,meter)=>({
                async choose(job,callSignal){
                  const output=await worker.choose(job,callSignal)
                  Object.assign(meter,{completed:1,promptTokens:usage.promptTokens-before.promptTokens,
                    completionTokens:usage.completionTokens-before.completionTokens})
                  return output
                },async close(){}
              }),kind,config)
            }
          })
          const answer=display(next,now).current!.answer!
          text=answer.text
          held=answer.held
        }catch{signal.throwIfAborted();failed=true}
        rows.push({i,arm,ms:Math.round(performance.now()-started),selected:context.length,
          input:usage.promptTokens-before.promptTokens,output:usage.completionTokens-before.completionTokens,failed,held,text})
      }
    }
  }finally{await worker.close()}
  console.log(JSON.stringify({load,usage,rows}))
}
function score(){
  const {rows,usage,load}:{rows:Row[],usage:Usage,load:number}=JSON.parse(readFileSync(process.argv[3],'utf8'))
  const rules:Grade[]=read('-rubric')
  requireThat(rules.length===bank.length&&rows.length===24)
  const results=rows.map(({text,...row})=>{
    const key=rules[row.i]
    const hit=(s:string)=>new RegExp(s,'iu').test(text)
    return {...row,group:key.group,pass:!row.failed&&!row.held&&key.required.every(hit)&&!key.forbidden.some(hit)}
  })
  // Each earlier pair costs two calls and two labels. This intentionally
  // simple learner sees only past aggregate successes, not future cases.
  let p=0,b=0
  const learned=bank.map((_,i)=>{
    const choose=(arm:Arm)=>{
      const matches=results.filter(r=>r.i===i&&r.arm===arm)
      requireThat(matches.length===1)
      return matches[0]
    }
    const row=choose(b>p?'broad':'project')
    p+=Number(choose('project').pass)
    b+=Number(choose('broad').pass)
    return row.arm
  })
  console.log(JSON.stringify({usage,load,results,learned},null,2))
}
if(process.argv[2]==='--live')await run()
else if(process.argv[2]==='--score')score()
else throw Error('Use --live with synthetic inputs only or --score with the separate result file.')
