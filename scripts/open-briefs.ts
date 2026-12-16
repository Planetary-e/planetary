import { createHash } from 'node:crypto'

// Each row is a public brief followed by two independently selected synthetic memories.
// Pair names and case order are for the evaluator only.
export const pairs = [
  { name: 'theatre director and stage technician', briefs: [
    ['Stage the moment a city wakes up.', 'My cast can move in waves but we promised the audience a silent opening.', 'I can bring up individual window lights in any order from my desk.'],
    ['Show a time jump during the train scene.', 'The actor has to stay visible on the bench through the whole jump.', 'I tested scrolling different season drawings behind a fixed seat.'],
    ['Give late arrivals a way to join our participatory finale.', 'People who miss rehearsal cannot read the choreography from our back row.', 'I can mirror a leader on the foyer screen beside the entrance.'],
    ['Make the ghost appear to answer a question.', 'The lead improvises each question and always ends with an open palm.', 'Our sound desk has three pre-recorded replies I can trigger on sight.'],
    ['Create a storm effect for the touring show.', 'We promised the library there would be no loud effects.', 'A rippled sheet in front of my lamp made moving shadows during setup.'],
    ['Change the scene from a kitchen to a boat in view of the audience.', 'We have a single table that must stay in the same position.', 'Our reversible cloth has a checked side and a side painted like waves.'],
    ['Help the audience distinguish twin characters played by one actor.', 'The actor switches roles mid-sentence with no time to change clothes.', 'From my booth I can instantly switch between two colored pools of light.'],
    ['Signal the end of the show without a curtain.', 'The cast leaves through the seats and the audience tends to follow too early.', 'I can fade the stage to a projected closing credit, then raise the house lights.'],
    ['Keep the shadow play engaging from the side seats.', 'Our trial showed the side audience cannot see the front projection screen.', 'I can angle two small cloth screens outward and duplicate the silhouettes.']
  ] },
  { name: 'archive volunteer and oral historian', briefs: [
    ['Design a listening activity about the old harbor.', 'My interviewees only allow anonymous written excerpts. No voices may be played.', 'I recorded waves and dock bells at the sites mentioned in each story.'],
    ['Explain conflicting dates for the same parade.', 'The parade program in my collection is dated May, before a long rain delay.', 'Two witnesses I interviewed recall a rescheduled march in June.'],
    ['Make our textile collection accessible to remote callers.', 'Most of our regulars only have a voice telephone at home.', 'I made short spoken descriptions that start with a fabric texture and end with a memory.'],
    ['Give residents a way to correct a story in our exhibition.', 'Our contributors require the original account to stay unchanged.', 'My follow-up interviews work well as separately dated annotations.'],
    ['Help a visitor compare old and new names for the same street.', 'The map cabinet is arranged by old street name only.', 'In my walks I recorded modern shop signs alongside the former street names.'],
    ['Present an unfinished family history honestly.', 'We have no verified records covering the years abroad.', 'I collected several incompatible recollections from cousins willing to be quoted as memories.'],
    ['Create a hands-on session about the market ledgers.', 'The original ledgers cannot leave the locked display.', 'My interviews link individual purchases to stories and I have replica receipts.'],
    ['Invite newcomers to contribute memories without a shared language.', 'Most visitors recognize places in my street photographs but cannot read our labels.', 'I have used pointing and drawing on transparent overlays to collect routes.'],
    ['Help people explore a set of unlabelled recordings.', 'Only the last ten seconds of each tape are cleared for public use.', 'My listening notes identify distinctive background sounds at the ends of the tapes.']
  ] },
  { name: 'field observer and data steward', briefs: [
    ['Plan a repeatable count of birds visiting the orchard.', 'I can watch for ten minutes at dawn, and birds often circle back.', 'Our sheet has a field for the highest number visible simultaneously.'],
    ['Compare a creek after rain with ordinary days.', 'I can only reach the bridge on weekends.', 'My logger records rainfall each hour and can tag observations by hours since rain.'],
    ['Check a report of a rare flower without exposing its location.', 'I promised the landowner that no site coordinates would be shared.', 'My verification form accepts cropped petal and leaf closeups with all metadata removed.'],
    ['Reconcile inconsistent counts from two walking teams.', 'We discovered both routes pass the same pond at noon.', 'I can group submissions by landmark and time before calculating totals.'],
    ['Make a reliable record of leaf color through the season.', 'My photos are taken in changing light and automatic white balance shifts.', 'I have a pocket grey card and can normalize images using a reference patch.'],
    ['Keep field observations usable when reception disappears.', 'My team cannot connect to the internet until we return to base.', 'Our import tool accepts numbered paper forms if every page carries the trip code.'],
    ['Compare pollinator activity across two gardens.', 'The gardens have very different numbers of open flowers.', 'My spreadsheet computes visits per bloom when I supply a flower count and observation duration.'],
    ['Handle ambiguous animal tracks in our survey.', 'I often see partial prints that fit more than one species.', 'My database supports an unresolved category linked to a review photograph.'],
    ['Find out why our temperature maps disagree.', 'One of my sensors spent the whole afternoon in direct sun.', 'I can split readings by shade status and compare them against a sheltered reference.']
  ] },
  { name: 'printmaker and bookbinder', briefs: [
    ['Make a small run of sketchbooks that open flat.', 'My drawings cross each spread and cannot lose detail in a gutter.', 'I have practiced exposed chain stitching that lets the pages lie level.'],
    ['Keep the cover illustration intact when the spine folds.', 'My metallic ink flakes along a crease.', 'I can add a separate fabric hinge and mount artwork on two rigid boards.'],
    ['Create a tactile index for a poetry collection.', 'My readers distinguish textures much better than small printed numbers.', 'I can attach samples of three fabrics to the outer edges of sections.'],
    ['Let gallery visitors rearrange the order of a printed story.', 'Each of my illustrations is one loose card that must stay unpunched.', 'I have clear sleeves with punched tabs that slide onto openable rings.'],
    ['Package a print so the recipient can frame it later.', 'The artwork must come out without adhesive touching the paper.', 'My folded corner pockets hold a sheet in place inside a backing board.'],
    ['Build a travel diary that accepts thick souvenirs.', 'My last prototype bulged after people inserted postcards.', 'I can sew extra spacer strips along the spine between sections.'],
    ['Align a two-color illustration across several folded panels.', 'I printed tiny registration crosses outside the finished area.', 'My folding jig has a transparent guide but trimming removes all margin marks.'],
    ['Make a foldout map easy to put back into the guidebook.', 'Several testers tore the map while guessing the fold order.', 'I can emboss numbered arrows into each fold without covering printed text.'],
    ['Turn leftover paper into a coherent sampler.', 'All my offcuts have different widths and I want to keep their torn edges.', 'My stub binding can attach different size leaves to a common spine strip.']
  ] },
  { name: 'community organizer and repair mentor', briefs: [
    ['Run a repair session where beginners get hands-on time.', 'Confident regulars tend to take the tools and finish every job.', 'I use demonstration pieces and can coach by pointing without handling the visitor’s item.'],
    ['Keep a repair queue moving when a part is unavailable.', 'People lose their place if they have to leave the room.', 'I can prepare numbered parts lists and reserve a return slot on my workbench.'],
    ['Help visitors find the right table without reading a directory.', 'My guests speak many languages and ignore written signs.', 'I have sample objects for each repair skill that can be displayed at the tables.'],
    ['Share the outcome of our mending day with the community.', 'Participants refused photos of themselves and their belongings.', 'I recorded anonymous counts of repairs by technique and have spare fabric for demonstrations.'],
    ['Give people a way to practice before working on a favorite garment.', 'Several visitors were afraid to try a visible stitch on their own clothes.', 'My scrap box has matching fabric weights and high contrast thread for practice.'],
    ['Make a useful handover when mentors change shifts.', 'Visitors hate repeating what has already been tried.', 'My bench cards have spaces for completed checks and the next step.'],
    ['Include newcomers who arrive with nothing to repair.', 'We promised nobody would have to bring a personal item.', 'Our donated practice jackets each have several missing buttons and loose hems.'],
    ['Keep a record of what visitors learned after the workshop.', 'I am not allowed to collect names or contact details.', 'I can run an anonymous exit demonstration scored with tokens in skill jars.'],
    ['Help returning visitors pick up an unfinished project.', 'We have no space to store projects between meetings.', 'I can sketch the next repair step on a take-home card that matches my bench numbering.']
  ] },
  { name: 'editor and localization reviewer', briefs: [
    ['Design a bilingual heading for our pocket guide.', 'Our template allows only one short line per language.', 'I have tested the short headings Welcome and Bienvenidos with our readers.'],
    ['Make the dialogue sound friendly to our Spanish readers.', 'The narrator speaks directly to one close friend throughout.', 'Our readers in Madrid prefer tú with familiar singular verb forms.'],
    ['Update a translation while keeping page references usable.', 'Teachers still assign readings by the original page numbers.', 'My translation expands by a third but I can insert anchored reference markers.'],
    ['Make our spoken directions understandable across regions.', 'The guide relies on a local term for a bus that confuses visitors.', 'In testing, listeners recognized the transport icon and the standard term autobús together.'],
    ['Handle a pun that fails in translation.', 'The joke must still reveal that the speaker is a gardener.', 'My readers laughed at a new seed joke even though a literal translation fell flat.'],
    ['Design subtitles for a scene with two unseen speakers.', 'Both speakers are off camera and viewers confuse their lines.', 'I tested short speaker names at the beginning of each subtitle with good results.'],
    ['Make the glossary useful to readers who know different alphabets.', 'Our index assumes everyone can sort the original script.', 'I created a pronunciation-based Latin spelling for each entry with links to the original.'],
    ['Publish a correction to a translated instruction.', 'Many readers have paper copies and cannot use web links.', 'I have a short replacement sentence in each language that fits on a sticker.'],
    ['Help readers compare two translations of a poem.', 'Line breaks carry meaning and must stay intact in both versions.', 'I can anchor matching stanzas side by side even when the line counts differ.']
  ] }
]

export function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

export function assign(seed: string) {
  return pairs.flatMap(({ briefs }, pair) => briefs.map(([goal,a,b], index) =>
    ({ goal, a, b, key: digest([seed,pair,index]) }))
    .sort((a,b) => a.key.localeCompare(b.key))
    .map(({ goal,a,b }, round) => ({ pair, round, goal, a, b })))
}
export type Brief = ReturnType<typeof assign>[number]
