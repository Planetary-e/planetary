import { randomBytes, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { begin, decide, applyMessage, projectMessage, inputs, type WorkCommand } from '../src/collaboration.ts'
import { notebook } from '../src/memory.ts'
import type { Advice } from '../src/reason.ts'
import { requireThat } from '../src/policy.ts'

const markers: string[] = []
export function screen<T>(object: T) {
  requireThat(!markers.some(x => JSON.stringify(object).includes(x)), 'Private marker detected. Stop study.')
  return object
}

export function owner(role: 'a' | 'b') {
  const db = new DatabaseSync(':memory:')
  const key = randomBytes(32)
  const book = notebook(db, { role, name: 'study', key: () => key })
  const marker = randomUUID()
  markers.push(marker)
  function remember(text: string) {
    const now = Date.now()
    const { revision } = book.current(now)
    return book.change({ action: 'remember', kind: 'knowledge', text, hours: 1, approved: true },
      revision, now).notes.at(-1)!.id
  }
  remember(marker)
  return (memory: string) => {
    const id = remember(memory)
    return () => {
      const current = book.current(Date.now()).notes.find(n => n.id === id)
      requireThat(current && !current.paused)
      return current.text
    }
  }
}

// No sockets. Exercise the same owner decisions and projections as a single
// approved handoff, assuming the enrolled participants are authenticated.
export function requested(goal: string, criterion: string, request = goal) {
  const now = Date.now(), nonce = randomUUID()
  const a = begin('a', { action: 'objective', objective: goal, criteria: criterion }, now)
  const b = begin('b', { action: 'offerWork', text: 'I can contribute a local observation.', model: false }, now)
  const send = (side: 'a' | 'b', cmd?: WorkCommand) => {
    const [from,to] = side === 'a' ? [a,b] : [b,a]
    const kind = cmd ? decide(from,side,cmd,now)! : 'offer'
    const message = screen(projectMessage(from,side,kind,nonce,now))
    applyMessage(to,side === 'a' ? 'b' : 'a',message,now)
  }
  send('b')
  send('a',{ action: 'inviteWork', history: true })
  send('b',{ action: 'decideWork', accept: true, history: true })
  send('a',{ action: 'askWork', text: request, model: true })
  requireThat(a.mutual && b.mutual)
  return { a,b,send }
}

export function exchange(goal: string, answer: Pick<Advice, 'proposal' | 'evidence'>, criterion: string,
  request = goal) {
  const pair = requested(goal,criterion,request)
  pair.send('b',{ action: 'replyWork', text: answer.proposal, source: answer.evidence, model: true })
  return pair
}

export function handoff(goal: string, answer: Pick<Advice, 'proposal' | 'evidence'>, criterion: string) {
  const { a } = exchange(goal,answer,criterion)
  return inputs(a,'a','combine',Date.now())
}
