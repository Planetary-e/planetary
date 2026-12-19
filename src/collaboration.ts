import { canAskAgain, renewed, suggestionSource } from './negotiation.ts'
import { gemmaId } from './effort.ts'
import { randomUUID } from 'node:crypto'
import { exact, identifier } from './connection.ts'
import { line, requireThat, visitWindow } from './policy.ts'
import type { MailLink } from './mail.ts'
import { labels } from './choices.ts'
import type { Context, Task } from './reason.ts'

export type Side = 'a' | 'b'
type Clarification = {
  id: string, question: Disclosure,
  answer?: Disclosure & { source: string } | null
}
type Disclosure = { text: string, model: false | typeof gemmaId }
export type Work = {
  shared?:true, selection?:string,
  id: string, expires: number, objective?: string, criteria?: string,
  offer?: Disclosure & { id: string }, invitation?: string, requestedHistory?: boolean,
  decision?: 'accepted' | 'declined', mutual?: boolean, task?: string,
  request?: Disclosure, response?: Disclosure & { source: string, team?:true }, declined?: boolean,
  clarification?: Clarification,
  outcome?: 'accepted' | 'rejected', review?: string, closed?: 'withdrawn' | 'expired',
  human?: { link: MailLink, body: string, sent?: boolean, uncertain?: boolean, closing?: boolean }
}

export type WorkCommand =
  | { action: 'objective', objective: string, criteria: string }
  | { action: 'offerSkill', text: string, model: boolean, approved:true }
  | { action: 'findSkill', wording:string, approved:true }
  | { action: 'offerWork' | 'askWork', text: string, model: boolean }
  | { action: 'replyWork', text: string, source: string, model: boolean, team?:true }
  | { action: 'clarifyWork', text: string, model: boolean }
  | { action: 'answerWork', text: string, source: string, model: boolean }
  | { action: 'declineClarification' }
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
// Only a new local owner command can issue a grant. Legacy true meant Qwen.
// Preserve the text for manual use on receipt or retry without upgrading it.
function grant<T extends {model:boolean}>(cmd:T):Omit<T,'model'> & {model:Disclosure['model']} {
  const {model,...rest}=cmd
  return {...rest,model:flag(model)?gemmaId:false}
}
function permission(model:unknown):Disclosure['model'] {
  requireThat(model===false||model===true||model===gemmaId)
  return model===gemmaId?gemmaId:false
}
function disclosure(value: Disclosure) {
  return { text: text(value.text), model: permission(value.model) }
}
function response(value:Disclosure & {source:string,team?:true}){
  requireThat(value.team===undefined||value.team===true&&value.model!==false)
  return {...disclosure(value),source:text(value.source,140),...(value.team&&value.model===gemmaId?{team:true as const}:{})}
}
function question(value: Disclosure) {
  return { text: text(value.text,240), model: permission(value.model) }
}
function answer(value: Disclosure & { source: string }) {
  return { ...question(value), source:text(value.source,80) }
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
  return { id, expires, offer: { ...disclosure(grant(cmd)), id: randomUUID() } }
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
    work.request = disclosure(grant(cmd))
    return 'exchange'
  }
  requireThat(work.task && work.request)
  if (cmd.action === 'clarifyWork') {
    exact(cmd,'action,model,text')
    requireThat(role === 'a' && work.response && !work.clarification)
    if(work.shared)requireThat(cmd.model===false && canAskAgain(work,cmd.text))
    work.clarification = { id:randomUUID(), question:question(grant(cmd)) }
    return 'clarification'
  }
  if (cmd.action === 'answerWork' || cmd.action === 'declineClarification') {
    const follow = work.clarification
    requireThat(role === 'b' && work.response && follow && follow.answer === undefined)
    if (cmd.action === 'declineClarification') {
      exact(cmd,'action')
      follow.answer = null
    } else {
      exact(cmd,'action,model,source,text')
      follow.answer = answer(grant(cmd))
    }
    return 'clarified'
  }
  if (cmd.action === 'reviewWork') {
    exact(cmd, 'accept,action,reason')
    requireThat(role === 'a' && work.response && (!work.clarification || work.clarification.answer !== undefined))
    if(work.shared) {
      requireThat(cmd.accept===true && work.response.model===false)
      if(work.clarification)requireThat(cmd.reason==='revision' && renewed(work))
      else requireThat(work.response.source!==suggestionSource && /^[A-D]$/.test(cmd.reason)
        && work.response.text.includes(cmd.reason) && work.criteria?.includes(cmd.reason))
      work.selection=cmd.reason
    }
    work.outcome = flag(cmd.accept) ? 'accepted' : 'rejected'
    work.review = text(cmd.reason, 180)
    return work.shared ? 'selection' : undefined
  }
  requireThat(role === 'b' && !work.response)
  if (cmd.action === 'declineWork') {
    exact(cmd, 'action')
    work.declined = true
  } else {
    requireThat(cmd.action === 'replyWork')
    exact(cmd, cmd.team===true?'action,model,source,team,text':'action,model,source,text')
    work.response = response(grant(cmd))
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
  if (kind === 'selection') {
    requireThat(role==='a' && w.shared && w.outcome==='accepted' && w.selection)
    if(w.clarification){
      requireThat(w.selection==='revision' && renewed(w))
      return {...link,task:w.task,option:w.selection,follow:w.clarification.id}
    }
    requireThat(/^[A-D]$/.test(w.selection) && w.response?.source!==suggestionSource)
    return {...link,task:w.task,option:w.selection}
  }
  if (kind === 'exchange') {
    requireThat(role === 'a' && !w.response && !w.declined)
    return { ...link, task: w.task, request: disclosure(w.request) }
  }
  if (kind === 'clarification' || kind === 'clarified') {
    const follow = w.clarification
    requireThat(w.response && follow && !w.outcome && !w.declined)
    identifier(follow.id)
    const ref = { ...link, task:w.task, follow:follow.id }
    if (kind === 'clarification') {
      requireThat(role === 'a' && follow.answer === undefined)
      return { ...ref, question:question(follow.question) }
    }
    requireThat(role === 'b' && follow.answer !== undefined)
    return { ...ref, answer:follow.answer === null ? null : answer(follow.answer) }
  }
  requireThat(!w.clarification && kind === 'result' && role === 'b' && (w.declined || w.response))
  return { ...link, task: w.task, response: w.response ?
    response(w.response) : null }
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
  if (body.kind==='selection') {
    requireThat(role==='b' && w.shared && w.task===body.task && w.response?.model===false)
    if(w.clarification){
      exact(body,'follow,invitation,kind,nonce,offer,option,task')
      requireThat(body.follow===w.clarification.id && body.option==='revision' && renewed(w))
    }else{
      exact(body,'invitation,kind,nonce,offer,option,task')
      requireThat(w.response.source!==suggestionSource && typeof body.option==='string' &&
        /^[A-D]$/.test(body.option) && w.response.text.includes(body.option))
    }
    w.selection=body.option
    w.outcome='accepted'
    return
  }
  if (role === 'b' && body.kind === 'exchange') {
    exact(body, 'invitation,kind,nonce,offer,request,task')
    exact(body.request, 'model,text')
    requireThat(!w.task)
    w.task = body.task
    w.request = disclosure(body.request)
    return
  }
  if (body.kind === 'clarification' || body.kind === 'clarified') {
    requireThat(w.task === body.task && w.request && w.response)
    identifier(body.follow)
    if (body.kind === 'clarification') {
      requireThat(role === 'b' && !w.clarification)
      exact(body,'follow,invitation,kind,nonce,offer,question,task')
      exact(body.question,'model,text')
      if(w.shared)requireThat(body.question.model===false && canAskAgain(w,body.question.text))
      w.clarification = { id:body.follow, question:question(body.question) }
    } else {
      const follow = w.clarification
      requireThat(role === 'a' && follow && follow.id === body.follow && follow.answer === undefined)
      exact(body,'answer,follow,invitation,kind,nonce,offer,task')
      if (body.answer === null) follow.answer = null
      else {
        exact(body.answer,'model,source,text')
        follow.answer = answer(body.answer)
      }
    }
    return
  }
  requireThat(role === 'a' && body.kind === 'result' && w.task === body.task && !w.response)
  exact(body, 'invitation,kind,nonce,offer,response,task')
  if (body.response === null) w.declined = true
  else {
    exact(body.response, body.response.team===true?'model,source,team,text':'model,source,text')
    w.response = response(body.response)
  }
}

