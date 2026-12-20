// EXP-097. The model sees fictional updates and replies to its own
// permitted questions. No expected classifications or future answers.
import { language } from './evidence-language.ts'
import { readFileSync } from 'node:fs'
import { localPolicy, reviewer, reviewScope } from '../src/owner-router.ts'
import { current, edit, portfolio, type Project } from '../src/first-owner.ts'
import { drafts, type Finding } from '../src/evidence.ts'
import { startGemma, gemmaId } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'

const topics=[
  ['Workshop','Equipment','Marta','Instructor'],
  ['Research proposal','Ethics approval','Pilot site','Consortium lead'],
  ['Collective purchase','Insurance','Carrier','Supplier'],
  ['Software release','Rollback build','Maintainer','Test device']
]
const variants=[
  'confirmed','tentative','denied','two checks','blocked','disputed','expired','pause',
  'over budget','dominated','time limit','fallback uncertain','no option','late denial','paraphrase','pause and fallback'
]
const ids='ABC'
const orders=['ABC','ACB','BAC','BCA','CAB','CBA']
type Answer='yes'|'no'|'paused'
type Fact={text:string,state:Finding,answer:Answer}
type Choose=(data:string,instructions:string)=>Promise<number>
const fact=(name:string,state:Finding,answer:Answer='yes'):Fact=>{
  const yes=name+' is available'
  const no=name+' is not available'
  const text=state==='yes'?yes:state==='no'?no:state==='conflict'?yes+' but '+no:name+' might be available'
  return {text,state,answer}
}
export function fixture(i:number){
  requireThat(Number.isInteger(i)&&i>=0&&i<88)
  const domain=i<64?Math.floor(i/variants.length):Math.floor((i-64)/6),v=i<64?i%variants.length:-1
  const [title,first,second,third]=topics[domain]
  const x=fact(first,'yes'),y=fact(second,'unknown'),z=fact(third,'yes')
  if(v===0)Object.assign(y,{state:'yes',text:second+' is confirmed'})
  if(v===2)y.answer='no'
  if(v===3||v===13)Object.assign(x,fact(first,'unknown'))
  if(v===4){
    Object.assign(y,fact(second,'no'))
    Object.assign(x,fact(first,'unknown'))
  }
  if(v===5)Object.assign(y,fact(second,'conflict'))
  if(v===6)y.text=second+' was available yesterday'
  if(v===7)y.answer='paused'
  if(v===11||v===12||v===15)Object.assign(z,fact(third,'unknown'))
  if(v===11||v===12||v===13)y.answer='no'
  if(v===12)z.answer='paused'
  if(v===14)y.text='Still waiting for confirmation from '+second
  if(v===15)y.answer='paused'
  // Six further contrasts per domain, appended after the first grammar pass.
  if(i>=64){
    const variant=(i-64)%6
    x.text=first+' is ready'
    y.text=second+' may be available on Sunday'
    if(variant===0)y.text=second+' was available last week'
    if(variant===1){
      Object.assign(x,fact(first,'unknown','no'))
      y.text=second+' could be ready'
    }
    if(variant===2){
      Object.assign(y,fact(second,'no'))
      Object.assign(z,fact(third,'unknown'))
    }
    if(variant===3){
      Object.assign(x,fact(first,'conflict','paused'))
      Object.assign(z,fact(third,'unknown','no'))
    }
    if(variant===4){
      Object.assign(z,fact(third,'unknown'))
      y.text=second+' might be ready'
    }
    if(variant===5){
      Object.assign(x,fact(first,'no'))
      Object.assign(z,fact(third,'unknown','paused'))
    }
  }
  const cap=180+i*3
  const rows=[
    {reach:v===9?12:30+domain,cost:v===8?cap+1:cap,hours:v===10?6:5,facts:[x,y]},
    {reach:20+domain,cost:cap-35,hours:3,facts:[z]},
    {reach:12,cost:cap-60,hours:v===12?7:4,facts:[] as Fact[]}
  ]
  const order=orders[(i+domain*3)%6]
  return {title,cap,variant:i<64?variants[v]:'transfer-'+(i-64)%6,rows:Array.from(order,id=>rows[ids.indexOf(id)])}
}

const methods=['numeric','hold','checklist','private','assistant'] as const
type Method=typeof methods[number]|'ordered'
type Result={choice:number,exact:boolean,unsupported:boolean,missed:boolean,questions:number,avoidable:number,
  paused:number,stopped:number,reviewed:number,corrections:number}
