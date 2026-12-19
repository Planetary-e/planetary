import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCipheriv,randomBytes } from 'node:crypto'
import { gemmaId } from '../src/effort.ts'
import { DatabaseSync } from 'node:sqlite'
import { catalogue,reviewJob,type Edit } from '../src/capabilities.ts'
import { hour } from '../src/policy.ts'
import { capabilityCue } from '../src/understanding.ts'
import { formatJob } from '../src/qwen.ts'
const start=new Date(2026,11,15,12).getTime()
const signal=()=>AbortSignal.timeout(3000)
const intro={action:'observe',origin:'onboarding',statement:'I repair organs. PRIVATE_FELT',approved:true} as const
const daily={...intro,origin:'interaction',statement:'I adjusted the keys on our pump organ.'} as const
const opt={action:'overnight',enabled:true} as const
const output=JSON.stringify({statement:'I adjust pump organ keys.'})
function setup(infer=async (_items:string[],_signal:AbortSignal)=>output){
  const db=new DatabaseSync(':memory:'), key=randomBytes(32)
  let now=start
  const open=(scope='a')=>catalogue(db,()=>key,scope,()=>now,infer)
  return {db,open,agent:open(),time:(at:number)=>{now=at}}
}
test('interaction cues keep limits, ignore goals, quotes and third-party claims',()=>{
  for(const s of ['I can tune a piano only on weekends.','Sé arreglar una radio.','I calibrated two sensors.']){
    assert.equal(capabilityCue(s),s)
  }
  for(const s of ['I need a violin teacher.','My sister can sew.', '“I can help”','I cannot translate.','I can not travel.','¿Puedo aprender esto?','I wanted to be a pilot.']){
    assert.equal(capabilityCue(s),undefined)
  }
})
test('onboarding and observations stay encrypted and bound to the workspace and revision',()=>{
  const {db,agent,open,time}=setup()
  for(const cmd of [{...intro,approved:false},{...intro,origin:'peer'},{...intro,publish:true},{...intro,statement:'x\ny'}]){
    assert.throws(()=>agent.edit(cmd as Edit,0))
  }
  const first=agent.edit(intro,0)
  assert(!first.entries[0].confirmed)
  assert.throws(()=>agent.edit(daily,0))
  const row=db.prepare('SELECT sealed FROM capability_vault').get()!
  assert(!Buffer.from(row.sealed as Uint8Array).includes('PRIVATE_FELT'))
  assert.throws(()=>open('b').current())
  assert.equal(open().current().entries[0].statement,intro.statement)
  time(start-1)
  assert.throws(()=>agent.current())
  time(start+1)
  db.exec('UPDATE capability_vault SET revision=revision+1')
  assert.throws(()=>agent.current())
})
test('a Qwen-era schedule is retired without losing evidence or invoking Gemma',async t=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  t.after(()=>db.close())
  let calls=0
  const agent=catalogue(db,()=>key,'a',()=>start,async()=>{calls++;return output})
  const prior=agent.edit(intro,0)
  // Persist the previous format with a due review but no model binding.
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from(JSON.stringify(['planetary.capabilities',1,'a',prior.revision])))
  const serialized=JSON.stringify({...prior,updated:start,next:start,until:start+hour})
  db.prepare('UPDATE capability_vault SET sealed=?').run(Buffer.concat([
    iv,cipher.update(serialized),cipher.final(),cipher.getAuthTag()]))
  await assert.rejects(agent.review(prior.revision,signal(),true))
  const current=agent.current()
  assert.equal(current.next,undefined)
  assert.equal(current.until,undefined)
  assert.deepEqual(current.entries,prior.entries)
  assert.equal(calls,0)
  assert.equal(agent.edit(opt,current.revision).nightlyModel,gemmaId)
})
test('opt-in review survives restart, uses only active evidence, never confirms and expires at earliest source',async()=>{
  const calls:string[][]=[]
  const {agent,time,open}=setup(async rows=>{calls.push(rows);return output})
  const [record]=agent.edit(intro,0).entries
  time(start+hour)
  agent.edit(daily,1)
  const hidden=agent.edit({...daily,statement:'UNSELECTED'},2).entries[2]
  agent.edit({action:'suspendSkill',id:hidden.id},3)
  await assert.rejects(agent.review(4,signal(),true))
  const policy=agent.edit(opt,4)
  assert.equal(policy.next,new Date(2026,11,16,2).getTime())
  await assert.rejects(agent.review(5,signal(),true))
  time(start+15*hour)
  const restarted=open()
  const after=await restarted.review(5,signal(),true)
  const learned=after.entries.at(-1)!
  assert.deepEqual(calls,[[intro.statement,daily.statement]])
  assert.equal(learned.expires,record.expires)
  assert.equal(learned.confirmed,undefined)
  assert.deepEqual(learned.evidence,after.entries.slice(0,2).map(c=>c.id))
  assert.equal(learned.origin,'review')
  await assert.rejects(agent.review(6,signal(),true))
  time(start+39*hour)
  await agent.review(6,signal(),true)
  assert.equal(calls.length,1)
  time(record.expires)
  assert.deepEqual(agent.current().entries.map(e=>e.statement),[daily.statement,'UNSELECTED'])
  time(start+169*hour)
  const end=agent.current()
  assert(!end.until&&!end.next&&!end.entries.length)
})
test('a late result cannot survive a pause, correction, deletion, withdrawal, cancellation or expiry',async()=>{
  for(const action of ['suspendSkill','confirmSkill','forgetSkill','disable','stop','expire'] as const){
    let release!:()=>void
    const {agent,time}=setup(async()=>{await new Promise<void>(resolve=>{release=resolve});return output})
    const id=agent.edit(intro,0).entries[0].id
    agent.edit(opt,1)
    time(start+15*hour)
    const control=new AbortController()
    const result=agent.review(2,control.signal,true)
    if(action==='stop')control.abort()
    else if(action==='expire')time(start+168*hour)
    else if(action==='disable')agent.edit({...opt,enabled:false},2)
    else if(action==='confirmSkill')agent.edit({action,id,statement:'Corrected',approved:true},2)
    else agent.edit({action,id},2)
    release()
    await assert.rejects(result)
    assert(!agent.current().entries.some(e=>e.origin==='review'))
  }
})
test('source changes invalidate confirmed derivatives and paused sources cannot be confirmed',async()=>{
  for(const action of ['suspendSkill','forgetSkill','confirmSkill'] as const){
    const {agent}=setup()
    const id=agent.edit(intro,0).entries[0].id
    const child=(await agent.review(1,signal())).entries[1]
    const approve={action:'confirmSkill',approved:true,statement:'I can adjust keys.'} as const
    agent.edit({...approve,id:child.id},2)
    agent.edit(action==='confirmSkill'?{...approve,id}:{action,id},3)
    assert(!agent.current().entries.some(c=>c.id===child.id))
    if(action==='suspendSkill')assert.throws(()=>agent.edit({...approve,id},4))
  }
})
test('bounded overnight reasoning rejects extra instructions, retains abstentions and limits the batch',async()=>{
  const job=formatJob(reviewJob([daily.statement]),{effort:'high',loop:false})
  assert(job.chat_template_kwargs.enable_thinking)
  const {agent}=setup(async items=>{
    assert.equal(items.length,4)
    return '{"statement":""}'
  })
  for(let i=0;i<5;i++)agent.edit({...daily,statement:daily.statement+i},i)
  const book=await agent.review(5,signal())
  assert.equal(book.entries.length,5)
  assert.equal(book.entries.filter(e=>e.reviewed).length,4)
  const other=setup(async()=>JSON.stringify({statement:'claim',publish:true})).agent
  other.edit(daily,0)
  await assert.rejects(other.review(1,signal()))
  assert.equal(other.current().revision,1)
})
test('copy is limited to a current confirmed statement, with no background or identity',()=>{
  const {agent,time}=setup()
  const [entry]=agent.edit(intro,0).entries
  assert.throws(()=>agent.copy(entry.id,1))
  const confirm={action:'confirmSkill',approved:true,id:entry.id,statement:'I repair organs.'} as const
  agent.edit(confirm,1)
  assert.deepEqual(agent.copy(entry.id,2),{statement:confirm.statement})
  agent.edit({...confirm,statement:'I adjust one model of pump organ.'},2)
  assert.throws(()=>agent.copy(entry.id,2))
  agent.edit({action:'suspendSkill',id:entry.id},3)
  assert.throws(()=>agent.copy(entry.id,4))
  agent.edit({action:'resumeSkill',id:entry.id},4)
  assert.equal(agent.copy(entry.id,5).statement,'I adjust one model of pump organ.')
  time(entry.expires)
  assert.throws(()=>agent.copy(entry.id,5))
})
