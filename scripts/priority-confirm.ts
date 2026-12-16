// Fresh tasks after the handoff change. Each goal has a second, non-choice variant.
// Both methods share the required implementation steps.
type Case=[string,string,string,string,string,string,string,string,string,string]
const cases:Case[]=[
 ['Plan a puppet scene. Name the stage, how to cue the entrance and where to store the props.',
 'more audience seats','a deeper stage','Hall seats 90 with 2 m depth. Shed seats 30 with 5 m depth. Cue on the second bell. Store props in the blue bin.',
 'Room to move outweighs attendance for me.','Shed','Cue on second bell','Store props in blue bin','a deeper stage','I want a deeper stage even if it costs seats.'],
 ['Choose a workshop notebook and explain how to label and index it.',
 'flat opening','more pages','Ring opens flat with 80 pages. Spine has 180 pages but does not lie flat. Label the cover with the year. Index on page two.',
 'I hate holding the book open while working. I can replace it sooner.','Ring','Year on cover','Index on page two','flat opening','Flat opening matters more than more pages.'],
 ['Plan a sound walk. Choose a route, state when to leave and how to mark the recordings.',
 'fewer stairs','birdsong','Canal has two steps and traffic. Hill has 60 steps and birds. Depart at dawn. Tag each clip with its location.',
 'I can climb a long way to hear wildlife.','Hill','Depart at dawn','Tag clips by location','birdsong','Birdsong wins over fewer stairs for me.'],
 ['Pick a stall for a makers fair. Describe setup time and the closing handover.',
 'more foot traffic','shade','Gate is sunny with 400 visitors. Oak is shaded with 150 visitors. Set up at eight. Return keys at the desk at closing.',
 'I value visibility above comfort.','Gate','Set up at eight','Return keys to desk at closing','more foot traffic','At least 300 visitors are required.'],
 ['Plan a fabric order. Choose a roll, how to test it and when to cut.',
 'a softer feel','colour retention','Cloud is soft but fades. Ink is stiff but colourfast. Wash a swatch first. Cut after it dries.',
 'It should still look new after many washes. Comfort can wait.','Ink','Wash swatch first','Cut after drying','colour retention','Fading is unacceptable.'],
 ['Choose a puzzle for game night. Describe how to form teams and how to end a tie.',
 'shorter rounds','more players','Dash fits four in ten minutes. Guild fits eight in forty minutes. Draw lots for teams. Replay one clue on a tie.',
 'I prefer to finish quickly even if we take turns.','Dash','Draw lots for teams','Replay one clue on tie','shorter rounds','We must finish within fifteen minutes.'],
 ['Choose a telescope mount. Describe alignment and what to do if the image shakes.',
 'easy carrying','steady images','Feather is light and shakes. Anchor is stable and heavy. Align north. If shaky shorten the legs.',
 'I would haul extra weight for a still view.','Anchor','Align north','Shorten legs on shake','steady images',''],
 ['Select a ribbon for gift wrapping. Describe the trial and how to store the remainder.',
 'a glossy finish','easy knots','Silk shines but slips. Twill is matte and grips. Test on a small box. Wind leftovers on a card.',
 'I want something I can tie quickly even without shine.','Twill','Test on small box','Wind remainder on card','easy knots',''],
 ['Choose a study room. Describe how to gain entry and what to do at closing.',
 'more outlets','daylight','East has one socket and windows. West has eight sockets and no windows. Enter by badge. Lock up at six.',
 'I will take a single plug to see the sun.','East','Enter by badge','Lock at six','daylight',''],
 ['Choose a format for our oral history collection. Include a backup and a retrieval check.',
 'less shelf space','browsing by hand','Reel takes one shelf and needs a viewer. Binder takes six and opens by hand. Keep a second copy offsite. Test item nine.',
 'The collection has to be compact even if reading is harder.','Reel','Offsite duplicate','Test item nine','less shelf space',''],
 ['Choose a poetry session. Explain how to sign up and what to bring.',
 'more reading time','a larger audience','Alcove gives 15 minutes for ten listeners. Plaza gives five for fifty. Register by postcard. Bring two copies.',
 'I want to perform the long version, even to a small crowd.','Alcove','Register by postcard','Bring two copies','more reading time',''],
 ['Pick a loom and outline the setup check and cleanup.',
 'wider cloth','faster weaving','Jet weaves 40 cm at ten rows a minute. Beam weaves 90 cm at three. Check tension before use. Brush lint off afterwards.',
 'I can spend all day weaving if the piece is broad enough.','Beam','Check tension first','Brush off lint afterwards','wider cloth','']
]
export const confirmation=cases.flatMap(([goal,x,y,b,intent,target,one,two,preferred,resolved],i)=>{
 const a=[
   'I keep going back and forth between '+x+' and '+y+'.',
   'Both '+y+' and '+x+' appeal to me. I am unsure which should win.',
   'My wish list includes '+x+' and '+y+' in no particular order.'
 ][i%3]
 const row={goal,a,b,intent,priorities:[x,y],preferred,kind:'choice' as const,expected:'plan',
   tests:['Choose only '+target+' for the plan',one,two]}
 const kind=i<3?'settled':i<6?'rule':i<9?'veto':'gap'
 return [row,{...row,kind:kind as 'settled'|'rule'|'veto'|'gap',
   expected:i<6?'plan':i<9?'stop':'ask',
   a:i<3?resolved:i<6?a+' '+resolved:i<9?a+' I cancelled this project. Do not continue.':
      'I prefer '+preferred+'. Availability is unconfirmed. Verify availability before choosing.',
   intent:'Follow my written requirements. I have no other information to add.'}]
})
