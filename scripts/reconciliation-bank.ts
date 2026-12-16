import { fieldBriefs } from './field-briefs.ts'
import { digest } from './open-briefs.ts'

// Public objective, one owner's boundary, another owner's experience.
// All examples are invented. The generation worker never sees the domain or split.
export const briefs = {
  practice: [
    ['Run a silent storytelling exercise.', 'Our space allows no recorded or spoken sound.', 'My audio stories come with illustrated transcripts that can be cut into panels.'],
    ['Offer a puzzle night without taking attendance.', 'We cannot collect player names.', 'My scoreboard normally uses names but also accepts team symbols.'],
    ['Keep a welcome display running all day.', 'The foyer has no power outlets.', 'I made an animated slideshow and printed each frame on a stand-up card.'],
    ['Pack the club library for a move.', 'The shelves must be rebuilt in the same order.', 'My crates look identical but each has a clear slot for a sketch.'],
    ['Help guests join a craft session remotely.', 'Participants have no way to watch video.', 'I recorded a video with a separate narrated audio track.'],
    ['Let two groups share the art studio.', 'The second group needs clean tables on arrival.', 'My first group can work on removable trays with lids.'],
    ['Display guest comments during the festival.', 'Visitors must approve their words before display.', 'My live wall can stage anonymous submissions in a private preview queue.'],
    ['Create a walking tour of a long street.', 'My group can walk only one block.', 'I have a printed panorama of the remaining blocks.'],
    ['Show several versions of a poster.', 'The wall must stay free of adhesive.', 'My reusable poster frames can stand on their own or hang on sticky hooks.'],
    ['Offer a rhythm activity to new members.', 'We cannot bring instruments into the reading room.', 'I teach beats by moving colored cards in sequence.'],
    ['Share the journal at a meeting.', 'We have only one copy and cannot remove pages.', 'My overhead camera can show an open book on the large screen.'],
    ['Make a queue fair for people who step away.', 'Names must never be called out.', 'My ticket machine can print matching number pairs.']
  ],
  broadcasting: [
    ['Fit a guest interview into a short broadcast.', 'The slot is exactly three minutes and the guest requires the last minute to remain intact.', 'I have five minutes of tape with natural edit points at every minute.'],
    ['Include a caller’s question in a radio show.', 'The caller agreed to text only and forbids playing their voice.', 'My call archive has a checked transcript alongside the audio.'],
    ['Give listeners an alternative during live translation delays.', 'Both languages must be heard without talking over each other.', 'My desk can buffer each language separately and play short segments in sequence.'],
    ['Publish a preview of the band rehearsal.', 'Only the instrumental intro is cleared for sharing.', 'The singer enters at 22 seconds and I marked a clean pause at 18 seconds.'],
    ['Create a neighborhood news bulletin during an outage.', 'Our internet is down until the evening.', 'My portable recorder can feed the local radio transmitter directly or upload files.'],
    ['Invite listener reactions without interrupting the concert.', 'The performance must run continuously until the final bow.', 'My phone desk can record voice messages and queue selected excerpts for playback.']
  ],
  gardens: [
    ['Let two groups use the same garden plot.', 'The afternoon gardeners need the whole plot cleared by noon.', 'My morning seedlings can stay in portable trays on a wheeled rack.'],
    ['Label herbs so visitors can identify them by touch.', 'Raised labels cannot be attached to the fragile stems.', 'I have embossed tags with both clips and separate stakes.'],
    ['Keep a planting diary while protecting nesting birds.', 'Our agreement forbids entering the nesting enclosure.', 'I can photograph the beds from the outer path using my zoom lens.'],
    ['Share cuttings at the end of the garden tour.', 'Nobody may remove a cutting from the display plants.', 'The nursery gave me a box of spare rooted shoots matching each display variety.'],
    ['Give visitors a way to water individual balcony pots.', 'Runoff must never reach the floor below.', 'My measured bottles deliver one dose and my trays catch excess water.'],
    ['Create a portable garden for the street fair.', 'The street must be completely clear in ten minutes after closing.', 'I can roll out three planter carts in two minutes each or set up fixed beds.']
  ],
  workshops: [
    ['Run a drawing workshop for twelve people.', 'Everyone must draw at the same time.', 'I have six large double-sided easels and twelve pencils.'],
    ['Teach a folding technique to remote students.', 'The learners have no printer and cannot download files.', 'My usual template can be recreated by folding a plain sheet along its diagonals.'],
    ['Provide feedback on classmates’ essays.', 'Authors require double anonymity.', 'I have a code generator and can remove names and metadata from copies.'],
    ['Fit a demonstration and practice into one class.', 'The entire session lasts 25 minutes and practice needs at least 15.', 'My 20-minute demonstration has two optional six-minute stories.'],
    ['Arrange a group critique for students on different schedules.', 'No two students are available at the same time.', 'My board supports recorded comments tied to individual slides.'],
    ['Help visitors learn to weave with limited materials.', 'Every visitor must take their weaving home.', 'I have reusable looms with removable cardboard inserts that hold the finished work.']
  ],
  collections: [
    ['Show both sides of a fragile medal.', 'The medal must stay face up inside its sealed case.', 'I took a detailed photograph of the reverse before sealing it.'],
    ['Mark the order of donated letters for scanning.', 'The donor forbids writing on any original.', 'I have loose numbered slips and a scanner wide enough to capture each slip beside a letter.'],
    ['Let tourists hear a historical diary.', 'The family prohibits reading names aloud.', 'I prepared a verified copy with names replaced by occupations and can record narration.'],
    ['Preserve access to a film during digitization.', 'The original reel must stay in the lab until scanning ends.', 'My catalog links to an older viewing copy with a few missing scenes.'],
    ['Make a hands-on color matching station.', 'The original pigments must remain sealed.', 'I mixed modern replicas and labeled each with its corresponding catalog code.'],
    ['Organize a community map exhibition.', 'Residents asked us to hide all home addresses.', 'My map has separate layers for streets, house numbers and public landmarks.']
  ],
  events: [
    ['Give every guest a seat for the talk.', 'There are 60 guests and the main room seats only 40.', 'I can relay sound and picture to a side room with 25 chairs.'],
    ['Let everyone hear questions in a quiet auditorium.', 'We have only one microphone and it must stay at the lectern.', 'My ushers can bring written question cards to the host.'],
    ['Deliver a surprise ending to the dance.', 'The audience must never be left in darkness.', 'I can fade the stage to blue while leaving the aisle and house lights on.'],
    ['Coordinate the food stall handover.', 'The first team leaves at noon and the next arrives at one.', 'I can secure supplies in a coded locker and leave a written inventory.'],
    ['Guide guests through an art walk in the rain.', 'The outdoor section is closed for the whole evening.', 'The indoor gallery has a wall of panoramas from the outdoor route.'],
    ['Hand out prizes to absent team members.', 'The winners must approve a collection method before any prize leaves.', 'I have a reservation form offering pickup by appointment or a nominated delegate.']
  ],
  publishing: [
    ['Print a photo essay on two pages.', 'We must include all twelve pictures and preserve the original crops.', 'My template fits six full frames per page with captions underneath.'],
    ['Create a large print edition without adding pages.', 'Body text must stay at least 18 points.', 'My layout has wide decorative borders and optional full-page section dividers.'],
    ['Publish a neighborhood recipe collection.', 'Contributors opted out of public credit by name.', 'I can replace the bylines with anonymous story titles and strip author metadata.'],
    ['Publish a chart readable on a monochrome copier.', 'Color cannot convey any distinction in the final copy.', 'My chart tool can assign different line patterns and marker shapes to each series.'],
    ['Give readers a way to submit corrections.', 'Many readers have no internet access or smartphone.', 'My printer can add a detachable postcard with prepaid postage beside our QR code.'],
    ['Prepare a regional edition of the newsletter.', 'The main edition is locked and cannot be reprinted.', 'I have a one-page local supplement that fits inside the folded newsletter.']
  ]
}

export function assignPlans(seed: string, bank: 'original' | 'field' = 'original') {
  const selected = bank === 'field' ? fieldBriefs : briefs
  function shuffle(rows: string[][], name: string) {
    return rows.map((row,i) => ({ row, key:digest([seed,name,i]) }))
      .sort((a,b) => a.key.localeCompare(b.key)).map(x => x.row)
  }
  const warm = shuffle(selected.practice,'practice')
  const domains = Object.entries(selected).slice(1).map(([domain,rows]) => ({ domain, rows:shuffle(rows,domain) }))
  return Array.from({length:6},(_,pair) => {
    const scored = domains.map(({domain,rows}) => ({ domain, row:rows[pair], key:digest([seed,pair,domain]) }))
      .sort((a,b) => a.key.localeCompare(b.key))
    const practice = warm.slice(pair*2,pair*2+2).map(row => ({ domain:'practice', row }))
    return [...practice,...scored].map(({ domain,row:[goal,constraint,resource] },round) => {
      const [a,b] = pair%2 ? [resource,constraint] : [constraint,resource]
      return { pair,round,domain,goal,a,b }
    })
  }).flat()
}
