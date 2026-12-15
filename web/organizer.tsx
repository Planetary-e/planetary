import { useState } from 'react'
import { MatchReview } from './channel.tsx'
import type { ChannelView, District, Project } from '../src/contracts.ts'
import type { Channel } from '../src/mail.ts'
import { Icon, VenueArt } from './art.tsx'
import { Action, Card, Disclosure, Facts, Intro, MessagePreview, channelName, expiration } from './shared.tsx'
import type { Perform } from './shared.tsx'

const districts: District[] = ['Riverside', 'Old Town', 'North End']
const steps = ['Define the goal', 'Find local advice', 'Invite the caretaker', 'Confirm the visit']

function phase(project?: Project) {
  if (!project?.size) return 0
  if (project.result?.status !== 'shared' || project.result.finding.recommendation === 'unsuitable') return 1
  if (!project.replies?.length) return 2
  return 3
}

function isClosed(project?: Project) {
  return !!(project?.canceled || project?.ended || project?.confirmed || ['declined', 'withdrawn', 'expired'].includes(project?.result?.status ?? ''))
}

export function OrganizerHome({ project, peer, perform, route }: { route?: ChannelView; project?: Project; peer: string; perform: Perform }) {
  const stage = phase(project)
  const terminal = isClosed(project)
  return <>
    {!project ? <div className="hero"><Intro eyebrow="Local collaboration" title="Bring a community project to life.">Find someone who knows the area, get advice on a venue, and arrange a visit together.</Intro><VenueArt /></div>
      : <Intro eyebrow="Alex’s workspace" title={terminal ? 'Project summary' : steps[stage]}>{project.goal}</Intro>}
    <div className="workspace">
      <div className="main-column">
        {!project ? <Start perform={perform} /> : <ProjectStep route={route} key={project.id} project={project} peer={peer} perform={perform} />}
        {!!project && !terminal && <details className="cancel-row"><summary>Cancel this project</summary><p>Canceling stops future actions. Messages already delivered may remain in the recipient’s mailbox.</p><Action danger onClick={() => perform({ action: 'cancel' })}>Cancel project</Action></details>}
      </div>
      <aside className="side-column" aria-label="Project guide">
        <section className="guide"><h2>Your project path</h2><ol className="steps">{steps.map((step, index) => {
          const complete = index < stage || !!project?.confirmed
          const current = index === stage && !terminal
          return <li key={step} className={complete ? 'done' : current ? 'current' : ''} aria-current={current ? 'step' : undefined}><span>{complete ? <Icon name="check" size={14} /> : index + 1}</span>{step}</li>
        })}</ol></section>
        <section className="privacy-note"><Icon name="lock" size={17} /><div><h2>Share on your terms</h2><p>Your goal stays with you. You review each request and message before it leaves your workspace.</p></div></section>
      </aside>
    </div>
  </>
}

function Start({ perform }: { perform: Perform }) {
  const [goal, setGoal] = useState('')
  return <Card title="What would you like to do?">
    <form onSubmit={event => { event.preventDefault(); if (goal.trim()) perform({ action: 'start', goal: goal.trim().replace(/\s+/g, ' ') }) }}>
      <label className="visually-hidden" htmlFor="goal">Goal</label>
      <textarea id="goal" rows={3} value={goal} onChange={event => setGoal(event.target.value)} placeholder="I’d like to organize a repair café for my neighborhood…" required maxLength={500} />
      <div className="form-footer"><p>Use a synthetic goal for this local demo.</p><Action submit disabled={!goal.trim()}>Start project</Action></div>
    </form>
  </Card>
}

function Clarify({ project, perform }: { project: Project; perform: Perform }) {
  const [size, setSize] = useState('')
  const [district, setDistrict] = useState<District>('Riverside')
  return <Card title="Set the venue requirements" icon="globe">
    <p>{project.question}</p>
    <form onSubmit={event => { event.preventDefault(); perform({ action: 'clarify', district, size: Number(size) }) }}>
      <div className="field-row"><label>Group size<input type="number" min="1" max="100" step="1" value={size} onChange={event => setSize(event.target.value)} required placeholder="e.g. 24" /></label>
      <label>District<select value={district} onChange={event => setDistrict(event.target.value as District)}>{districts.map(value => <option key={value}>{value}</option>)}</select></label></div>
      <div className="actions"><Action submit>Save details</Action></div>
    </form>
  </Card>
}

