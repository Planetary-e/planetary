import { randomUUID } from 'node:crypto'
import { baseline, correction, evaluate, localPlanner } from './agent.ts'
import type { Advisor, Command, Organizer, Project } from './contracts.ts'
import { alexAddress, isChannel, mailboxWindow, samAddress, type mailClient, type Message } from './mail.ts'
import { authorize, visitWindow, line, requireThat } from './policy.ts'
import { suitableForVisit, venueOffers } from './venue.ts'
import { checkedConnection, disconnect, expire, reference } from './connection.ts'
import { details, type Collaboration } from './transport.ts'

export function newAdvisor(): Advisor {
  return { role: 'b', versions: [baseline], active: 1,
    privateNote: 'LEE_PRIVATE_73 · Key collection requires a staff escort. Keep this note local.' }
}

export function advise(b: Advisor, command: Command, now: number) {
  expire(b, now)
  switch (command.action) {
    case 'publish':
      requireThat(!b.offer && b.connection?.status !== 'pending' && b.connection?.status !== 'connected')
      delete b.connection
      delete b.result
      requireThat(command.scope === 'full' || command.scope === 'capacity')
      b.offer = { id: randomUUID(), summary: venueOffers[command.scope].summary, expires: now + visitWindow }
      return
    case 'withdraw':
      requireThat(b.offer)
      delete b.offer
      delete b.canceledInvites
      return
    case 'acceptConnection':
    case 'declineConnection':
      requireThat(b.connection?.id === command.id && b.connection?.status === 'pending')
      b.connection.status = command.action === 'acceptConnection' ? 'connected' : 'declined'
      return
    case 'disconnect':
      requireThat(b.connection?.id === command.id && b.connection?.status === 'connected')
      disconnect(b, 'withdrawn')
      return
    case 'rollback':
      requireThat(b.active !== 1)
      b.active = 1
      if (b.request && b.draft) b.draft = evaluate(b.request, baseline)
      return
  }
  requireThat(b.connection?.status === 'connected' && b.request && b.result, 'No active request. Ask the organizer to check the offer.')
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
  requireThat(command.agreed === true, 'Confirm that Sam agreed to this visit and any required access first.')
  requireThat(p.sent && p.invitation && p.replies?.length && !p.confirmation)
  return { ...route, reviewedReply: p.replies.at(-1)!.id, thread: p.invitation.thread, channel: p.invitation.channel,
    body: `Thanks, Sam. I confirm our site visit to ${venue} on ${time}. This is a visit only. Alex` }
}

type Mail = ReturnType<typeof mailClient>

// A local stop takes effect even when either recipient is unreachable. Retry
// each still-live route independently, always using the original reference.
async function closeLinks(p: Project, peer: Collaboration, mail: Mail, clock: () => number, checkpoint: () => void) {
  const link = p.connection, thread = p.mailLink
  delete p.replies
  p.closePending = true
  checkpoint()
  let failed = false
  if (link && link.expires > clock() && !['declined', 'expired', 'withdrawn'].includes(link.status)) {
    try {
      const ref = reference(link)
      const reply = checkedConnection(await peer.connection('close', ref), ref)
      requireThat(['withdrawn', 'expired', 'declined'].includes(reply.status))
      p.connection = reply
    } catch { failed = true }
  }
  if (thread && thread.expires > clock() && ['pending', 'connected'].includes(thread.status)) {
    try {
      const { thread: id, channel, expires } = thread
      const reply = await mail.connection('close', { thread: id, channel, expires })
      requireThat(['withdrawn', 'expired', 'declined'].includes(reply.status))
      p.mailLink = reply
    } catch { failed = true }
  }
  if (!failed) delete p.closePending
}

export function expireProject(p: Project, now: number) {
  if (p.mailLink && p.mailLink.expires <= now) {
    if (['pending', 'connected'].includes(p.mailLink.status)) p.mailLink.status = 'expired'
    delete p.invitingMail
    delete p.replies
  }
  if (p.canceled || p.ended || p.confirmed) return
  const link = p.connection
  if (!link && (p.ask || p.contacting)) {
    // Pre-handshake snapshots cannot resume or issue further disclosures.
    p.result = { status: 'withdrawn' }
    delete p.contacting
  }
  if (link && link.expires <= now && ['inviting', 'pending', 'connected'].includes(link.status)) {
    link.status = 'expired'
    p.result = { status: 'expired' }
    delete p.contacting
  }
}

async function connectionStep(p: Project, peer: Collaboration, operation: 'invite' | 'check', clock: () => number) {
  const link = p.connection
  requireThat(link && p.offer && link.offer === p.offer.id && link.expires === p.offer.expires &&
    suitableForVisit(p.offer) && link.expires > clock())
  const ref = reference(link)
  const reply = checkedConnection(await peer.connection(operation, ref), ref)
  p.connection = reply
  if (reply.status === 'declined' || reply.status === 'expired' || reply.status === 'withdrawn') {
    p.result = { status: reply.status }
    delete p.contacting
  }
  expireProject(p, clock())
  return p.connection.status === 'connected'
}

