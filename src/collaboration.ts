import { randomUUID } from 'node:crypto'
import { exact, identifier } from './connection.ts'
import { line, requireThat, visitWindow } from './policy.ts'
import type { MailLink } from './mail.ts'
import { labels } from './choices.ts'
import type { Context, Task } from './reason.ts'

export type Side = 'a' | 'b'
type Disclosure = { text: string, model: boolean }
export type Work = {
  id: string, expires: number, objective?: string, criteria?: string,
  offer?: Disclosure & { id: string }, invitation?: string, requestedHistory?: boolean,
  decision?: 'accepted' | 'declined', mutual?: boolean, task?: string,
  request?: Disclosure, response?: Disclosure & { source: string }, declined?: boolean,
  outcome?: 'accepted' | 'rejected', review?: string, closed?: 'withdrawn' | 'expired',
  human?: { link: MailLink, body: string, sent?: boolean, uncertain?: boolean, closing?: boolean }
}

export type WorkCommand =
  | { action: 'objective', objective: string, criteria: string }
  | { action: 'offerWork' | 'askWork', text: string, model: boolean }
  | { action: 'replyWork', text: string, source: string, model: boolean }
  | { action: 'inviteWork', history: boolean }
  | { action: 'decideWork', accept: boolean, history: boolean }
  | { action: 'reviewWork', accept: boolean, reason: string }
  | { action: 'declineWork' | 'findWork' | 'closeWork' | 'clearWork' | 'inspectWork' }
  | { action: 'inviteHuman', body: string }
  | { action: 'checkHuman' | 'sendHuman' | 'receiptHuman' | 'closeHuman' }

export function text(value: unknown, size = 400) {
  const clean = line(value, size)
  requireThat(!/[\u2028\u2029\u202a-\u202e\u2066-\u2069]/u.test(clean) &&
    Buffer.byteLength(JSON.stringify(clean)) <= size + 2, 'Shorten the message to fit its private envelope.')
  return clean
}
function flag(value: unknown) {
  requireThat(typeof value === 'boolean')
  return value
}
function disclosure(value: Disclosure) {
  return { text: text(value.text), model: flag(value.model) }
}
export function liveWork(work: Work | undefined, now: number): asserts work is Work {
  requireThat(work && !work.closed && work.expires > now && work.expires <= now + visitWindow + 120000)
}
export function begin(role: Side, cmd: WorkCommand, now: number): Work {
  const id = randomUUID(), expires = now + visitWindow
  if (role === 'a') {
    requireThat(cmd.action === 'objective')
    exact(cmd, 'action,criteria,objective')
    return { id, expires, objective: text(cmd.objective, 460), criteria: text(cmd.criteria, 180) }
  }
  requireThat(cmd.action === 'offerWork')
  exact(cmd, 'action,model,text')
  return { id, expires, offer: { ...disclosure(cmd), id: randomUUID() } }
}

export function decide(work: Work, role: Side, cmd: WorkCommand, now: number) {
  liveWork(work, now)
  requireThat(!work.human && !work.declined && !work.outcome)
  if (cmd.action === 'inviteWork') {
    exact(cmd, 'action,history')
    requireThat(role === 'a' && work.offer && !work.invitation)
    work.invitation = randomUUID()
    work.requestedHistory = flag(cmd.history)
    return 'invite'
  }
  requireThat(work.invitation)
  if (cmd.action === 'decideWork') {
    exact(cmd, 'accept,action,history')
    requireThat(role === 'b' && !work.decision)
    work.decision = flag(cmd.accept) ? 'accepted' : 'declined'
    work.mutual = !!(cmd.accept && work.requestedHistory && flag(cmd.history))
    return 'decision'
  }
  requireThat(work.decision === 'accepted')
  if (cmd.action === 'askWork') {
    exact(cmd, 'action,model,text')
    requireThat(role === 'a' && !work.task)
    work.task = randomUUID()
    work.request = disclosure(cmd)
    return 'exchange'
  }
  requireThat(work.task && work.request)
  if (cmd.action === 'reviewWork') {
    exact(cmd, 'accept,action,reason')
    requireThat(role === 'a' && work.response)
    work.outcome = flag(cmd.accept) ? 'accepted' : 'rejected'
    work.review = text(cmd.reason, 180)
    return
  }
  requireThat(role === 'b' && !work.response)
  if (cmd.action === 'declineWork') {
    exact(cmd, 'action')
    work.declined = true
  } else {
    requireThat(cmd.action === 'replyWork')
    exact(cmd, 'action,model,source,text')
    work.response = { ...disclosure(cmd), source: text(cmd.source, 140) }
  }
  return 'result'
}