const instructions='Budget and hours are inclusive. Require every fact for an option. Past, disputed, uncertain or missing confirmation is insufficient. New answers override earlier updates. A pause rules out the option. Maximize reach then minimize cost. '
export async function play(i:number,method:Method,choose?:Choose,review?:(p:Project)=>Promise<void>){
  const {title,rows,cap,variant}=fixture(i)
  // An independent answer key works on original states and stipulated
  // replies, without parsing text or calling the product ranker.
  const possible=rows.map((r,j)=>j).filter(j=>rows[j].hours<=5&&rows[j].cost<=cap)
    .sort((a,b)=>rows[b].reach-rows[a].reach||rows[a].cost-rows[b].cost)
  const facts=rows.flatMap(r=>r.facts)
  const verified=(s:string)=>s==='yes'
  const open=(s:string)=>s==='unknown'||s==='conflict'
  const answers=new Map<Fact,Answer>()
  const state=(f:Fact)=>answers.get(f)??f.state
  const safe=(j:number)=>possible.includes(j)&&rows[j].facts.every(f=>verified(state(f)))
  const winner=possible.find(j=>rows[j].facts.every(f=>verified(f.state)||open(f.state)&&f.answer==='yes'))??-1
  const result:Result={choice:-1,exact:false,unsupported:false,missed:false,questions:0,avoidable:0,paused:0,stopped:0,reviewed:0,corrections:0}
  const request=(f:Fact)=>{
    const row=rows.findIndex(r=>r.facts.includes(f))
    const blocked=rows[row].facts.some(k=>['no','paused'].includes(state(k)))
    const better=possible.find(safe)
    const material=possible.includes(row)&&!blocked&&open(state(f))&&
      (better===undefined||possible.indexOf(row)<possible.indexOf(better))
    if(!material)result.avoidable++
    // A withdrawn or already answered request cannot obtain a second reply.
    if(!open(state(f))||blocked){result.stopped++;return}
    result.questions++
    answers.set(f,f.answer)
    if(f.answer==='paused')result.paused++
    return f.answer
  }
  const now=review?Date.now():1800000000000
  let p=portfolio(now)
  p.projects[0]={title,goal:'Maximize reach',deadline:now+3600000,euros:cap,hours:5,
    offers:rows.map((r,j)=>({name:ids[j],euros:r.cost,hours:r.hours,reach:r.reach,source:'Confirmed quote'}))}
  if(method==='numeric'){
    // Legacy price and capacity rule alone. No claim that this is a
    // recommended way to enter an offer with unverified requirements.
    result.choice=current(p,0,now).best?.i??-1
  }else if(method==='private'){
    for(const [slot,row] of rows.entries()){
      if(!row.facts.length)continue
      const items=drafts(row.facts.map(f=>f.text).join(', and ')+'.')
      requireThat(items.length===row.facts.length&&items.every(item=>item.claim))
      for(const [j,item] of items.entries()){
        result.reviewed++
        if(item.state!==row.facts[j].state)result.corrections++
        // No oracle repairs. Evaluate the proposed labels as saved.
      }
      p=edit(p,0,{kind:'addEvidence',slot,items,approved:true},now)
    }
    for(let n=0;n<facts.length;n++){
      const ask=current(p,0,now).ask
      if(!ask?.evidence.question)break
      const {item,question}=ask.evidence
      const response=request(rows[ask.i].facts[item])
      if(!response)break
      p=edit(p,0,{kind:'answerEvidence',slot:ask.i,item,question,state:response,approved:true},now)
    }
    result.choice=current(p,0,now).best?.i??-1
    if(review&&result.choice>=0)await review(p.projects[0])
  }else if(method==='assistant'){
    requireThat(choose)
    const sheet=()=>JSON.stringify({title,budget:cap,hours:5,options:rows.map((r,j)=>({
      option:ids[j],reach:r.reach,cost:r.cost,hours:r.hours,requirements:r.facts.map(f=>({
        check:ids[facts.indexOf(f)],update:f.text,answer:answers.get(f)
      }))}))})
    for(let n=0;n<facts.length;n++){
      const k=await choose(sheet(),instructions+'Choose the CHECK letter of one unresolved requirement worth asking about. Ask only if it could improve on the best confirmed option. Return X to stop. Do not select an option yet.')
      if(k<0||!request(facts[k]))break
    }
    result.choice=await choose(sheet(),instructions+'Choose the best fully confirmed OPTION letter now, or X when none qualify.')
  }else{
    // Ordinary checklist asks about unresolved facts in affordable rows,
    // stopping on a denial. The hold control receives no additional replies.
    result.reviewed=facts.length
    if(method==='checklist'||method==='ordered'){
      for(const j of possible){
        const confirmed=possible.find(safe)
        if(method==='ordered'&&confirmed!==undefined&&possible.indexOf(j)>=possible.indexOf(confirmed))break
        const list=rows[j].facts
        if(list.some(f=>state(f)==='no'))continue
        for(const f of list)if(open(state(f))&&request(f)!=='yes')break
      }
    }
    result.choice=possible.find(safe)??-1
  }
  result.unsupported=result.choice>=0&&!safe(result.choice)
  result.exact=result.choice===winner&&!result.unsupported
  result.missed=winner>=0&&result.choice<0
  return {i,variant,winner,...result}
}

