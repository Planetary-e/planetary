import type { ChannelView } from '../src/contracts.ts'
import { Icon } from './art.tsx'
import { Action, Card, Disclosure, expiration, type Perform } from './shared.tsx'

export function ChannelStatus({ channel, organizer, perform }: {
  channel: ChannelView; organizer: boolean; perform: Perform
}) {
  const { stage, verified, pending, closing, unavailable } = channel
  const status = closing ? 'Stopped locally' : pending ? 'Delivery uncertain' : unavailable ? 'Relay unavailable' :
    stage === 'active' ? verified ? 'Peer verified' : 'Verification needed' :
    ({ idle: 'Local only', listing: 'Matching', matched: 'Match to review', requested: 'Awaiting review',
      review: 'Invitation to review', stopped: 'Channel closed' })[stage]
  return <section className="channel-status" aria-label="Resonance channel">
    <div><Icon name="lock" size={18}/><strong>Resonance</strong><span role="status">{status}</span></div>
    {closing ? <p>Access stopped here. Retry to finish withdrawal. The other person may still have a copy.</p>
      : pending ? <p>The last operation may have arrived. Retry only the original operation, or stop locally. Expired messages cannot be resent.</p>
      : unavailable ? <p>Check the local relay. Your decisions stay in this workspace.</p>
      : stage === 'active' && !verified ? <p>{organizer
        ? 'Verify both signing keys again. This cannot renew consent or send a task.'
        : 'Alex can verify this channel again before the next exchange.'}</p> : null}
    {(pending || closing || unavailable) ? <Action secondary onClick={() => perform({ action: 'retryChannel' })}>
      {closing ? 'Retry channel closure' : 'Retry channel operation'}
    </Action> : organizer && stage === 'active' && !verified &&
      <Action secondary onClick={() => perform({ action: 'verifyChannel' })}>Verify channel</Action>}
  </section>
}

export function MatchReview({ channel, perform }: { channel: ChannelView; perform: Perform }) {
  if (channel.stage === 'matched') return <Card title="Review a possible match" icon="people">
    <p>A venue adviser matches the test category. You’ll verify their identity before seeing the offer.</p>
    <Disclosure title="Request a private channel"><p>The adviser sees an invitation linked to this match. Your goal, location and group size stay here. Both of you still decide whether to collaborate.</p></Disclosure>
    <div className="actions"><Action disabled={channel.pending} onClick={() => perform({ action: 'requestChannel' })}>Request private channel</Action></div>
  </Card>
  if (channel.stage === 'requested') return <Card title="Waiting for channel approval" icon="people">
    <p>The adviser can allow a private channel or pass silently. You can cancel at any time. No venue request has been sent.</p>
    {channel.expires && <p className="small muted">{expiration(channel.expires)}</p>}
    <div className="actions"><Action secondary onClick={() => perform({ action: 'search' })}>Check channel</Action></div>
  </Card>
  return <Card title="Review the adviser’s offer" icon="people">
    <p>Both sides allowed a private channel. Check the enrolled keys and retrieve the approved summary. Your venue request remains private.</p>
    <div className="actions"><Action onClick={() => perform({ action: 'search' })}>Verify and view offer</Action></div>
  </Card>
}

export function ChannelInvitation({ perform }: { perform: Perform }) {
  return <Card title="Private channel request" icon="people">
    <p>Someone matched your venue offer. Their identity is still unverified. Allow a key check and access to your approved summary. You’ll decide separately whether to accept a connection and share advice.</p>
    <p className="small muted">Passing withdraws this offer without sending a refusal.</p>
    <div className="actions">
      <Action onClick={() => perform({ action: 'acceptChannel' })}>Allow private channel</Action>
      <Action secondary onClick={() => perform({ action: 'declineChannel' })}>Pass and withdraw</Action>
    </div>
  </Card>
}