export function projectMessage(w: Work, role: Side, kind: string, nonce: string, now: number) {
  liveWork(w, now)
  identifier(nonce)
  const base = { kind, nonce }
  if (kind === 'hello') {
    requireThat(role === 'a' && !w.offer && !w.human)
    return base
  }
  requireThat(w.offer)
  if (kind === 'offer') {
    requireThat(role === 'b' && !w.invitation)
    return { ...base, offer: { id: w.offer.id, ...disclosure(w.offer) } }
  }
  requireThat(w.invitation)
  const link = { ...base, offer: w.offer.id, invitation: w.invitation }
  if (kind === 'invite') {
    requireThat(role === 'a' && !w.decision)
    return { ...link, history: flag(w.requestedHistory) }
  }
  if (kind === 'decision') {
    requireThat(role === 'b' && w.decision)
    return { ...link, approved: w.decision === 'accepted', history: flag(w.mutual) }
  }
  requireThat(w.decision === 'accepted' && w.task && w.request)
  if (kind === 'exchange') {
    requireThat(role === 'a' && !w.response && !w.declined)
    return { ...link, task: w.task, request: disclosure(w.request) }
  }
  requireThat(kind === 'result' && role === 'b' && (w.declined || w.response))
  return { ...link, task: w.task, response: w.response ?
    { ...disclosure(w.response), source: text(w.response.source, 140) } : null }
}

// Call only after checking the signed transport, nonce and peer enrollment.
// Received fields never supply the local objective, deadline or review.
export function applyMessage(w: Work, role: Side, body: any, now: number) {
  liveWork(w, now)
  requireThat(!w.human && !w.outcome && !w.declined)
  identifier(body.nonce)
  if (role === 'b' && body.kind === 'hello') {
    exact(body, 'kind,nonce')
    requireThat(w.offer && !w.invitation)
    return
  }
  if (role === 'a' && body.kind === 'offer') {
    exact(body, 'kind,nonce,offer')
    exact(body.offer, 'id,model,text')
    identifier(body.offer.id)
    requireThat(!w.offer && !w.invitation)
    w.offer = { id: body.offer.id, ...disclosure(body.offer) }
    return
  }
  identifier(body.invitation)
  requireThat(w.offer && w.offer.id === body.offer)
  if (role === 'b' && body.kind === 'invite') {
    exact(body, 'history,invitation,kind,nonce,offer')
    requireThat(!w.invitation)
    w.invitation = body.invitation
    w.requestedHistory = flag(body.history)
    return
  }
  requireThat(w.invitation === body.invitation)
  if (role === 'a' && body.kind === 'decision') {
    exact(body, 'approved,history,invitation,kind,nonce,offer')
    requireThat(!w.decision && (!flag(body.history) || (w.requestedHistory && body.approved)))
    w.decision = flag(body.approved) ? 'accepted' : 'declined'
    w.mutual = body.history
    return
  }
  requireThat(w.decision === 'accepted')
  identifier(body.task)
  if (role === 'b' && body.kind === 'exchange') {
    exact(body, 'invitation,kind,nonce,offer,request,task')
    exact(body.request, 'model,text')
    requireThat(!w.task)
    w.task = body.task
    w.request = disclosure(body.request)
    return
  }
  requireThat(role === 'a' && body.kind === 'result' && w.task === body.task && !w.response)
  exact(body, 'invitation,kind,nonce,offer,response,task')
  if (body.response === null) w.declined = true
  else {
    exact(body.response, 'model,source,text')
    w.response = { ...disclosure(body.response), source: text(body.response.source, 140) }
  }
}

export function inputs(w: Work, role: Side, task: Task | 'check', now: number): Context {
  liveWork(w, now)
  requireThat(!w.human && !w.outcome && !w.declined && w.decision !== 'declined')
  if (role === 'b') {
    requireThat(task === 'contribute' && w.decision === 'accepted' && w.request?.model && !w.response)
    return { objective: w.request.text, knowledge: [] }
  }
  const objective = w.objective + ' Success criterion: ' + w.criteria
  if (task === 'plan') return { objective, knowledge: [] }
  if (task === 'assess') {
    requireThat(w.offer?.model && !w.invitation)
    return { objective, knowledge: [], contribution: w.offer.text }
  }
  requireThat(w.decision === 'accepted' && w.response?.model && w.request)
  if (task === 'check') {
    requireThat(labels(w.response.text))
    return { objective: w.request.text, knowledge: [] }
  }
  requireThat(task === 'combine')
  return { objective, knowledge: [], contribution: w.response.text + ' Evidence: ' + w.response.source }
}