export async function organize(a: Organizer, command: Command, peer: Collaboration, mail: Mail,
  clock = Date.now, checkpoint = () => {}) {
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
  // A receipt check only consults the previously approved message ID.
  // Never send content or assume a missing receipt means non-delivery.
  if (command.action === 'checkDelivery') {
    const kind = p.mailUncertain
    const message = kind === 'confirm' ? p.confirmation : p.invitation
    requireThat(kind && message && !closed && !p.closePending)
    if (await mail.delivered(message.id, message.channel)) {
      if (kind === 'confirm') p.confirmed = true
      else p.sent = true
      delete p.mailUncertain
      delete p.receiptMissing
    } else p.receiptMissing = true
    return
  }
  // The independent human channel requires its own live consent, even
  // when reading a reply again after restart.
  if (command.action === 'refresh' && p.sent && p.invitation && !p.ended && !p.canceled) {
    const { thread, channel } = p.invitation
    requireThat(!p.closePending && p.mailLink?.status === 'connected' &&
      p.mailLink.thread === thread && p.mailLink.channel === channel)
    const { expires } = p.mailLink
    p.mailLink = await mail.connection('check', { thread, channel, expires })
    if (p.mailLink.status !== 'connected' || clock() >= expires) {
      delete p.replies
      return
    }
    const replies = await mail.replies(thread, channel)
    if (!p.confirmed && p.confirmation && replies.at(-1)?.id !== p.reviewedReply) {
      if (await mail.delivered(p.confirmation.id, p.confirmation.channel)) p.confirmed = true
      else delete p.confirmation
      delete p.mailUncertain
    }
    p.replies = replies
    return
  }
  if (command.action === 'retryClose') {
    requireThat(closed && p.closePending)
    await closeLinks(p, peer, mail, clock, checkpoint)
    return
  }
  if (command.action === 'clear') {
    requireThat(closed && !p.closePending)
    if (!p.canceled && !p.ended) await closeLinks(p, peer, mail, clock, checkpoint)
    if (!p.closePending) delete a.project
    return
  }
  requireThat(!closed)
  if (command.action === 'cancel' || command.action === 'end') {
    if (command.action === 'end') p.ended = true
    else p.canceled = true
    delete p.replies
    await closeLinks(p, peer, mail, clock, checkpoint)
    return
  }
  expireProject(p, clock())
  if (p.result?.status === 'expired' || p.result?.status === 'withdrawn') return
  requireThat(!p.contacting || command.action === 'contact' || command.action === 'checkTask', 'Retry the same request or cancel it.')
  if (command.action === 'clarify') {
    requireThat(!p.ask && !p.connection)
    details(command.size, command.district)
    p.size = command.size
    p.district = command.district
    delete p.offer
    delete p.searched
    return
  }
  requireThat(p.size && p.district, 'Confirm the group size and district first.')
  if (command.action === 'search') {
    requireThat(!p.ask && !p.connection)
    const offer = await peer.discoverCollaborators()
    p.offer = offer && suitableForVisit(offer) ? offer : undefined
    p.searched = true
    return
  }
  if (command.action === 'connect') {
    requireThat(!p.ask && p.offer && suitableForVisit(p.offer) && p.offer.expires > clock())
    if (!p.connection) {
      // Only offer-scoped identifiers and a deadline leave this node.
      p.connection = { id: randomUUID(), offer: p.offer.id, expires: p.offer.expires, status: 'inviting' }
      checkpoint()
    }
    requireThat(p.connection.status === 'inviting')
    await connectionStep(p, peer, 'invite', clock)
    return
  }
  if (command.action === 'refresh' && !p.ask) {
    requireThat(p.connection && ['pending', 'connected'].includes(p.connection.status))
    await connectionStep(p, peer, 'check', clock)
    return
  }
  requireThat(p.connection?.status === 'connected', 'Both participants must agree to connect first.')
  const ref = reference(p.connection)
  if (command.action === 'contact' || command.action === 'checkTask') {
    requireThat(!p.ask && (command.action === 'contact' || (p.contacting && p.taskId)))
    if (!await connectionStep(p, peer, 'check', clock)) return
    const ask = { id: p.taskId ??= randomUUID(), offer: ref.offer, size: p.size, district: p.district, expires: ref.expires }
    if (p.contacting) {
      // Reconcile an unknown delivery before authorizing a retry.
      const prior = await peer.receiveResult(ref, ask.id)
      if (prior) {
        p.result = prior
        p.ask = ask
        delete p.receiptMissing
        delete p.contacting
        expireProject(p, clock())
        return
      }
      if (command.action === 'checkTask') {
        p.receiptMissing = true
        return
      }
      if (!await connectionStep(p, peer, 'check', clock)) return
    }
    delete p.receiptMissing
    p.contacting = true
    checkpoint()
    if (clock() >= ref.expires) return expireProject(p, clock())
    p.result = await peer.exchangeTask(ref, ask)
    delete p.contacting
    p.ask = ask
    expireProject(p, clock())
    return
  }
  requireThat(p.ask && p.ask.offer === ref.offer && p.ask.expires === ref.expires && p.ask.id === p.taskId)
  if (command.action === 'refresh') {
    p.result = await peer.receiveResult(ref, p.ask.id) ?? { status: 'withdrawn' as const }
    expireProject(p, clock())
    return
  }
  requireThat(p.result?.status === 'shared')
  if (command.action === 'connectMail' || command.action === 'checkMail') {
    requireThat(p.invitation)
    const { thread, channel } = p.invitation
    if (command.action === 'connectMail') {
      requireThat(!p.sent && (!p.mailLink || p.mailLink.status === 'pending'))
      const current = await peer.receiveResult(ref, p.ask.id) ?? { status: 'withdrawn' as const }
      if (current.status !== 'shared' || clock() >= ref.expires) {
        p.result = current.status === 'shared' ? { status: 'expired' } : current
        return
      }
      // A shorter independent lease avoids routinely repeating the offer's
      // exact expiry in an unrelated mailbox.
      p.mailLink ??= { thread, channel, expires: Math.min(ref.expires, clock() + mailboxWindow), status: 'pending' }
      p.invitingMail = true
      checkpoint()
    }
    requireThat(p.mailLink && p.mailLink.thread === thread && p.mailLink.channel === channel &&
      (!p.invitingMail || command.action === 'connectMail'))
    const op = command.action === 'connectMail' ? 'invite' : 'check'
    p.mailLink = await mail.connection(op, { thread, channel, expires: p.mailLink.expires })
    if (p.mailLink.status !== 'connected') delete p.replies
    delete p.invitingMail
    expireProject(p, clock())
    return
  }
  if (command.action === 'draft' || command.action === 'prepareConfirmation') {
    if (command.action === 'prepareConfirmation') {
      requireThat(p.mailLink?.status === 'connected' && p.mailLink.expires > clock())
    }
    const current = await peer.receiveResult(ref, p.ask.id) ?? { status: 'withdrawn' as const }
    if (current.status !== 'shared' || clock() >= p.ask.expires) {
      p.result = current.status === 'shared' ? { status: 'expired' } : current
      return
    }
    const message = reviewedMessage(p, command)
    if (command.action === 'draft') p.invitation = message
    else {
      p.confirmation = message
      p.reviewedReply = p.replies?.at(-1)?.id
    }
    return
  }
  const confirming = command.action === 'confirm'
  requireThat(confirming ? p.sent && p.replies?.length : command.action === 'send' && !p.sent)
  const message = confirming ? p.confirmation : p.invitation
  requireThat(message, 'Review the exact message first.')
  requireThat(p.mailLink?.status === 'connected' && p.mailLink.thread === message.thread &&
    p.mailLink.channel === message.channel && p.mailLink.expires <= ref.expires,
    'Sam must accept this connection before a message can be sent.')
  const scope = { owner: 'Alex', operation: command.action, task: p.id, recipient: samAddress,
    purpose: 'site visit', channel: message.channel, payload: JSON.stringify(message) }
  const grant = { ...scope, approved: true, expires: p.mailLink.expires }
  if (!await mail.delivered(message.id, message.channel)) {
    if (confirming) {
      const latest = await mail.replies(message.thread, message.channel)
      requireThat(JSON.stringify(latest) === JSON.stringify(p.replies),
        'A new reply arrived. Check replies before confirming.')
    }
    p.mailLink = await mail.connection('check', { thread: message.thread, channel: message.channel, expires: grant.expires })
    if (p.mailLink.status !== 'connected') {
      delete p.replies
      return
    }
    // The mailbox enforces Sam's grant again at append. Make Lee's check
    // the last external read before dispatching a newly approved message.
    const current = await peer.receiveResult(ref, p.ask.id) ?? { status: 'withdrawn' as const }
    if (current.status !== 'shared') {
      p.result = current
      return
    }
    authorize(grant, scope, clock())
    delete p.receiptMissing
    p.mailUncertain = confirming ? 'confirm' : 'send'
    checkpoint()
    authorize(grant, scope, clock())
    await mail.send(message)
  }
  delete p.mailUncertain
  delete p.receiptMissing
  if (confirming) p.confirmed = true
  else p.sent = true
}
