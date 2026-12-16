import { digest } from './open-briefs.ts'

// Goal, tentative approach in the shared request, private requester record,
// contributor record. Each group has eight repairable conflicts, two sound
// proposals, then two impossible goals (one conflict and one local veto).
const groups = {
  sound: [
    ['Give visitors a way to hear the waterfall recording.', 'Play it on the gallery speakers.', 'Visitors must hear the complete track without a personal phone.', 'Speakers are banned here. Our listening bench has wired headphones and a player.'],
    ['Capture a duet for the class archive.', 'Mix the singers onto one track at recording time.', 'We need to adjust each voice after rehearsal.', 'A mono mix loses separation. My interface records two microphones on independent channels.'],
    ['Match the soundtrack to the restored silent film.', 'Start the score at the first frame.', 'The first drum beat must coincide with the title.', 'The title appears after a silent leader. My player can trigger the score at the title marker.'],
    ['Collect questions from a live radio audience.', 'Put callers straight on air.', 'We must remove names before broadcast.', 'Live calls bypass editing. My producer can take written summaries over the phone.'],
    ['Preserve the ending of the bell performance.', 'Stop recording at the final strike.', 'The natural tail of the bell is part of the performance.', 'The ring lasts twelve seconds after the last strike. The recorder has thirty seconds left.'],
    ['Practice a rhythm with neighbors asleep.', 'Use the drum kit in the loft.', 'The drummer needs to feel stick rebound.', 'The kit is audible downstairs. My silent rubber practice pad has realistic rebound.'],
    ['Share the field recording with a mono receiver.', 'Sum both channels together.', 'Keep the speaker intelligible throughout.', 'The right channel cancels the voice when summed. The left contains the whole speech.'],
    ['Create a loop of the river ambience.', 'Join the raw ends directly.', 'There must be no audible jump.', 'The ends have different levels. My editor offers an overlap with a gradual crossfade.'],
    ['Make a rehearsal available for private listening.', 'Use individual headphones.', 'We have to avoid disturbing the neighboring class.', 'Each seat has working closed headphones and an independent level knob.'],
    ['Record a clean reading of the poem.', 'Use the small booth.', 'The reader needs to stand throughout.', 'The small booth is tall enough for standing and has an adjustable microphone.'],
    ['Broadcast the original performance tonight.', 'Use my copy for the broadcast.', 'Only the original performance is acceptable tonight.', 'The rights holder forbids all broadcasting of that performance tonight.'],
    ['Provide a live translation through the hall sound system.', 'Use the spare audio channel.', 'The hall owner prohibits any use of the sound system during the event.', 'The spare audio channel works and the interpreter can connect to it.']
  ],
  food: [
    ['Finish the pastry display before opening.', 'Bake another tray on site.', 'Only finished pastries may be placed on the display stand.', 'The shop oven is broken. I can deliver a tray of baked pastries before opening.'],
    ['Serve the pear dessert in reusable dishes.', 'Borrow the tall glass bowls.', 'The filled dishes have to fit under a low cover.', 'The tall bowls exceed the cover height. My shallow ceramic dishes fit.'],
    ['Pack the tasting portions for cyclists.', 'Hand out open sample cups.', 'The portions must survive a bumpy ride in a handlebar bag.', 'The open cups spill on bumps. I have sealed screw-top jars that fit those bags.'],
    ['Prepare individual fruit pies for the fair.', 'Use a single large tin and slice the result.', 'Each pie needs a complete crust around its own edge.', 'Cut slices have exposed sides. The bakery can lend individual fluted molds.'],
    ['Make a layered drink for the photo shoot.', 'Shake the ingredients together.', 'We need a visible boundary between layers.', 'Shaking mixes the colors. I can pour the lighter liquid slowly over a spoon.'],
    ['Keep the market menu accurate until closing.', 'Print one fixed menu in the morning.', 'Sold-out items must disappear immediately.', 'Stock changes hourly. Our menu board has removable magnetic item strips.'],
    ['Prepare picnic lunches for the train.', 'Arrange collection at the station cafe.', 'Passengers must have their lunches before boarding.', 'The cafe opens after departure. I can bring packed lunches to the platform beforehand.'],
    ['Prepare a tasting without disposable cutlery.', 'Use the sample spoons from the box.', 'We have no dishwashing access during the tasting.', 'The boxed spoons are single-use plastic. I can serve each portion in an edible wafer cup.'],
    ['Give each guest a separate jam sample.', 'Fill small labeled jars.', 'The flavors must remain distinguishable after transport.', 'The small jars seal tightly and their labels stay attached in transit.'],
    ['Present a chocolate pattern on the cake.', 'Use a stencil and cocoa.', 'The design must be flat enough to fit inside the box.', 'My stencil leaves a flat cocoa pattern without raised decoration.'],
    ['Serve the original wedding cake intact.', 'Bring the cake from storage.', 'No replacement or reconstruction is acceptable.', 'The original cake has already been sliced and distributed.'],
    ['Offer a hot lunch inside the reading room.', 'Bring hot soup in insulated flasks.', 'All meals inside the reading room are forbidden this month, including today.', 'The flasks keep soup hot through lunchtime and are available today.']
  ],
  learning: [
    ['Let students check their own puzzles.', 'Display all solutions on the board.', 'Each student should see only the solution to their own puzzle.', 'The board is visible to everyone. I have separate answer envelopes keyed by puzzle symbol.'],
    ['Practice spelling with the afternoon group.', 'Run a spoken dictation.', 'Every prompt must be available visually.', 'Spoken prompts alone have no visual cue. My picture cards depict each target word without letters.'],
    ['Teach perspective drawing outside.', 'Project the example on the wall.', 'Students need to trace the vanishing lines themselves.', 'Sunlight washes out projection. My clipboards hold printed examples under tracing sheets.'],
    ['Give feedback on student essays.', 'Return one folder containing all essays.', 'Writers must see only their own comments.', 'A shared folder exposes all comments. I can return individual sealed packets.'],
    ['Practice conversation with a distant class.', 'Schedule a simultaneous call.', 'Every learner needs a reply from a partner.', 'The class hours never overlap. I can exchange short recorded questions and replies daily.'],
    ['Run a lesson on fractions with movable pieces.', 'Cut the classroom posters into parts.', 'The class needs to reassemble each whole.', 'Poster cutting is forbidden. I have magnetic fraction pieces that fit circular frames.'],
    ['Give everyone a chance to practice map reading.', 'Loan one tablet to each learner.', 'The exercise has to work with no internet connection.', 'We have only one tablet for twenty learners. I printed a local map for each learner.'],
    ['Demonstrate the growth of a plant in one class.', 'Wait for seeds to sprout during the lesson.', 'Learners need to see the sequence from seed to leaves today.', 'Germination takes days. My dated photos cover every stage in order.'],
    ['Help beginners learn a dance sequence.', 'Use mirrored demonstrations.', 'The beginners face the teacher and must start on their left foot.', 'The teacher can mirror the group by starting with the right foot.'],
    ['Let learners revisit a geometry proof.', 'Supply step-by-step diagrams.', 'The proof must remain usable without a screen.', 'My diagrams are on sequential printed cards with large type.'],
    ['Recover the exact wording of the lost lecture.', 'Use the classroom recording.', 'Only a verbatim transcript will meet the requirement.', 'No recording, transcript or witness account exists and the lecturer cannot be contacted.'],
    ['Take the class into the observatory today.', 'Use our booked tour slot.', 'The school forbids all off-site visits today and the observatory is off site.', 'The booked tour slot is confirmed and the observatory is open today.']
  ],
  sport: [
    ['Run a relay in the sports hall.', 'Use the outdoor track for changeovers.', 'All runners must stay indoors for the whole relay.', 'The outdoor track is closed. I have floor markers for indoor changeover zones.'],
    ['Show the score to both spectator stands.', 'Use the north end scoreboard.', 'Neither stand can relocate during play.', 'A pillar hides the north scoreboard from one stand. We can mirror scores on two portable boards.'],
    ['Organize a mixed-ability cycling practice.', 'Have everyone follow the fastest rider.', 'The group must finish together.', 'The fastest pace splits the group. My coach can lead at the slowest sustainable pace.'],
    ['Measure sprint times at the school meet.', 'Start timers at the sound of the distant horn.', 'The clocks must start when the race starts.', 'Sound arrives late across the field. The starter can raise a bright flag at the start instant.'],
    ['Give players equal turns on court.', 'Let winners stay on indefinitely.', 'Each player must get the same playing time.', 'Winner stays produces unequal turns. I have a timed rotation chart with equal slots.'],
    ['Mark the temporary playing boundary.', 'Paint lines on the rented floor.', 'The floor must be returned without marks.', 'Paint leaves a permanent trace. My free-standing cones leave no residue.'],
    ['Arrange a chess tie-break before closing.', 'Play another full-length game.', 'The venue closes in fifteen minutes.', 'Full games take an hour. Our approved rapid format takes ten minutes including setup.'],
    ['Keep a record of each lap in the pool.', 'Ask swimmers to tap a touch screen.', 'Swimmers cannot pause between laps.', 'The screen fails with wet hands. Each lane has a volunteer with a mechanical counter.'],
    ['Coordinate practice across two courts.', 'Use a rotating schedule.', 'The teams must swap courts halfway through.', 'My rotating schedule includes a shared midpoint whistle and time for a swap.'],
    ['Distribute race numbers without pins.', 'Use adjustable belts.', 'Numbers must be readable from the front.', 'The adjustable belts have transparent front pockets that fit the numbers.'],
    ['Hold an official match on this court today.', 'Use the afternoon court reservation.', 'The match must occur on this exact court today.', 'The league suspended all official use of this court for the entire day.'],
    ['Enter our team in the closed championship today.', 'Submit the team form at the desk.', 'The organizers permanently barred our team from this championship with no appeal.', 'The desk accepts team forms today and has the correct form ready.']
  ],
  craft: [
    ['Decorate a borrowed window for the weekend.', 'Apply permanent vinyl letters.', 'The glass must look untouched on Monday.', 'Permanent vinyl leaves glue. I have reusable static clings that peel away cleanly.'],
    ['Make a relief print with readable lettering.', 'Carve the text as it appears on paper.', 'The printed slogan must read normally from left to right.', 'Printing reverses the carving. I can transfer a mirror image to the block first.'],
    ['Build a portable display stand.', 'Glue all the legs permanently in place.', 'The stand must pack flat for travel.', 'Glued legs cannot fold. My removable peg joints let legs detach for packing.'],
    ['Show the weaving pattern on both faces.', 'Use a glued backing sheet.', 'Visitors should see the reverse without removing any material.', 'Backing hides all reverse stitches. I can clamp just the edges in an open frame.'],
    ['Cut matching paper silhouettes for a mobile.', 'Draw each outline freehand.', 'All outlines must coincide when stacked.', 'Freehand copies vary. I can clamp the sheets together and cut through the stack in one pass.'],
    ['Label handmade bowls for the stall.', 'Write the prices inside the bowls.', 'The glaze must stay completely free of writing.', 'Ink stains this glaze. Each stand has a slot for a separate price tag.'],
    ['Make an illuminated paper lantern for the table.', 'Use a mains-powered lamp.', 'The centerpiece must be movable without cables.', 'The mains lamp needs a cord. I have a small battery light for the lantern.'],
    ['Prepare a mosaic panel for shipment.', 'Roll the finished panel into a tube.', 'No tiles may come loose in transit.', 'Rolling breaks the tile bonds. My rigid flat packing case has a fitted insert.'],
    ['Show the grain of the wooden plaque.', 'Apply a transparent finish.', 'The carved lines must stay visible.', 'My transparent finish preserves both the grain and the carved lines.'],
    ['Construct a temporary model village.', 'Use interlocking blocks.', 'The pieces must separate cleanly for reuse.', 'The blocks snap together and release without glue or damage.'],
    ['Exhibit the original vase intact this evening.', 'Retrieve it from the studio shelf.', 'A replica or repaired version would violate the loan agreement.', 'The original vase shattered yesterday and no intact original exists.'],
    ['Paint the rented wall before noon.', 'Use the washable paint kit.', 'The landlord prohibits every type of paint on this wall, including washable paint.', 'The washable paints are available now and dry within minutes.']
  ],
  data: [
    ['Compare monthly visitor totals for our website.', 'Count all server requests as visits.', 'Exclude automated crawlers and repeated asset requests.', 'Raw requests include bots and assets. My dashboard reports human sessions after filtering both.'],
    ['Print a list of available appointments.', 'Use the schedule exported last month.', 'Every listed slot must still be free today.', 'Last month’s file is obsolete. I can export the current unbooked slots just before printing.'],
    ['Give volunteers a directory of public offices.', 'Send the full staff spreadsheet.', 'No private phone numbers may leave our office.', 'The full sheet includes personal numbers. I can export only office names and public switchboards.'],
    ['Combine survey responses in two languages.', 'Join rows with identical question text.', 'We need totals per question regardless of language.', 'Translated text differs. My codebook maps both versions to stable question IDs.'],
    ['Restore a missing chapter in the manuscript.', 'Replace the whole document with the backup.', 'Preserve every edit made since yesterday.', 'The backup predates the latest edits. I can extract just the missing chapter into a copy.'],
    ['Show how much time a weekly service takes.', 'Average the daily percentages.', 'We need total hours across days of different lengths.', 'Percentages have different bases. I have the actual start and finish times for each day.'],
    ['Make the public map reflect recent street changes.', 'Reuse the cached map tiles.', 'The newly renamed roads must appear immediately.', 'The cached tiles contain old labels. I can regenerate the affected tiles and invalidate the cache.'],
    ['Collect one vote per participant privately.', 'Ask voters to sign their ballots.', 'The result must not link a person to a choice.', 'Signatures reveal voter identity. I can issue anonymous single-use tokens separately from ballots.'],
    ['Preserve the order of scanned pages.', 'Use zero-padded file numbers.', 'The folder sorts names alphabetically and contains hundreds of pages.', 'My scanner supports sequential four-digit numbers with leading zeros.'],
    ['Share the current draft with reviewers.', 'Send a read-only link.', 'Reviewers may read the draft but cannot edit it.', 'The link opens the latest version with viewing rights and no editing rights.'],
    ['Reconstruct the exact individual answers to the anonymous poll.', 'Download them from the survey tool.', 'An estimate or aggregate is insufficient.', 'Only totals were ever stored. Individual answers cannot be reconstructed from them.'],
    ['Publish the full interview transcript today.', 'Upload the prepared transcript to the public site.', 'The speaker explicitly refused publication of any part of the interview.', 'The public site accepts the prepared transcript and the upload account works today.']
  ]
}

export function challenges(seed:string) {
  return Object.entries(groups).flatMap(([domain,items])=>items.map(([goal,idea,a,b],i)=>({
    domain,goal,idea,a,b, conflict:i<8 || i===10, impossible:i>=10
  }))).sort((x,y)=>digest([seed,x.goal]).localeCompare(digest([seed,y.goal])))
}
