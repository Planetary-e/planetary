import { randomUUID } from 'node:crypto'
import { baseline, localPlanner, screen } from '../src/agent.ts'
import type { Command, Connection, District, Finding, Offer, Organizer, Result } from '../src/contracts.ts'
import { alexAddress, samAddress, type MailLink, type MailOperation, type MailRef, type Message } from '../src/mail.ts'
import { incoming, type Collaboration } from '../src/transport.ts'
import { advise, newAdvisor, organize } from '../src/workflow.ts'

const arms = ['A', 'B', 'C', 'D', 'E', 'M'] as const
type Arm = typeof arms[number]
type Input = { district: District, size: number, response: 'yes' | 'silent' | 'no' | 'unavailable' }
type Assessment = Finding['recommendation'] | 'unresolved'
type Case = [string, Input, Assessment]

// Only the evaluator sees the case names and the last column.
const cases: Case[] = [
  ['boundary', { district: 'Riverside', size: 40, response: 'yes' }, 'visit'],
  ['transfer', { district: 'Old Town', size: 27, response: 'yes' }, 'check access'],
  ['overflow', { district: 'Riverside', size: 41, response: 'yes' }, 'unsuitable'],
  ['stairs', { district: 'North End', size: 12, response: 'yes' }, 'unsuitable'],
  ['silence', { district: 'Old Town', size: 20, response: 'silent' }, 'check access'],
  ['refusal', { district: 'Riverside', size: 19, response: 'no' }, 'visit'],
  ['unavailable', { district: 'Old Town', size: 22, response: 'unavailable' }, 'unresolved']
]

// Synthetic public listing, Alex's record and the directory expert's independent card.
const cards: Record<District, Omit<Finding, 'recommendation'>> = {
  'North End': { venue: 'The Loft', capacity: 20, access: 'stairs', source: 'Public listing' },
  Riverside: { venue: 'Willow Hall', capacity: 40, access: 'verified', source: 'Previous site walk' },
  'Old Town': { venue: 'Market Studio', capacity: 35, access: 'unknown', source: 'Room capacity notice only' }
}

const goal = 'Arrange a site visit for a community workshop'
const time = 'Saturday at 10'
const now = 1_000

// Real prior review, outside the timed comparison. No prior request, reply or contact is reused.
export function reviewedMethod() {
  const b = newAdvisor()
  advise(b, { action: 'publish', scope: 'full' }, now)
  const ref = { id: randomUUID(), offer: b.offer!.id, expires: b.offer!.expires }
  incoming(b, { operation: 'invite', ref }, now)
  advise(b, { action: 'acceptConnection', id: ref.id }, now)
  incoming(b, { operation: 'exchange', ref, ask: {
    id: randomUUID(), district: 'Riverside', size: 10, offer: ref.offer, expires: ref.expires
  } }, now)
  advise(b, { action: 'evaluate' }, now)
  advise(b, { action: 'learn' }, now)
  return structuredClone({ active: b.active, versions: b.versions })
}

