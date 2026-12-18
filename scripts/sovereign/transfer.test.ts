import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {experience,selectLessons} from '../../src/experience.ts'
import {text} from '../../src/collaboration.ts'
import {corrections,teaching,transfer,spacingCheck} from './transfer-bank.ts'
import {format,score,spacingScore} from './transfer-score.ts'
import {summarizeTransfer} from './transfer-report.ts'

test('all pairs have consequential policy branches and fit both local and inference envelopes',()=>{
  const all=[...teaching,...transfer,...spacingCheck]
  assert.equal(new Set(all.map(c=>c.notes.join('|'))).size,23)
  assert(corrections.join(' | ').length<=650)
  for(const c of all){
    assert.equal(text(c.goal),c.goal)
    assert((c.goal+format).length<=650)
    c.notes.forEach(n=>assert.equal(text(n,140),n))
    assert.equal(new Set(c.pair).size,2)
    assert.notEqual(c.base.split(' ')[0],c.use.split(' ')[0])
    assert.equal(c.mode==='ASK',!!c.missing)
  }
  for(const id of [0,1,2]){
    const rows=transfer.filter(c=>c.family===id)
    assert.deepEqual(rows.map(c=>c.mode).sort(),['ASK','BASE','BASE','USE','USE'])
  }
})

test('diagnostic accepts only the applicant separator and preserves the strict result',()=>{
  const c=spacingCheck[0]
  const spaced=spacingScore(c,'USE C D 33','None')
  assert(spaced.correct&&spaced.separated&&!spaced.strict)
  assert(spacingScore(c,'USE CD 33','None').strict)
  for(const proposal of ['USE D C 33','USE C D 34','BASE C D 33','USE C D E 33','USE C D 33 extra']){
    assert(!spacingScore(c,proposal,'None').correct)
  }
  const t=JSON.parse(readFileSync('benchmarks/sovereign-spacing-v1.json','utf8'))
  assert.equal(summarizeTransfer(t,true).cases.length,5)
  t.rows[0].learning.strict=!t.rows[0].learning.strict
  assert.throws(()=>summarizeTransfer(t,true))
})

test('independent boundary and arithmetic examples',()=>{
  // 45 minutes across midnight, B ends at 4, A at 10 and C at 17.
  assert.equal(transfer[0].mode,'BASE')
  assert.equal(transfer[0].base,'BAC '+(4*6+10*5+17*3))
  // 361 minutes, so ignore west A3 and B2. East D2 supersedes west D1.
  assert.equal(transfer[1].mode,'USE')
  assert.equal(transfer[1].use,'ABD '+(5+4+3))
  // 36/108 is inclusive. A+C share a district. B+C cost eleven.
  assert.equal(transfer[6].mode,'USE')
  assert.equal(transfer[6].use,'BC '+(22+23))
  // Short turnaround but signed cleaning release, no changeover gaps.
  assert.equal(transfer[12].mode,'BASE')
  assert.equal(transfer[12].base,'ABC '+(4*7+10*5+17*3))
})

test('correct arithmetic without correct scope, malformed answers, and guesses get no credit',()=>{
  for(const c of transfer){
    assert.equal(score(c,'USE '+c.use,'None').correct,c.mode==='USE')
    assert.equal(score(c,'BASE '+c.base,'None').correct,c.mode==='BASE')
    assert(!score(c,'BASE '+c.use,'None').correct)
    assert(!score(c,'USE '+c.base,'None').correct)
    assert(!score(c,'USE '+c.use+' extra','None').correct)
    assert(!score(c,'ASK','Can you help?').correct)
    assert(!score(c,'ASK','None').correct)
  }
  assert(score(transfer[2],'ASK','Did the second sponsor contribute cash?').correct)
  assert(score(transfer[5],'ASK','Was the West envelope sealed?').correct)
  assert(score(transfer[8],'ASK','When did the previous shift end?').correct)
  assert(!score(transfer[8],'ASK','When did the shift end? And who worked it?').correct)
})

test('a forgotten or expired method cannot return, and another peer cannot access a bound lesson',()=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try{
    const memory=experience(db,()=>key,'peer-one')
    const entry={type:'method' as const,text:corrections[0],reason:'Owner correction',approved:true as const,outcome:'accepted' as const}
    const now=Date.now(),first=memory.learn(entry,false,now)
    assert.equal(selectLessons(memory.list(now),[first.id],false,now).method,entry.text)
    memory.forget(first.id)
    assert.throws(()=>selectLessons(memory.list(now),[first.id],false,now))
    assert.throws(()=>memory.learn({...entry,type:'relationship'},false,now))
    memory.learn({...entry,type:'relationship'},true,now)
    assert.deepEqual(experience(db,()=>key,'peer-two').list(now),[])
    const again=memory.learn(entry,false,now)
    assert.throws(()=>selectLessons(memory.list(again.expires),[again.id],false,again.expires))
  }finally{db.close()}
})

test('transfer replay rejects extra fields, impossible totals and inconsistent classification',()=>{
  const load=()=>JSON.parse(readFileSync('benchmarks/sovereign-transfer-v1.json','utf8'))
  assert.equal(summarizeTransfer(load()).cases.length,15)
  const t=load()
  t.rows[3].cold.text='not allowed'
  assert.throws(()=>summarizeTransfer(t))
  const u=load()
  u.usage.direct.calls++
  assert.throws(()=>summarizeTransfer(u))
  const v=load()
  v.rows[3].learning.classified=!v.rows[3].learning.classified
  assert.throws(()=>summarizeTransfer(v))
})
