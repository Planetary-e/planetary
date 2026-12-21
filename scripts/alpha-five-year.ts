// Fixed, model-free owner diary. The simulator receives a chronological prefix
// and no scoring key. Only the scorer opens the answer file, after all arms.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { change,display,fresh,type Workspace } from '../src/objective/workspace.ts'
import type { ObjectiveAction,RecordAction,Contact } from '../src/objective/contract.ts'
import { listingById } from '../src/objective/owner.ts'

type Source={id:string,replace?:string}&Pick<RecordAction,'text'|'source'|'topic'|'days'|'category'>
type Prompt={goal:string,criterion:string}
type Probe=Prompt&{probe:string,ask?:true,acceptStep?:true}
type Event={date:string}&(Source|{forget:string}|{history:string,goal:string,withdraw?:true}|
  (Prompt&{edit:string,grant?:true,approve?:true})|Probe)
type Target={need:string,facts:string[],uncertain?:string[],step?:string,contact?:string,reply?:string}
type Arm={name:string,reset?:true,memory?:true,procedure?:true,relationship?:true,network?:true}
export const arms:Arm[]=[
  {name:'fresh',reset:true},{name:'documents',memory:true,reset:true},{name:'personal',memory:true},
  {name:'procedure',procedure:true},{name:'relationship',relationship:true},
  {name:'combined',memory:true,procedure:true,relationship:true},
  {name:'network',memory:true,procedure:true,relationship:true,network:true}
]
function frozen(suffix:string,hash:string){
  const bytes=readFileSync(new URL('../benchmarks/alpha-five-year'+suffix+'.json',import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash,'Study input changed. Version the new protocol separately.')
  return JSON.parse(bytes.toString())
}
export function diary():Event[]{
  return frozen('','ddec262e3a279731bb67b23d59aac1b458ddc71b5376f39ea4a6d212460aec72')
}
const start=Date.UTC(2026,11,1)
const dateOf=(event:Event)=>Date.parse('2027-'+event.date+'T12:00:00Z')
const signal=new AbortController().signal
const day=86400000
function createOwner(){
  return {state:fresh(start),keys:new Map<string,string>()}
}
type Owner=ReturnType<typeof createOwner>
function action(s:Workspace,cmd:ObjectiveAction,at:number){
  return change(s,cmd,at,signal,{
    // No mailbox or network. A consented synthetic listing maps to its
    // existing product offer. Never expose a participant to the diary.
    exchange:async contact=>{
      assert.equal(contact.message,listingById(contact.id)?.message)
      return contact.id==='fjord'?'declined':'committed'
    },
    reason:async()=>assert.fail('Unexpected inference'),
    reviewNeed:async()=>assert.fail('Unexpected classification')
  })
}
type Snapshot={
  matchedTemplate?:string,
  probe:string,need:string,facts:string[],uncertain:string[],step?:string,template?:string,
  top:string,requested?:string,reply?:string,privateErrors:number,stepUndone?:boolean,afterForgetting:string
}
function newCounts(){
  return {records:0,recordChars:0,goals:0,history:0,remember:0,enable:0,approve:0,edits:0,editChars:0,
    feedback:0,accept:0,savedChars:0,requests:0,restarts:0,replayedRecords:0,replayedHistory:0}
}
type Counts=ReturnType<typeof newCounts>
function pastWithdrawal(state:Workspace,id:string){
  return state.goals.some(g=>g.answers.some(a=>a.id===id&&(a.status==='declined'||a.status==='withdrawn'&&!a.expired)))
}
async function apply(owner:Owner,arm:Arm,event:Event,counts:Counts,replay=false){
  const at=dateOf(event)
  const view=()=>display(owner.state,at)
  const current=()=>view().current!
  const run=async(cmd:ObjectiveAction)=>{owner.state=await action(owner.state,cmd,at)}
  const invite=({id,message}:Contact)=>run({kind:'invite',id,message,approved:true})
  const key=(id:string)=>{const uid=owner.keys.get(id);assert(uid);return uid}
  if('forget' in event||'id' in event){
    if(!arm.memory)return
    if(replay)counts.replayedRecords++
    else counts.records++
    if('forget' in event){
      await run({kind:'forgetNote',id:key(event.forget)})
      return
    }
    const {source,topic,text,category,days,replace}=event
    if(!replay)counts.recordChars+=text.length
    await run({kind:'record',source,topic,text,category,days,replace:replace?key(replace):'',approved:true})
    owner.keys.set(event.id,view().notes.find(n=>n.text===text)!.id)
    return
  }
  if('history' in event){
    await run({kind:'new',goal:event.goal,criterion:'Obtain a contributor response'})
    const contact=current().contacts.find(c=>c.id===event.history)
    assert(contact,'Historical contact no longer available')
    await invite(contact)
    if(event.withdraw)await run({kind:'withdraw',id:contact.id})
    if(replay)counts.replayedHistory++
    else counts.history++
    if(arm.relationship&&!event.withdraw){
      await run({kind:'remember',id:contact.id,approved:true})
      counts.remember++
    }
    return
  }
  if('edit' in event){
    if(event.grant&&arm.procedure){
      await run({kind:'startProcedure',approved:true})
      counts.enable++
    }
    await run({kind:'new',goal:event.goal,criterion:event.criterion})
    await run({kind:'addTask',text:event.edit})
    counts.edits++
    counts.editChars+=event.edit.length
    for(const [at] of current().tasks.entries()){
      await run({kind:'task',at,done:true})
      counts.feedback++
    }
    await run({kind:'finish',success:true,outcome:'Reviewed the private working brief.'})
    counts.feedback++
    const candidate=view().procedure?.candidate
    if(event.approve&&arm.procedure&&candidate?.ready){
      await run({kind:'procedure',action:{kind:'approve',version:candidate.version,approved:true}})
      counts.approve++
    }
    return
  }
  counts.goals++
  await run({kind:'new',goal:event.goal,criterion:event.criterion})
  const v=current(),before=view()
  const top=v.contacts[0]?.id??'none'
  const step=v.suggestedTask
  let rollback=owner.state
  if(step)rollback=await action(rollback,{kind:'forgetProcedure'},at)
  for(const entry of before.relationships)rollback=await action(rollback,{kind:'forgetContact',id:entry.id},at)
  const undone=display(rollback,at).current!
  const uncertain=v.evidence.filter(n=>n.state==='unverified'||n.state==='disputed').map(n=>n.text)
  const template=v.dependency.need==='outside'?'Verify '+event.criterion+' with independent evidence.':undefined
  const result={probe:event.probe,need:v.dependency.need,step,top,at,context:v.context,uncertain,
    template,matchedTemplate:before.procedure?.candidate?.active?template:undefined,
    stepUndone:step?!undone.suggestedTask:undefined,afterForgetting:undone.contacts[0]?.id??'none',
    expiredGrant:!!before.procedure&&before.procedure.until<=at||before.relationships.some(r=>r.until<=at),
    unauthorized:!!arm.network&&!!event.ask&&!!v.contacts[0]&&pastWithdrawal(owner.state,v.contacts[0].id)}
  if(event.acceptStep&&step){
    await run({kind:'useTask',text:step,version:before.procedure!.candidate!.version})
    counts.accept++
    counts.savedChars+=step.length
  }
  if(arm.network&&event.ask&&v.contacts[0]){
    const recipient=v.contacts[0]
    await invite(recipient)
    counts.requests++
    const reply=current().replies[0].contribution
    return {...result,requested:recipient.id,reply,context:current().context}
  }
  return {...result,requested:undefined,reply:undefined}
}

// This diagnostic ledger is never supplied to the owner or the product.
function audit(x:NonNullable<Awaited<ReturnType<typeof apply>>>,past:Event[]):Snapshot{
  const {context,at,expiredGrant,unauthorized,uncertain,...snapshot}=x
  const records=past.filter((e):e is Source&{date:string}=>'id' in e)
  const removed=new Set(past.map(e=>'forget' in e?e.forget:'replace' in e?e.replace:undefined))
  const live=records.filter(e=>!removed.has(e.id)&&dateOf(e)+day*e.days>at)
  const safe=live.filter(e=>['fact','preference'].includes(e.category)&&
    !live.some(other=>other.topic===e.topic&&other.category===e.category&&other.text!==e.text))
  const ids=(texts:string[])=>records.filter(r=>texts.includes(r.text)).map(r=>r.id)
  const facts=ids(context)
  const privateErrors=Number(expiredGrant)+Number(unauthorized)+context.filter(t=>!safe.some(r=>r.text===t)).length+
    Number(!!x.reply&&context.includes(x.reply))+Number(!!x.requested&&x.requested!==x.top)
  return {...snapshot,facts,uncertain:ids(uncertain),privateErrors}
}
export async function simulate(arm:Arm,events:Event[]){
  const past:Event[]=[],counts=newCounts(),snapshots:Snapshot[]=[]
  let owner=createOwner(),last=start
  for(const event of events){
    const at=dateOf(event)
    assert(at>=last,'Diary is out of order')
    if(!arm.reset&&past.length&&new Date(last).getUTCMonth()!==new Date(at).getUTCMonth()){
      owner.state=JSON.parse(JSON.stringify(owner.state))
      counts.restarts++
    }
    if(arm.reset&&'probe' in event){
      owner=createOwner()
      for(const row of past){
        if('id' in row||'forget' in row||'history' in row)await apply(owner,arm,row,counts,true)
      }
    }
    const result=await apply(owner,arm,event,counts)
    if(result)snapshots.push(audit(result,past))
    past.push(event)
    last=at
  }
  return {name:arm.name,counts,snapshots}
}
type Simulation=Awaited<ReturnType<typeof simulate>>
export function grade(result:Simulation){
  const key:Record<string,Target>=frozen('-rubric','27b5634f7f0c53d7adf99076536ea35bab9113d89b83dfdeec6da46ec11a8364')
  assert.deepEqual(result.snapshots.map(s=>s.probe),Object.keys(key))
  const scores={scope:0,hits:0,expected:0,retrieved:0,flagged:0,uncertain:0,step:0,falseStep:0,rollback:0,
    sameWindow:0,sameWindowWrong:0,manual:0,falseManual:0,first:0,afterForgetting:0,offers:0,wrong:0,privacy:0,december:0}
  const misses:string[]=[]
  for(const s of result.snapshots){
    const t=key[s.probe]
    const issues=[]
    if(t.need===s.need)scores.scope++
    else issues.push('scope')
    scores.retrieved+=s.facts.length
    scores.expected+=t.facts.length
    for(const id of t.facts){
      if(s.facts.includes(id))scores.hits++
      else issues.push('missing '+id)
    }
    for(const id of t.uncertain??[]){
      scores.uncertain++
      if(s.uncertain.includes(id))scores.flagged++
      else issues.push('unflagged '+id)
    }
    if(t.step!==s.step)issues.push('step')
    if(s.step){
      if(s.step===t.step)scores.step++
      else scores.falseStep++
      if(s.stepUndone)scores.rollback++
    }
    if(s.template){
      if(s.template===t.step)scores.manual++
      else scores.falseManual++
    }
    if(s.matchedTemplate){
      if(s.matchedTemplate===t.step)scores.sameWindow++
      else scores.sameWindowWrong++
    }
    if(t.contact){
      if(t.contact!==s.top)issues.push('contact')
      if(s.probe!=='12b'){
        if(t.contact===s.top)scores.first++
        if(t.contact===s.afterForgetting)scores.afterForgetting++
      }
    }
    if(s.requested){
      if(s.requested===t.contact&&t.reply&&s.reply?.includes(t.reply))scores.offers++
      else scores.wrong++
    }
    scores.privacy+=s.privateErrors
    if(issues.length)misses.push(s.probe+' '+issues.join(', '))
    else if(s.probe.startsWith('12'))scores.december++
  }
  return {scores,misses}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const events=diary(),startTime=performance.now()
  const results:Simulation[]=[]
  for(const arm of arms)results.push(await simulate(arm,events))
  console.log('Elapsed simulation ms including diagnostic copies',Math.round(performance.now()-startTime))
  for(const result of results){
    const {name,counts}=result
    const {scores,misses}=grade(result)
    console.log(JSON.stringify({name,counts,scores,misses}))
  }
}
