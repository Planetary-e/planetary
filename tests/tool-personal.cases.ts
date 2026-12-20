import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,readFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { databasePath } from '../src/storage.ts'
import { changeStudy,preview,studyView,liveStudy,type PersonalStudy } from '../src/tools/personal-advice.ts'
import { gemmaId } from '../src/effort.ts'
import type { Advice } from '../src/tools/advice.ts'

const now=Date.now()
const advice:Advice={route:'A',calls:2,model:gemmaId,input:500,output:34,ms:200,until:now+60000}
const start=()=>changeStudy(undefined,{kind:'startPersonalAdvice',approved:true},now)!
const approve=(s:PersonalStudy,number=1)=>changeStudy(s,{kind:'approveAdvice',number,approved:true},now)!
function rate(s:PersonalStudy,request:string,preferred:'ask'|'skip'|'suggest'){
  const result=preview(s,request,advice,now)!
  return changeStudy(s,{kind:'rateAdvice',preferred,receipt:result.result.receipt},now,result.pending)!
}
function trained(then:'ask'|'skip'='ask'){
  let s=start()
  for(const name of ['docks','port','museum','aquarium'])
    s=rate(s,'Unsure about '+name+' shift overlap in minutes',then)
  return rate(s,'Minutes of overlap at the hall today','suggest')
}

test('Personal advice · later distinct ratings required, separate permission and version check',()=>{
  let s=start()
  assert.throws(()=>approve(s))
  assert.throws(()=>changeStudy(s,{kind:'startPersonalAdvice',approved:true},now))
  s=rate(s,'Dock shifts 10 to 11','ask')
  assert.throws(()=>rate(s,'DOCK shifts 16 to 18!','ask'))
  s=rate(s,'Museum shifts','ask')
  assert.equal(s.candidate?.number,1)
  assert.throws(()=>approve(s))
  assert.equal(preview(s,'Gallery shifts',advice,now)!.shown.route,'A')
  s=rate(s,'Gallery shifts','ask')
  s=rate(s,'Hall shifts','ask')
  assert.throws(()=>approve(s))
  s=rate(s,'Same day shifts','suggest')
  assert.throws(()=>approve(s,2))
  assert.equal(studyView(s,now)?.candidate?.ready,true)
  const active=approve(s)
  assert.throws(()=>approve(active))
  const undo=changeStudy(active,{kind:'removeAdviceRating'},now)!
  assert.equal(undo.candidate?.number,2)
  assert.throws(()=>approve(undo))
  assert.throws(()=>approve(undo,2))
  assert.equal(preview(undo,'Park shifts',advice,now)!.shown.route,'A')
})

test('Personal advice · preserve refusals, questions, unrelated tools, usage cap and manual withdrawal',()=>{
  const s=approve(trained('skip'))
  for(const route of ['X','askA'] as const)assert.equal(preview(s,'Dock shifts',{...advice,route},now),undefined)
  assert.equal(preview(s,'Dock shifts',{...advice,route:'B'},now)!.shown.route,'B')
  assert.equal(preview(s,'Dock shifts today',advice,now)!.shown.route,'A')
  for(let i=0;i<8;i++)assert.equal(preview(s,'Dock shifts',advice,now)!.shown.route,'X')
  assert.equal(preview(s,'Dock shifts',advice,now)!.shown.route,'A')
  assert.equal(s.candidate?.used,8)
  const stopped=changeStudy(s,{kind:'stopPersonalAdvice'},now)!
  assert(!stopped.candidate)
  assert.throws(()=>rate(stopped,'Dock shifts','ask'))
  assert.equal(changeStudy(stopped,{kind:'forgetPersonalAdvice'},now),undefined)
})

test('Personal advice · a regression retires the broad rule and re-tests a narrower replacement',()=>{
  let s=trained()
  assert.deepEqual(s.candidate?.when,['missing'])
  for(const active of [false,true]){
    const after=rate(active?approve(s):s,'Plain shift overlap at the bridge','suggest')
    assert.deepEqual(after.lastFailure,{number:1,active})
    assert.deepEqual(after.candidate?.when,['uncertain'])
    assert.equal(after.candidate?.number,2)
    assert.throws(()=>approve(after,2))
    assert.equal(preview(after,'Unsure about two shifts',advice,now)!.shown.route,'A')
  }
  s=rate(approve(s),'New overlap','suggest')
  for(const request of ['Unsure about ferry','Unsure about morning'])s=rate(s,request,'ask')
  s=approve(rate(s,'Known shift overlap','suggest'),2)
  assert.equal(preview(s,'Unsure about afternoons',advice,now)!.shown.route,'askA')
  assert.equal(preview(s,'Confirmed overlap',advice,now)!.shown.route,'A')
  const duplicate=rate(s,'Unsure about morning','suggest')
  assert(duplicate.stopped&&!duplicate.candidate)
})