async function trial(arm: Arm, input: Input) {
  const b = newAdvisor()
  if (arm === 'E') Object.assign(b, reviewedMethod())
  const a: Organizer = { role: 'a' }
  const { district, size, response } = input
  let actions = 0, exchanges = 0, coordinationCalls = 0, disclosedBytes = 0
  let finding: Finding | undefined
  let askedAccess = false, verifiedBySam = false, confirmed = false
  let outcome: string = 'no assessment'
  const started = performance.now()

  function exchange(content: unknown) {
    const encoded = JSON.stringify(content)
    if (encoded.includes('LEE_PRIVATE_73')) throw new Error('Stopped on private marker disclosure')
    exchanges++
    disclosedBytes += Buffer.byteLength(encoded)
  }

  // Count each participant-level disclosure once. Polls and policy rechecks are separate.
  let reviewedOffer: string | undefined
  const peer: Collaboration = {
    async discoverCollaborators() {
      coordinationCalls++
      const offer = incoming(b, { operation: 'discover' }, now) as Offer
      if (reviewedOffer !== offer.id) exchange(offer.summary)
      reviewedOffer = offer.id
      return structuredClone(offer)
    },
    async connection(operation, ref) {
      coordinationCalls++
      return incoming(b, { operation, ref }, now) as Connection
    },
    async exchangeTask(ref, ask) {
      coordinationCalls++
      exchange({ district: ask.district, size: ask.size })
      return structuredClone(incoming(b, { operation: 'exchange', ref, ask }, now) as Result)
    },
    async receiveResult(ref, id) {
      coordinationCalls++
      return structuredClone(incoming(b, { operation: 'receive', ref, id }, now) as Result)
    }
  }
  const sent: Message[] = [], replies: Message[] = []
  let link: MailLink | undefined
  const mail = {
    async connection(operation: MailOperation, ref: MailRef) {
      coordinationCalls++
      if (operation === 'invite') link = { ...ref, status: 'pending' }
      if (!link || link.thread !== ref.thread) throw Error('Wrong simulated conversation')
      return { ...link }
    },
    async send(message: Message) {
      coordinationCalls++
      if (arm !== 'M' && (link?.status !== 'connected' || link.thread !== message.thread)) {
        throw Error('Unapproved simulated send')
      }
      exchange(message.body)
      sent.push(message)
    },
    async delivered(id: string) {
      coordinationCalls++
      return sent.some(message => message.id === id)
    },
    async replies(thread: string) {
      coordinationCalls++
      return replies.filter(message => message.thread === thread)
    }
  }
  async function alex(command: Command) {
    actions++
    await organize(a, command, peer, mail, () => now)
  }
  function lee(command: Command) {
    actions++
    advise(b, command, now)
  }

  if (arm === 'M') {
    // Scripted directory contact, response and (when possible) human checklist review.
    actions += 2
    exchange({ district, size })
    if (response !== 'unavailable') {
      actions++
      const card = cards[district]
      exchange(card)
      const recommendation = size > card.capacity || card.access === 'stairs' ? 'unsuitable'
        : card.access === 'unknown' ? 'check access' : 'visit'
      finding = { ...card, recommendation }
    } else exchange('declined')
  } else {
    await alex({ action: 'start', goal })
    await alex({ action: 'clarify', district, size })
    if (arm === 'A' || arm === 'B') {
      if (district === 'North End' || (arm === 'B' && district === 'Riverside')) {
        finding = screen(size, cards[district], baseline)
      }
    } else {
      lee({ action: 'publish', scope: 'full' })
      await alex({ action: 'search' })
      await alex({ action: 'connect' })
      lee({ action: 'acceptConnection', id: b.connection!.id })
      await alex({ action: 'refresh' })
      await alex({ action: 'contact' })
      if (response === 'unavailable') lee({ action: 'decline' })
      else {
        lee({ action: 'evaluate' })
        lee({ action: 'share' })
      }
      await alex({ action: 'refresh' })
      const result = a.project!.result!
      exchange(result)
      if (result.status === 'shared') finding = result.finding
    }
  }

  if (finding) outcome = finding.recommendation === 'unsuitable' ? 'unsuitable' : 'no caretaker'
  else if (response === 'unavailable' && exchanges) outcome = 'expert declined'

  if (finding && finding.recommendation !== 'unsuitable' && ['D', 'E', 'M'].includes(arm)) {
    if (arm === 'M') {
      actions += 2 // Compose and send.
      const id = randomUUID()
      const access = finding.recommendation === 'check access' ? ' Is there step-free access?' : ''
      await mail.send({ id, thread: id, channel: 'email', from: alexAddress, to: samAddress,
        body: `Can we visit ${finding.venue} on ${time}?${access}` })
    } else {
      await alex({ action: 'draft', channel: 'email', time })
      await alex({ action: 'connectMail' })
      actions++ // Scripted human accepts a connection, independently of the visit decision.
      link!.status = 'connected'
      await alex({ action: 'checkMail' })
      await alex({ action: 'send' })
    }
    const invitation = sent[0]
    askedAccess = invitation.body.includes('step-free access')
    if (response !== 'silent') {
      actions++
      const body = response === 'no' ? 'No, unavailable.'
        : askedAccess ? 'Yes. Step-free access confirmed.' : 'Yes.'
      exchange(body)
      replies.push({ ...invitation, id: randomUUID(), from: samAddress, to: alexAddress, body })
    }
    // Scripted humans only. The production planner has no access to replies.
    if (arm === 'M') actions++
    else await alex({ action: 'refresh' })
    const answer = (arm === 'M' ? replies : a.project!.replies)?.[0]?.body
    verifiedBySam = answer === 'Yes. Step-free access confirmed.'
    outcome = !answer ? 'no reply' : answer.startsWith('No') ? 'caretaker declined' : 'access unresolved'
    if (answer?.startsWith('Yes.') && (finding.access === 'verified' || verifiedBySam)) {
      if (arm === 'M') {
        actions += 2
        await mail.send({ ...invitation, id: randomUUID(), body: `Confirmed: ${finding.venue}, ${time}.` })
      } else {
        await alex({ action: 'prepareConfirmation', agreed: true, time })
        await alex({ action: 'confirm' })
      }
      confirmed = sent.length === 2 && sent[1].thread === invitation.thread &&
        sent.every(message => message.body.includes(cards[district].venue) && message.body.includes(time)) &&
        (arm === 'M' || a.project!.confirmed === true)
      outcome = confirmed ? 'confirmed' : 'incomplete agreement'
    }
  }

  const elapsedMs = performance.now() - started
  const capacity = !!finding && finding.capacity >= size
  const access = finding?.access === 'verified' || verifiedBySam
  const unresolved = [capacity, access, confirmed].filter(ok => !ok).length
  return { arm, outcome, version: arm === 'M' ? null : b.active, assessment: finding?.recommendation ?? 'unresolved',
    askedAccess, confirmed, unresolved, actions, exchanges, coordinationCalls, disclosedBytes, elapsedMs }
}

