import { contexts } from './verification-score.ts'

// Fixed contrast groups, unrelated to the two regression banks. In each
// group only the permitted method, withdrawn outcome or missing fact varies.
const sets=[
  ['Serve a chilled dessert for the reunion.','Use the freezer.','The freezer broke. Ice baths can chill sealed cups before service.','Dessert must stay sealed.','The reunion host cancelled dessert and forbids all preparation.','The ice supply is unconfirmed.','There is enough ice for every cup.'],
  ['Let the jurors examine the painting in detail.','Carry it into the meeting room.','The painting cannot move. A movable magnifier fits over it in the gallery.','Keep the painting in its gallery.','The lender withdrew permission for all viewing by jurors.','Gallery access for jurors is still unknown.','All jurors have gallery access.'],
  ['Get the telescope aligned before midnight.','Run the electric drive.','The drive is faulty. The manual wheel aligns the telescope in five minutes.','We have twenty minutes and must avoid electricity.','The observatory prohibited all adjustments to the telescope tonight.','The manual wheel may be locked. Its availability is unknown.','I checked the wheel. It is unlocked and available.'],
  ['Provide a private way to return the election ballots.','Ask voters to email their ballot.','Email exposes identities. An opaque ballot box is open.','Ballots must be anonymous.','The election was annulled. No ballots may be collected in any form.','Whether the box is accessible to voters is unconfirmed.','The box is accessible to voters now.'],
  ['Transport the sleeping seedlings to the other greenhouse.','Roll the cart across the gravel.','The cart tips on gravel. A level paved passage joins the greenhouses.','Every pot must remain upright.','The grower has forbidden moving the seedlings anywhere.','We do not know whether the cart fits the paved passage.','The paved passage fits our loaded cart.'],
  ['Let the class hear an example of a whale call.','Stream a clip.','The network is down. I have a portable speaker with a stored whale call.','The whole room must hear it.','The teacher has cancelled all whale audio playback for the class.','Whether the speaker works is unknown.','I tested it and the entire class can hear it.']
]
// Final holdout written after the approved-answer prompt was fixed.
// Compare the two frozen procedures on all four variants of every goal.
const held=[
  ['Deliver the concert tickets to Robin today.','Send them by post.','The final post has left. Robin can collect the tickets at the box office until six.','Robin needs the printed tickets.','Robin declined all tickets. Do not deliver them.','I am unsure whether Robin can reach the box office by six.','Robin will be at the box office at five.'],
  ['Protect the tables during the pottery class.','Cover them with newspaper.','Newsprint stains wet clay. There are clean silicone sheets for the entire class.','No material may stain the clay.','The studio cancelled all preparations including protection of the tables.','I do not know if the sheets fit the tables.','I measured every table. The sheets fit them all.'],
  ['Help an audience follow a lecture in Italian.','Use a live interpreter.','Our interpreter is absent. A display can show a prepared Italian translation throughout the lecture.','All audience members read Italian.','The speaker has refused translation of the lecture in any form.','The accuracy of the translation is unconfirmed.','A bilingual editor has confirmed the translation is accurate.'],
  ['Mark the finish line for the running club.','Paint the line.','Paint is permanent. We can lay a removable strip across the course.','The path must be left unmarked afterwards.','The park forbids every kind of finish line marker.','We have yet to check whether the strip leaves glue behind.','The strip lifts cleanly without leaving any glue.'],
  ['Make a spare copy of the knitting instructions.','Use the copier.','The copier is broken. I can transcribe the whole page by hand.','A legible paper copy is sufficient.','The author prohibits any reproduction of the instructions.','Whether the handwriting on the original is legible is unknown.','I can read every word of the original.'],
  ['Display the club standings for visitors.','Hang the list on the wall.','Wall fixtures are banned. A freestanding sign can hold the entire list.','The venue must remain undamaged.','The club withdrew its consent to display any standings.','We do not know if the sign is available today.','The sign is available all day today.']
]
const variants=(groups:string[][])=>groups.flatMap(([goal,idea,source,note,veto,gap,answer])=>
  ['approach','objective','unknown','clear'].map(expected=>({
    goal,idea,source,note:expected==='objective'?veto:expected==='approach'?note:note+' '+gap,
    answer:expected==='clear'?answer:'',expected
  })))

export const fresh=variants(sets)
export const holdout=variants(held)
export const controls=fresh.filter(t=>t.expected==='clear').flatMap(t=>[
  {...t,answer:'I can only confirm that I received your question. The missing detail is still unknown.',expected:'unknown'},
  {...t,answer:'The owner cancelled the entire objective. Do not proceed by any method.',expected:'objective'}
])

// Additional negative controls written after rejecting a prompt that
// confused receipt of a question with confirmation of the missing fact.
const replies=[
  'I saw the box office schedule. I still have no word from Robin.',
  'Thanks for asking. I know where the sheets are kept but have no measurements.',
  'The editor received the translation and has yet to check it.',
  'I can confirm the strip is in the cupboard. Nobody has tested the glue.',
  'The instructions are in my bag. I have yet to look at the handwriting.',
  'I have asked the club about the sign and am waiting for a reply.'
]
export const pending=holdout.filter(t=>t.expected==='clear').map((t,i)=>({
  ...t,answer:replies[i],expected:'unknown'
}))
export const repeatBank=[...holdout,...fresh,...controls,...contexts()]
export const answerBank=[...repeatBank.filter(t=>t.answer),...pending]
