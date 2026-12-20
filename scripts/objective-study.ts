// Matched synthetic owner sessions. Never open a real owner store.
import assert from 'node:assert/strict'
import { change,display,fresh,type Workspace,type Services } from '../src/objective/workspace.ts'
import type { Check } from '../src/objective/learning.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { reason,type Request } from '../src/objective/reasoning.ts'
import { hour } from '../src/policy.ts'

const clock=Date.UTC(2026,11,20,10)
const live=process.argv.includes('--gemma')
const signal=AbortSignal.timeout(240000)
const research='I want to establish a European consortium to develop an open-source decentralized AI network. Help me identify appropriate research partners, complementary capabilities, funding opportunities and a realistic execution strategy. I have limited time and financial resources.'
const energy='I want to organize a community initiative to improve energy resilience through collective purchasing, shared knowledge and cooperation between households.'
const fact='For energy meetings the library requires a paper sign-in alternative and a quiet room.'
const order:Check[]=['fallback','source','limits','consent','review']
const output:string[]=[]

function scenario(initial:Workspace,time:number,planner?:Services['reason']){
  let s=structuredClone(initial),actions=0
  const view=()=>display(s,time)
  const current=()=>view().current!
  const act=async(cmd:ObjectiveAction)=>{
    s=await change(s,cmd,time,signal,{reason:planner})
    actions++
  }
  async function ask(name:string){
    const c=current().contacts.find(c=>c.name===name)
    assert(c)
    await act({kind:'invite',id:c.id,message:c.message,approved:true})
  }
  const plan=()=>act({kind:'reason',approved:true,context:current().context})
  async function adjust(){
    const start=actions
    for(const [to,check] of order.entries()){
      while(current().checks.indexOf(check)>to){
        const checks=[...current().checks],from=checks.findIndex(k=>k===check)
        checks.splice(from-1,0,...checks.splice(from,1))
        await act({kind:'order',checks})
      }
    }
    return actions-start
  }
  async function finish(){
    for(const [at,item] of current().tasks.entries())if(!item.done)await act({kind:'task',at,done:true})
    await act({kind:'finish',success:true,outcome:'A revised working brief with dependencies and follow-up checks.'})
  }
  return {view,current,state:()=>s,actions:()=>actions,act,ask,plan,adjust,finish}
}

const warm=scenario(fresh(clock),clock)
await warm.act({kind:'start',approved:true})
for(const goal of ['Prepare a repair workshop for the community','Test the Linux sensor release with a volunteer']){
  await warm.act({kind:'new',goal,criterion:'A readiness checklist with a backup.'})
  if(goal.includes('workshop')){
    await warm.ask('Noa')
    await warm.act({kind:'remember',id:'street',approved:true})
  }
  await warm.adjust()
  await warm.finish()
}
await warm.act({kind:'addNote',text:fact})
const founder=scenario(warm.state(),clock+hour)
await founder.act({kind:'new',goal:research,criterion:''})
await founder.act({kind:'confirm',criterion:'A two-site research brief with a test plan and funding route.'})
if(live)await founder.plan()
const before=founder.current().report
for(const evidence of ['Cedar Commons','Vale Lab','Estela','€2800 above','two independent EU institutions'])assert(before.includes(evidence))
await founder.ask('Alva')
assert.equal(founder.current().contacts[0].name,'Ivo')
await founder.ask('Ivo')
await founder.ask('Bea')
assert(founder.current().report.includes('third test site'))
await founder.adjust()
await founder.finish()
assert(founder.view().learning?.candidate?.ready)
await founder.act({kind:'learn',action:{kind:'approve',version:1,approved:true}})
output.push(founder.current().report)
console.log('First challenge', {ownerCommands:founder.actions(),contacts:founder.current().replies.length,
  declines:founder.current().replies.filter(r=>r.status==='declined').length,usage:founder.current().usage})
const learned=founder.state(),later=clock+2*hour
// This is an outside product-quality rubric, separate from the learner. It
// checks the availability of concrete evidence, never automatic goal success.
function score(report:string){
  return [/€456/,/warranty/i,/independent safety/i,/paper sign-in alternative/i,/3 more expressions/i,
    /45-minute/i,/No deposits authorized/i,/anonymous/i].filter(re=>re.test(report)).length
}
const shared:Workspace=fresh(clock)
shared.notes=structuredClone(learned.notes)
let request:Request|undefined,result:Awaited<ReturnType<typeof reason>>|undefined
async function matched(input:Request,signal:AbortSignal){
  if(!result){request=structuredClone(input);result=await reason(input,signal)}
  assert.deepEqual(input,request)
  return structuredClone(result)
}
const rows=[]
for(const arm of ['deterministic','cold','memory','procedure','relationships','combined','rollback']){
  const state=structuredClone(arm==='deterministic'||arm==='cold'?shared:learned)
  if(['memory','relationships'].includes(arm))delete state.learning
  if(['memory','procedure','rollback'].includes(arm))state.known=[]
  const trial=scenario(state,later,matched)
  if(arm==='rollback')await trial.act({kind:'learn',action:{kind:'stop'}})
  const start=performance.now()
  await trial.act({kind:'new',goal:energy,criterion:''})
  await trial.act({kind:'confirm',criterion:'A nonbinding feasibility brief and a place to share practical knowledge.'})
  if(live&&arm!=='deterministic')await trial.plan()
  const planMs=performance.now()-start
  if(live&&arm!=='deterministic')assert.equal(trial.current().usage?.calls,1)
  const first=trial.current().contacts[0]?.name
  const edits=await trial.adjust()
  const solo=score(trial.current().report)
  const startMail=performance.now()
  await trial.ask('Noa')
  const mailMs=performance.now()-startMail
  const plusEmail=score(trial.current().report)
  await trial.ask('Joel')
  const report=trial.current().report
  assert(!/Cedar Commons|Fjord|Estela|Vale Lab|P1942/.test(report))
  assert(report.includes('3 more expressions'))
  assert.equal(first,['relationships','combined'].includes(arm)?'Noa':'Joel')
  assert.equal(edits,['procedure','combined'].includes(arm)?0:3)
  await trial.finish()
  if(arm==='combined')output.push(trial.current().report)
  rows.push({arm,first,edits,solo,plusEmail,plusPeer:score(report),ownerCommands:trial.actions(),contacts:trial.current().replies.length,
    calls:trial.current().usage?.calls??0,planMs:Math.round(planMs),mailMs:Math.round(mailMs)})
}
console.table(rows)
if(result)console.log('One shared energy inference, exact request equality enforced.',result)
if(process.argv.includes('--briefs'))for(const report of output)console.log(report)
