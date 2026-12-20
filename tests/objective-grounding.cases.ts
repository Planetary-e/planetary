import { originalNotes } from '../src/objective/owner.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ground } from '../src/objective/grounding.ts'
import type { Draft } from '../src/objective/reasoning.ts'
import type { Note } from '../src/objective/contract.ts'

const source=(text:string,id:string):Note=>({text,source:'Note',id,state:'confirmed',until:1})
const draft=(strategy:string,tasks:string[]=[]):Draft=>({strategy,tasks,criterion:'',mode:'proceed',question:'',gap:''})
function check(strategy:string,...context:string[]){
  return ground(draft(strategy),context.map((text,i)=>source(text,String(i))))
}

test('Objective grounding · EXP-114 inversion includes both sources without silent substitution',()=>{
  const text='Fern studio offers the largest capacity (30 places).'
  const result=check(text,'Beacon auditorium. 180 places, EUR 450 deposit at risk.','Fern studio. 30 places, EUR 90 deposit.')
  assert(result.blocked)
  assert.deepEqual(result.sources,['0','1'])
  assert.match(result.warnings[0],/30 places.*180 places/)
  assert(!JSON.stringify(result).includes('deposit'))
})
test('Objective grounding · unsupported rates, qualifiers and restricted comparisons need manual inspection',()=>{
  for(const [text,one,two] of [
    ['Cobalt offers the lowest fee.', 'Cobalt costs EUR 90.', 'Raven costs EUR 5 per attendee.'],
    ['Cobalt holds the most people.', 'Cobalt holds 80.', 'Raven hosts up to 100 people.'],
    ['Cobalt is the largest accessible room with 12 seats.', 'Cobalt has 12 seats.', 'Raven has 18 seats but no lift.'],
    ['Cobalt offers the shortest route, 4 km.', 'Cobalt route is 4 km.', 'Raven route is 3.8 km.']
  ]){
    const result=check(text,one,two)
    assert(!result.blocked,text)
    assert(result.warnings.length,text)
  }
})
test('Objective grounding · mismatched entities, unsupported units, ties and separate dimensions',()=>{
  const directory=['Anvil. 45 seats. EUR 95.', 'Lantern. 12 places. EUR 70.']
  assert(check('Anvil offers 12 places.',...directory).blocked)
  assert(check('Lantern costs EUR 95.',...directory).blocked)
  assert(check('Anvil has 45 days.',...directory).blocked)
  assert(!check('Anvil holds 45 people.',...directory).blocked)
  assert(!check('Lantern has the lowest fee, €70.',...directory).blocked)
  assert(!check('Lantern is cheapest with 12 seats.',...directory).blocked)
  assert(!check('Lantern holds at most 12 seats.',...directory).blocked)
  assert(!check('Anvil has the most seats.',...directory,'Sleet. 45 seats.').blocked)
})
test('Objective grounding · disputed evidence cannot establish or overturn a proposal',()=>{
  const records=[source('Elm. 45 seats.','elm'),{...source('Rook. 150 seats.','rook'),state:'disputed' as const}]
  const review=ground(draft('Elm is largest with 45 places.'),records)
  assert(!review.blocked&&!review.sources.includes('rook'))
  assert(ground(draft('Elm has 150 seats.'),records).blocked)
  assert(!ground(draft('Trial an inventive exchange.',['Ask if there are 150 seats.']),records).blocked)
  assert(ground(draft('Trial an inventive exchange.',['Elm has 150 seats.']),records).blocked)
})
test('Objective grounding · fresh paired review on supported, unsupported and ambiguous claims',()=>{
  const trials:[boolean,string,string[]][]=[
    [true,'Kestrel has the longest training at 4 hours.',['Kestrel. 4 hours.','Swallow. 6 hours.']],
    [false,'Swallow leads with 6 hours.',['Kestrel. 4 hours.','Swallow. 6 hours.']],
    [true,'Basil needs only €610.',['Basil requires €800.','Dill requires €610.']],
    [false,'Mango costs €1,300.',['Mango. EUR 1300.']],
    [true,'Siren can seat the largest crowd.',['Siren seats 17.','Orbit seats 86.']],
    [false,'Confirm 75 seats for Tuesday.',['Orbit seats 86.']],
    [true,'The trip lasts 4 weeks.',['The visit lasts 4 days.']],
    [false,'No accommodation is confirmed.',[]],
    [true,'Our venue has a dozen seats.',['Frost. Eight places.']],
    [false,'Print 30 pages for the draft.',[]],
    [true,'Elm costs seven times more than Spruce.',['Elm costs €45.','Spruce costs €44.']],
    [false,'Choose the one with fewer constraints.',[]]
  ]
  let gains=0,losses=0
  for(const [bad,line,notes] of trials){
    const result=check(line,...notes)
    if(result.blocked){if(bad)gains++;else losses++}
  }
  assert.deepEqual({gains,losses},{gains:4,losses:0})
})
test('Objective grounding · price basis, action targets and explicit pair comparisons',()=>{
  const cost=check('Fen design is the least expensive option.','Horizon design. EUR 30 per person.',
    'Fen design. EUR 120 total.', 'Hawk design. EUR 45 per person.')
  assert(!cost.blocked&&cost.warnings.length)
  assert(check('Print 30 pages for the draft.').warnings.length)
  const records=['Harrier. 22 seats.', 'Alder. 40 seats.', 'Harbor. 85 seats.']
  assert(check('Harrier has more seats than Alder.',...records).blocked)
  assert(!check('Alder has more seats than Harrier.',...records).blocked)
  assert(!check('Harrier has fewer seats than Alder.',...records).blocked)
  assert(check('Alder has fewer seats than Harrier.',...records).blocked)
})

test('Objective grounding · the owner ledger is a constraint, never a competing offer',()=>{
  const notes=[originalNotes(0).find(n=>n.id==='ledger')!,source('Beacon hall. EUR 4,200.','a'),source('Fern hall. EUR 1,500.','b')]
  assert(!ground(draft('Fern hall is cheapest at EUR 1,500.'),notes).blocked)
  assert(ground(draft('Beacon hall is cheapest at EUR 4,200.'),notes).blocked)
  assert(!ground(draft('The budget is EUR 1,200.'),notes).blocked)
})

test('Objective grounding · check explicit arithmetic independently and avoid interpreting date ranges',()=>{
  const text='Four more seeds sprouted under glass compared to outdoors (14 minus 9).'
  const result=check(text)
  assert(result.blocked&&result.warnings[0].includes('equals 5'))
  assert(!check(text.replace('Four','Five')).blocked)
  assert(check('The total is 17 times 8 = 145.').blocked)
  assert(!check('The total is 17 times 8 = 136.').blocked)
  assert(!check('Compare 2020-2025, when the growth was 0.5.').blocked)
})