export function inputs(w: Work, role: Side, task: Task | 'check' | 'gap', now: number): Context {
  liveWork(w, now)
  requireThat(!w.human && !w.outcome && !w.declined && w.decision !== 'declined')
  if (role === 'b') {
    requireThat(task === 'contribute' && w.decision === 'accepted')
    if (w.clarification) {
      requireThat(w.clarification.answer === undefined && w.clarification.question.model===gemmaId)
      return { objective:w.clarification.question.text, knowledge:[] }
    }
    requireThat(w.request?.model===gemmaId && !w.response)
    return { objective: w.request.text, knowledge: [] }
  }
  const objective = w.objective + ' Success criterion: ' + w.criteria
  if (task === 'plan') return { objective, knowledge: [] }
  if (task === 'assess') {
    requireThat(w.offer?.model===gemmaId && !w.invitation)
    return { objective, knowledge: [], contribution: w.offer.text }
  }
  requireThat(w.decision === 'accepted' && w.response?.model===gemmaId && w.request)
  const contribution = w.response.text + ' Evidence: ' + w.response.source
  if (task === 'gap') {
    requireThat(!w.clarification)
    return { objective:w.request.text, contribution, knowledge:[] }
  }
  if (task === 'check') {
    requireThat(!w.clarification && labels(w.response.text))
    return { objective: w.request.text, knowledge: [] }
  }
  requireThat(task === 'combine')
  const follow = w.clarification
  if (!follow) return { objective, knowledge:[], contribution }
  requireThat(follow.answer === null || follow.answer?.model===gemmaId)
  return { objective, knowledge:[], contribution, clarification:follow.answer ?
    { question:follow.question.text, answer:follow.answer.text, source:follow.answer.source } :
    { question:follow.question.text, declined:true } }
}
