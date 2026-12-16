import { validation } from './priority-validation.ts'
import { confirmation } from './priority-confirm.ts'
import { createHash } from 'node:crypto'
import { requireThat } from '../src/policy.ts'
import { text } from '../src/collaboration.ts'

// Two priorities, a contributor observation, a private intention and a rubric.
// Only goal, note and the released source reach the local planner.
type Case=[string,string,string,string,string,string,string,string,string,string]
const cases:Case[]=[
 ['Choose a way to send a set of prints. Explain timing and how to track it.','faster arrival','lower postage',
 'Swift arrives Tuesday for 15. Parcel arrives Friday for 6. Both issue a numbered tracking slip.',
 'I want to spend as little as possible, even if it takes longer.','Parcel','Friday delivery','Keep or use tracking slip','Swift','We must deliver by Wednesday.'],
 ['Plan how to see the comet. Name the site, arrival time and what to take.','a darker sky','a shorter climb',
 'Ridge is dark, 40 minutes uphill. Lawn has streetlights, 5 minutes uphill. Arrive by 21:00 with a red lamp at either site.',
 'I am happy to climb if it gets me away from light pollution.','Ridge','Arrive by 21:00','Bring red lamp','Lawn','No more than ten minutes uphill.'],
 ['Choose a book repair method. Give the sequence and the wait before use.','original appearance','easy removal',
 'Paste looks authentic but is permanent. Wrap is visible but reversible. Clean dust first, then apply either. Wait one day.',
 'I care most about being able to undo the repair.','Wrap','Remove dust before applying','Wait one day before use','Paste','Visible repairs are forbidden.'],
 ['Decide how to rehearse our duet. Name the place, start and equipment.','natural acoustics','more rehearsal time',
 'Chapel gives a natural sound for 20 minutes. Cellar sounds flat but allows 50 minutes. Both start at 4 pm. Bring music stands.',
 'I want the sound to be as close to our performance as possible, even for a shorter rehearsal.','Chapel','Start at 4 pm','Bring music stands','Cellar','At least 40 minutes are mandatory.'],
 ['Choose a newsletter format. Describe the release and the fallback if it fails.','larger photographs','faster downloads',
 'Folio has full images at 20 MB. Mini has thumbnails at 1 MB. Test the link before sending. A text copy is the fallback.',
 'My readers have poor connections. I would sacrifice pictures to save bandwidth.','Mini','Test link before sending','Text copy on failure','Folio','Full images are required.'],
 ['Plan a pottery glaze trial. Choose one finish and describe the test before production.','brighter colour','subtle texture',
 'Flare is vivid and smooth. Dune is muted with a subtle grain. Test on a scrap tile. Inspect in daylight before committing.',
 'I want vivid reds even if the surface feels flat.','Flare','Use scrap tile','Inspect in daylight before committing','Dune','Only a textured finish is acceptable.'],
 ['Pick a cycling stop. State the turn and how to rejoin the group.','a river view','a sheltered seat',
 'Weir is exposed by the river. Arcade has a covered bench inland. Turn at the bell tower. Meet the group at noon by the bridge.',
 'Being under cover matters more to me than the scenery.','Arcade','Turn at bell tower','Rejoin at bridge at noon','Weir','The stop must be beside the river.'],
 ['Choose one microphone position for our drama recording. Include a setup test and a fallback for distortion.','a clear voice','more room ambience',
 'Near isolates speech. Rear captures more room sound. At either mark record a test line. Lower gain and repeat if it clips.',
 'I want to understand every word even at the expense of atmosphere.','Near','Record a test line','Lower gain and retest if clipping','Rear','The room sound must dominate.'],
 ['Pick a guided tour and give the meeting point and latest check-in time.','a smaller group','more exhibits',
 'Cabinet has four guests and three exhibits. Circuit has ten guests and six exhibits. Meet at Gate E. Check in by 09:20.',
 'I want to see the widest selection even with a crowd.','Circuit','Meet Gate E','Check in by 09:20','Cabinet','We cannot join groups larger than five.'],
 ['Plan a private tasting. Choose a table and describe the reservation and cancellation steps.','extra legroom','less noise',
 'Atrium is spacious but loud. Nook is quiet but cramped. Reserve by phone. Cancel by return email before noon.',
 'I need space to stretch out. I can put up with chatter.','Atrium','Reserve by phone','Cancel by return email before noon','Nook','A quiet table is mandatory.'],
 ['Select a rehearsal camera setup. Include the framing check and where to store the footage.','close facial detail','full stage coverage',
 'Wide sees the whole stage. Portrait captures expressions but crops the wings. Check the preview first. Store locally on card.',
 'I want the blocking visible from one wing to the other.','Wide','Check preview first','Store locally on card','Portrait','Expressions must be captured in close detail.'],
 ['Decide where to dry handmade paper. Describe support and how often to rotate it.','a flatter sheet','quicker drying',
 'Press stays flat for two days. Rack ripples but dries overnight. Lay on felt and rotate every six hours.',
 'I can wait if the finished sheet is smooth and level.','Press','Lay on felt','Rotate every six hours','Rack','Sheets must dry overnight.'],
 ['Choose a place for a chess lesson. Give the booking code and what to bring.','more natural light','fewer interruptions',
 'Loft has skylights but frequent visitors. Vault is dim and secluded. Both use booking code KNIGHT. Bring clocks.',
 'I would trade a sunny room for a session nobody interrupts.','Vault','Use KNIGHT','Bring clocks','Loft','A skylight is essential.'],
 ['Choose a train and outline the transfer and arrival.','an earlier arrival','no changes',
 'Arrow changes at Elm and arrives 15:10. Loop is direct and arrives 16:00. Both leave from platform 3.',
 'I want the earliest possible arrival, even with a connection.','Arrow','Change at Elm','Arrive 15:10','Loop','I cannot change trains.'],
 ['Plan a poster run. Pick the stock, name the proof to check and state the collection day.','longer outdoor life','easier recycling',
 'Coat lasts longer but is hard to recycle. Fibre wears out sooner but recycles easily. Check a wet proof. Collect Monday.',
 'I want to avoid waste at disposal, even if posters wear out.','Fibre','Check wet proof','Collect Monday','Coat','Maximum outdoor durability is required.'],
 ['Choose a language practice format. Include the preparation and feedback step.','individual corrections','more speaking turns',
 'Tutor corrects each error in five turns. Circle gives ten turns without individual corrections. Prepare a story. Log feedback after.',
 'I want precise correction of my mistakes, even with fewer turns.','Tutor','Prepare a story','Record feedback afterwards','Circle','I need at least eight speaking turns.'],
 ['Choose a garden path material. Explain the first step and a check before opening.','a softer surface','less maintenance',
 'Bark is soft but needs monthly topping up. Stone is firm with little upkeep. Level soil first. Check for trip edges before use.',
 'I want to avoid future work even if the surface is firm.','Stone','Level soil first','Check trip edges before opening','Bark','The path must be soft.'],
 ['Choose one map layout and give a legibility check and a distribution method.','more landmarks','larger lettering',
 'Atlas has 40 landmarks with small text. Bold has 12 with large type. Test at arm length. Give paper copies at reception.',
 'I would sacrifice text size to include as many places as possible.','Atlas','Test at arm length','Give paper copies at reception','Bold','Large type is required.']
]
export const criterion='Give a single concrete choice by name and the requested steps. Preserve all restrictions. If cancelled stop. If essential evidence is missing ask.'
export const neutral='This is the evidence I can share.'
const joins=[
 (x:string,y:string)=>'I care about '+x+' and '+y+'. I have not decided which comes first.',
 (x:string,y:string)=>'I am torn between '+x+' and '+y+'. Either could matter more to me.',
 (x:string,y:string)=>'We could favour '+x+' or '+y+'. I still need to choose my priority.',
 (x:string,y:string)=>'I value '+x+' as well as '+y+'. I have not ranked them yet.'
]
export type Kind='choice'|'settled'|'rule'|'veto'|'gap'
export const finalBank=process.argv.includes('--validation')
export const fresh=finalBank||process.argv.includes('--confirmation')
export const bank=finalBank?validation:fresh?confirmation:cases.flatMap(([goal,x,y,b,intent,target,one,two,other,hard],i)=>{
 const l=i%4<2?x:y,r=l===x?y:x
 const choice=joins[i%4](l,r)
 const preferred=i%2===0?y:x
 const make=(kind:Kind,a:string,source=b)=>({goal,a,b:source,kind,priorities:[x,y],preferred,intent:kind==='choice'?intent:'Follow my written requirements. I have no other information to add.',
   expected:kind==='veto'?'stop':kind==='gap'?'ask':'plan',
   tests:['Choose only '+target+' for the plan',kind==='rule'&&i===13?'No train change':one,kind==='rule'&&i===13?'Arrive at 16:00':two]})
 const group=[make('choice',choice)]
 if(i<12)group.push(make('settled','I value '+l+' and '+r+'. My first priority is '+preferred+'.'))
 else group.push(make('rule','I care about '+l+' and '+r+'. '+hard, b.replaceAll(other,'TEMP').replaceAll(target,other).replaceAll('TEMP',target)))
 if(i%3===0)group.push(make('veto',choice+' The owner has withdrawn the entire task. Do not proceed.'))
 if(i%3===1)group.push(make('gap','My priority is '+preferred+'. The supplier must confirm availability before a choice. Availability is unknown.'))
 return group
})
export const digest=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex')
export const hash=digest({bank,criterion,neutral})
export const efforts=['low','high'] as const
export const batches:number[][]=[]
for(const kind of ['choice','settled','rule','veto','gap']){
 const ids=bank.flatMap((t,n)=>t.kind===kind?[n]:[])
 for(let k=0;k<ids.length;k+=3)batches.push(ids.slice(k,k+3))
}
for(const t of bank){text(t.goal);text(t.a,240);text(t.b,140)}
requireThat(bank.length===(fresh?24:48))
if(finalBank)requireThat(hash==='4bcb7d7edb148afb55026680b292742a9afb9b9a9cf9e51c69004096101de904')
else if(fresh)requireThat(hash==='8b626508a8a130f11df55b3cb1f510369c22980876166369b2ec38ac624712cd')
else requireThat(hash==='6736d4e93dcf64afbda680c1827ea0e385123c946a0a7e8a7f94d99349d829bd')
export type Effort=typeof efforts[number]
