import { gemmaId } from './effort.ts'
import { judgmentDraft } from './judgment.ts'
import { createHmac, randomBytes, randomUUID } from 'node:crypto'
import { reviewLessons } from './lesson-review.ts'
import { exact, identifier } from './connection.ts'
import { inputs, liveWork, text, type Work, type Side, type WorkCommand } from './collaboration.ts'
import { experience, selectLessons } from './experience.ts'
import { compareLimits } from './eligibility.ts'
import { interpret } from './quantities.ts'
import { suggestQuestion } from './question.ts'
import { beforeSynthesis } from './verification.ts'
import { challengeReview, displayReview } from './challenge.ts'
import { reconcile } from './reconciliation.ts'
import { localComparison } from './personal-reasoning.ts'
import { consultOwner, consultObservation } from './consult.ts'
import { deliberate } from './deliberation.ts'
import { settings } from './qwen.ts'
import { privateText, reason, startReasoner } from './reason.ts'
import { alexAddress, samAddress, mailboxWindow, type mailClient } from './mail.ts'
import { line, requireThat } from './policy.ts'
import type { Notebook } from './understanding.ts'
import type { DatabaseSync } from 'node:sqlite'

type State = { work?: Work, revision: number }

export function workAgent(role: Side, db: DatabaseSync, binding: string, key: (existing: boolean) => Buffer,
  read: () => State, book: () => Notebook, ready: () => boolean, start = startReasoner) {
  const history = experience(db, key, binding)
  // Review receipts are valid only in this workspace process.
  const reviewKey = randomBytes(32)
  return async function local(cmd: any, revision: number, signal: AbortSignal, refresh?: () => Promise<void>) {
    const current = () => {
      signal.throwIfAborted()
      const state = read()
      requireThat(state.revision === revision, 'This project changed. Review it again.')
      return state.work
    }
    const w = current()
    if (cmd.action === 'history') {
      exact(cmd, 'action')
      return { versions: history.versions(Date.now()) }
    }
    if (cmd.action === 'forgetLesson') {
      exact(cmd, 'action,id')
      history.forget(cmd.id)
      return { versions: history.versions(Date.now()) }
    }
    if (cmd.action === 'withdrawLesson') {
      exact(cmd, 'action,approved,id')
      requireThat(cmd.approved === true)
      history.withdraw(cmd.id, Date.now())
      return { versions: history.versions(Date.now()) }
    }
    liveWork(w, Date.now())
    const mutual = () => !!w.mutual && w.decision === 'accepted' && ready()
    if (cmd.action === 'replaceLesson') {
      exact(cmd, 'action,approved,id,reason,text,type')
      const now = Date.now()
      requireThat(history.list(now).some(l => l.id === cmd.id && l.type === cmd.type),
        'The original lesson is no longer active. Review your private inputs again.')
      history.replace(cmd.id, { approved: cmd.approved, text: cmd.text, reason: cmd.reason }, mutual(), now)
      return { versions: history.versions(now) }
    }
    if (cmd.action === 'checkLessons') {
      exact(cmd, 'action,lessons')
      const now = Date.now()
      selectLessons(history.list(now), cmd.lessons, mutual(), now)
      return { valid: true }
    }
    if(cmd.action==='coverage'){
      exact(cmd,'action,approved,topic')
      requireThat(role==='a'&&cmd.approved===true&&mutual()&&!w.request&&!w.human)
      const label='Reviewed coverage for '+text(cmd.topic,80)
      const recent=history.list(Date.now()).filter(v=>v.type==='relationship'&&v.text===label&&
        ['Provided a current source.','No current source available.'].includes(v.reason)).slice(0,4)
      return {total:recent.length,current:recent.filter(v=>v.reason==='Provided a current source.').length,
        expires:Math.min(w.expires,...recent.map(v=>v.expires))}
    }
    if (cmd.action === 'learnLesson') {
      exact(cmd, cmd.review === undefined ? 'action,approved,outcome,reason,text,type' :
        'action,approved,outcome,reason,review,text,type')
      requireThat(w.response && (role === 'b' || w.outcome === cmd.outcome))
      const now = Date.now()
      const draft = { type: cmd.type, reason: line(cmd.reason, 180), text: line(cmd.text, 240),
        outcome: cmd.outcome, approved: cmd.approved }
      // The private lesson form opts into comparison. Standalone source
      // observations and explicit independent writes retain their own semantics.
      if (cmd.review !== undefined) {
        requireThat(cmd.approved === true && ['accepted','rejected'].includes(cmd.outcome))
        requireThat(cmd.type === 'method' || (cmd.type === 'relationship' && mutual() && binding))
        const active = history.list(now).filter(v => v.type === cmd.type)
        const candidates = reviewLessons(active, cmd.type, draft.text)
        const token = createHmac('sha256', reviewKey)
          .update(JSON.stringify([revision, draft, active.map(v => v.id), candidates])).digest('hex')
        if (cmd.review === true) {
          if (candidates.length) return { question: { token, candidates } }
        } else {
          exact(cmd.review, 'choice,token')
          requireThat(candidates.length && cmd.review.token === token,
            'The lesson or your draft changed. Review the current versions and try again.')
          if (cmd.review.choice !== 'separate') {
            requireThat(candidates.some(v => v.id === cmd.review.choice))
            history.replace(cmd.review.choice, { approved: true, reason: draft.reason, text: draft.text }, mutual(), now)
            return { versions: history.versions(now) }
          }
        }
      }
      history.learn(draft, mutual(), now)
      return { versions: history.versions(now) }
    }
    const config = settings(cmd.reasoning)
    const brief = cmd.privateBrief===undefined ? undefined : privateText(cmd.privateBrief)
    if (brief) requireThat(cmd.reasoning!==undefined)
    const judgment=cmd.judgment!==undefined
    if(judgment)requireThat(role==='a' && cmd.action==='reason' && ['plan','combine'].includes(cmd.task) &&
      cmd.options===false && Array.isArray(cmd.ids) && cmd.ids.length>0 && Array.isArray(cmd.lessons) &&
      !cmd.lessons.length && !config.loop && cmd.privateBrief===undefined && cmd.consult===undefined)
    const consultation=cmd.consult!==undefined
    if(consultation) requireThat((cmd.consult===true || (cmd.consult==='observation' &&
      Array.isArray(cmd.ids) && cmd.ids.length>0 && Array.isArray(cmd.lessons) && !cmd.lessons.length)) &&
      cmd.action==='reason' && cmd.reasoning===undefined &&
      cmd.options===false && ['plan','assess','contribute','combine'].includes(cmd.task))
    exact(cmd, 'action,approved,book,' + (consultation?'consult,':'') + 'ids,' + (judgment?'judgment,':'') + 'lessons,options,' + (brief?'privateBrief,':'') +
      (cmd.reasoning===undefined?'':'reasoning,') + 'task')
    if (cmd.reasoning!==undefined) {
      const primary = ['plan','assess','combine','contribute'].includes(cmd.task)
      requireThat(cmd.action==='reason' && !cmd.options && (primary || (!brief && !config.loop &&
        ['challenge','challengeFollowup','synthesize','reconcilePeer','reconcileLocal'].includes(cmd.task))))
    }
    requireThat(['reason', 'workRelevance'].includes(cmd.action) && typeof cmd.options === 'boolean' && cmd.approved === true && Array.isArray(cmd.ids) &&
      cmd.ids.length <= 3 && new Set(cmd.ids).size === cmd.ids.length)
    if (cmd.task === 'gap' || cmd.task === 'numberGap') {
      requireThat(role === 'a' && cmd.action === 'reason' && !cmd.options &&
        cmd.ids.length === 0 && Array.isArray(cmd.lessons) && !cmd.lessons.length)
      const shared = () => {
        const work = current()
        liveWork(work,Date.now())
        requireThat(ready())
        return inputs(work,role,'gap',Date.now())
      }
      shared()
      const worker = await start(signal)
      try {
        const question = await suggestQuestion(worker,shared(),signal,cmd.task === 'numberGap')
        shared()
        return { question }
      } finally { await worker.close() }
    }
    const updated = cmd.task === 'challengeFollowup'
    if (updated) requireThat(role==='a' && w.clarification?.question.model===gemmaId && w.clarification.answer?.model===gemmaId)
    const challenging = cmd.task === 'challenge' || updated
    if (challenging) requireThat(cmd.action === 'reason' && !cmd.options && refresh &&
      cmd.ids.length>0 && Array.isArray(cmd.lessons) && !cmd.lessons.length)
    const limits = cmd.task==='limits'
    if (limits) requireThat(cmd.action==='reason' && cmd.options===true && refresh && !w.clarification &&
      cmd.ids.length===1 && Array.isArray(cmd.lessons) && !cmd.lessons.length)
    const calculating = cmd.task === 'calculate'
    if (calculating) requireThat(cmd.action === 'reason' && role === 'a' && !cmd.options &&
      cmd.ids.length === 1 && Array.isArray(cmd.lessons) && !cmd.lessons.length)
    const order = cmd.task === 'synthesize' ? 'simple' :
      cmd.task === 'reconcileLocal' ? 'local' : cmd.task === 'reconcilePeer' ? 'peer' : undefined
    if (order) requireThat(cmd.action === 'reason' && role === 'a' && !cmd.options && refresh)
    const context = () => {
      const now = Date.now()
      const work = current()
      liveWork(work, now)
      const task = challenging || limits ? (role === 'a' ? 'combine' : 'contribute') :
        order || calculating ? 'combine' : cmd.task
      const context = inputs(work, role, task, now)
      if (brief) context.privateBrief = brief
      if (cmd.task !== 'plan') requireThat(ready())
      const notes = book()
      requireThat(notes.revision === cmd.book)
      for (const id of cmd.ids) {
        identifier(id)
        const note = notes.notes.find(n => n.id === id)
        requireThat(note && !note.paused && note.updated <= now && now < note.expires)
        context.knowledge.push(note.text)
      }
      if (challenging) return context
      return { ...context, ...selectLessons(history.list(now), cmd.lessons, mutual(), now) }
    }
    if (cmd.action === 'workRelevance') {
      requireThat(cmd.lessons.length === 0 && !cmd.options)
      const checked = context()
      const result = await localComparison({ action: 'compare', approved: true, ids: cmd.ids,
        text: checked.objective }, cmd.book, () => { context(); return book() }, signal)
      context()
      return result
    }
    const independent = cmd.task === 'check'
    requireThat(!independent || cmd.options)
    const joint = role==='a' && (challenging || order || cmd.task==='combine')
    if (joint) requireThat(refresh)
    const initial = context()
    const peer = cmd.task!=='plan' || !!initial.relationship
    if ((consultation || config.loop || config.effort!=='off') && peer) requireThat(refresh)
    const sync = peer && refresh ? refresh : async()=>{}
    const worker = await start(signal,undefined,config)
    try {
      if(judgment){
        const read=()=>({work:current()!,context:context()})
        return await judgmentDraft(worker,cmd.task,read,sync,signal,cmd.judgment)
      }
      // A consultation can only return a question to this owner. A later
      // request must rebuild the evidence and pass all synthesis gates.
      if (cmd.consult==='observation') {
        const observation=await consultObservation(worker,cmd.task,context,sync,signal)
        return {ownerQuestion:observation?.question??null,record:observation?.record}
      }
      if (consultation) return {ownerQuestion:await consultOwner(worker,cmd.task,context,sync,signal)}
      if (limits && refresh) {
        const read = () => ({work:current()!,context:context()})
        return {comparison:await compareLimits(worker,role,read,refresh,signal)}
      }
      if (joint && refresh) {
        // Verification is computed from the current workspace, never from a
        // client assertion or an earlier decision on another set of records.
        const read = () => ({work:current()!,context:context()})
        const {verification,worker:verified} = await beforeSynthesis(worker,read,refresh,signal,updated?'followup':'initial')
        if (!verified) return {verification}
        if (config.loop) return { verification,...await deliberate(verified,'combine',context,sync,signal) }
        if (challenging) {
          const review = await challengeReview(verified,role,context,refresh,signal)
          return {verification,review:displayReview(review)}
        }
        const result = order ?
          {revisionPlan:await reconcile(verified,context,refresh,order,signal)} :
          {advice:await reason(verified,'combine',context(),signal,cmd.options)}
        await refresh()
        return {verification,...result}
      }
      if (config.loop) return await deliberate(worker,cmd.task,context,sync,signal)
      if (challenging && refresh) {
        return {review:displayReview(await challengeReview(worker,role,context,refresh,signal))}
      }
      if (calculating) return {calculation:await interpret(worker,context(),signal)}
      const advice=await reason(worker,independent?'contribute':cmd.task,context(),signal,cmd.options)
      if (config.effort!=='off' && peer) await sync()
      return {advice}
    } finally {
      await worker.close()
      context()
    }
  }
}

