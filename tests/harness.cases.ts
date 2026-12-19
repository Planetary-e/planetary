import test from 'node:test'
import assert from 'node:assert/strict'
import { currentMethod, decideMethod, observe, ranking, restoreMethod, startHarness } from '../src/harness.ts'
import type { Memory } from '../src/understanding.ts'

const notes: Memory[] = ['Garden meetings are indoors','Garden lighting costs €22','Garden parking is free']
  .map((text,i) => ({ id:String(i),text,kind:'knowledge',source:'confirmed',created:0,updated:1,expires:10,paused:false }))
function row(query:string, visible=notes, now=2) {
  return ranking({text:'I need garden '+query},visible,now)
}
function propose() {
  const first = observe(startHarness(),1,row('lighting prices').feedback('1'))
  return observe(first,2,row('parking details').feedback('2'))
}
function checked() {
  const third = observe(propose(),3,row('lighting costs').feedback('1'))
  return observe(third,4,row('meetings').feedback('0'))
}

test('Harness Evolution keeps the original through replay and unseen checks until approval',()=>{
  const candidate = propose()
  assert.equal(candidate.proposal?.method,'overlap')
  assert.throws(()=>decideMethod(candidate,'approved'))
  assert.throws(()=>observe(candidate,2,row('parking').feedback('2')))
  const state = checked()
  assert.equal(currentMethod(state),'original')
  assert.deepEqual(state.proposal?.check,{wins:1,losses:0,count:2})
  assert.throws(()=>observe(state,5,row('lighting').feedback('1')))
  assert.equal(currentMethod(decideMethod(state,'declined')),'original')
  const active = decideMethod(state,'approved')
  assert.equal(row('parking charges').order(currentMethod(active))[0].id,'2')
  assert.equal(row('parking charges').order(currentMethod(startHarness()))[0].id,'0')
  assert.equal(currentMethod(restoreMethod(active)),'original')
  assert.equal(currentMethod(active),'overlap')
  assert.doesNotMatch(JSON.stringify(active),/Garden|parking|€22/)
})

test('a later loss blocks adoption or restores the previous version and stops learning',()=>{
  const loss = row('meetings before lighting costs').feedback('0')
  const check = observe(propose(),3,row('lighting').feedback('1'))
  const rejected = observe(check,4,loss)
  assert.equal(rejected.history[0].decision,'rejected')
  assert.throws(()=>decideMethod(rejected,'approved'))
  const active = decideMethod(checked(),'approved')
  const better = observe(active,5,row('parking charges').feedback('2'))
  assert.equal(better.monitor.wins,1)
  const restored = observe(better,6,loss)
  assert.deepEqual(restored.history.map(r=>r.decision),['approved','regression'])
  assert.equal(currentMethod(restored),'original')
  assert.throws(()=>observe(restored,7,loss))
})

test('ties, inactive, withheld and expired notes cannot create a learning opportunity',()=>{
  const match = row('membership')
  assert.equal(observe(observe(startHarness(),1,match.feedback('0')),2,match.feedback('1')).proposal,undefined)
  const visible = [{...notes[0],paused:true},notes[1]]
  assert.deepEqual(row('lighting',visible).order('combined'),[notes[1]])
  assert.throws(()=>row('lighting',visible).feedback('0'))
  assert.throws(()=>row('lighting',visible).feedback('2'))
  assert.deepEqual(row('parking',notes,10).order('overlap'),[])
  assert.deepEqual(row('parking',notes,0).order('overlap'),[])
  assert.throws(()=>row('parking',notes,10).feedback('2'))
})

test('different owner corrections can select a different procedure on the same text',()=>{
  const mixed = notes.map((n,i):Memory=>i===2?{...n,kind:'need'}:n)
  const first = observe(startHarness(),1,row('pricing',mixed).feedback('2'))
  const next = observe(first,2,row('opening hours',mixed).feedback('2'))
  assert.equal(next.proposal?.method,'kind')
  assert.equal(propose().proposal?.method,'overlap')
})
