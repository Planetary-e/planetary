import assert from 'node:assert/strict'
import type { Command, Inbox, Organizer } from '../src/contracts.ts'
import { alexAddress, samAddress, type Channel } from '../src/mail.ts'

export async function visitMail(
  act: (role: 'a' | 'c', command: Command, ok?: boolean) => Promise<any>,
  read: (role: 'a' | 'c') => Promise<any>,
  restart: (role: 'a' | 'c') => Promise<void>,
  channel: Channel,
) {
  const project = async () => ((await read('a')) as Organizer).project
  const inbox = async () => (await read('c')) as Inbox
  const wrongChannel = channel === 'email' ? 'whatsapp' : 'email'
  const firstTime = 'Sunday at 11:30'
  const latestTime = 'Monday at 16:00'
  const firstReply = `MAIL_PRIVATE: ${firstTime} works for me. I checked the entrance is step-free.`
  const latestReply = `MAIL_PRIVATE: ${latestTime} works instead. The entrance is step-free.`
  const ready = await project()
  assert.ok(ready?.connection?.status === 'connected' && ready.result?.status === 'shared' &&
    ready.result.finding.recommendation !== 'unsuitable' && !ready.invitation, 'Expected a fresh visit after shared advice')

  await act('a', { action: 'send' }, false)
  const drafted = (await act('a', { action: 'draft', channel, time: 'Saturday at 10:00' })) as Organizer
  const invitation = drafted.project?.invitation
  assert.ok(!!invitation && invitation.channel === channel && invitation.from === alexAddress &&
    invitation.to === samAddress, 'Expected a draft addressed to the independent mailbox')
  const { thread } = invitation
  const messages = async () => (await inbox()).messages.filter(message => message.thread === thread)
  const connection = async () => (await inbox()).connections.find(link => link.thread === thread)

  assert.ok((await messages()).length === 0 && !(await connection()), 'Drafting disclosed the invitation')
  await act('a', { action: 'send' }, false)
  await act('a', { action: 'connectMail' })
  const pending = await connection()
  assert.ok(!!pending && pending.channel === channel && pending.status === 'pending' &&
    Number.isSafeInteger(pending.expires) &&
    Object.keys(pending).sort().join(',') === 'channel,expires,status,thread',
    'Expected a mailbox connection with only its routing metadata')
  await act('a', { action: 'send' }, false)
  await act('c', { action: 'reply', thread, channel, body: firstReply }, false)
  await act('c', { action: 'acceptMail', thread, channel: wrongChannel }, false)
  assert.ok((await connection())?.status === 'pending' && (await messages()).length === 0,
    'A pending or wrong-channel action disclosed a message')

  await restart('c')
  assert.ok((await connection())?.status === 'pending', 'Pending mailbox connection was lost on restart')
  await act('c', { action: 'acceptMail', thread, channel })
  await act('a', { action: 'send' }, false)
  const connected = (await act('a', { action: 'checkMail' })) as Organizer
  assert.ok(connected.project?.mailLink?.status === 'connected' && (await messages()).length === 0,
    'Connection approval should leave the invitation in Alex’s workspace')

  await act('a', { action: 'send' })
  await act('a', { action: 'send' }, false)
  const sent = await messages()
  assert.ok(sent.length === 1 && sent[0].id === invitation.id && sent[0].channel === channel &&
    sent[0].body === invitation.body, 'Expected exactly one copy of the reviewed invitation')
  await act('c', { action: 'reply', thread, channel: wrongChannel, body: firstReply }, false)
  assert.ok((await messages()).length === 1, 'A reply on the wrong channel was delivered')
  await act('c', { action: 'reply', thread, channel, body: firstReply })
  assert.ok(!(await project())?.replies?.length, 'An unchecked mailbox reply appeared in the organizer view')
  await act('a', { action: 'prepareConfirmation', agreed: true, time: firstTime }, false)

  await restart('c')
  const afterMailboxRestart = await messages()
  assert.ok(afterMailboxRestart.length === 2 && afterMailboxRestart[1].from === samAddress &&
    afterMailboxRestart[1].body === firstReply, 'The human reply was lost when the mailbox restarted')
  const firstReview = (await act('a', { action: 'refresh' })) as Organizer
  assert.ok(firstReview.project?.replies?.length === 1 &&
    firstReview.project.replies[0].body === firstReply, 'Alex could not review the human reply')
  await act('a', { action: 'prepareConfirmation', agreed: true, time: firstTime })
  await act('c', { action: 'reply', thread, channel, body: latestReply })
  await act('a', { action: 'confirm' }, false)
  assert.ok((await messages()).length === 3 && !(await project())?.confirmed,
    'A confirmation based on a superseded reply was sent')

  await restart('a')
  const restarted = await project()
  const restored = JSON.stringify(restarted ?? null)
  assert.ok(!!restarted && !restarted.replies?.length && !restored.includes(firstReply) && !restored.includes(latestReply),
    'The organizer persisted a private mailbox reply across restart')
  await act('a', { action: 'confirm' }, false)
  const review = (await act('a', { action: 'refresh' })) as Organizer
  const last = review.project?.replies?.at(-1)
  assert.ok(!!last && review.project?.replies?.length === 2 && last.body === latestReply &&
    !review.project.confirmation, 'Refreshing should replace the stale review with the latest mailbox state')

  const prepared = (await act('a', { action: 'prepareConfirmation', agreed: true, time: latestTime })) as Organizer
  const confirmation = prepared.project?.confirmation
  assert.ok(!!confirmation && confirmation.thread === thread && confirmation.channel === channel &&
    confirmation.reviewedReply === last.id && confirmation.body.includes(latestTime) &&
    !confirmation.body.includes('MAIL_PRIVATE') && (await messages()).length === 3,
    'Expected a fresh confirmation draft without copying the reply')
  const confirmed = (await act('a', { action: 'confirm' })) as Organizer
  assert.ok(confirmed.project?.confirmed === true, 'Expected the visit to be confirmed')
  await act('a', { action: 'confirm' }, false)
  await restart('c')
  const delivered = await messages()
  assert.ok(delivered.length === 4 && delivered.every(message => message.channel === channel) &&
    delivered[3].id === confirmation.id && delivered[3].from === alexAddress &&
    delivered[3].to === samAddress && delivered[3].body === confirmation.body &&
    (await project())?.confirmed === true, 'Expected one durable confirmation with the organizer still confirmed')
}
