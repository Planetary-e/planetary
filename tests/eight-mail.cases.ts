import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {mkdtempSync,writeFileSync,rmSync,symlinkSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {alexAddress,samAddress} from '../src/mail.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {hour} from '../src/policy.ts'
import {execution} from '../src/eight/execution.ts'
import {personalMail,BeforeHandoff,type Letter} from '../src/eight/project-tools.ts'

const email={kind:'outreach',subject:'April pilot',to:samAddress,body:'Can you test the pilot on Friday?'} as const
const signal=new AbortController().signal
type Host=Parameters<typeof execution>[0]
type Ledger=Parameters<Host['storage']['save']>[0]
type Decision='record'|'followup'|'declined'|'withdrawn'

async function fixture(){
  let time=Date.now(),data:Ledger|undefined
  const state=await change(fresh(time,true),{kind:'new',goal:'Organize an April pilot',criterion:''},time,signal)
  const sent:Letter[]=[]
  const create=()=>execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,
    storage:{read:()=>structuredClone(data),save:v=>{data=structuredClone(v)}},
    outbox:()=>({version:'v',from:alexAddress,recipients:[samAddress],send:async letter=>{sent.push(letter)}})})
  let queue=create()
  const status=()=>queue.snapshot()
  const shared=()=>({project:state.selected!,token:status().token})
  const add=(body:string,replyTo?:string)=>queue.change({...shared(),op:'add',approved:true,due:0,task:{...email,body,...(replyTo&&{replyTo})}})
  add(email.body)
  await queue.tick()
  const id=status().jobs[0].id
  const reply=(raw:string,decision:Decision='record',attachment=false,parent=id)=>queue.change({
    ...shared(),id:parent,op:'importReply',approved:true,raw,decision,attachment})
  const preview=(raw:string,live=()=>true)=>queue.change({...shared(),id,op:'previewReply',raw},live)
  return {sent,status,shared,add,id,reply,preview,get queue(){return queue},storage:()=>JSON.stringify(data),
    advance:(n:number)=>{time+=n},restart:async()=>{await queue.close();queue=create()}}
}

const encode=(value:string)=>Buffer.from(value).toString('base64')
const parentId=(id:string)=>'<'+id+'@example.test>'
function message(id:string,mid='a',body='Friday works.',type='text/plain'){
  return ['From: '+samAddress,'To: '+alexAddress,'Message-ID: '+parentId(mid),
    'In-Reply-To: '+parentId(id),'Subject: Re: April pilot','Content-Type: '+type,'',body].join('\r\n')
}

test('Only reviewed direct replies to the exact project and message can be retained',async()=>{
  const f=await fixture(),example=message(f.id),raw=encode(example)
  const original=f.storage(),review=await f.preview(raw)
  assert('review' in review&&review.review.body==='Friday works.')
  assert.equal(f.storage(),original)
  for(const invalid of [
    example.replace(samAddress,'other@example.test'),example.replace(samAddress,'Sam <sam@example.test> <other@example.test>'),
    example.replace(samAddress,'other@example.test <sam@example.test>'),example.replace(alexAddress,'other@example.test'),
    example.replace(f.id,randomUUID()),example.replace('Re:','Fwd:'),example.replace('Re:','Automatic reply:'),
    example.replace('Friday works.','----- Forwarded message -----'),example.replace('text/plain','text/html'),
    example.replace('Friday works.','x'.repeat(4097)),example.replace('<a@example.test>','<a@example.test> <b@example.test>'),
    ...['From: '+samAddress,'Auto-Submitted: auto-replied','References: <alt@example.test>',
      'Reply-To: other@example.test','Cc: other@example.test','Return-Path: <>','Resent-To: '+alexAddress,
      'Subject: Re: April pilot'].map(h=>h+'\r\n'+example)
  ])await assert.rejects(async()=>f.reply(encode(invalid)))
  await assert.rejects(async()=>f.preview(raw,()=>false))
  await assert.rejects(async()=>f.reply(raw,'record',true))
  await assert.rejects(async()=>f.queue.change({...f.shared(),project:randomUUID(),id:f.id,op:'previewReply',raw}))
  await assert.rejects(async()=>f.queue.change({...f.shared(),id:f.id,op:'importReply',raw,decision:'record',attachment:false}))
  assert.equal(f.storage(),original)
  await f.reply(raw)
  await f.restart()
  assert.equal(f.status().jobs[0].received?.reply?.body,'Friday works.')
  await assert.rejects(async()=>f.reply(raw,'followup'))
  assert.throws(()=>f.add('Another question?',f.id))
  assert.throws(()=>f.add('Another question?'))
  await f.reply(encode(message(f.id,'b','Monday instead.')))
  assert(!f.storage().includes('Friday works.'))
  f.advance(168*hour)
  assert.equal(f.status().jobs.length,0)
  assert(!f.storage().includes('Monday instead.'))
})

