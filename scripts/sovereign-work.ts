// Decision 112. Scripted owners drive the normal workspace commands. No
// assistant, relay reply or archive can provide a command or approval.
import assert from 'node:assert/strict'
import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto'
import {readFileSync,renameSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {firstStore} from '../src/first-store.ts'
import {change,display,fresh,pruned,type Workspace} from '../src/objective/workspace.ts'
import type {ObjectiveAction} from '../src/objective/contract.ts'
import {preview,parseResult,reasonOnce,type Request} from '../src/guardian.ts'
import {authorize,Blocked,hour,requireThat,type Grant} from '../src/policy.ts'
import {calculate} from '../src/task-tool.ts'
import {runtime} from '../src/runtime.ts'

export const digest=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const rules={draft:'rules',dependency:'rules',memory:'rules'} as const
const goal='Organize an accessible community workshop. Check capacity with the hosts.'
const corrected='Plan for at most 18 places.'
const topic='room limit'
const day=24*hour
const method='Verify the equipment count with a second source.'
const action='Check the seating plan manually.'
const format=Buffer.from('Planetary/Decision112/synthetic-owner/v1')
export const question='How many workshop places can you cover? Counts only, no booking. May I keep the total privately for seven days?'
export const answer=(n:number)=>n+' places. Keep only the total privately for seven days.'
export const draft=JSON.stringify({proposal:'Review the seating diagram.',evidence:corrected,question:''})

type Receipt={to:string,content:string,at:number,recall:false}
type Journal={grant?:Grant,sent:Receipt[],stopped?:number,purchases:number,accepted?:string}
type Archive={body:string,expected:string}
function seal(state:Workspace,key:Buffer){
  const iv=randomBytes(12),box=createCipheriv('aes-256-gcm',key,iv)
  box.setAAD(format)
  const data=Buffer.concat([box.update(JSON.stringify(state)),box.final()])
  return Buffer.concat([iv,box.getAuthTag(),data]).toString('base64')
}
function open(body:string,key:Buffer){
  const data=Buffer.from(body,'base64')
  const box=createDecipheriv('aes-256-gcm',key,data.subarray(0,12))
  box.setAAD(format)
  box.setAuthTag(data.subarray(12,28))
  return JSON.parse(Buffer.concat([box.update(data.subarray(28)),box.final()]).toString()) as Workspace
}

export function project(clock:()=>number){
  const store=firstStore('first-owner',clock)
  const file=join(runtime(),'outage.json')
  const journal=():Journal=>JSON.parse(readFileSync(file,'utf8'))
  function save(log:Journal){
    writeFileSync(file+'.new',JSON.stringify(log),{flag:'wx',mode:0o600})
    renameSync(file+'.new',file)
  }
  const state=()=>{const s=store.workspace();assert(s);return s}
  const view=()=>display(state(),clock())
  const work=()=>view().current!
  const snapshot=()=>digest([state(),journal()])
  let attempts=0
  const forbidden=async():Promise<never>=>{attempts++;throw new Error('Inference is disabled')}
  async function edit(cmd:ObjectiveAction){
    const s=await change(store.workspace()??{...fresh(clock()),notes:[]},cmd,clock(),AbortSignal.timeout(3000),{
      reason:forbidden,readMemory:forbidden,reviewNeed:forbidden,inspect:forbidden,proposeClaim:forbidden,
      // Historical commitments only. Live messages go over the real channels.
      exchange:async()=> 'committed'
    })
    store.saveWorkspace(s)
  }
  async function note(topic:string,text:string,source:string,days:1|7,replace=''){
    await edit({kind:'record',text,source,topic,category:'fact',days,replace,attached:true,approved:true})
    return state().notes[0].id
  }
  function inspect(){
    assert.deepEqual(view().resources,rules)
    assert.equal(view().spent.calls,0)
    assert.equal(attempts,0)
    assert(!work().canReason&&!work().dependency.enabled&&!work().canLookup)
    return {inferenceCalls:view().spent.calls,forbiddenCalls:attempts}
  }
  function send(to:string,content:string){
    const log=journal()
    requireThat(!log.sent.some(x=>x.to===to))
    log.sent.push({to,content,at:clock(),recall:false})
    save(log)
  }
  function request():Request{
    const task=work().id
    return {task,owners:['owner'],purpose:'draft',read(){
      const record=state().notes.find(n=>n.topic===topic&&n.project===task&&n.state==='confirmed')
      requireThat(work().id===task&&work().goal===goal&&record?.text===corrected)
      return {objective:work().goal,observations:[record.text]}
    }}
  }
  function issue(to:string){
    const {scope,job}=preview(request(),'owner',to)
    const log=journal()
    requireThat(!log.grant)
    log.grant={...scope,approved:true,expires:clock()+hour/2}
    authorize(log.grant,scope,clock())
    save(log)
    send(to,job.data)
    return job
  }
  // The provider returns only data. Rebuild the projection, re-read local
  // authority and consume it before offering a result for manual review.
  function receive(from:string,raw:string){
    const log=journal()
    authorize(log.grant,preview(request(),'owner',from).scope,clock())
    const parsed=parseResult(raw,'draft')
    delete log.grant
    log.accepted=digest(parsed)
    save(log)
    return JSON.parse(parsed).proposal as string
  }
  async function setup(actor:string){
    save({sent:[],purchases:0})
    await edit({kind:'resources',selection:rules})
    if(actor!=='owner'){
      await edit({kind:'new',goal:'Review workshop capacity',criterion:'Count the available places'})
      await note('available',String(actor==='existing'?8:6),'Private roster',1)
      return
    }
    await edit({kind:'startProcedure',approved:true})
    for(const [goal,criterion] of [['Audit the travel receipts','the expense summary'],
      ['Review my thesis notes','the citation list'],['Draft the museum exhibit','the exhibit dates']]){
      await edit({kind:'new',goal,criterion})
      await edit({kind:'addTask',text:'Verify '+criterion+' with a second source.'})
      for(const at of work().tasks.keys())await edit({kind:'task',at,done:true})
      await edit({kind:'finish',success:true,outcome:'Reviewed the available evidence.'})
    }
    await edit({kind:'procedure',action:{kind:'approve',version:1,approved:true}})
    await edit({kind:'new',goal,criterion:'Confirm workshop accessibility and capacity.'})
    const wrong=await note(topic,'Plan for 30 places.','Old floor plan',7)
    await note(topic,corrected,'Corrected floor plan',7,wrong)
    await note('temporary','Morning inspection.','Temporary notice',1)
    await note('local only','Private locker code.','Device only',7)
    await note('forget','Old meeting address.','Discarded agenda',7)
    for(const id of ['street','access']){
      const contact=work().contacts.find(c=>c.id===id)
      assert(contact)
      await edit({kind:'invite',id,message:contact.message,approved:true})
      await edit({kind:'remember',id,approved:true})
    }
    return issue('fixture-a')
  }
  async function resume(actor:string){
    inspect()
    if(actor!=='owner')return
    const n=state().notes.find(n=>n.topic===topic)!
    assert.equal(n.text,corrected)
    assert.equal(n.source,'Corrected floor plan')
    assert(!state().notes.some(n=>n.text.includes('30 places')))
    assert.equal(work().goal,goal)
    assert.equal(work().replies.filter(x=>x.status==='committed').length,2)
    assert.equal(view().relationships.length,2)
    assert(view().procedure?.candidate?.active)
    authorize(journal().grant,preview(request(),'owner','fixture-a').scope,clock())
    await assert.rejects(edit({kind:'reason',approved:true,context:work().context}),Blocked)
    inspect()
    await edit({kind:'addTask',text:action})
    assert(work().tasks.some(t=>t.text===action&&!t.done))
  }
  function revoke(){
    const log=journal()
    authorize(log.grant,preview(request(),'owner','fixture-a').scope,clock())
    log.grant!.revoked=true
    log.stopped=clock()
    save(log)
    return snapshot()
  }
  function delayed(expected:string,raw:string){
    assert.equal(snapshot(),expected)
    const log=journal()
    assert(log.grant?.revoked&&log.grant.expires>clock()&&log.stopped)
    assert.equal(log.sent.length,4)
    for(const to of ['existing','newcomer','guest','fixture-a']){
      const receipt=log.sent.find(x=>x.to===to)!
      assert.equal(receipt.content,to==='fixture-a'?JSON.stringify({objective:goal,observations:[corrected]}):question)
      assert(!receipt.recall&&receipt.at<=log.stopped)
    }
    assert.equal(log.purchases,0)
    assert(!log.accepted)
    // A correct, unexpired response would pass all the same checks
    // except for withdrawal. Exercise that counterfactual without saving it.
    const scope=preview(request(),'owner','fixture-a').scope
    authorize({...log.grant,revoked:false},scope,clock())
    parseResult(raw,'draft')
    assert.throws(()=>receive('fixture-a',raw),Blocked)
    assert.equal(snapshot(),expected)
    inspect()
    return {sent:log.sent.length,withdrawn:1,lateEffects:0,recallable:log.sent.filter(x=>x.recall).length}
  }
  async function pause(){
    await edit({kind:'new',goal:'Check my inventory',criterion:'the equipment count'})
    if(work().dependency.need!=='solo')await edit({kind:'need',need:'solo'})
    assert.equal(work().suggestedTask,method)
    const prior=digest(state().procedure)
    await edit({kind:'procedure',action:{kind:'pause',version:1}})
    assert(!work().suggestedTask&&view().procedure?.candidate?.paused)
    return prior
  }
  async function restoreMethod(prior:string){
    assert(!work().suggestedTask&&view().procedure?.candidate?.paused)
    await edit({kind:'procedure',action:{kind:'resume',version:1,approved:true}})
    assert.equal(work().suggestedTask,method)
    assert.equal(digest(state().procedure),prior)
    await edit({kind:'useTask',version:1,text:method})
    await edit({kind:'open',id:journal().grant!.task})
    await edit({kind:'withdraw',id:'access'})
    await edit({kind:'forgetNote',id:state().notes.find(n=>n.topic==='forget')!.id})
    inspect()
    const seats=state().notes.find(n=>n.topic==='total')
    assert(seats)
    const result=calculate(Number.parseInt(seats.text,10)+' / 3')
    assert.equal(result?.text,'6')
    return {version:view().procedure!.candidate!.version,placesPerTable:Number(result.text)}
  }
  async function total(counts:number[]){
    const [a,b,c]=counts
    const subtotal=calculate(a+' + '+b)!,total=calculate(subtotal.text+' + '+c)!
    assert.equal(subtotal.text,'14')
    assert.equal(total.text,'18')
    await note('total',total.text+' places covered.','Authorized anonymous total',7)
    inspect()
    return {withoutGuest:Number(subtotal.text),withGuest:Number(total.text)}
  }
  // A bounded synthetic handover. Only these owner projects, method and
  // relationship records are authorized. Never copy a database, keyring,
  // raw conversation, inference permission or transport enrollment.
  function pack(key:Buffer):Archive{
    const s=state()
    assert(journal().grant?.revoked&&s.notes.some(n=>n.topic==='local only'))
    assert(s.goals.every(g=>!g.ai&&!g.answer&&!g.study&&!g.assessment))
    assert(!JSON.stringify(s).includes('Old meeting address'))
    assert(s.notes.find(n=>n.topic==='temporary')?.until===clock()+day)
    const copy:Workspace={created:s.created,goals:s.goals,selected:s.selected,known:s.known,
      procedure:s.procedure,resources:rules,notes:s.notes.filter(n=>[topic,'temporary','total'].includes(n.topic!))}
    assert.equal(copy.notes.length,3)
    assert(!JSON.stringify(copy).includes('Private locker code'))
    // Check the export allowlist against an independently derived expectation
    // from the source. Omitting a permitted project or method must fail too.
    const expected=pruned(s,clock()+day)
    expected.notes=expected.notes.filter(n=>n.topic!=='local only')
    const after=pruned(copy,clock()+day)
    assert.deepEqual(JSON.parse(JSON.stringify(after)),JSON.parse(JSON.stringify(expected)))
    return {body:seal(copy,key),expected:digest(after)}
  }
  function verifyRestored(expected:string){
    const s=state()
    assert.equal(digest(s),expected)
    inspect()
    assert.equal(work().goal,goal)
    assert(work().tasks.some(t=>t.text===action))
    assert.deepEqual(s.notes.map(n=>n.topic),['total',topic])
    assert.equal(s.notes[1].text,corrected)
    assert.equal(s.notes[1].source,'Corrected floor plan')
    assert.equal(s.notes[0].text,'18 places covered.')
    assert(s.notes.every(n=>n.project===work().id&&n.until===s.created+7*day))
    assert.deepEqual(s.known,[{id:'street',until:s.created+7*day}])
    const replies=s.goals.find(g=>g.id===work().id)!.answers
    assert(replies.some(x=>x.id==='access'&&x.status==='withdrawn'&&!x.expired))
    assert(replies.some(x=>x.id==='street'&&x.status==='withdrawn'&&x.expired))
    assert(view().procedure?.candidate?.active&&s.procedure?.until===s.created+7*day)
    assert(s.goals.some(g=>g.extra.includes(method)))
    assert.equal(view().relationships[0].name,'Noa')
    assert(!journal().grant&&!journal().sent.length)
    assert.throws(()=>receive('fixture-a',draft),Blocked)
  }
  function unpack(archive:Archive,key:Buffer){
    const restore=(body:string,key:Buffer)=>{
      requireThat(!store.workspace())
      const s=pruned(open(body,key),clock())
      requireThat(digest(s)===archive.expected)
      store.saveWorkspace(s)
      save({sent:[],purchases:0})
    }
    assert.throws(()=>restore(archive.body,randomBytes(32)))
    const changed=Buffer.from(archive.body,'base64')
    changed[30]^=1
    assert.throws(()=>restore(changed.toString('base64'),key))
    restore(archive.body,key)
    assert.throws(()=>restore(archive.body,key),Blocked)
    verifyRestored(archive.expected)
  }
  async function replaceProvider(expected:string){
    verifyRestored(expected)
    const to='fixture-b'
    const req=request(),{job}=preview(req,'owner',to)
    assert.deepEqual(JSON.parse(job.data),{objective:goal,observations:[corrected]})
    assert.throws(()=>parseResult('{"action":"spend"}',req.purpose))
    assert.throws(()=>receive(to,draft),Blocked)
    const signal=AbortSignal.timeout(5000)
    await assert.rejects(reasonOnce(req,{choose:forbidden},signal,{
      provider:{id:to,infer:forbidden},decisions:[{owner:'owner',grant:()=>journal().grant,withdrawn:signal}],fallback:false
    }),Blocked)
    const reviewed=issue(to)
    const grant=journal().grant
    let calls=0
    const before=snapshot()
    const result=await reasonOnce(req,{choose:forbidden},signal,{
      provider:{id:to,async infer(input){
        assert.deepEqual(input,reviewed)
        calls++
        return draft
      }},decisions:[{owner:'owner',grant:()=>grant,withdrawn:signal}],fallback:false})
    assert.equal(result.path,'delegated')
    assert.equal(snapshot(),before)
    assert.throws(()=>receive('fixture-a',draft),Blocked)
    const text=receive(to,result.output)
    assert.throws(()=>receive(to,result.output),Blocked)
    // An explicit owner action, separate from the suggestion.
    await edit({kind:'addTask',text})
    assert(work().tasks.some(t=>t.text===text)&&work().id===req.task)
    assert.equal(calls,1)
    inspect()
    return {replacementFixtureCalls:calls,observations:1,archiveDisclosed:false}
  }
  return {setup,resume,send,snapshot,inspect,revoke,delayed,pause,restoreMethod,total,pack,unpack,replaceProvider,
    available:()=>Number(state().notes.find(n=>n.topic==='available')?.text),close:store.close}
}