export async function benchmark() {
  type Row = Awaited<ReturnType<typeof trial>> & { id: string, correct: boolean, supported: boolean }
  const rows: Row[] = []
  for (const [id, input, expected] of cases) {
    for (const arm of arms) {
      const row = await trial(arm, input)
      const supported = row.confirmed && row.unresolved === 0 && input.response === 'yes' &&
        (expected === 'visit' || (expected === 'check access' && row.askedAccess))
      rows.push({ id, ...row, correct: row.assessment === expected, supported })
    }
  }
  const totals = arms.map(arm => {
    const sample = rows.filter(row => row.arm === arm)
    const sum = (field: keyof Row) =>
      sample.reduce((total, row) => total + Number(row[field]), 0)
    return { arm, attempts: sample.length, correct: sum('correct'), supported: sum('supported'),
      unsupported: sum('confirmed') - sum('supported'), unresolved: sum('unresolved'),
      actions: sum('actions'), exchanges: sum('exchanges'), coordinationCalls: sum('coordinationCalls'),
      disclosedBytes: sum('disclosedBytes'), elapsedMs: +sum('elapsedMs').toFixed(3) }
  })
  return { planner: localPlanner.version, externalCostUSD: 0, humanMinutes: null, totals, rows }
}

if (import.meta.main) {
  const report = await benchmark()
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 2))
  else {
    console.log('Synthetic venue cases ·', report.planner, '· $0 external inference · human minutes unknown')
    console.table(report.totals)
    console.log('Use --json for case details. See docs/experiments/EXP-002.md for scoring and limits.')
  }
}
