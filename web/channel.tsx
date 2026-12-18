import type { ChannelView } from '../src/contracts.ts'
import { Icon } from './art.tsx'
import { Action, Card, Disclosure, expiration, type Perform } from './shared.tsx'

export function ChannelStatus({ channel, organizer, perform }: {
  channel: ChannelView; organizer: boolean; perform: Perform
}) {
  const { stage, verified, pending, closing, unavailable } = channel
  const delayed = channel.deferred
  const pause = !channel.paused && channel.resumeAt && channel.resumeAt > Date.now() ? channel.resumeAt : undefined
  const status = channel.paused ? 'Sync paused' : closing ? 'Stopped locally' : pending ? 'Delivery uncertain' :
    channel.queued ? 'Queued locally' : pause ? 'Waiting for relay quota' : unavailable ? 'Relay unavailable' :
    channel.offerPaused ? 'Offer withdrawn' :
    stage === 'active' ? verified ? 'Peer verified' : channel.awaitingOffer ? 'Waiting for signed offer' : 'Verification needed' :
    ({ idle: 'Local only', listing: 'Matching', matched: 'Match to review', requested: 'Awaiting review',
      review: 'Invitation to review', stopped: 'Channel closed' })[stage]
  return <section className="channel-status" aria-label="Resonance channel">
    <div><Icon name="lock" size={18}/><strong>Resonance</strong><span role="status">{status}</span></div>
    {delayed && <p>Asynchronous delivery{channel.expires ? ' · ' + expiration(channel.expires) : ''}. Each agent checks for withdrawals before sending. A relay receipt does not confirm that the other person read a message.</p>}
    {pause && <p>Automatic sync can resume at {new Date(pause).toLocaleTimeString()}. Permissions keep their original deadline.</p>}
    {channel.paused ? <p>{closing ? 'Stopped locally. Resume to send the withdrawal.' :
      'No peer traffic until you resume. Queued actions can still expire. Remote withdrawals may be waiting.'}</p>
      : closing ? <p>Access stopped here. {delayed ? 'Withdrawal will retry automatically.' : 'Retry to finish withdrawal.'} The other person may still have a copy.</p>
      : channel.queued ? <p>{pending ? 'The last attempt may have arrived. ' : ''}The agent will retry this approved step until cancellation or expiry.{unavailable && ' The relay is unavailable.'}</p>
      : pending ? <p>The last operation may have arrived. Retry only the original operation, or stop locally. Expired messages cannot be resent.</p>
      : unavailable ? <p>Check the local relay. Your decisions stay in this workspace.</p>
      : delayed && stage === 'active' ? <p>{verified
        ? channel.general ? 'Only approved text travels. You can close the collaboration at any time.' : 'Requests and decisions can arrive while a peer is away. Using advice for mail needs both agents online.'
        : 'No task details are released during key verification.'}</p>
      : stage === 'active' && !verified ? <p>{organizer
        ? 'Verify both signing keys again. This cannot renew consent or send a task.'
        : 'Alex can verify this channel again before the next exchange.'}</p> : null}
    {delayed && (stage === 'active' || channel.paused) && <Action secondary
      onClick={() => perform({ action: channel.paused ? 'resumeSync' : 'pauseSync' })}>
      {channel.paused ? 'Resume sync' : 'Pause sync'}
    </Action>}
    {!channel.paused && !pause && (pending || closing || unavailable) ? <Action secondary onClick={() => perform({ action: 'retryChannel' })}>
      {closing ? 'Retry channel closure' : 'Retry channel operation'}
    </Action> : !delayed && organizer && stage === 'active' && !verified &&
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
  if (channel.awaitingOffer) return <Card title="Waiting for a signed offer" icon="people">
    <p>Your agent will check for the approved summary automatically. You can cancel while the adviser is away.</p>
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
