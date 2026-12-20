// Synthetic use only. Run a private, disposable seven-day history or keep
// the resulting demonstration outside the repositories for a local preview.
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { change,display,fresh } from '../src/objective/workspace.ts'
import type { Category,ObjectiveAction } from '../src/objective/contract.ts'
import { correspond } from '../src/objective/letters.ts'
import { firstOwner } from './first-owner.ts'

const live=process.argv.includes('--gemma'),preview=process.argv.includes('--preview')
assert(process.argv.slice(2).every(a=>a==='--preview'||a==='--gemma'))
process.umask(0o077)
const root=mkdtempSync(join(tmpdir(),'planetary-week-'))
process.env.PLANETARY_RUNTIME=root
const day=86400000,start=Date.now()-6*day
let now=start,commands=0,practice=0
let book=firstStore('first-owner',()=>now)
book.saveWorkspace(fresh(now))
const signal=AbortSignal.timeout(240000)
const show=()=>display(book.workspace()!,now)
const work=()=>show().current!
const goal="I want to develop Planetary into a sustainable European open-source project. Help me understand the opportunities, identify research and commercial partners, prepare a funding strategy and organize the work without exceeding my available time and resources."
const criterion="A short brief with the eligible funding route, a partner shortlist and next actions within my budget."
const began=performance.now()
async function act(cmd:ObjectiveAction){
  const next=await change(book.workspace()!,cmd,now,signal)
  book.saveWorkspace(next)
  commands++
}
async function record(topic:string,text:string,source:string,replace='',category:Category='fact'){
  await act({kind:'record',text,source,topic,category,days:30,replace,attached:true,approved:true})
  return show().notes[0].id
}
function restart(){
  book.close()
  book=firstStore('first-owner',()=>now)
}
async function learn(title:string,test:string){
  const before=commands
  await act({kind:'new',goal:title,criterion:test})
  await act({kind:'need',need:'solo'})
  await act({kind:'addTask',text:'Verify '+test+' with independent evidence.'})
  for(const [at] of work().tasks.entries())await act({kind:'task',at,done:true})
  await act({kind:'finish',success:true,outcome:'Synthetic owner accepted the check.'})
  practice+=commands-before
}
async function simulate(){
  await act({kind:'new',goal,criterion})
  const main=work().id
  await act({kind:'need',need:'outside'})
  const firstMs=performance.now()-began
  const initial=work().report
  const resource=await record('resources','Planetary budget €900 and six founder hours this week. No advance payments.','Founder ledger','ledger')
  const old=await record('opportunity','Birch programme offers €12000 with no advance. Two institutions required.','Birch circular')
  await act({kind:'startProcedure',approved:true})
  await learn('Review the source licence alone','licence wording')
  now+=day
  await act({kind:'open',id:main})
  await record('lead','Luz Systems offered a commercial interview about an open pilot. No order.','Incoming commercial note','','observation')
  const r=work().contacts.find(p=>p.id==='fjord')!
  await act({kind:'invite',id:r.id,message:r.message,approved:true})
  const declined=work().replies.some(r=>r.status==='declined')
  const recovery=work().plan.strategy
  const question='Would you discuss a public pilot and the commercial constraints?'
  await act({kind:'letter',approved:true,question,recipient:'Mira'})
  const guest=await correspond(question,signal)
  assert(guest.text.includes('20 minutes'))
  const forgotten=await record('optional','Remove ARCHIVE72 from the draft.','Temporary reminder')
  now+=day
  await record('resources','Planetary budget €650 and four founder hours this week. No deposits.','Corrected ledger',resource)
  await record('priority','Prefer reproducible tests over marketing this week.','Founder decision','','preference')
  await learn('Check the prototype independently','partition logs')
  now+=day
  await act({kind:'open',id:main})
  await record('opportunity','Birch programme now requires €3000 in advance.','New circular')
  const blocked=work().catchUp.conflicts.includes('opportunity')&&!work().canFinish&&!work().canAsk
  await act({kind:'forgetNote',id:old})
  await record('technical','The Linux pilot fails on reconnection. Capture a public fault trace before replication.','Test notebook')
  const saved=work().goal
  restart()
  assert.equal(work().goal,saved)
  now+=day
  await learn('Audit the sponsor figures privately','sponsor totals')
  const candidate=show().procedure!.candidate!
  assert(candidate.ready)
  await act({kind:'procedure',action:{kind:'approve',version:candidate.version,approved:true}})
  now+=day
  await act({kind:'new',goal:'Check the family archive privately without sharing any files',criterion:'backup counts'})
  await act({kind:'need',need:'solo'})
  const task=work().suggestedTask!
  assert.equal(task,'Verify backup counts with independent evidence.')
  assert(!work().context.some(t=>t.includes('Birch programme')))
  await act({kind:'useTask',text:task,version:candidate.version})
  const transferred=work().tasks.some(t=>t.text===task)
  await act({kind:'procedure',action:{kind:'stop'}})
  const stopped=!show().procedure?.candidate&&show().procedure?.stopped
  await act({kind:'open',id:main})
  await act({kind:'forgetNote',id:forgotten})
  now+=day
  restart()
  // The simulated owner is the only party approving this explicit projection.
  const prompt='Which funding route should I investigate and why? Name a research partner and a concrete first step within my resources.'
  const input=work().context
  const before=performance.now()
  if(live)await act({kind:'ask',question:prompt,context:input,approved:true})
  const ms=performance.now()-before
  const answer=work().answer
  restart()
  assert.deepEqual(work().answer,answer)
  const final=work()
  const measures={
    resumed:final.id===main&&final.goal===goal&&final.criterion===criterion,
    priorRemoved:!JSON.stringify(show()).match(/€900|€12000|ARCHIVE72/),
    privateMail:!JSON.stringify(show()).includes(guest.text)&&!input.some(t=>t.includes('20 minutes')),
    resources:final.report.includes('€650')&&final.report.includes('four founder hours'),
    changedFunding:final.report.includes('€3000')&&final.report.includes('Cedar Commons'),
    partner:final.report.includes('Vale Lab')&&!final.contacts.some(c=>c.id==='fjord'),
    followUp:final.tasks.some(t=>!t.done)&&final.report.includes('public fault trace'),
    blocked,declined,transferred,stopped}
  // Secondary checks added after the initial rehearsal. Source register
  // coverage is weaker than an actual recommendation.
  console.log({advanceHeld:final.calculations.some(x=>x.includes('€2350 above the €650')),
    replacement:final.plan.strategy.includes('Ivo'),trialTask:final.tasks.some(t=>t.text.includes('fault trace'))})
  console.log({measures,commands,practice,firstMs,elapsedMs:performance.now()-began,usage:show().spent,
    initialSources:initial.includes('Cedar Commons'),recovery,input,answer:answer?.text,answerHold:answer?.held,answerMs:live?ms:null})
  assert(Object.values(measures).every(Boolean))
  if(preview)writeFileSync(join(root,'working-brief.txt'),final.report,{mode:0o600})
}
try{await simulate()}finally{book.close();if(!preview)rmSync(root,{recursive:true,force:true})}
if(preview){
  const app=await firstOwner(undefined,true)
  console.log('Private launcher · '+app.launcher)
  console.log('Private brief · '+join(root,'working-brief.txt'))
  for(const name of ['SIGINT','SIGTERM'])process.once(name,()=>void app.close())
}
