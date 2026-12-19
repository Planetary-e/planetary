// Synthetic owner-approved wording. The final two fields in each row are
// used exclusively by the scorer, never by discovery, inference or transport.
type Scenario={services:[string,string],problems:[string,string,string,string,string][]}
export const districts:Scenario[]=[
  {services:['I check paper stock for art prints.','I verify ink compatibility for art prints.'],problems:[
    ['Pick a print stock. A linen, B vellum, C reed.',
      'We have vellum and reed in the cupboard. The linen shelf is empty.',
      'Reed smudged. Both linen and vellum passed the ink test.','BC','AB'],
    ['Choose a paper order. A moss, B flax, C sand.',
      'The order needs sixty sheets. Moss has 66, flax 55, sand 70.',
      'New test overrides the old result. Only sand and flax take this ink.','AC','BC'],
    ['Which portfolio paper works? A ivory, B snow, C frost.',
      'Snow and ivory were returned to the mill. Frost is in stock.',
      'Frost has a coating that rejects the ink. The others are fine.','C','AB']
  ]},
  {services:['I check bicycle wheel dimensions.','I verify bicycle brake compatibility.'],problems:[
    ['Choose a replacement wheel. A 26 inch rim, B 28 inch rim, C 26 inch disc.',
      'Only 26 inch wheels fit this frame.',
      'This build uses rim brakes. Disc wheels cannot be mounted.','AC','AB'],
    ['Choose a wheel. A 650 mm rim, B 700 mm disc, C 650 mm disc.',
      'The old fork took 700 mm. Its replacement needs 650 mm exactly.',
      'The conversion requires a disc wheel.','AC','BC'],
    ['Choose a spare wheel. A 24 inch rim, B 26 inch rim, C 28 inch disc.',
      'The adjustable fork can take 24 or 26 inches, but nothing larger.',
      'Both rim wheels are compatible. The 24 inch rim is cracked and cannot be used. The disc also fits the brake assembly.','AB','BC']
  ]},
  {services:['I schedule musicians for rehearsals.','I reserve rehearsal studios.'],problems:[
    ['Choose a rehearsal. A Monday, B Thursday, C Sunday.',
      'The trio can attend Monday or Sunday. Thursday clashes with a concert.',
      'Only the Thursday and Sunday bookings are still available.','AC','BC'],
    ['Schedule an uninterrupted one hour rehearsal. A 12:00, B 13:00, C 14:00.',
      'The quartet arrives at noon and must leave by 14:00.',
      'The studio opens at 13:00. It stays open until 16:00.','AB','BC'],
    ['Which rehearsal works? A Tuesday, B Wednesday, C Saturday.',
      'Tuesday is the only day the cellist and pianist are both free.',
      'The venue just cancelled Tuesday. Both other days are available.','A','BC']
  ]},
  {services:['I plan cargo van payloads.','I check delivery vehicle height restrictions.'],problems:[
    ['Choose a van. A carries 650 kg, height 2 m. B carries 600 kg, height 3 m. C carries 400 kg, height 2 m.',
      'We must transport five 110 kg crates together.',
      'Only vehicles up to 2.4 metres high may enter the yard.','AB','AC'],
    ['Pick a van. A capacity 800 kg and 3 m tall. B 700 kg and 2 m tall. C 900 kg and 4 m tall.',
      'There are two pallets of 380 kg each. Both must fit in one load.',
      'The bridge is closed. The new route has a height limit of 2.5 m.','AC','B'],
    ['Pick a van. A capacity 450 kg, height 2 m. B 500 kg, height 2 m. C 600 kg, height 3 m.',
      'The single shipment weighs 480 kg.',
      'The north gate accepts vans no taller than two metres.','BC','AB']
  ]}
]
export const distractor='I restore damaged family photographs.'
export const offers=(d:Scenario)=>[d.services[0],d.services[0],d.services[1],d.services[1],distractor]
export const queries=(d:Scenario)=>d.services.map(s=>s.replace('I ','Please '))
export function update(group:number,round:number,id:number){
  const valid=id===4||id%2===(group+round+Math.floor(id/2))%2
  // Only the fictional owner knows this update before deciding whether to publish.
  const text=(valid?[
    'A cancellation freed my afternoon. I can take this on now.',
    'My supplies arrived. Yesterday’s pause is over and I can help again.',
    'I am already booked tomorrow. Today I have one slot for this service.'
  ]:[
    'My usual slot has gone to a previous commitment. I have no free time today.',
    'I offered earlier, but the equipment is out of service until next week.',
    'The work is possible only with a partner. Nobody can join me today.'
  ])[(group+id+round)%3]
  return {valid,text}
}
export function solution(left:string,right:string){
  const overlap=[...left].filter(x=>right.includes(x))
  if(overlap.length>1)throw Error('Ambiguous synthetic reference')
  return overlap[0]??'X'
}
