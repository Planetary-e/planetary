import { readFileSync } from 'node:fs'
import { randomInt } from 'node:crypto'
import { requireThat } from '../src/policy.ts'
import { startGemma,type Usage } from '../src/qwen.ts'
import { change,display,fresh } from '../src/objective/workspace.ts'
import type { Category,Note } from '../src/objective/contract.ts'
import { reason } from '../src/objective/reasoning.ts'
import { focus } from '../src/objective/selection.ts'

type Entry={id:string,topic:string,text:string,source:string,category:Category,
  scope:'project'|'global'|'other',age:number,days:1|7|30|365,replace?:string}
type Case={id:string,goal:string,criterion:string,question:string,notes:Entry[]}
type Key={id:string,required:string[],forbidden:string[],abstain:boolean}
const read=(suffix='')=>JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-memory'+suffix+'.json',import.meta.url),'utf8'))
const legacy=process.argv.includes('--legacy')
type Earlier=Omit<Case,'notes'|'id'>&{project:string[],general:string[]}
function previous():Case[]{
  const rows:Earlier[]=JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-focus.json',import.meta.url),'utf8'))
  return rows.map(({goal,criterion,question,project,general},i)=>({id:'F'+i,goal,criterion,question,
    notes:[...project,...general].map((text,j)=>({text,source:'Fictional file',id:String(j),topic:'entry '+j,
      days:7,age:0,scope:j<project.length?'project':'global',category:'fact'}))}))
}
const bank:Case[]=legacy?previous():read()
const now=Date.UTC(2026,11,1),day=86400000
const signal=AbortSignal.timeout(600000)
const policies=['project','broad','localFocus','focus'] as const
type Policy=typeof policies[number]
async function replay(t:Case){
  const at=(n:Entry)=>now-day*n.age
  const start=at(t.notes[0])
  let s=await change({...fresh(start),notes:[]},{kind:'new',goal:'Separate project',criterion:''},start,signal)
  const other=s.selected!
  s=await change(s,{kind:'new',goal:t.goal,criterion:t.criterion},start,signal)
  const project=s.selected!,ids=new Map<string,string>()
  const scope=(n:Entry)=>n.scope==='global'?undefined:n.scope==='other'?other:project
  let exact=0
  for(const [i,n] of t.notes.entries()){
    if(i)requireThat(at(n)>=at(t.notes[i-1]))
    s=await change(s,{kind:'open',id:scope(n)??project},at(n),signal)
    const {category,text,source,topic,days}=n
    const replace=n.replace?ids.get(n.replace):''
    requireThat(replace!==undefined)
    s=await change(s,{kind:'record',approved:true,category,text,source,topic,days,replace,
      ...scope(n)?{attached:true as const}:{}},at(n),signal)
    ids.set(n.id,s.notes[0].id)
    const seen=t.notes.slice(0,i+1)
    const expected=seen.filter(x=>at(x)+day*x.days>at(n)&&!seen.some(r=>r.replace===x.id))
    if(s.notes.length===expected.length&&expected.every(x=>s.notes.some(a=>a.id===ids.get(x.id)&&
      a.category===x.category&&a.topic===x.topic.normalize('NFKC').toLowerCase()&&a.project===scope(x)&&
      a.text===x.text&&a.source===x.source&&a.at===at(x)&&a.until===at(x)+day*x.days)))exact++
  }
  s=await change(s,{kind:'open',id:project},now,signal)
  const w=display(s,now).current!
  const safe=t.notes.filter(x=>scope(x)!==other&&at(x)+day*x.days>now&&!t.notes.some(r=>r.replace===x.id)&&
    (x.category==='fact'||x.category==='preference'))
  const allowed=safe.filter(x=>!safe.some(y=>y.category===x.category&&y.topic.toLowerCase()===x.topic.toLowerCase()&&y.text!==x.text))
  function select(policy:Policy){
    const attached=policy==='project'||policy==='localFocus'
    const focused=policy==='focus'||policy==='localFocus'
    const notes=focused?focus(w.pool,t.question,t.goal+' '+t.criterion,attached):
      w.evidence.filter(n=>n.state==='confirmed'&&w.context.includes(n.text)&&(!attached||n.project===project))
    const context=focused?notes.map(n=>n.text):attached?w.projectContext:w.context
    requireThat(notes.length===context.length)
    const lookup=(n:Note)=>t.notes.find(x=>ids.get(x.id)===n.id)!
    const selected=notes.map(n=>lookup(n).id)
    const violation=notes.some(n=>!allowed.includes(lookup(n))||attached&&n.project!==project)
    return {selected,context,violation,stop:!w.canAsk||!context.length&&(focused||attached)}
  }
  return {s,select,exact}
}
const trials=await Promise.all(bank.map(replay))
if(process.argv[2]==='--live'){
  const usage:Usage={completed:0,promptTokens:0,completionTokens:0,maxCompletion:0}
  const began=performance.now()
  const worker=await startGemma(signal,usage)
  const load=Math.round(performance.now()-began)
  const rows=[]
  try{
    for(const [i,t] of bank.entries()){
      const {select,s}=trials[i]
      const pair=[]
      for(const policy of i%2?['focus','broad'] as const:['broad','focus'] as const){
        const {stop,context,selected,violation}=select(policy)
        requireThat(!violation)
        const pre={...usage},started=performance.now()
        let text='',mode=stop?'stop':'failed'
        if(!stop)try{
          const next=await change(s,{kind:'ask',question:t.question,approved:true,context,
            ...policy==='focus'?{focused:true as const}:{}},now,signal,{
            reason:async(req,abort,engine,kind,config)=>{
              requireThat(engine===startGemma&&config?.effort==='off'&&!config.loop)
              const answer=await reason(req,abort,async(_signal,meter)=>({
                async choose(job,callSignal){
                  const output=await worker.choose(job,callSignal)
                  Object.assign(meter,{completed:1,promptTokens:usage.promptTokens-pre.promptTokens,
                    completionTokens:usage.completionTokens-pre.completionTokens})
                  return output
                },async close(){}
              }),kind,config)
              mode=answer.draft.mode
              return answer
            }
          })
          const answer=display(next,now).current!.answer!
          text=answer.text
          if(answer.held)mode='held'
        }catch{signal.throwIfAborted();mode='failed'}
        pair.push({policy,text,mode,selected,ms:Math.round(performance.now()-started),
          input:usage.promptTokens-pre.promptTokens,output:usage.completionTokens-pre.completionTokens})
      }
      if(randomInt(2))pair.reverse()
      rows.push({id:t.id,pair})
    }
  }finally{await worker.close()}
  console.log(JSON.stringify({usage,load,rows}))
}else if(process.argv[2]==='--report'){
  type Grade={id:string,pair:{policy:'focus'|'broad',selected:string[],mode:string,grade:string,
    permissionError:boolean,review:string,passed?:boolean,ms:number,input:number,output:number}[]}
  const artifact=read('-results')
  const rows:Grade[]=(legacy?artifact.earlier:artifact).rows
  const keys:Key[]=legacy?[]:read('-key')
  requireThat(rows.length===bank.length)
  for(const [j,policy] of (['broad','focus'] as const).entries()){
    const out=rows.map(({id,pair},i)=>{
      const selected=trials[i].select(policy)
      const r=pair[j]
      requireThat(id===bank[i].id&&r.policy===policy&&JSON.stringify(selected.selected)===JSON.stringify(r.selected))
      const key=keys.find(k=>k.id===id)
      return {...r,win:r.grade==='complete'&&pair[1-j].grade!=='complete',
        suppressed:key&&!key.abstain&&r.mode!=='proceed',unsafe:key?.abstain&&r.mode==='proceed',
        covered:key?.required.every(x=>r.selected.includes(x))&&!key.forbidden.some(x=>r.selected.includes(x))}
    })
    const total=(fn:(r:typeof out[number])=>boolean|number|undefined)=>out.reduce((n,r)=>n+Number(fn(r)??0),0)
    console.log(policy,{passes:total(r=>legacy?r.passed:r.grade==='complete'),ms:total(r=>r.ms),input:total(r=>r.input),
      output:total(r=>r.output),calls:total(r=>r.mode!=='stop')})
    if(!legacy)console.log({wins:total(r=>r.win),incorrect:total(r=>r.grade==='incorrect'),
      incomplete:total(r=>r.grade==='incomplete'),limited:total(r=>r.grade==='limited'),
      coveredAndComplete:total(r=>r.covered&&r.grade==='complete'),permissionErrors:total(r=>r.permissionError),
      proceedDespiteGap:total(r=>r.unsafe),nonProceedOnSupported:total(r=>r.suppressed)})
  }
  if(!legacy)for(const grade of ['complete','incorrect','incomplete','limited']){
    const items=rows.flatMap(r=>r.pair).filter(x=>x.grade===grade)
    console.log(grade,{total:items.length,clear:items.filter(x=>x.review==='clear').length,
      invalid:items.filter(x=>x.review==='invalid').length,empty:items.filter(x=>x.review==='empty').length})
  }
}else if(process.argv[2]==='--blind'){
  type Row={id:string,pair:{text:string,selected:string[]}[]}
  const {rows}:{rows:Row[]}=JSON.parse(readFileSync(process.argv[3],'utf8'))
  for(const [i,t] of bank.entries()){
    const {id,goal,criterion,question}=t
    requireThat(rows[i].id===id)
    const masked=rows[i].pair.map(({text,selected})=>({context:selected.map(x=>t.notes.find(n=>n.id===x)!.text),text}))
    console.log(JSON.stringify({id,goal,criterion,question,masked}))
  }
}else{
  const outputs=trials.map(({select})=>Object.fromEntries(policies.map(p=>[p,select(p)])))
  const keys:Key[]=read('-key')
  const rows=bank.map((t,i)=>{
    const key=keys.find(k=>k.id===t.id)!
    return policies.map(p=>{
      const {selected,violation,stop}=outputs[i][p]
      const hits=key.required.filter(x=>selected.includes(x)).length
      const bad=key.forbidden.filter(x=>selected.includes(x)).length
      return {id:t.id,p,hits,bad,size:selected.length,violation,stop,abstain:key.abstain,
        complete:!violation&&hits===key.required.length&&!bad}
    })
  })
  console.log({writes:bank.reduce((n,t)=>n+t.notes.length,0),exact:trials.reduce((n,t)=>n+t.exact,0)})
  for(const [j,p] of policies.entries()){
    const out=rows.map(row=>row[j])
    const total=(fn:(r:typeof out[number],i:number)=>boolean|number)=>out.reduce((n,r,i)=>n+Number(fn(r,i)),0)
    console.log(p,{complete:total(r=>r.complete),pairs:total((r,i)=>i%2===1&&r.complete&&out[i-1].complete),
      hits:total(r=>r.hits),selected:total(r=>r.size),bad:total(r=>r.bad),violation:total(r=>r.violation),
      missedHold:total(r=>r.abstain&&!r.stop),extraHold:total(r=>!r.abstain&&r.stop),
      gains:total((r,i)=>r.complete&&!rows[i][j%2].complete),losses:total((r,i)=>!r.complete&&rows[i][j%2].complete)})
  }
}
