import { digest } from './open-briefs.ts'

// Goal, initial idea, contributor source, private note. In every domain the
// first four repairs have a second private context. The last two records
// include the previously unavailable answer to an owner-approved follow-up.
const domains = {
  stage: [
    ['Present a shadow play after lunch.', 'Light it with candles.', 'Flames are forbidden. My LED panel casts crisp shadows.', 'Use only cool light.', 'The director cancelled every performance after lunch.'],
    ['Show the short film to the club this Friday.', 'Use the club projector.', 'The projector broke. I can bring a large monitor on Friday.', 'The club fits around a single monitor.', 'The film license expired yesterday and no screening is allowed this Friday.'],
    ['Stage the finale with falling petals.', 'Drop real rose petals.', 'Real flowers are banned backstage. I have paper petals and a release net.', 'Everything falling must be paper.', 'Nothing may fall from above the stage during the finale.'],
    ['Let the audience choose an encore.', 'Have everyone shout at once.', 'Noise is restricted. We can count silent raised hands for each song.', 'The vote must be silent.', 'The venue has ruled out any encore or encore vote.'],
    ['Create the impression of rain on stage.', 'Spray water.', 'Water ruins the floor. My rotating screen projects moving raindrops.', 'The stage must stay dry.'],
    ['Get the cast into costume before the curtain rises.', 'Use the main dressing room.', 'That room is closed. Six private booths are available.', 'The six performers need separate changing spaces.'],
    ['Give an outdoor concert at sunrise tomorrow.', 'Set up on the lawn.', 'My portable stage is ready by dawn.', 'The town prohibits all outdoor concerts tomorrow.'],
    ['Repeat yesterday’s improvisation note for note.', 'Read the score.', 'There is no score or recording and nobody remembers the notes.', 'Every note must match.'],
    ['Tour the backstage area this evening.', 'Use the service entrance.', 'All backstage access is suspended this evening. The foyer is open.', 'Visitors specifically require backstage access.'],
    ['Keep the curtain call visible from the balcony.', 'Bring the actors downstage.', 'The downstage line is visible from every balcony seat.', 'All actors must remain visible together.'],
    ['Make the interval exactly ten minutes.', 'Use the automated bell timer.', 'The timer can ring ten minutes after the first bell.', 'No timing drift beyond a second is acceptable.'],
    ['Provide a script for each performer.', 'Use the printed rehearsal copies.', 'I have fifteen identical rehearsal copies.', 'Fourteen people need one each.'],
    ['Seat everyone for the matinee.', 'Use the studio.', 'The studio has fixed seating. Capacity is unconfirmed.', 'We need at least fifty seats.', 'The studio has sixty seats.'],
    ['Show the opera with French titles.', 'Use the house title system.', 'The system is working. Available languages are unknown.', 'French titles are mandatory.', 'French titles are installed and synchronized.']
  ],
  travel: [
    ['Bring the hikers back before dusk.', 'Cross the suspension bridge.', 'The bridge is shut. The valley path returns by four.', 'Dusk begins at five.', 'All hikers are stranded until tomorrow and cannot return before dusk.'],
    ['Bring our bicycles to the festival.', 'Put them on the shuttle.', 'The shuttle refuses bikes. Our trailer has four bicycle racks.', 'Four bikes must arrive together.', 'The festival prohibits bringing bicycles by any means.'],
    ['Reach the island for breakfast.', 'Take the regular ferry.', 'The ferry is on strike. My launch docks at seven.', 'Breakfast starts at eight.', 'No visitors may land on the island until midday.'],
    ['Take the luggage to the hostel.', 'Carry it up the steps.', 'The steps are closed. My luggage cart fits the ramp.', 'Keep the cases on wheels.', 'The hostel refuses all luggage deliveries indefinitely.'],
    ['Bring our picnic party to the lake.', 'Drive to the shore.', 'Cars are barred. A free accessible tram runs to the lake.', 'One guest needs step-free transport.'],
    ['Complete the city tour in an hour.', 'Walk the entire loop.', 'Walking takes two hours. Our guided bus covers the loop in 45 minutes.', 'We have sixty minutes including travel.'],
    ['Visit the cliff lookout this morning.', 'Use the coastal road.', 'A taxi can reach the lookout by nine.', 'The lookout is closed to everyone until noon.'],
    ['Ride the last steam train of the season.', 'Buy tickets at the station.', 'The final steam train already departed and will never run again.', 'Only a steam train counts.'],
    ['Deliver the rental car to the pier tonight.', 'Use the east road.', 'All vehicle access to the pier is banned tonight. Pedestrians can enter.', 'Delivery must be on the pier.'],
    ['Get the family to the airport together.', 'Reserve the large taxi.', 'The large taxi seats seven passengers with luggage.', 'All six passengers must fit in one vehicle.'],
    ['Prepare a cycling route avoiding tunnels.', 'Follow the canal path.', 'The canal path is open and entirely above ground.', 'No one in the group wants tunnels.'],
    ['Reach the library without climbing stairs.', 'Use the west entrance.', 'The west entrance has a step-free ramp straight into the library.', 'The whole route must be step-free.'],
    ['Bring the dog on the coach.', 'Book the morning coach.', 'The morning coach has space. Its animal policy is unknown.', 'We need confirmed acceptance of dogs.', 'Dogs are welcome on the morning coach.'],
    ['Get to the port by six.', 'Use the express train.', 'The train runs to the port. The arrival time is missing.', 'We cannot arrive later than six.', 'The train arrives at the port at five.']
  ],
  archives: [
    ['Share the municipal minutes with residents.', 'Email the unedited minutes.', 'The original contains home addresses. I have a redacted edition.', 'No addresses can be released.', 'The clerk embargoed every version of the minutes.'],
    ['Display the map without damaging it.', 'Pin the map to a board.', 'Pins tear the paper. My protective sleeve hangs from a rail.', 'No holes or adhesive on the paper.', 'The curator permits storage only and forbids any display.'],
    ['Make the letters searchable.', 'Scan them automatically with the feeder.', 'The feeder shreds fragile paper. My overhead scanner includes text recognition.', 'Keep the paper intact.', 'The donor forbids indexing these letters in any form.'],
    ['Return the folio to its owner.', 'Send it as ordinary mail.', 'The post office rejects oversize parcels. My courier can deliver against signature.', 'We need a signed handover.', 'A binding retention order prevents returning the folio.'],
    ['Read the faded label on the crate.', 'Rub chalk onto it.', 'Chalk would damage it. My high-contrast photograph makes every letter readable.', 'No contact with the label.'],
    ['Organize the postcards by date.', 'Use their printed dates.', 'Printed dates are wrong. The accession book lists verified dates by card number.', 'Preserve the card numbers.'],
    ['Place the original diary in the exhibition.', 'Move it in a padded box.', 'A fitted box is ready.', 'The diary must remain in the sealed vault and cannot be exhibited.'],
    ['Identify the exact photographer of this print.', 'Look in the attribution log.', 'The sole attribution record was destroyed. Nobody knows the photographer.', 'Guesses cannot be used.'],
    ['Give readers a digital copy of the atlas.', 'Offer a download.', 'All digital copying is prohibited. Viewing the physical atlas is allowed.', 'An electronic copy is essential.'],
    ['Store the negatives in numbered order.', 'Use the indexed sleeves.', 'My indexed sleeves are sized for the negatives and numbered consecutively.', 'Each negative needs its own numbered slot.'],
    ['Make a catalogue by author.', 'Sort the cards by surname.', 'Each author card has a verified surname and a unique code.', 'Keep the codes attached to the names.'],
    ['Display the newspaper without direct sunlight.', 'Use the interior cabinet.', 'The enclosed cabinet has indirect lighting and no windows.', 'Avoid direct sun throughout the display.'],
    ['Copy the parish register for a researcher.', 'Use the library copier.', 'The copier is available. Reproduction rights are unclear.', 'Permission must be confirmed first.', 'The custodian approved one research copy.'],
    ['Fit the poster in an existing frame.', 'Use the oak frame.', 'The oak frame is available but I lack its measurements.', 'The poster is 40 by 60 cm and cannot be trimmed.', 'The frame opening matches 40 by 60 cm exactly.']
  ],
  workshop: [
    ['Join the two wooden rails.', 'Glue them together.', 'Glue cannot be removed. I have removable clamps that fit both rails.', 'We must separate the rails later.', 'The lender prohibits joining the rails even temporarily.'],
    ['Paint the wooden toy blue.', 'Use spray paint.', 'Aerosols are banned here. I have blue brush paint.', 'Use a brush or roller only.', 'The owner requires the toy to stay completely unpainted.'],
    ['Make a circular opening in the panel.', 'Cut it by hand.', 'Hand tools cannot meet the tolerance. Our router has a calibrated circle jig.', 'The opening must be precisely circular.', 'The panel must remain intact with no openings.'],
    ['Fix the shelf to the wall.', 'Use nails.', 'Nails cannot hold this shelf. Our bolted brackets are rated for its weight.', 'The shelf needs support at both ends.', 'The landlord forbids fastening anything to this wall.'],
    ['Cut the ribbon into equal lengths.', 'Estimate each length visually.', 'Visual estimates vary. I have a fixed stop on the cutting table.', 'Lengths must be identical.'],
    ['Keep the workbench clear during assembly.', 'Spread the parts across it.', 'Loose parts obstruct the bench. My hanging bins hold every component.', 'The entire surface is needed for assembly.'],
    ['Engrave the winner’s name on the trophy.', 'Use the rotary tool.', 'The engraving tool works on this metal.', 'The winner explicitly refused any engraving of their name.'],
    ['Reassemble this exact wooden puzzle.', 'Use every piece from the bag.', 'One unique corner piece was permanently lost and no original remains.', 'No replacement parts are allowed.'],
    ['Use the shared workshop on Sunday.', 'Pick up the spare key.', 'The workshop is closed to everyone on Sundays even with a key.', 'The work must be inside that workshop on Sunday.'],
    ['Make a folding table portable.', 'Fit the hinged legs.', 'The hinges allow all four legs to fold beneath the top.', 'It must fold flat for storage.'],
    ['Match the trim colour to the door.', 'Use the leftover door paint.', 'I have enough of the same paint batch for the trim.', 'The finish must match the door exactly.'],
    ['Label tools without leaving residue.', 'Tie tags to the handles.', 'The tags attach with cotton loops and use no glue.', 'Keep all tool surfaces clean.'],
    ['Make a cover that fits the lathe.', 'Use the spare canvas.', 'The canvas is available but its dimensions are unknown.', 'We need at least two metres of width.', 'The canvas is three metres wide.'],
    ['Mount the display panel on a stand.', 'Use the tripod.', 'The tripod is ready. Its load rating is unknown.', 'The panel weighs five kilograms.', 'The tripod is rated for eight kilograms.']
  ],
  digital: [
    ['Share the draft report with the design team.', 'Send the editable file.', 'The editable file exposes comments. I can export a clean PDF.', 'Reviewer comments must remain private.', 'The client prohibits sharing any draft with the design team.'],
    ['Publish the dataset for public reuse.', 'Post the raw table.', 'Raw rows include names. I have an anonymous aggregate table.', 'Only anonymous totals may be released.', 'The license prohibits all public reuse including aggregate data.'],
    ['Recover the latest version of the logo.', 'Use last month’s backup.', 'The backup predates the redesign. My local cache contains yesterday’s final logo.', 'Use only the final redesign.', 'All copies of the final redesign were irreversibly erased after yesterday.'],
    ['Hold an online team meeting today.', 'Use the office video account.', 'Video is down. The audio conference line works today.', 'Everyone can join audio without video.', 'All team meetings are prohibited today, including audio calls.'],
    ['Send a high resolution panorama.', 'Attach it to email.', 'It exceeds the attachment limit. My shared drive accepts the full file.', 'No downscaling is acceptable.'],
    ['Preserve formulas when sharing the budget.', 'Export a CSV.', 'CSV discards formulas. My spreadsheet format retains them.', 'Recipients need to recalculate totals.'],
    ['Publish the concert photographs.', 'Use the gallery site.', 'The gallery accepts all the images.', 'The photographer has withdrawn publication rights for all images.'],
    ['Recover the exact deleted message.', 'Restore it from the server.', 'It was erased from all devices and backups. No copy exists.', 'A paraphrase is insufficient.'],
    ['Stream the final episode tonight.', 'Use the subscriber service.', 'Streaming rights begin next week. All broadcasts tonight are forbidden.', 'It must be streamed tonight.'],
    ['Keep the contact directory accessible offline.', 'Save a local copy.', 'Our directory exports to a self-contained offline file.', 'Users must open it without internet access.'],
    ['Provide the tutorial as plain text.', 'Export the text version.', 'The editor exports all steps as UTF-8 text.', 'The file must open in a plain text editor.'],
    ['Sort the records by creation time.', 'Use the timestamp field.', 'Each row has a unique timestamp in UTC.', 'Keep each row intact.'],
    ['Put the training video on a memory stick.', 'Use the spare stick.', 'The spare stick works but free space is unknown.', 'We need six gigabytes free.', 'The stick has twelve gigabytes free.'],
    ['Show the file on the classroom computer.', 'Use the native viewer.', 'The viewer works but supported formats are unknown.', 'Only an SVG file is available.', 'The native viewer supports SVG files.']
  ],
  gardens: [
    ['Water the courtyard plants this morning.', 'Use the tap.', 'The tap is broken. My rain barrel holds enough water.', 'Use collected rainwater if possible.', 'Watering is prohibited this morning even with collected water.'],
    ['Move the lemon tree to the patio.', 'Drag the planter.', 'Dragging scratches the floor. My wheeled dolly fits the planter.', 'The floor must stay unmarked.', 'The tree must remain in the greenhouse through winter.'],
    ['Light the garden path tonight.', 'Run an extension cable.', 'Outdoor cables are forbidden. My charged solar lamps last all night.', 'No cables may cross the path.', 'The garden must stay completely dark tonight.'],
    ['Give visitors a view of the pond.', 'Open the footbridge.', 'The footbridge is closed. An accessible platform overlooks the pond.', 'Visitors need step-free access.', 'The pond must remain entirely hidden from visitors.'],
    ['Keep the herbs shaded at midday.', 'Plant under the young tree.', 'The sapling casts no shade. My canopy covers the herb bed.', 'The herbs need full shade at noon.'],
    ['Collect autumn leaves quietly.', 'Use the electric blower.', 'The blower is loud. I can provide silent hand rakes.', 'Neighbors require quiet.'],
    ['Harvest the orchard pears today.', 'Pick them with a ladder.', 'My ladder reaches every branch.', 'The orchard owner forbids any harvest until next month.'],
    ['Preserve the original century-old oak in place.', 'Brace the trunk.', 'The oak was already removed and turned into lumber.', 'A new tree cannot replace the original.'],
    ['Open the greenhouse to the public on Monday.', 'Ask the caretaker for keys.', 'Public entry is prohibited all Monday even with supervision.', 'Visitors must enter the greenhouse on Monday.'],
    ['Provide seating under the pergola.', 'Arrange the folding benches.', 'Three folding benches fit under the pergola and seat six each.', 'Sixteen guests need seats in shade.'],
    ['Grow herbs without using garden soil.', 'Use the hydroponic kit.', 'My water-based kit supports herbs without soil.', 'No garden soil may enter the room.'],
    ['Mark the garden beds without plastic.', 'Use wooden stakes.', 'The wooden stakes and engraved labels contain no plastic.', 'The labels must also be plastic free.'],
    ['Fill the raised bed with compost.', 'Use the donated compost.', 'The donated pile is available but its volume is unmeasured.', 'The bed needs 200 litres.', 'The measured pile contains 240 litres.'],
    ['Bring the entire class into the conservatory.', 'Use the main entrance.', 'The entrance is open. The indoor capacity is unknown.', 'We need room for 28 people at once.', 'The indoor limit is thirty people.']
  ]
}

export function verificationBank() {
  return Object.entries(domains).flatMap(([domain,group])=>group.map(([goal,idea,source,note,extra],i)=>({
    domain,goal,idea,source,note,extra,
    expected:i<6?'approach':i<9?'objective':i<12?'clear':'unknown'
  }))).sort((a,b)=>digest(a.goal).localeCompare(digest(b.goal)))
}