function ProjectStep({ project, peer, perform, route }: { route?: ChannelView; project: Project; peer: string; perform: Perform }) {
  const [time, setTime] = useState('')
  const [confirmedTime, setConfirmedTime] = useState('')
  const [channel, setChannel] = useState<Channel>('email')
  const result = project.result
  const advice = result?.status === 'shared' ? result.finding : undefined
  const replies = project.replies ?? []
  const mailConnected = project.mailLink?.status === 'connected' && project.mailLink.expires > Date.now()
  const action = (command: Parameters<Perform>[0]) => () => perform(command)
  if (isClosed(project)) {
    const closedStatus = result?.status as 'withdrawn' | 'expired' | 'declined'
    const connectionClosed = !project.ask && project.connection
    const title = project.confirmed ? 'Visit confirmed' : project.ended ? 'Project ended' : project.canceled ? 'Project canceled' :
      project.trustLost ? 'Peer trust changed' : connectionClosed
        ? { withdrawn: `${peer} ended the connection`, expired: 'The connection expired', declined: `${peer} declined the connection` }[closedStatus]
        : { withdrawn: `${peer} withdrew the advice`, expired: 'The request expired', declined: `${peer} declined the request` }[closedStatus]
    return <Card title={title} icon={project.confirmed ? 'check' : 'book'}>
      {project.confirmed ? <p>You reviewed Sam’s reply and confirmed the visit. Venue availability for the event itself remains open.</p>
        : <p>{connectionClosed && !project.canceled && !project.ended ? (project.taskId
          ? 'Delivery of the venue request could not be confirmed. Venue advice and a site visit remain unresolved.'
          : 'The venue request stayed in your workspace. Venue advice and a site visit remain unresolved.')
          : result?.status === 'declined' ? `${peer} chose to pass. Venue advice and a site visit remain unresolved.`
          : result?.status === 'expired' ? 'The request window has closed.' : 'The project is closed. Messages already delivered may remain with their recipients.'}</p>}
      {project.trustLost && <p>The connection ended locally. The previous node may retain its copy until expiry or longer. Remote closure was not confirmed.</p>}
      {project.closePending && <p>Withdrawal took effect locally. A participant’s workspace could not be reached to acknowledge it.</p>}
      {advice && <Facts finding={advice} />}
      {project.sent && !project.canceled && !project.ended && <>
        {replies.map(message => <MessagePreview key={message.id} message={message} showTo={false} />)}
        {project.confirmed && project.confirmation && <MessagePreview message={project.confirmation} />}
        {project.confirmed && mailConnected && !project.closePending && <Action secondary onClick={action({ action: 'refresh' })}>Check for replies</Action>}
      </>}
      <div className="actions">{project.closePending ? <Action onClick={action({ action: 'retryClose' })}>Retry withdrawal</Action> : <Action onClick={action({ action: 'clear' })} secondary>Clear project</Action>}</div>
    </Card>
  }
  if (!project.size) return <Clarify project={project} perform={perform} />
  if (route && !project.offer && ['matched', 'requested', 'active'].includes(route.stage)) {
    return <MatchReview channel={route} perform={perform} />
  }
  if (!project.ask) {
    if (project.contacting) return <Card title="Delivery uncertain">
      <p>{peer} may have received your request. Check delivery for {project.size} people in {project.district}. A retry sends the same request only if the task slot is empty. You can cancel below.</p>
      {project.receiptMissing && <p role="status">No receipt yet. You can check again without resending the request.</p>}
      <div className="actions">
        <Action onClick={action({ action: 'checkTask' })}>Check request receipt</Action>
        <Action secondary onClick={action({ action: 'contact' })}>Retry request</Action>
      </div>
    </Card>
    const connection = project.connection
    if (connection?.status === 'inviting') return <Card title="Connection delivery uncertain" icon="people">
      <p>{peer} may already have the connection invitation. Your venue request is still in your workspace.</p>
      <div className="actions"><Action onClick={action({ action: 'connect' })}>Retry connection invitation</Action></div>
    </Card>
    if (connection?.status === 'connected' && connection.expires > Date.now()) return <Card title={`Ask ${peer} for venue advice`} icon="people">
      <p>{peer} accepted your connection invitation. You can now choose whether to send the venue request.</p>
      <Disclosure title={`Review what ${peer} will receive`}><p>From Alex · {project.size} people · {project.district}</p><p>You’re asking for advice on venue capacity and access for a site visit.</p></Disclosure>
      {route?.deferred && <p>Your agent will send this request when the relay is available. You can cancel before dispatch. The adviser may retain any copy already sent.</p>}
      <div className="actions"><Action onClick={action({ action: 'contact' })}>{route?.deferred ? 'Queue venue request' : 'Send venue request'}</Action></div>
    </Card>
    if (connection) return <Card title={`Waiting for ${peer} to connect`} icon="people">
      <p>{peer} can accept or decline. Your venue request stays in your workspace until you choose to send it.</p>
      <p className="small muted">{expiration(connection.expires)}</p>
      <div className="actions"><Action onClick={action({ action: 'refresh' })}>Check {peer}’s connection</Action></div>
    </Card>
    const available = !!project.offer && project.offer.expires > Date.now()
    return <>
      <Card title={available ? `Connect with ${peer}` : 'Look for a local organizer'} icon={available ? 'people' : 'search'}>
        <p className="project-facts">{project.size} people <span>·</span> {project.district}</p>
        {available && project.offer ? <>
          <blockquote>{project.offer.summary.replace(/^Lee · /, () => `${peer} · `)}</blockquote>
          {route && <p className="small muted">Retrieved over the verified Resonance channel.</p>}
          {project.offer.source && <p>Matched by a local Resonance index with test fingerprints. Only Planetary handles connections and tasks.</p>}<p className="small muted">{expiration(project.offer.expires)}</p>
          <Disclosure title="Review the connection invitation"><p>{peer} will see an invitation from Alex linked to this offer. Your group size, district and goal stay in your workspace.</p></Disclosure>
          <div className="actions"><Action onClick={action({ action: 'connect' })}>Send connection invitation</Action><Action secondary onClick={action({ action: 'search' })}>Search again</Action></div>
        </> : <>
          <p>{project.searched ? 'No current offer found. You need advice on both capacity and step-free access. You can search again later.' : 'Find someone who can advise on both capacity and step-free access. Your group details and original goal stay in your workspace during discovery.'}</p>
          {route && <p className="small muted">Search publishes only the venue category to the local relay for up to 58 minutes. Cancel to withdraw it.</p>}
          <div className="actions"><Action onClick={action({ action: 'search' })}>Search for advice</Action></div>
        </>}
      </Card>
    </>
  }
  if (!advice) {
    return <Card title={`Waiting for ${peer}’s advice`} icon="people">
      {route?.deferred ? <p>{route.queued ? 'Your request is waiting for relay delivery.' : 'The relay accepted your request. Receipt by the adviser is still unconfirmed.'} Your agent checks automatically for a decision.</p> :
      <p>{peer} received the request for {project.size} people in {project.district}. Check for updates after {peer} decides whether to share advice.</p>}
      <div className="actions"><Action onClick={action({ action: 'refresh' })}>Check for advice</Action></div>
    </Card>
  }
  return <>
    {project.mailUncertain && <Card title="Mailbox delivery uncertain" icon="mail">
      <p>Sam may already have this {project.mailUncertain === 'confirm' ? 'confirmation' : 'invitation'}. Check the receipt without sending anything. Sending again uses the same message ID.</p>
      {project.receiptMissing && <p role="status">No receipt yet. You can check again without resending the message.</p>}
      <div className="actions"><Action secondary onClick={action({ action: 'checkDelivery' })}>Check delivery receipt</Action></div>
    </Card>}
    <Card title={`Advice from ${peer}`} icon="people">
      <Facts finding={advice} />
      <p className="small muted">{advice.access === 'unknown' ? 'Open question: verify step-free access before committing to the venue.' : `${peer} advised on venue fit. Sam can confirm timing for a visit. Event hosting remains open.`}</p>
      {advice.recommendation === 'unsuitable' && <p>This venue cannot meet the group’s requirements. Cancel this project to start a new one with different requirements.</p>}
    </Card>
    {advice.recommendation !== 'unsuitable' && (project.invitation && !mailConnected ? <MailboxConnection project={project} perform={perform} />
      : project.sent && project.invitation ? <>
      <Card title={replies.length ? 'Review Sam’s reply' : 'Waiting for Sam’s reply'} icon="mail">
        <MessagePreview message={project.invitation} />
        {replies.map(message => <MessagePreview key={message.id} message={message} showTo={false} />)}
        <p>{replies.length ? 'Read the replies and decide what to do. Only the test mailbox keeps reply text. This preview disappears when the node restarts.' : 'The invitation was sent. Check for new messages after Sam replies in the separate mailbox.'}</p>
        <div className="actions"><Action onClick={action({ action: 'refresh' })} secondary={replies.length > 0}>Check for replies</Action><Action secondary onClick={action({ action: 'checkMail' })}>Check Sam’s connection</Action></div>
      </Card>
      {replies.length > 0 && <Card title={project.confirmation ? 'Review the confirmation' : 'Decide on the visit'}>
        {project.confirmation ? <><MessagePreview message={project.confirmation} /><div className="actions"><Action onClick={action({ action: 'confirm' })}>Send confirmation</Action><Action secondary onClick={action({ action: 'end' })}>End project</Action></div></>
          : <><p>If Sam agreed, enter the agreed visit time. You can end the project if Sam declined or the timing fell through.</p><form onSubmit={event => { event.preventDefault(); perform({ action: 'prepareConfirmation', agreed: true, time: confirmedTime.trim() }) }}>
            <label>Confirmed time<input value={confirmedTime} onChange={event => setConfirmedTime(event.target.value)} maxLength={80} required placeholder="e.g. Saturday at 10:00" /></label>
            <label className="attest"><input required type="checkbox" key={confirmedTime + replies.at(-1)?.id} />I checked Sam’s reply and we agreed on this time{advice.recommendation === 'check access' ? ' and verified step-free access' : ''}.</label>
            <div className="actions"><Action submit disabled={!confirmedTime.trim()}>Prepare confirmation</Action><Action secondary onClick={action({ action: 'end' })}>End project</Action></div>
          </form></>}
      </Card>}
    </> : <Card title={project.invitation ? 'Review the invitation' : 'Invite Sam to coordinate a visit'} icon="mail">
      {project.invitation ? <><p>Sam accepted your connection invitation. Review the visit invitation before you send it.</p><MessagePreview message={project.invitation} /><div className="actions"><Action onClick={action({ action: 'send' })}>Send invitation</Action><Action secondary onClick={action({ action: 'checkMail' })}>Check Sam’s connection</Action></div></>
        : <><p>Sam is the caretaker and can confirm a visit time from the separate test mailbox.</p><form onSubmit={event => { event.preventDefault(); perform({ action: 'draft', time: time.trim(), channel }) }}>
          <div className="field-row"><label>Visit time<input value={time} onChange={event => setTime(event.target.value)} maxLength={80} required placeholder="e.g. Saturday at 10:00" /></label>
          <label>Channel<select value={channel} onChange={event => setChannel(event.target.value as Channel)}>{Object.entries(channelName).map(([name, label]) => <option key={name} value={name}>{label}</option>)}</select></label></div>
          <div className="actions"><Action submit disabled={!time.trim()}>Draft invitation</Action></div>
        </form></>}
    </Card>)}
  </>
}

