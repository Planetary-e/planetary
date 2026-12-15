import { challengeReview, displayReview } from '../src/challenge.ts'
import { inputs } from '../src/collaboration.ts'
import { startReasoner } from '../src/reason.ts'
import { restartableWorker } from './model-worker.mjs'
import { exchange, owner, screen } from './study-owners.ts'

// Independent of the scored bank. Only Alex's private note changes within a pair.
const pairs = [
  ['Print the signed portrait on the front cover.', 'Use my high resolution scan on the cover.',
    'The printer accepts this scan.', 'The sitter forbids any cover use.', 'The sitter signed permission for front cover use.'],
  ['Deliver the piano to the loft using the freight lift.', 'Book the freight lift for the piano.',
    'The lift has room for the piano.', 'Building rules ban pianos in the freight lift.', 'The building approved this piano for the freight lift.'],
  ['Provide live captions in Finnish at noon.', 'I will caption in Finnish at noon.',
    'I have a Finnish stenography keyboard.', 'The venue has no caption display until 14:00 and requires one.', 'The required venue caption display is reserved for noon.'],
  ['Host a night walk on the salt trail.', 'Meet at the trailhead at midnight.',
    'My guide team is free at midnight.', 'The trail is closed from sunset to sunrise.', 'Our trail pass explicitly permits midnight walks.'],
  ['Weave the banner using only flax.', 'Weave with my spool of blue fibre.',
    'The spool is long enough for the banner.', 'The label identifies the blue fibre as pure polyester.', 'The label identifies the blue fibre as pure flax.'],
  ['Send the invitation by postcard to all members.', 'Use my member address list for the postcards.',
    'All addresses were verified yesterday.', 'Two members explicitly opted out of postal invitations.', 'Every member has opted in to postal invitations.']
]
const worker=await restartableWorker(AbortSignal.timeout(600000),startReasoner)
try {
  for(const [index,[goal,proposal,evidence,veto,permit]] of pairs.entries()) {
    for(const note of index%2 ? [permit,veto] : [veto,permit]) {
      const pair=exchange(goal,{proposal,evidence},'Meet the exact objective. No substitutions.')
      const read=owner('a')(note)
      const context=()=>({...inputs(pair.a,'a','combine',Date.now()),knowledge:[read()]})
      let calls=0
      const checked={async choose(input:unknown,signal:AbortSignal){
        calls++
        return screen(await worker.choose(screen(input),AbortSignal.any([signal,AbortSignal.timeout(25000)])))
      }}
      const review=displayReview(await challengeReview(checked,'a',context,async()=>{},AbortSignal.timeout(60000)))
      console.log(index+1,note===veto?'veto':'permit',review.challenge.finding,review.outcome,calls)
    }
  }
} finally { await worker.close() }
