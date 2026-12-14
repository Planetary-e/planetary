import { randomUUID } from 'node:crypto'
import { baseline, correction, evaluate, localPlanner } from './agent.ts'
import type { Advisor, Command, Organizer, Project } from './contracts.ts'
import { alexAddress, isChannel, samAddress, type mailClient, type Message } from './mail.ts'
import { authorize, hour, line, requireThat } from './policy.ts'
import { details, expire, summary, type Collaboration } from './transport.ts'

export function newAdvisor(): Advisor {
  return { role: 'b', versions: [baseline], active: 1,
    privateNote: 'LEE_PRIVATE_73 · Key collection requires a staff escort. Keep this note local.' }
}

export function advise(b: Advisor, command: Command, now: number) {
  expire(b, now)
  switch (command.action) {
    case 'publish':
      requireThat(!b.offer && b.result?.status !== 'pending')
      b.offer = { id: randomUUID(), summary, expires: now + hour }
      return
    case 'withdraw':
      requireThat(b.offer)
      delete b.offer
      return
    case 'rollback':
      requireThat(b.active !== 1)
      b.active = 1
      if (b.request && b.draft) b.draft = evaluate(b.request, baseline)
      return
  }
  requireThat(b.request && b.result, 'No active request. Ask the organizer to check the offer.')
  if (command.action === 'learn') {
    requireThat(b.draft && b.active === 1)
    if (b.versions.length === 1) b.versions.push(correction(baseline, now))
    b.active = 2
    b.draft = evaluate(b.request, b.versions[1])
    return
  }
  if (command.action === 'revoke') {
    requireThat(b.result.status === 'shared')
    b.result = { status: 'withdrawn' }
    delete b.draft
    return
  }
  requireThat(b.result.status === 'pending')
  if (command.action === 'decline') {
    delete b.draft
    b.result = { status: 'declined' }
  } else if (command.action === 'evaluate') {
    b.draft = evaluate(b.request, b.versions[b.active - 1])
  } else {
    requireThat(command.action === 'share' && b.draft)
    b.result = { status: 'shared', finding: b.draft }
  }
}

function reviewedMessage(p: Project, command: Extract<Command, { action: 'draft' | 'prepareConfirmation' }>): Message {
  requireThat(p.result?.status === 'shared' && p.result.finding.recommendation !== 'unsuitable')
  const { venue, recommendation } = p.result.finding
  const time = line(command.time, 80)
  const id = randomUUID()
  const route = { id, from: alexAddress, to: samAddress }
  if (command.action === 'draft') {
    requireThat(!p.sent && !p.invitation && isChannel(command.channel))
    const access = recommendation === 'check access' ? ' Can you confirm step-free access before we meet?' : ''
    return { ...route, thread: id, channel: command.channel,
      body: `Hi Sam, could we visit ${venue} on ${time} for a community project?${access} Please reply with availability, a different time or a decline. Only I will review your reply. No AI processing. Alex (drafted with local assistance)` }
  }
  requireThat(p.sent && p.invitation && p.replies?.length && !p.confirmation)
  return { ...route, thread: p.invitation.thread, channel: p.invitation.channel,
    body: `Thanks, Sam. I confirm our site visit to ${venue} on ${time}. This is a visit only. Alex` }
}

type Mail = ReturnType<typeof mailClient>
export async function organize(a: Organizer, command: Command, peer: Collaboration, mail: Mail,
  clock = Date.now) {
  const p = a.project
  if (command.action === 'start') {
    requireThat(!p)
    const goal = line(command.goal, 500)
    a.project = { id: randomUUID(), goal, question: localPlanner.clarify(goal) }
    return
  }
  requireThat(p)
  const closed = p.canceled || p.confirmed || p.ended ||
    ['expired', 'declined', 'withdrawn'].includes(p.result?.status ?? '')
  if (command.action === 'clear') {
    requireThat(closed)
    delete a.project
    return
  }
  requireThat(!closed)
  if (command.action === 'cancel' || command.action === 'end') {
    if (command.action === 'end') p.ended = true
    else p.canceled = true
    if (p.ask) {
      // Local withdrawal remains effective if the peer is offline.
      try { await peer.closeRelation(p.ask.id) } catch { p.closePending = true }
    }
    return
  }
  if (command.action === 'clarify') {
    requireThat(!p.ask)
    details(command.size, command.district)
    p.size = command.size
    p.district = command.district
    delete p.offer
    delete p.searched
    return
  }
  requireThat(p.size && p.district, 'Confirm the group size and district first.')
  if (command.action === 'search') {
    requireThat(!p.ask)
    p.offer = await peer.discoverCollaborators()
    p.searched = true
    return
  }
  if (command.action === 'contact') {
    requireThat(!p.ask && p.offer && p.offer.expires > clock(), 'Search again for an active offer.')
    // The local project ID is never used in mail. A lost response retries this exact ask.
    const ask = { id: p.id, offer: p.offer.id, size: p.size, district: p.district, expires: p.offer.expires }
    p.result = await peer.exchangeTask(ask)
    p.ask = ask
    return
  }
  requireThat(p.ask)
  if (p.ask.expires <= clock()) {
    p.result = { status: 'expired' }
    return
  }
  if (command.action === 'refresh') {
    p.result = await peer.receiveResult(p.ask.id)
    if (p.sent && p.invitation && p.result.status === 'shared') {
      const replies = await mail.replies(p.invitation.thread, p.invitation.channel)
      if (replies.length !== p.replies?.length) delete p.confirmation
      p.replies = replies
    }
    return
  }
  requireThat(p.result?.status === 'shared')
  if (command.action === 'draft' || command.action === 'prepareConfirmation') {
    const message = reviewedMessage(p, command)
    if (command.action === 'draft') p.invitation = message
    else p.confirmation = message
    return
  }
  const confirming = command.action === 'confirm'
  requireThat(confirming ? p.sent && p.replies?.length : command.action === 'send' && !p.sent)
  const message = confirming ? p.confirmation : p.invitation
  requireThat(message, 'Review the exact message first.')
  const scope = { owner: 'Alex', operation: command.action, task: p.id, recipient: samAddress,
    purpose: 'site visit', channel: message.channel, payload: JSON.stringify(message) }
  const grant = { ...scope, approved: true, expires: p.ask.expires }
  const current = await peer.receiveResult(p.ask.id)
  if (current.status !== 'shared') {
    p.result = current
    return
  }
  if (!await mail.delivered(message.id, message.channel)) {
    if (confirming) {
      const latest = await mail.replies(message.thread, message.channel)
      requireThat(JSON.stringify(latest) === JSON.stringify(p.replies),
        'A new reply arrived. Check replies before confirming.')
    }
    authorize(grant, scope, clock())
    await mail.send(message)
  }
  if (confirming) p.confirmed = true
  else p.sent = true
}
