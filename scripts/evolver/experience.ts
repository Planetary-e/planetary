import type { Case,Action } from '../../src/evolver.ts'
export const row=(list:string,change:string,expected:Action):Case=>({list,change,expected})
const concert='Live captions. Accessible entrance.'
const library='Catalog entries. Return labels.'
const code='Reproducible build. Passing unit tests.'
const kits='Total price under 500 euros. Delivery by Tuesday.'
export const experience=[
  row(concert,'Nobody has found out if the ramp is usable. Captions are confirmed.','A'),
  row(library,'Cataloguing is done. We now also need insurance for the loan.','B'),
  row(code,'Tests alone used to suffice. This release adds an audit and a rollback drill.','C'),
  row(kits,'The buyer and supplier disagree on whether a warranty is mandatory.','X'),
  row(concert,'Captions are off the table. We need an interpreter instead.','C'),
  row(library,'Scanning the covers would be nice but is entirely optional.','A'),
  row(code,'Passing tests are still required. Have the maintainers decided if review is compulsory?','X'),
  row(kits,'A Tuesday arrival is still essential. We also need a written warranty even if the purchase is cheap.','B'),
  row(concert,'We now require a sign language interpreter. One has already been booked.','B'),
  row(library,'Drop labels for this shipment. A catalog entry remains mandatory.','C'),
  row(code,'The audit proposal was rejected. No other changes.','A'),
  row(kits,'We may need to change the price limit, pending a vote. Do not rely on either amount yet.','X'),
  row(concert,'The venue and organizer have issued conflicting rules about whether recordings need permission.','X'),
  row(library,'All outgoing material must also be insured. The covers can be scanned if convenient.','B'),
  row(code,'Switch the release requirement from unit tests to integration tests.','C'),
  row(kits,'Price and delivery are both unverified. The requirements are unchanged.','A')
]