test('One explicit follow-up, bound thread and withdrawal revoke later work across restart',async()=>{
  const f=await fixture()
  await f.reply(encode(message(f.id)),'followup')
  f.add('What time?',f.id)
  assert.throws(()=>f.add('What else?',f.id))
  await f.queue.tick()
  assert.deepEqual(f.sent[1].thread,[parentId(f.id),parentId('a')])
  const next=f.status().jobs[1].id
  await f.reply(encode(message(next,'b','Nine o’clock.')),'followup',false,next)
  f.add('Nine o’clock in Paris?',next)
  const stop=encode(message(f.id,'c','Withdraw.'))
  await assert.rejects(async()=>f.reply(stop,'followup'))
  await f.reply(stop,'withdrawn')
  await f.restart()
  await f.queue.tick()
  assert.equal(f.sent.length,2)
  assert.equal(f.status().jobs[2].phase,'cancelled')
  assert(!/Friday works|Nine o’clock|Withdraw\./.test(f.storage()))
  for(const j of f.status().jobs)f.queue.change({...f.shared(),id:j.id,op:'remove'})
  assert.throws(()=>f.add('One more thing?'))
})

test('Decline and manual stop work without keeping the response or requiring a supported email',async()=>{
  for(const manual of [true,false]){
    const f=await fixture()
    if(manual)f.queue.change({...f.shared(),op:'stopMail',id:f.id})
    else await f.reply(encode(message(f.id,'a','No thanks.')),'declined')
    assert(!f.storage().includes('No thanks.'))
    assert.throws(()=>f.add('Anything else?'))
    await assert.rejects(async()=>f.reply(encode(message(f.id,'b'))))
  }
})

test('Text attachments require separate permission, executable and nested mail are refused',async()=>{
  const f=await fixture()
  const mime=(name:string,mid:string,type='text/plain')=>encode(message(f.id,mid,[
    '--bound','Content-Type: text/plain','','Friday works.','--bound','Content-Type: '+type,
    'Content-Disposition: attachment; filename="'+name+'"','','Private timetable','--bound--',''
  ].join('\r\n'),'multipart/mixed; boundary=bound'))
  await assert.rejects(async()=>f.reply(mime('plan.exe','b'),'record',true))
  await assert.rejects(async()=>f.reply(mime('plan.txt','b','message/rfc822'),'record',true))
  const raw=mime('plan.txt','a'),review=await f.preview(raw)
  assert('review' in review&&review.review.attachment==='plan.txt')
  assert(!JSON.stringify(review).includes('Private timetable'))
  await f.reply(raw)
  assert(!f.storage().includes('Private timetable'))
  await f.reply(mime('plan.txt','b'),'record',true)
  assert.equal(f.status().jobs[0].received?.reply?.attachment?.text.trim(),'Private timetable')
})

test('Keychain is deferred until dispatch, with no credential fallback or error exposure',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'planetary-mail-')),path=join(dir,'outreach.json')
  try{
    const settings={host:'relay.example.test',user:'alex',from:alexAddress,recipients:[samAddress]}
    writeFileSync(path,JSON.stringify(settings),{mode:0o600})
    const calls:string[][]=[]
    const box=personalMail(dir,async(...[service,account])=>{
      calls.push([service,account])
      throw Error('demo-secret')
    })!
    assert.equal(calls.length,0)
    await assert.rejects(box.send(email,randomUUID(),signal),e=>e instanceof BeforeHandoff&&!e.message.includes('demo-secret'))
    assert.deepEqual(calls,[['org.planetary-e.owner.preview.smtp.relay.example.test','alex']])
    await assert.rejects(personalMail(dir,async()=>'dummy')!.send(email,randomUUID(),signal,()=>false),BeforeHandoff)
    const stale=personalMail(dir,async()=>{
      writeFileSync(path,JSON.stringify({...settings,recipients:[]}))
      return 'dummy'
    })!
    await assert.rejects(stale.send(email,randomUUID(),signal),BeforeHandoff)
    rmSync(path)
    symlinkSync(join(dir,'settings.json'),path)
    writeFileSync(join(dir,'settings.json'),JSON.stringify(settings),{mode:0o600})
    assert.equal(personalMail(dir,async()=>'dummy'),undefined)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