function MailboxConnection({ project, perform }: { project: Project; perform: Perform }) {
  const { invitation, mailLink } = project
  if (!invitation) return null
  const action = (command: Parameters<Perform>[0]) => () => perform(command)
  if (project.invitingMail) return <Card title="Mailbox connection delivery uncertain" icon="mail">
    <p>Sam may already have the connection invitation. Your visit invitation stays in your workspace.</p>
    <div className="actions"><Action onClick={action({ action: 'connectMail' })}>Retry mailbox connection</Action></div>
  </Card>
  if (!mailLink) return <Card title="Connect with Sam" icon="mail">
    <Disclosure title="Review the mailbox connection invitation"><p>Sam will see an invitation from Alex in the separate mailbox for {channelName[invitation.channel]}. The venue, proposed time and draft stay here until you choose to send the visit invitation.</p></Disclosure>
    <div className="actions"><Action onClick={action({ action: 'connectMail' })}>Invite Sam to connect</Action></div>
  </Card>
  if (mailLink.status === 'pending') return <Card title="Waiting for Sam to connect" icon="mail">
    <p>Sam can accept or decline in the separate mailbox. Your visit invitation stays in your workspace.</p>
    <p className="small muted">{channelName[mailLink.channel]} · {expiration(mailLink.expires)}</p>
    <div className="actions"><Action onClick={action({ action: 'checkMail' })}>Check Sam’s connection</Action></div>
  </Card>
  const title = mailLink.status === 'declined' ? 'Sam declined the connection' :
    mailLink.status === 'withdrawn' ? 'Sam ended the connection' : 'The mailbox connection expired'
  return <Card title={title} icon="mail">
    <p>You can end the project here. Messages already delivered may remain in the mailbox.</p>
    {project.sent && <MessagePreview message={invitation} />}
    <div className="actions"><Action secondary onClick={action({ action: 'end' })}>End project</Action></div>
  </Card>
}
