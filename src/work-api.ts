import { randomUUID } from 'node:crypto'
import { exact, identifier } from './connection.ts'
import { inputs, liveWork, text, type Work, type Side, type WorkCommand } from './collaboration.ts'
import { experience, selectLessons } from './experience.ts'
import { interpret } from './quantities.ts'
import { suggestQuestion } from './question.ts'
import { challengeReview, displayReview } from './challenge.ts'
import { reconcile } from './reconciliation.ts'
import { localComparison } from './personal-reasoning.ts'
import { reason, startReasoner } from './reason.ts'
import { alexAddress, samAddress, mailboxWindow, type mailClient } from './mail.ts'
import { requireThat } from './policy.ts'
import type { Notebook } from './understanding.ts'
import type { DatabaseSync } from 'node:sqlite'

type State = { work?: Work, revision: number }

export function workAgent(role: Side, db: DatabaseSync, binding: string, key: (existing: boolean) => Buffer,
  read: () => State, book: () => Notebook, ready: () => boolean) {
  const history = experience(db, key, binding)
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
      return { versions: history.list(Date.now()) }
    }
    if (cmd.action === 'forgetLesson') {
      exact(cmd, 'action,id')
      history.forget(cmd.id)
      return { versions: history.list(Date.now()) }
    }
    liveWork(w, Date.now())
    const mutual = () => !!w.mutual && w.decision === 'accepted' && ready()
    if (cmd.action === 'learnLesson') {
      exact(cmd, 'action,approved,outcome,reason,text,type')
      requireThat(w.response && (role === 'b' || w.outcome === cmd.outcome))
      history.learn({ type: cmd.type, reason: cmd.reason, text: cmd.text,
        outcome: cmd.outcome, approved: cmd.approved }, mutual(), Date.now())
      return { versions: history.list(Date.now()) }
    }
    exact(cmd, 'action,approved,book,ids,lessons,options,task')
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
      const worker = await startReasoner(signal)
      try {
        const question = await suggestQuestion(worker,shared(),signal,cmd.task === 'numberGap')
        shared()
        return { question }
      } finally { await worker.close() }
    }
    const challenging = cmd.task === 'challenge'
    if (challenging) requireThat(cmd.action === 'reason' && !cmd.options && refresh &&
      cmd.ids.length>0 && Array.isArray(cmd.lessons) && !cmd.lessons.length)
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
      const task = challenging ? (role === 'a' ? 'combine' : 'contribute') :
        order || calculating ? 'combine' : cmd.task
      const context = inputs(work, role, task, now)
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
    context()
    const worker = await startReasoner(signal)
    if (challenging && refresh) {
      let review
      try { review = await challengeReview(worker,role,context,refresh,signal) }
      finally { await worker.close() }
      context()
      return { review:displayReview(review) }
    }
    try {
      if (calculating) {
        const calculation = await interpret(worker,context(),signal)
        context()
        return { calculation }
      }
      if (order && refresh) return { revisionPlan: await reconcile(worker,context,refresh,order,signal) }
      const advice = await reason(worker, independent ? 'contribute' : cmd.task, context(), signal, cmd.options)
      context()
      return { advice }
    } finally { await worker.close() }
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
