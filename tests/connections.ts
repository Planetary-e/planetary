import { randomUUID } from 'node:crypto'
import type { Advisor, Connection, Organizer } from '../src/contracts.ts'
import type { MailOperation, MailRef, MailLink } from '../src/mail.ts'
import { incoming, type Collaboration } from '../src/transport.ts'
import { advise } from '../src/workflow.ts'

export function invite(b: Advisor) {
  const ref = { id: randomUUID(), offer: b.offer!.id, expires: b.offer!.expires }
  incoming(b, { operation: 'invite', ref }, 1)
  return ref
}

export function establish(b: Advisor, a?: Organizer) {
  const ref = invite(b)
  advise(b, { action: 'acceptConnection', id: ref.id }, 1)
  if (a?.project) a.project.connection = { ...ref, status: 'connected' }
  return ref
}

export function connecting(b: Advisor): Collaboration['connection'] {
  return async (operation, ref) => incoming(b, { operation, ref }, 1) as Connection
}

export async function testMailConnection(operation: MailOperation, ref: MailRef): Promise<MailLink> {
  return { ...ref, status: operation === 'close' ? 'withdrawn' : operation === 'invite' ? 'pending' : 'connected' }
}
