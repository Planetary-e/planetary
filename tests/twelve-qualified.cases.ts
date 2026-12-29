import test from 'node:test'
import assert from 'node:assert/strict'
import {emergentApp} from './emergent-app.ts'
import {profile,qualify,repair} from '../src/tools/qualified-app.ts'
import {startInput} from '../src/tools/application.ts'
import {digest} from '../src/tools/runner.ts'
import {execute,transition,type Definition,type Inputs,type Result} from '../src/tools/software.ts'

const open=(program:Definition)=>execute(program,startInput,{})
const press=(program:Definition,last:Result,action:string,values:Inputs)=>
  execute(program,{action,values:JSON.stringify(values)},last.state)

test('EXP-176 · only the full reviewed definitions qualify, without inherited context or metadata',async()=>{
  for(const [index,key] of ['studio','standings'].entries()){
    const {program}=emergentApp(index)
    const review=profile(program)!
    assert.equal(review.key,key)
    assert.equal(review.version,1)
    assert(review.phrases.every(q=>/^[a-z ]+$/.test(q)))
    review.phrases.push('synthetic marker')
    assert(!profile(program)!.phrases.includes('synthetic marker'))
    const original=structuredClone(program)
    await qualify(program)
    assert.deepEqual(program,original)
    for(const bad of [
      {...program,name:program.name+' synthetic marker'},
      {...program,code:program.code+' /* synthetic marker */'},
      {...program,fields:{...program.fields,extra:'string' as const}},
      {...program,runtime:'quickjs-1'},
      {...program,source:undefined},
      {...program,result:{text:'synthetic marker'}}
    ]){
      assert.equal(profile(bad),undefined)
      assert.equal(repair(bad),undefined)
      await assert.rejects(qualify(bad),/no reviewed local examples/)
    }
  }
})

test('Studio · the independently pinned revision counts spare shifts toward the deficit, rollback keeps later entries',async()=>{
  const {program}=emergentApp(0)
  const revised=repair(program)!
  assert.deepEqual(program,emergentApp(0).program)
  assert.equal(digest(revised),'c90ad3a0b342a2753f5f10f9ecb6e7a54b87b8da1dee21d5829f7cefb0a0b4e8')
  assert.match(profile(program)!.change!,/spare shifts/)
  assert.equal(profile(revised)!.version,2)
  assert.equal(profile(revised)!.change,undefined)
  assert.equal(repair(revised),undefined)
  await qualify(revised)
  const first=await press(program,await open(program),'add',{shifts:4,used:4})
  assert.match(first.text,/Hours overdrawn: 3\nSpare shifts carried over: 1/)
  const updated=await transition(revised,structuredClone(first.state),'resume')
  assert.deepEqual(updated.state,first.state)
  assert.match(updated.text,/Hours overdrawn: 3\nShifts to clear overdraft: 8\n/)
  const more=await press(revised,updated,'add',{shifts:7,used:0})
  assert.match(more.text,/Hours overdrawn: 1\nShifts to clear overdraft: 1\n/)
  const rollback=await transition(program,structuredClone(more.state),'resume')
  assert.deepEqual(rollback.state,more.state)
  assert.match(rollback.text,/Hours overdrawn: 1\nSpare shifts carried over: 2/)
  assert.doesNotMatch(rollback.text,/clear overdraft/)
  const even=await press(revised,more,'edit',{entry:2,shifts:8,used:0})
  assert.match(even.text,/Balance: 4 − 4 = 0 hours/)
  assert.doesNotMatch(even.text,/overdrawn|clear overdraft/)
  const blank=await open(revised)
  assert.deepEqual(blank.state.entries,[])
  assert.equal(blank.state.nextId,1)
})

test('Studio · oversized totals leave history intact and a plausible miscalculation cannot qualify',async()=>{
  const revised=repair(emergentApp(0).program)!
  const first=await press(revised,await open(revised),'add',{shifts:0,used:Number.MAX_SAFE_INTEGER})
  assert.match(first.text,/Shifts to clear overdraft: 27021597764222973\n/)
  for(const used of [1,-1,0.5]){
    const invalid=await press(revised,first,'add',{shifts:0,used})
    assert.deepEqual(invalid.state,first.state)
    assert.match(invalid.text,/Shifts to clear overdraft: 27021597764222973\n/)
  }
  const wrong={...revised,code:revised.code.replace('-BigInt(spare)','+BigInt(spare)')}
  const bad=await press(wrong,await open(wrong),'add',{shifts:2,used:1})
  assert.match(bad.text,/Shifts to clear overdraft: 5\n/)
  await assert.rejects(qualify(wrong),/no reviewed local examples/)
})

test('Boat standings · a corrected disqualified time stays out across resume until reinstated',async()=>{
  const {program}=emergentApp(1)
  assert.equal(repair(program),undefined)
  const first=await press(program,await open(program),'add',{boat:'Delta',seconds:31.5})
  const second=await press(program,first,'add',{boat:'Echo',seconds:32})
  const tie=await press(program,second,'add',{boat:'echo',seconds:31.5})
  assert.match(tie.text,/Tied for first: Delta, Echo — 31.5 s/)
  const out=await press(program,tie,'disqualify',{runId:3})
  const edit=await press(program,out,'correct',{runId:3,boat:'Echo',seconds:30})
  const restored=await transition(program,structuredClone(edit.state),'resume')
  assert.deepEqual(restored.state,edit.state)
  assert.match(restored.text,/1\. Delta — 31.5 s\n2\. Echo — 32 s/)
  assert.match(restored.text,/#3 · Echo · 30 s · Disqualified/)
  const confirm=await press(program,restored,'reinstate',{runId:3})
  assert.match(confirm.text,/1\. Echo — 30 s\n2\. Delta — 31.5 s/)
  const cancel=await press(program,confirm,'reset',{confirm:false})
  assert.deepEqual(cancel.state,confirm.state)
  const blank=await open(program)
  assert.deepEqual(blank.state.runs,[])
  assert.doesNotMatch(blank.text,/Delta|Echo/)
})