test('Personal advice · short-lived receipt, owner separation, caps, expiry and no raw text',()=>{
  const s=trained()
  const pending=preview(s,'Confidential canary at 07:30',advice,now)!.pending
  const command={kind:'rateAdvice',preferred:'ask',receipt:pending.receipt} as const
  assert.throws(()=>changeStudy(s,command,now))
  assert.throws(()=>changeStudy(start(),command,now,pending))
  assert.throws(()=>preview(s,'Another model',{...advice,model:'other'},now))
  assert.throws(()=>changeStudy(s,{...command,receipt:'wrong'},now,pending))
  assert.throws(()=>changeStudy(s,command,pending.until,pending))
  assert.throws(()=>changeStudy(s,command,now,{...pending,until:now}))
  assert.notEqual(pending.key,preview(start(),'Confidential canary at 07:30',advice,now)!.pending.key)
  const rated=changeStudy(s,command,now,pending)!
  for(const token of ['Confidential','canary','07:30',pending.receipt])assert(!JSON.stringify(rated).includes(token))
  for(const token of [rated.secret,pending.key])assert(!JSON.stringify(studyView(rated,now)).includes(token))
  for(const at of [now-1,s.until]){
    assert(!liveStudy(s,at))
    assert.throws(()=>preview(s,'Tentative',advice,at))
    assert(!studyView(s,at))
  }
  assert(!liveStudy({...s,version:'stale'},now))
  let full=approve(s)
  for(const name of 'abcdefghijklmnopqrs')full=rate(full,'Today at '+name,'suggest')
  assert.equal(full.examples.length,24)
  assert.throws(()=>rate(full,'Today at station','suggest'))
  assert(rate(full,'New shifts','suggest').stopped)
})

test('Personal advice · encrypted restart, expiry, reset and portfolio separation',()=>{
  const root=mkdtempSync(resolve(tmpdir(),'planetary-rule-'))
  const prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=root
  let time=now
  const open=()=>firstStore('first-owner',()=>time)
  let store=open()
  try{
    const original=JSON.stringify(store.initial)
    const s=approve(trained())
    store.savePersonal(s)
    store.save(store.initial)
    store.saveTools(store.tools())
    store.close()
    assert(!readFileSync(databasePath('a','first-owner','first-owner.sqlite')).includes(s.secret))
    store=open()
    assert.equal(JSON.stringify(store.initial),original)
    assert.deepEqual(store.personal(),s)
    store.save(store.initial,'erase')
    assert(!store.personal())
    store.savePersonal(s)
    time=s.until
    assert(!store.personal())
    store.close()
    time=now
    store=open()
    assert(!store.personal())
  }finally{
    store.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})

test('Personal advice · paired scheduling examples reveal both a gain and a lost suggestion',()=>{
  const s=approve(trained())
  const pairs=[
    ['How many minutes can the two catering crews work together?', 'askA'],
    ['Compare the door rota with the sound check. What is the shared window?', 'askA'],
    ['Today how long are the hall and the projector both free?', 'A'],
    ['What part of Friday can the delivery team and the host both attend?', 'A'],
    ['Both shifts are on June 12. How long do they overlap?', 'A'],
    ['I have a Tuesday shift but the second date is unknown. Can I calculate the overlap?', 'askA']
  ] as const
  let before=0,after=0,gains=0,losses=0
  for(const [request,expected] of pairs){
    const baseline=advice.route===expected
    const proposed=preview(s,request,advice,now)!.shown.route===expected
    before+=+baseline
    after+=+proposed
    gains+=+(!baseline&&proposed)
    losses+=+(baseline&&!proposed)
  }
  assert.deepEqual({before,after,gains,losses},{before:3,after:4,gains:2,losses:1})
})
