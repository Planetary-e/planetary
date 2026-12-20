// Post-hoc paired diagnostics for the frozen Inés preference from EXP-115.
// The classifier gets the goal and criterion. Only the scorer reads the label.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { change,display,fresh,type Workspace,type Services } from '../src/objective/workspace.ts'
import type { Need } from '../src/objective/dependency.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import type { Check } from '../src/objective/learning.ts'
import archive from '../benchmarks/objective-dependency-results.json' with {type:'json'}

const now=Date.UTC(2026,11,20,13)
const bank=readFileSync(new URL('../benchmarks/objective-dependency-confirm.json',import.meta.url))
const inputs:{goal:string,criterion:string,expected:Need}[]=JSON.parse(bank.toString())
assert.equal(createHash('sha256').update(bank).digest('hex'),archive.confirmation.hash)
const step=(s:Workspace,cmd:ObjectiveAction,services?:Services)=>change(s,cmd,now,new AbortController().signal,services)
const view=(s:Workspace)=>display(s,now).current!
const basic:Check[]=['source','limits','consent','fallback','review']
const revised:Check[]=['fallback','source','limits','consent','review']
async function finish(s:Workspace){
  for(const [at] of view(s).tasks.entries())s=await step(s,{kind:'task',at,done:true})
  return step(s,{kind:'finish',success:true,outcome:'Reviewed the fictional readiness brief.'})
}
async function practice(delivery:boolean){
  let s=await step(fresh(now),delivery?{kind:'start',approved:true,delivery:true}:{kind:'start',approved:true})
  for(const goal of ['Recruit a volunteer for a repair workshop','Ask a volunteer to test the Linux release',
    'Build a European research consortium with two independent partners']){
    s=await step(s,{kind:'new',goal,criterion:'A readiness brief with checks for a backup contributor'})
    assert.equal(view(s).dependency.need,'outside')
    s=await step(s,{kind:'order',checks:revised})
    s=await finish(s)
  }
  return step(s,{kind:'learn',action:{kind:'approve',version:1,approved:true}})
}
const previous=await practice(false),trained=await practice(true)
const rollback=await step(trained,{kind:'learn',action:{kind:'stop'}})
const memory=await step(trained,{kind:'forgetLearning'})
const scores=new Map<string,{correct:number,moves:number,unwanted:number,missing:number,unsure:number}>()
function score(name:string,order:Check[],expected:Need){
  const row=scores.get(name)??{correct:0,moves:0,unwanted:0,missing:0,unsure:0}
  if(expected==='unclear')row.unsure+=Number(order[0]==='fallback')
  else if(order.join()===(expected==='solo'?basic:revised).join())row.correct++
  else{
    row.moves+=3
    if(expected==='outside')row.missing++
    else row.unwanted++
  }
  scores.set(name,row)
}
for(const [i,{goal,criterion,expected}] of inputs.entries()){
  const start=(state:Workspace)=>step(state,{kind:'new',goal,criterion})
  const need=archive.confirmation.revised[i] as Need
  assert(['solo','outside','unclear'].includes(need))
  const model=async(s:Workspace)=>{
    const state=await start(s)
    if(!view(state).dependency.canReview)return state
    return step(state,{kind:'reviewNeed',goal,criterion,approved:true},{
      reviewNeed:async input=>{
        assert.deepEqual(input,{goal,criterion})
        // Only replay the classification. No production service uses this double.
        return {need,evidence:'',input:0,output:0,ms:0}
      }
    })
  }
  const warm=await model(trained)
  const cold=await model(fresh(now))
  const reverted=await model(rollback)
  assert.deepEqual(view(warm).evidence,view(cold).evidence)
  assert.deepEqual(view(warm).tasks,view(cold).tasks)
  assert.deepEqual(view(reverted).checks,view(cold).checks)
  score('cold',view(cold).checks,expected)
  score('memory only',view(await model(memory)).checks,expected)
  score('directory rule',view(await model(previous)).checks,expected)
  score('saved always',revised,expected)
  score('delivery rule without AI',view(await start(trained)).checks,expected)
  score('delivery rule with Gemma replay',view(warm).checks,expected)
  score('manual rule with Gemma replay',need==='outside'?revised:basic,expected)
  score('rollback',view(reverted).checks,expected)
}
console.log('Clear cases',inputs.filter(c=>c.expected!=='unclear').length,'Ambiguous cases',inputs.filter(c=>c.expected==='unclear').length)
console.table(Object.fromEntries(scores))

// Same owner, new grant and method. The literal task is supplied by the
// fictional owner only during training and scored outside the learner.
const method=(criterion:string)=>'Compare '+criterion+' against two independent records.'
let s=await step(trained,{kind:'startProcedure',approved:true})
for(const [goal,criterion] of [
  ['Review the theatre accounts','the equipment fees'],
  ['Check our climbing notes','the route distances'],
  ['Calculate the recipe yield','the ingredient weights']
]){
  s=await step(s,{kind:'new',goal,criterion})
  s=await step(s,{kind:'addTask',text:method(criterion)})
  s=await finish(s)
}
s=await step(s,{kind:'procedure',action:{kind:'approve',approved:true,version:1}})
let characters=0,applied=0
for(const [goal,criterion] of [
  ['Audit the drainage design','the estimated pipe length'],
  ['Draft a research timeline','the archive dates'],
  ['Calculate my carbon footprint','the train distances'],
  ['Review the birth register','the family names']
]){
  const open=(state:Workspace)=>step(state,{kind:'new',goal,criterion})
  const manual=await open(await step(s,{kind:'forgetProcedure'}))
  const target=method(criterion)
  const ordinary=await step(manual,{kind:'addTask',text:target})
  const saved=await open(s)
  assert.equal(view(saved).suggestedTask,target)
  const next=await step(saved,{kind:'useTask',text:target,version:1})
  assert.equal(view(next).report,view(ordinary).report)
  characters+=target.length
  applied++
  s=await finish(next)
}
console.log('Verification transfer',{applied,characters,additionalModelCalls:0,accepted:display(s,now).procedure?.candidate?.accepted})