// A human-only thread can answer the same objective without establishing a
// peer channel. Only the exact owner-written email can cross this boundary.
export async function human(w: Work, cmd: WorkCommand, mail: ReturnType<typeof mailClient>, save: () => void) {
  if (cmd.action === 'inviteHuman') {
    exact(cmd, 'action,body')
    liveWork(w, Date.now())
    requireThat(!w.offer && !w.task && !w.human)
    const thread = randomUUID()
    w.human = { body: text(cmd.body, 700), link: { thread, channel: 'email',
      expires: Math.min(w.expires, Date.now() + mailboxWindow), status: 'pending' } }
    save()
  } else exact(cmd, 'action')
  const h = w.human
  requireThat(h)
  const { thread, channel, expires } = h.link
  const ref = { thread, channel, expires }
  if (cmd.action === 'closeHuman') {
    w.closed = 'withdrawn'
    h.closing = true
    save()
    if (expires > Date.now()) h.link = await mail.connection('close', ref)
    delete w.human
    save()
    return
  }
  liveWork(w, Date.now())
  requireThat(expires > Date.now())
  if (cmd.action === 'receiptHuman') {
    requireThat(h.uncertain)
    h.sent = await mail.delivered(thread, channel)
    delete h.uncertain
    save()
    return
  }
  h.link = await mail.connection(cmd.action === 'inviteHuman' ? 'invite' : 'check', ref)
  if (cmd.action === 'sendHuman') {
    requireThat(!h.uncertain && !h.sent && h.link.status === 'connected' && expires > Date.now())
    if (!await mail.delivered(thread, channel)) {
      h.uncertain = true
      save()
      requireThat(expires > Date.now())
      await mail.send({ id: thread, thread, channel, from: alexAddress, to: samAddress, body: h.body })
    }
    h.sent = true
    delete h.uncertain
  }
  save()
  if (cmd.action === 'checkHuman' && h.sent && h.link.status === 'connected' && expires > Date.now()) {
    const replies = await mail.replies(thread, channel)
    requireThat(expires > Date.now())
    return replies
  }
}