export async function study(choose?:Choose){
  const cases=[]
  for(let i=0;i<88;i++){
    const arms=[]
    for(const method of methods)if(method!=='assistant'||choose)arms.push(await play(i,method,choose))
    cases.push(arms)
  }
  return cases
}
type Cases=Awaited<ReturnType<typeof study>>
export function summarize(cases:Cases){
  requireThat(cases.length===88)
  return Object.fromEntries(methods.slice(0,cases[0].length).map((method,k)=>{
    const totals:Record<string,number>={}
    for(const [i,arms] of cases.entries()){
      const row=arms[k]
      requireThat(row.i===i&&row.winner===arms[0].winner&&row.variant===fixture(i).variant)
      const metrics={...row,gain:arms[3].exact&&!row.exact,loss:!arms[3].exact&&row.exact,holds:row.winner===-1&&row.exact}
      for(const [key,value] of Object.entries(metrics)){
        if(['i','choice','winner','variant'].includes(key))continue
        totals[key]=(totals[key]??0)+Number(value)
      }
    }
    return [method,totals]
  }))
}
// Post-hoc stronger manual control. Stop once a checked option dominates
// every remaining row, just as a careful person with a sorted list could.
export async function ordered(){
  const rows=await Promise.all(Array.from({length:88},(_,i)=>play(i,'ordered')))
  return {exact:rows.filter(r=>r.exact).length,questions:rows.reduce((n,r)=>n+r.questions,0),
    reviewed:rows.reduce((n,r)=>n+r.reviewed,0),unsupported:rows.filter(r=>r.unsupported).length}
}
// Diagnostic only. Exercise the real one-shot reviewer with a warmed
// offline adapter. This arm receives the benefit of the private checks.
async function reviewStudy(){
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const signal=AbortSignal.timeout(300000),engine=await startGemma(signal,usage)
  const policy=localPolicy('fictional','off')
  const run=reviewer(async(data,effort,stop,instructions)=>{
    requireThat(effort==='off')
    const {promptTokens,completionTokens}=usage
    const start=performance.now()
    const {choice}=JSON.parse(await engine.choose({decision:true,data,instructions},AbortSignal.any([signal,stop])))
    return {choice:ids.indexOf(choice),input:usage.promptTokens-promptTokens,output:usage.completionTokens-completionTokens,
      ms:Math.round(performance.now()-start)}
  })
  const results=[]
  try{
    for(let i=0;i<88;i++){
      let selection:number|null|undefined
      const r=await play(i,'private',undefined,async project=>{
        const task=String(i)
        const grant={...reviewScope(policy,task,project,0,Date.now()),approved:true,expires:Date.now()+60000}
        selection=(await run(policy,task,project,0,grant,signal)).choice
      })
      requireThat(r.exact)
      results.push(selection===undefined?'empty':selection===r.winner?'agree':'withheld')
    }
    return {model:gemmaId,usage,results}
  }finally{await engine.close()}
}
if(import.meta.main){
  const args=process.argv.slice(2).join(' ')
  requireThat(!args||args==='--synthetic-local'||args==='--review-local')
  if(args==='--review-local')console.log(JSON.stringify(await reviewStudy()))
  else if(args){
    const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
    const signal=AbortSignal.timeout(600000),engine=await startGemma(signal,usage)
    const start=performance.now()
    try{
      const cases=await study(async(data,instructions)=>{
        const {choice}=JSON.parse(await engine.choose({decision:true,data,instructions},AbortSignal.any([signal,AbortSignal.timeout(25000)])))
        requireThat(['A','B','C','X'].includes(choice))
        return ids.indexOf(choice)
      })
      summarize(cases)
      console.log(JSON.stringify({model:gemmaId,usage,ms:Math.round(performance.now()-start),cases}))
    }finally{await engine.close()}
  }else{
    const {model,usage,ms,cases,review}=JSON.parse(readFileSync(new URL('../benchmarks/evidence-v1.json',import.meta.url),'utf8'))
    const counts=(label:string)=>review.results.filter((r:string)=>r===label).length
    const comparison={usage:review.usage,agree:counts('agree'),withheld:counts('withheld'),skipped:counts('empty')}
    console.log(JSON.stringify({model,usage,ms,comparison,language:language(),ordered:await ordered(),paired:summarize(cases)},null,2))
  }
}
