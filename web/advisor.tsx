import { useState } from 'react'
import { ChannelInvitation } from './channel.tsx'
import type { Advisor, ChannelView } from '../src/contracts.ts'
import { Action, Card, Disclosure, Facts, Intro, expiration } from './shared.tsx'
import type { Perform } from './shared.tsx'
import { venueOffers } from '../src/venue.ts'

export function AdvisorHome({ view, peer, perform, route }: { route?: ChannelView; view: Advisor; peer: string; perform: Perform }) {
  const [scope, setScope] = useState<'full' | 'capacity' | ''>('')
  const activeOffer = !!view.offer && view.offer.expires > Date.now()
  const liveRequest = !!view.request && view.request.expires > Date.now()
  const connection = view.connection
  const liveConnection = !!connection && connection.expires > Date.now()
  const invited = liveConnection && connection.status === 'pending'
  const connected = liveConnection && connection.status === 'connected'
  const method = view.versions.find(version => version.version === view.active) ?? view.versions[0]
  const result = view.result?.status
  const requestPending = connected && liveRequest && (!result || result === 'pending')
  return <>
    <Intro eyebrow="Lee’s workspace" title="Share what you know.">Offer venue advice and choose how to respond when a community organizer reaches out.</Intro>
    <div className="workspace">
      <div className="main-column">
        {route?.stage === 'review' && <ChannelInvitation perform={perform} />}
        {invited && <Card title={`Connection invitation from ${peer}`} icon="people">
          <p>{peer} is asking to connect in response to your venue-advice offer. If you connect, you can review any venue request they choose to send later.</p>
          <p className="small muted">{expiration(connection.expires)}</p>
          <div className="actions">
            <Action onClick={() => perform({ action: 'acceptConnection', id: connection.id })}>Accept connection</Action>
            <Action secondary onClick={() => perform({ action: 'declineConnection', id: connection.id })}>Decline connection</Action>
          </div>
        </Card>}
        {connected && <Card title={`Connected to ${peer}`} icon="people">
          <p>You can review {peer}’s venue request and choose whether to share advice. Ending this connection stops further requests through it. {peer} may retain advice you already shared.</p>
          <p className="small muted">{expiration(connection.expires)}</p>
          <div className="actions"><Action danger onClick={() => perform({ action: 'disconnect', id: connection.id })}>Disconnect from {peer}</Action></div>
        </Card>}
        {view.request && <Card title={`Request from ${peer}`} icon="people">
          <p className="project-facts">{view.request.size} people <span>·</span> {view.request.district}</p>
          <p className="small muted">Venue-visit advice · {expiration(view.request.expires)}</p>
          {result === 'declined' && <p>You declined this request.</p>}
          {result === 'withdrawn' && <p>This contribution was withdrawn. {peer} may retain an earlier delivered copy.</p>}
          {result === 'expired' && <p>This request expired.</p>}
          {requestPending && !view.draft && <>
            <p>Evaluate with your current venue checklist, or decline the request. Evaluation runs locally.</p>
            <div className="actions"><Action onClick={() => perform({ action: 'evaluate' })}>Evaluate locally</Action><Action secondary onClick={() => perform({ action: 'decline' })}>Decline request</Action></div>
          </>}
          {view.draft && requestPending && <>
            <Disclosure title={`Review what ${peer} will receive`}><p>{route?.deferred ? `Queue this finding for automatic delivery to ${peer} when the relay is available. You can revoke it before dispatch.` : route ? `Sharing lets ${peer} retrieve the finding below over the verified channel.` : `Sharing sends the finding below to ${peer} for this venue request.`}</p></Disclosure>
            <Facts finding={view.draft} />
            <div className="actions"><Action onClick={() => perform({ action: 'share' })}>{route?.deferred ? 'Queue advice' : 'Share advice'}</Action><Action secondary onClick={() => perform({ action: 'decline' })}>Decline request</Action></div>
          </>}
          {view.result?.status === 'shared' && <>
            <Facts finding={view.result.finding} />
            <p className="small muted">{route?.deferred ? 'Revoking closes this collaboration. A remote agent learns of the change after syncing.' : 'Revoking stops future use.'} {peer} may retain a finding already received.</p>
            {connected && <div className="actions"><Action danger onClick={() => perform({ action: 'revoke' })}>Revoke advice</Action></div>}
          </>}
        </Card>}
        {!invited && !connected && !activeOffer && route?.stage === 'active' && <Card title="Connection declined" icon="people">
          <p>{peer} can check your decision. Close this channel before publishing another offer.</p>
          <div className="actions"><Action secondary onClick={() => perform({ action: 'stopChannel' })}>Close channel</Action></div>
        </Card>}
        {!invited && !connected && (activeOffer || route?.stage !== 'active') && <Card title={activeOffer ? route?.stage === 'active' ? 'Offer reserved for this channel' : 'Your offer is published' : 'Publish a venue-advice offer'} icon="globe">
          {!activeOffer && <label>What can you check?
            <select value={scope} onChange={event => setScope(event.target.value === 'capacity' ? 'capacity' : event.target.value === 'full' ? 'full' : '')}>
              <option value="" disabled>Choose your scope</option>
              <option value="full">Capacity and access</option>
              <option value="capacity">Capacity only</option>
            </select>
          </label>}
          {activeOffer ? <blockquote>{view.offer?.summary}</blockquote> :
            scope && <blockquote>{venueOffers[scope].summary}</blockquote>}
          <p>{activeOffer && view.offer ? expiration(view.offer.expires) + '. ' : 'Your offer lasts 58 minutes. '}
            {peer} can see the summary only if your offer covers every requirement. You decide whether to connect.</p>
          {route && <p className="small muted">Only the capacity and access category enters this local matching trial. A capacity-only offer stays here. Your private note and drafts stay on this node.</p>}
          <div className="actions">{activeOffer ? <Action secondary onClick={() => perform({ action: 'withdraw' })}>Withdraw offer</Action> : <Action disabled={!scope || route?.closing} onClick={() => {
            if (scope) { void perform({ action: 'publish', scope }); setScope('') }
          }}>Publish offer</Action>}</div>
        </Card>}
        {view.draft && !method?.checkAccess && <Card title="Correct the venue checklist" icon="book">
          <p>Require verified step-free access before recommending a visit. If access is unknown, the next evaluation will ask for an access check first.</p>
          <Disclosure title="Review this local change"><p>The correction updates any pending draft and future evaluations and keeps a record of your approval. The previous method remains available for rollback.</p></Disclosure>
          <div className="actions"><Action onClick={() => perform({ action: 'learn' })}>Approve step-free check</Action></div>
        </Card>}
      </div>
      <aside className="side-column" aria-label="Lee’s local information">
        <section className="guide"><h2>Venue checklist</h2>
          {method && <><p className="method-version">Version {method.version} active</p><p>{method.checkAccess ? 'Check capacity and require verified step-free access.' : 'Check capacity and reject venues with known stairs.'}</p></>}
          <details className="method-history"><summary>Inspect method history</summary><ol>{view.versions.map(version => <li key={version.version}><strong>Version {version.version}{version.version === view.active ? ' · Active' : ''}</strong><p>{version.source}</p>{version.at > 0 && <p className="small muted">{new Date(version.at).toLocaleString()}</p>}</li>)}</ol></details>
          {method?.checkAccess && <Action secondary onClick={() => perform({ action: 'rollback' })}>Roll back method</Action>}
        </section>
        <Disclosure title="Your private note"><p>{view.privateNote}</p></Disclosure>
      </aside>
    </div>
  </>
}
