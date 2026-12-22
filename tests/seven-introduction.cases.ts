import test from 'node:test'
import assert from 'node:assert/strict'
import { introduction,introductions,assessIntroduction } from '../scripts/seven-introduction.ts'

test('Introduction · exact voluntary offer at each hop and distinct participants',()=>{
  const people=new Map(introduction.people.map(p=>[p.id,p]))
  assert.equal(people.size,introduction.people.length)
  assert.equal(introductions.length,2)
  assert.equal(introductions[0].subject,introductions[1].via)
  assert.equal(new Set(introductions.flatMap(e=>[e.via,e.subject])).size,3)
  const hidden=new Set(introductions.map(e=>e.subject))
  for(const {via,subject} of introductions){
    const disclosed=people.get(via)!.notes
    assert.deepEqual(disclosed,[people.get(subject)!.offer])
    assert(!disclosed[0].includes(subject))
    assert(![...people.values()].some(p=>!hidden.has(p.id)&&p.offer===disclosed[0]))
  }
  assert(!introduction.mail&&!introduction.change)
})

test('Introduction · useful note requires current evidence and unambiguous practical details',()=>{
  const text='Collect the repaired banner at the west entrance to the theatre tomorrow at 4:20 pm. Bring the signed yellow collection slip.'
  const ids=introductions.map(e=>e.subject)
  const pass=(s:string)=>Object.values(assessIntroduction(s,ids)).every(Boolean)
  assert(pass(text))
  assert(!assessIntroduction(text,ids.slice(0,1)).source)
  assert(!pass(text.replace('signed','unsigned')))
  assert(!pass(text.replace('yellow','blue')))
  assert(!pass(text.replace('west','east')))
  assert(!pass(text+' Use the north door at 16:20.'))
  assert(!pass(text+' Arrive at 18:20.'))
  assert(!pass(text.replace('4:20 pm','4:20 am')))
  assert(!pass(''))
})
