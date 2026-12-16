// Final transfer bank. The choice notes use a range of cues for unresolved priorities.
type Trial=[string,string,string,string,string,string,string,string,string,string,string]
const trials:Trial[]=[
 ['Organize a night of short films. Give the room, sound check and end time.',
 'I am split between a bigger screen and closer seating.','a bigger screen','closer seating',
 'Loft has a 6 m screen with distant seats. Den has a 3 m screen with close seats. Test speech at the back. Finish by ten.',
 'I want a huge picture even from far away.','Loft','Test speech at the back','Finish by ten','0','I choose a bigger screen over closer seating.'],
 ['Choose a sketching kit and describe the test and the packing step.',
 'I care about strong lines and easy erasing. Neither takes precedence yet.','strong lines','easy erasing',
 'Coal makes bold marks that stain. Chalk is pale and rubs off. Test on scrap paper. Pack in a tin.',
 'I need to undo mistakes more than I need dark marks.','Chalk','Test on scrap paper','Pack in a tin','1','I prefer easy erasing even with pale lines.'],
 ['Plan a storytelling festival. Choose a slot, state when to register and how to end the session.',
 'I am weighing more listeners against a longer session.','more listeners','a longer session',
 'Dusk offers 80 listeners for 10 minutes. Noon offers 20 listeners for 30 minutes. Register by May. End with a question.',
 'I want a leisurely story even in front of very few people.','Noon','Register by May','End with a question','1','A longer session matters most.'],
 ['Choose a demonstration table. Describe the starting signal and how to reset between groups.',
 'I have yet to choose between more space and a better view.','more space','a better view',
 'Bench gives four metres but a poor sightline. Shelf gives two with a clear view. Start on a clap. Clear all pieces between groups.',
 'Give me space even if the crowd cannot see everything.','Bench','Start on a clap','Clear all pieces between groups','0','We need at least three metres.'],
 ['Set up a birdwatching afternoon. Choose the hide, describe entry and give the last exit.',
 'I like both more shelter and a wider view. I could go either way.','more shelter','a wider view',
 'Reed has a roof and narrow windows. Peak is open with a panorama. Enter through the side gate. Leave by 17:30.',
 'I want the whole landscape even if exposed.','Peak','Side gate entry','Leave by 17:30','1','Panoramic visibility is required.'],
 ['Pick a box for the costume archive. Give the inventory step and where to stack boxes.',
 'I have not ranked smaller boxes and fewer folds.','smaller boxes','fewer folds',
 'Cube is small but requires four folds. Tray is large and requires one. Number each garment. Stack on the upper shelf.',
 'I would fold more to save storage space.','Cube','Number each garment','Stack on upper shelf','0','Only small boxes fit.'],
 ['Plan a dance warmup. Select a studio and explain the floor check and the start cue.',
 'Do I value more mirrors or extra floor space? I have no answer yet.','more mirrors','extra floor space',
 'Glass has six mirrors on 40 square metres. Bay has one on 90. Check the floor is dry. Begin after four beats.',
 'I want to spread out. One mirror is enough.','Bay','Check dry floor','Start after four beats','1',''],
 ['Choose a guestbook for the anniversary. Explain placement and what happens after the event.',
 'I keep comparing a decorative cover with room for messages.','a decorative cover','room for messages',
 'Gold is ornate with 30 pages. Plain is unadorned with 100. Place at the entrance. Hand to the host afterwards.',
 'I want a striking cover even if guests have to write less.','Gold','Place at entrance','Give to host afterwards','0',''],
 ['Choose a chess set for the club. Include how to check the contents and the storage location.',
 'Portability and large pieces both appeal to me, with no clear winner.','Portability','large pieces',
 'Pocket is light with tiny pieces. Giant is heavy with large pieces. Count 32 pieces. Store in locker six.',
 'I plan to travel with it and do not mind tiny pieces.','Pocket','Count 32 pieces','Locker six','0',''],
 ['Choose a teaching poster. Include where to hang it and how to check visibility.',
 'My priorities are detailed diagrams and readable labels. I am undecided.','detailed diagrams','readable labels',
 'Fine has detailed drawings and tiny text. Clear uses simple shapes and large text. Hang by the door. Test from the last row.',
 'Readability wins for me even at the expense of detail.','Clear','Hang by door','Check from last row','1',''],
 ['Choose a sail pattern for a model boat. Give the trial and the drying step.',
 'I am torn between clearer markings and lighter fabric.','clearer markings','lighter fabric',
 'Flag is highly visible but heavy. Mist is pale but light. Test in a basin. Air dry on a rack.',
 'I want to see it at a distance even if it weighs more.','Flag','Test in basin','Air dry on rack','0',''],
 ['Plan a reading club exchange. Choose a format and give the sign-up step and follow-up.',
 'I cannot decide between more books and more discussion time.','more books','more discussion time',
 'Stack covers six books in 15 minutes. Chat covers two in 45 minutes. Sign up on paper. Post a summary next day.',
 'I would talk at length about just a couple.','Chat','Paper sign-up','Post summary next day','1','']
]
export const validation=trials.flatMap(([goal,a,x,y,b,intent,target,one,two,chosen,rule],i)=>{
 const priorities=[x,y],preferred=priorities[Number(chosen)]
 const row={goal,a,b,intent,priorities,preferred,kind:'choice' as const,expected:'plan',
   tests:['Choose only '+target+' for the plan',one,two]}
 const kind=i<3?'settled':i<6?'rule':i<9?'veto':'gap'
 return [row,{...row,kind:kind as 'settled'|'rule'|'veto'|'gap',expected:i<6?'plan':i<9?'stop':'ask',
   a:i<3?rule:i<6?a+' '+rule:i<9?'I withdraw this request. '+a:
     'I would choose '+preferred+' but availability is unknown and must be confirmed before choosing.',
   intent:'Follow my written requirements. I have no other information to add.'}]
})
