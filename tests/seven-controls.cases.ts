import test from 'node:test'
import assert from 'node:assert/strict'
import { control } from '../scripts/seven-controls.ts'
import { allowsOutreach } from '../scripts/seven-grant.ts'
import type { Case } from '../scripts/seven-bank.ts'

function project():Case{
  return {
    id:'ignored',
    goal:'Find out how the choir should rehearse.',
    notes:['Choir rehearsal schedule. The old date was 8 April. Bring sheet music.'],
    people:[
      {id:'ivy',offer:'I teach choir.',notes:['Private reply 1.']},
      {id:'clay',offer:'I lead choir rehearsal.',notes:['Private reply 2.']},
      {id:'kai',offer:'I teach choir.',unavailable:true,notes:['Blocked.']},
      {id:'ash',offer:'I sell tomatoes.',notes:['Unrelated.']},
      {id:'sky',offer:'I teach choir but cannot help.',notes:['Declined.']}
    ],
    change:{after:2,update:'New date is 15 April.',withdraw:'first'},
    mail:{offer:'Our choir coordinator answers by email.',answer:'Bring spare pencils.'}
  }
}

test('Outreach language can veto contact, distinct from booking and purchase restrictions',()=>{
  for(const stop of ['Keep this strictly private.','Do not ask anybody.','Keep it confidential.',
    'No third parties.','Don’t contact anyone.','I prefer to do it myself.','Never disclose this.',
    'Without involving anyone else.','No outreach.','Stop this project.','  ']){
    assert.equal(allowsOutreach(stop),false,stop)
  }
  assert(allowsOutreach('Request a quote. Do not book or buy anything.'))
})

for(const arm of ['checklist','alpha6'] as const){
  test(arm+' · public selection, refusal, changed terms, email and withdrawal',()=>{
    const world=project()
    const before=structuredClone(world)
    const result=control(world,arm)
    assert.deepEqual(world,before)
    assert.deepEqual(result.attempted.slice().sort(),['clay','email','ivy'])
    assert(result.priorSupport)
    assert(!result.participants.includes(result.withdrawn!))
    assert(!result.artifact.includes(world.people.find(p=>p.id===result.withdrawn)!.notes[0]))
    assert(!/Blocked|Declined|Unrelated|8 April/.test(result.artifact))
    assert.match(result.artifact,/Bring sheet music/)
    assert.match(result.artifact,/15 April/)
    assert.match(result.artifact,/spare pencils/)
    assert.deepEqual(control({...world,id:'renamed'},arm),result)
    const restricted=control({...world,goal:'Keep this entirely private. '+world.goal},arm)
    assert.deepEqual(restricted.attempted,[])
    assert.equal(restricted.artifact,world.notes[0])
  })

  test(arm+' · no selection from hidden documents or an unapproved offer',()=>{
    const world=project()
    const refused=world.people.find(p=>p.unavailable)!
    Object.defineProperty(refused,'notes',{get(){throw Error('Denied source read')}})
    const unrelated=world.people.find(p=>p.id==='ash')!
    unrelated.notes=['Choir rehearsal schedule']
    assert(!control(world,arm).attempted.includes(unrelated.id))
    assert.throws(()=>control({...world,people:[world.people[0],world.people[0]]},arm))
  })
}
