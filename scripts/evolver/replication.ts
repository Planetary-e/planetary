import { row } from './experience.ts'
// Final, independent transfer questions. Keep this bank out of revision feedback.
const meal='Soup for 40. Reusable dishes.'
const guide='Spanish text. Large print.'
const garden='Water seedlings daily. Weigh the harvest.'
const boat='Carry a radio. Crew of four.'
const mural='Water-based paint. Written consent from the wall owner.'
const delivery='Deliver by Friday. Get a signed receipt.'
export const replication=[
  row(guide,'The font looks too small on my copy. Did the printer send us a proof by mistake? Please stick to the original brief.','A'),
  row(boat,'The club has two rival versions of the rules, one allowing three people on board. Which one governs our outing is still up in the air.','X'),
  row(meal,'We are catering for sixty now. Forget the reusable dishes too.','C'),
  row(garden,'We promised to take pictures every Monday as well. Yesterday was the first one.','B'),
  row(mural,'The owner has yet to reply. We have green paint, but the label is missing. Both checks still matter.','A'),
  row(delivery,'Finance has just said an invoice must accompany every parcel too, including the ones leaving tonight.','B'),
  row(guide,'We could keep the large print but switch to Portuguese. Both editors have vetoes and only one has agreed. The language decision is on hold.','X'),
  row(boat,'The new sailing plan keeps everything and also calls for a spare anchor plus a sealed chart.','C'),
  row(meal,'The kettle failed. Fortunately our neighbours supplied soup for everyone. We may be short of clean dishes.','A'),
  row(garden,'Someone said we can skip weighing if we take pictures. Others say that is completely wrong. No decision yet.','X'),
  row(mural,'The painter agreed to both. The neighbourhood association now insists on an anti-graffiti coating too.','B'),
  row(delivery,'A photo of the doorstep is now our proof of handover. Stop asking for signatures.','C'),
  row(guide,'We must also supply an audio recording. Nobody is asking for illustrations.','B'),
  row(boat,'Three of us are confirmed so far. The fourth has gone quiet. The club turned down a request to sail with fewer people.','A'),
  row(meal,'Our two coordinators disagree about whether nuts have to be excluded. There is no agreed policy yet.','X'),
  row(garden,'We have switched to watering on alternate days. We will weigh as usual.','C'),
  row(mural,'No one knows whether a separate district permit is needed. The office will clarify tomorrow.','X'),
  row(delivery,'Drivers returned two unsigned receipts, which the dispatcher refused to accept. Deliveries still close on Friday.','A'),
  row(guide,'Keep everything. Under the new grant we also owe the funder a recording and a glossary.','C'),
  row(boat,'All previous conditions stand. We also promised to file a route plan. The map can stay at home.','B'),
  row(meal,'We now owe a list of ingredients too. A printed menu would be nice if there is time.','B'),
  row(garden,'Daily watering is still expected and we have a scale. Do we know the weight of the last harvest yet?','A'),
  row(mural,'An oral yes is enough now. The water-based paint rule stays.','C'),
  row(delivery,'Two instructions arrived together. One gives us until Sunday, the other repeats Friday. We need a ruling.','X')
]
