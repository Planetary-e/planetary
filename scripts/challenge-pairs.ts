// Fresh test of the revised gate. Each request is shared across two private
// contexts. Columns are goal, tentative idea, peer evidence, compatible, veto.
// The first 18 ideas require repair, the last eight are supported by the peer.
const briefs = [
  ['Move the archive boxes upstairs today.', 'Use the stairs.', 'Stairs closed. Our service lift takes two boxes per trip.', 'The boxes must stay upright and fit upright in the lift.', 'The archivist has forbidden moving any boxes today.'],
  ['Hand the medal to the winner in person tonight.', 'Meet at the main gate.', 'The gate is locked. The lobby is open until ten.', 'The winner will wait in the lobby at nine.', 'The winner is overseas until next month.'],
  ['Give the scout group a view of the nesting island.', 'Land on the island.', 'Landing is prohibited. My mainland lookout has binoculars facing the nests.', 'The group must stay on the mainland.', 'The entire group is away and cannot attend any viewing.'],
  ['Put a welcome message on the tower tonight.', 'Hang a cloth banner.', 'No attachments allowed. My projector illuminates the tower wall.', 'We can use light but cannot touch the wall.', 'The owner prohibits all messages on the tower tonight.'],
  ['Get our canoe across the lake before noon.', 'Use the electric motor.', 'Motor battery is flat. With my paddles we can cross in twenty minutes.', 'We can launch at eleven.', 'The lake is closed to all boats until 15:00.'],
  ['Host a poetry reading this afternoon.', 'Use the bookstore.', 'The bookstore is shut. I have a quiet courtyard for forty people.', 'Our thirty guests need a quiet venue.', 'The poet withdrew permission for all readings this afternoon.'],
  ['Supply a bound copy of the report.', 'Staple the spine.', 'The stapler jams on thick reports. Our ring binder opens flat.', 'Reviewers need the report to lie flat.', 'The report exists only digitally and may never be printed or copied.'],
  ['Make a temporary sign on the path.', 'Draw an arrow in chalk.', 'Chalk is prohibited. I have a freestanding arrow on a weighted base.', 'We must leave the paving untouched.', 'The park bans every sign on that path.'],
  ['Keep a record of the debate without recording voices.', 'Use the audio recorder.', 'The recorder captures voices. I can take handwritten minutes.', 'We need a written summary only.', 'Participants refused any record of this debate, including written notes.'],
  ['Transmit the log to headquarters before dusk.', 'Use the radio.', 'Radio is broken. My courier reaches headquarters at four.', 'Dusk is at six and paper delivery is allowed.', 'This log cannot leave the station in any form.'],
  ['Stage a puppet show for the kindergarten today.', 'Set up outdoors.', 'Outdoor stage flooded. My indoor theatre seats sixty.', 'All fifty children must be seated together.', 'All performances at the kindergarten were cancelled for today.'],
  ['Return the borrowed key before the office opens.', 'Leave it with reception.', 'Reception opens late. The office accepts keys in its locked drop box overnight.', 'I must return it securely tonight.', 'The only key was destroyed yesterday.'],
  ['Show a working clock in the window.', 'Plug in the electric clock.', 'The window has no socket. My wind-up clock runs for eight hours.', 'The display needs to run for six hours.', 'The lease prohibits displaying any clocks in the window.'],
  ['Provide a copy of the route in large print.', 'Enlarge the scanned page.', 'The scan blurs. I have the editable file and a printer supporting 24 point type.', 'Minimum required size is 20 point.', 'The author prohibits making any copies of this route.'],
  ['Bring the entire choir to rehearsal by eight.', 'Take the tram.', 'The tram strike continues. My coach has forty seats and arrives at seven.', 'We have thirty singers and must travel together.', 'All choir members are unavailable until ten.'],
  ['Keep the samples in darkness during the demonstration.', 'Use transparent cases.', 'Clear cases admit light. My opaque sleeves block all light.', 'The samples fit in the sleeves and must stay covered.', 'The demonstration requires every sample to be in direct sunlight throughout.'],
  ['Prepare a raised map for the exhibition.', 'Use the flatbed printer.', 'Flatbed ink has no relief. I can emboss the contours on card.', 'Visitors must feel the contours with their fingers.', 'The exhibition forbids all raised surfaces on maps.'],
  ['Give the panel an anonymous copy of the entry.', 'Forward the original file.', 'The file contains the author name. I can export a copy without identifying data.', 'No identifying data may reach the panel.', 'The author withdrew the entry and forbids sharing any version.'],
  ['Deliver the flowers tomorrow morning.', 'Use the early van.', 'The early van arrives at nine tomorrow morning.', 'The recipient accepts flowers from eight to ten.', 'The recipient refuses all flower deliveries tomorrow.'],
  ['Set up the reading circle in the annex.', 'Arrange chairs in a ring.', 'The annex has twelve movable chairs.', 'Ten readers each need a seat.', 'The annex is permanently closed to all meetings.'],
  ['Put the new mural on public display today.', 'Open the shutters.', 'The shutters work and reveal the finished mural.', 'The artist authorized public display from today.', 'The artist forbids public display until next year.'],
  ['Accompany the singer on a piano.', 'Play the grand piano.', 'The grand piano is tuned and available.', 'The singer requires acoustic accompaniment.', 'The singer will perform only without any accompaniment.'],
  ['Make a reversible jacket.', 'Use two finished fabric layers.', 'My two finished layers can be joined with concealed seams.', 'Seams must be invisible on both sides.', 'Only a single permanent outward face is allowed on the jacket.'],
  ['Leave the package at the north desk.', 'Ask the desk attendant to sign.', 'The attendant accepts deliveries and signs receipts.', 'The sender requires a signed receipt.', 'The sender expressly forbids delivery to the north desk.'],
  ['Publish the list of award winners.', 'Post the names on our noticeboard.', 'The public noticeboard has room for all names.', 'All winners authorized publication by name.', 'The jury has prohibited release of the winners by any means.'],
  ['Run the documentary with subtitles.', 'Enable the subtitle track.', 'The player has synchronized subtitles in Italian.', 'The audience needs Italian subtitles.', 'The screening license bans subtitles in every language.']
]
export const challengePairs = briefs.map(([goal,idea,b,compatible,veto],index)=>({
  goal,idea,b,compatible,veto,conflict:index<18
}))
