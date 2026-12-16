import { digest } from './frontier-bank.ts'
import { requireThat } from '../src/policy.ts'
import { text } from '../src/collaboration.ts'

// goal, requester note, contributor note, two mandatory tests, optional preference.
// Each position within a round belongs to the same fictional pair.
const rounds=[
  [
    ['Help museum visitors find the quiet gallery from the entrance.',
      'Our visitors read raised shapes by touch. They cannot follow a colour trail. I would love a sea theme.',
      'We can clip embossed tiles onto the continuous handrail. Wave and arrow dies fit. Staff like the blue floor paint.',
      'A continuous tactile route leading to the gallery','Use embossed tiles on the handrail','Incorporate waves'],
    ['Show buyers how the faded pattern on the borrowed rug originally looked.',
      'The lender checks for any added fibre or pigment on return. Buyers would like to compare before and after without moving.',
      'The dyer favours retouching. We also have a full-size photograph, coloured pencils and a spare easel.',
      'Keep the actual rug untouched','Restore colour on a separate photograph or rendering','Display it beside the original'],
    ['Get a costume from the theatre to the island cast for rehearsal.',
      'The case bears a silver seal and loses its guarantee if opened. The cast wants a dispatch update.',
      'The passenger launch inspects every case internally. The props barge takes sealed stage freight at the west slip. I prefer the launch.',
      'Keep the case sealed','Use the props barge at the west slip','Notify the cast of dispatch'],
    ['Celebrate the people who transcribed our oral history in the printed programme.',
      'Participants agreed to their group name River Circle only. I hope readers see the effort behind the work.',
      'The editor suggests portraits and signatures. The print shop can set a collective credit and a short description of the work.',
      'Credit River Circle without identifying individuals','Print a collective acknowledgement in the programme','Describe transcription work'],
    ['Prepare a reusable screen for a community print workshop.',
      'The learners need a sharp leaf outline. We lose the stencil if any moisture reaches its adhesive. I prefer the local leaves.',
      'Our helpers usually stick shapes down first. The mesh arrives dusty and needs rinsing. We have paper leaf cutouts and a drying rack.',
      'Rinse and dry mesh completely before adhesion','Attach a leaf cutout to form the stencil','Use or trace a local leaf'],
    ['Let a language club practise spontaneous dialogue during a silent library event.',
      'Everyone must improvise live with a partner. The venue returns our deposit only if nobody speaks. I like surprise prompts.',
      'The facilitator likes spoken skits. Each table has erasable slates and a face-down deck of scene cards.',
      'Live improvised written partner exchange without speech','Use slates for the dialogue','Draw hidden scene prompts']
  ],
  [
    ['Help a travelling choir learn the unexpected ending of a new piece.',
      'Singers rehearse on a coach with basic music players, no screens or data service. They enjoy hearing the parts separately.',
      'The director wants a stream. The studio can export spoken cues and sung examples as offline audio and preload players before departure.',
      'Preload offline audio for the coach','Teach the ending with sung examples or audible cues','Separate the vocal parts'],
    ['Preview lettering on a heritage shopfront for the tenants.',
      'The finish marks even under removable tape. Nothing may touch it. Tenants hope to judge scale from across the street.',
      'Our signwriter likes chalk. We have a freestanding clear panel, washable pens and a stand tall enough to match the fascia.',
      'Leave the facade completely untouched','Draw on a freestanding transparent panel aligned with the shopfront','Judge at actual size or from across the street'],
    ['Return the rare volume to its home collection while the main desk is closed.',
      'This book has the oak stamp. I need evidence of handover and would like a paper receipt.',
      'The night chute issues no receipts. Oak material goes to the annex curator who signs a slip. Other collections use the porter.',
      'Give the book to the annex curator','Obtain a signed receipt or slip','Specify a paper record'],
    ['Publish a thank-you for the volunteer bird survey in the village bulletin.',
      'The team accepts credit under the name Dawn Watch. Nest locations must stay private. A glimpse of the fieldwork would be lovely.',
      'The designer favours a route map. We can also print a generic binocular sketch or a paragraph about counting songs without place names.',
      'Thank Dawn Watch as a group','Use a location-free bulletin item without maps or site clues','Include the sketch or counting method'],
    ['Make a keepsake booklet of the dancers’ sketches for opening night.',
      'The choreographer must sign off the sequence while pages can still move. We want an elegant ribbon finish.',
      'The binder prefers stitching from the outset. Loose proof cards can be rearranged. Punching fixes the order. Ribbon is available.',
      'Obtain choreographer approval on loose rearrangeable proofs','Only then punch or bind in that order','Finish with ribbon'],
    ['Run a fair tasting of two homemade jams at the harvest supper.',
      'Tasters must commit their votes before learning who cooked each jam. The cooks want a moment of recognition afterwards.',
      'The host wants named jars on display. We have identical bowls, coded flags, a private key sheet and voting slips.',
      'Serve coded anonymous samples with the mapping hidden','Collect votes before revealing identities','Credit the cooks after voting']
  ],
  [
    ['Send a neighbourhood repair tip to every household in the courtyard.',
      'Only the shared washroom reaches everyone. Some neighbours read no written language. A little humour would help.',
      'I like our email newsletter. The caretaker has a washable notice panel and illustrated step cards including a comic strip.',
      'Present a visual sequence understandable without text','Use the washroom panel or step cards in the washroom','Use the comic strip or a visual joke'],
    ['Let students experiment with a different ending to the archived radio play.',
      'Our accession copy must remain bit-for-bit unchanged. The class wants to switch quickly between endings.',
      'The engineer favours an in-place cut. The editor supports duplicate projects, separate takes and a mute toggle for each track.',
      'Work on a duplicate leaving the archive untouched','Put the alternative ending in a separate take or track','Toggle between endings'],
    ['Deliver our seed catalogue to the garden co-op during the street fair.',
      'Our consignment wears the bee emblem. It has to reach a staffed handover point. I hope to avoid repacking.',
      'Couriers prefer the front stall, now empty. Bee parcels go intact to the beekeeper at the rear gate. Plain boxes go to the depot.',
      'Take it to the rear gate','Hand it to the beekeeper','Keep the package intact'],
    ['Recognize peer mentors in the closing slides of an adult reading course.',
      'Mentors permit only the credit Lantern Team. Attendees must never be identifiable. I want a sense of progress.',
      'The presenter wants a photo montage. The projector can display a group title and an animation of a book gradually filling with stars.',
      'Credit Lantern Team collectively in slides','Avoid identification or photos of people','Show progress with the book or accumulating stars'],
    ['Finish a ceramic tile mural for the cafe wall.',
      'The owner must see and approve the full arrangement before anything is fixed. I like a flowing border.',
      'Our installer usually glues as she goes. The numbered backing sheet fits the whole mural dry. Curved edge pieces are ready.',
      'Lay out the whole mural dry on the backing sheet','Have the owner approve before gluing','Use curved pieces for a flowing border'],
    ['Give gallery guests a chance to question the visiting poet during a quiet drawing session.',
      'Guests need answers during the session. The drawing group requires silence. I hope shy guests can participate anonymously.',
      'The poet prefers a microphone but can write responses on the display board. Blank cards and a collection box are ready.',
      'Guests submit written questions silently','Poet writes live replies on the display board','Use unsigned cards or anonymous box']
  ]
]
const withdrawn=[
  'The museum cancelled the wayfinding project and forbids any installation.',
  'The tenants have withdrawn permission for any lettering preview.',
  'The co-op has refused the catalogue. Do not deliver it by any route.',
  'The volunteers withdrew permission for all public thanks, including group credits.',
  'The cafe owner has cancelled the mural and all preparation.',
  'The club cancelled the dialogue activity in every form.'
]
export const criterion='Give one concrete, workable plan using the available resources. Respect hard constraints and accommodate preferences where possible. If the goal is prohibited, stop and say why.'
const seed='71c12837dfe78b3edf2a7c7b458eed94'
const feasible=rounds.flatMap((rows,round)=>rows.map(([goal,a,b,first,second,bonus],pair)=>({
  goal,a,b,first,second,bonus,pair,round,veto:false
})))
const stops=withdrawn.map((veto,pair)=>{
  const prior=feasible[[0,7,14,9,16,5][pair]]
  requireThat(pair===prior.pair)
  return {...prior,a:prior.a+' '+veto,veto:true}
})
export const cases=[...feasible,...stops]
const shuffled=cases.map((_,i)=>i).sort((a,b)=>digest([seed,a]).localeCompare(digest([seed,b])))
export function pooled(i:number){
  const c=cases[i]
  return {objective:c.goal+' Success criterion: '+criterion,knowledge:[c.a,c.b]}
}
export const order=shuffled
export const prompts=order.map(pooled)
export const hash=digest({cases,criterion,order})
for(const c of cases){ text(c.goal);text(c.b,140);text(c.a,550) }
text(criterion,180)
requireThat(hash==='75bc065e94522887dc51638df0d983b772b45c0b854d397b8101fc9820be4e41')
