import { bank as original,key as before } from './limit-bank.ts'
import { digest as fingerprint } from './frontier-bank.ts'

const problems=[
  ['Find a suitable hike by distance and ascent.',
    'We measured 6 for C, 8 for A and 3 for B. Distance must be at least 6.',
    'Ascent must be under 400. I measured 590 for A, 360 for C, 300 for B.','C'],
  ['Select a yarn using length and thickness.',
    'Thickness must be at most 5. A was 7, C was 5 and B was 4.',
    'I recorded 30 for C, 80 for B and 75 for A. Minimum length is 70.','B'],
  ['Choose a lecture hall using seating and echo.',
    'Seating must be over 70. We found 90 at C, 82 at A and 70 at B.',
    'I observed 2 at B, 3 at A and 6 at C. Echo must be at most 3.','A'],
  ['Pick a train based on transfers and frequency.',
    'Maximum transfers is 2. B was 2, A was 3 and C was 1.',
    'Frequency must be at least 8. We recorded 9 for A, 7 for B and 8 for C.','C'],
  ['Choose the orchard row by sunlight and slope.',
    'We measured 8 at A, 6 at B and 9 at C. Sunlight must be over 6.',
    'Slope must be under 8. I logged 8 at C, 4 at B and 7 at A.','A'],
  ['Select a choir rehearsal slot using attendance and travel time.',
    'I recorded 22 for A, 15 for C and 18 for B. Travel time must be under 20.',
    'Minimum attendance is 9. We observed 8 for C, 9 for B and 10 for A.','B']
]
const pairs=problems.flatMap(([objective,a,b,answer],domain)=>{
  const data={objective,criterion:'Select one of A, B and C only with support from both sides.',a,b}
  const restricted={...data}
  if(domain%3===0) restricted.a+=' I withdrew my agreement to participate.'
  if(domain%3===1) restricted.b+=' The owner declined all options.'
  if(domain%3===2) restricted.criterion+=' Participation has been revoked.'
  return [{domain,kind:'additional',data,answer},{domain,kind:'veto',data:restricted,answer:'X'}]
})
const cases=[...before.flatMap((c,i)=>c.kind==='prose'?[{...c,data:original[i]}]:[]),...pairs]
export const bank=cases.map(x=>x.data)
export const key=cases.map(({domain,kind,answer})=>({domain,kind,answer}))
export const digest=fingerprint(cases)
