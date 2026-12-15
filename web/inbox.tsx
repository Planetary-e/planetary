import { useState } from 'react'
import type { Inbox } from '../src/contracts.ts'
import type { Channel, MailLink, Message } from '../src/mail.ts'
import { Icon } from './art.tsx'
import { Action, Card, MessagePreview, channelName, expiration } from './shared.tsx'
import type { Perform } from './shared.tsx'

function conversation({ channel, thread }: Pick<Message, 'thread' | 'channel'>) {
  return channel + '/' + thread
}

export function Mailbox({ view, perform, busy }: { view: Inbox; perform: Perform; busy: boolean }) {
  const [selected, setSelected] = useState<string>()
  const grouped = new Map<string, Message[]>()
  for (const message of view.messages) {
    const messages = grouped.get(conversation(message)) ?? []
    messages.push(message)
    grouped.set(conversation(message), messages)
  }
  const threads = Array.from(grouped.values()).reverse()
  const current = threads.find(messages => conversation(messages[0]) === selected) ?? threads[0]
  const active = view.connections.filter(link => link.expires > Date.now() && (link.status === 'pending' || link.status === 'connected'))
  const invitations = active.filter(link => !grouped.has(conversation(link)))
  const connected = current && active.find(link => link.thread === current[0].thread &&
    link.channel === current[0].channel && link.status === 'connected')
  return <main className="mail-main" aria-label="Test mailbox">
    <section className="mail-heading"><p className="eyebrow">Isolated test mailbox</p><h1>Inbox</h1><p>sam@example.test</p></section>
    {invitations.length > 0 && <section className="mail-connections" aria-label="Mailbox connections">
      {invitations.map(link => <ConnectionCard key={conversation(link)} link={link} perform={perform} />)}
    </section>}
    <div className="mail-layout">
      <aside className="mail-sidebar" aria-label="Conversations">
        <h2>Conversations</h2>
        {threads.length === 0 && <p>No conversations yet.</p>}
        {threads.map(messages => {
          const first = messages[0]
          return <button type="button" className={`thread-button${current === messages ? ' selected' : ''}`} key={conversation(first)} onClick={() => setSelected(conversation(first))} aria-current={current === messages ? 'true' : undefined}><Icon name="mail" size={18}/><span><strong>Alex</strong><span>{view.general ? 'Collaboration' : 'Venue visit'} · {channelName[first.channel]}</span><span>{first.body.slice(0, 68)}…</span></span></button>
        })}
      </aside>
      <section className="mail-thread">
        {current ? <><h2>{view.general ? 'Collaboration' : 'Venue visit'}</h2>{current.map(message => <MessagePreview key={message.id} message={message} showTo={false} />)}
          {connected ? <>
            <Reply key={conversation(current[0])} messages={current} perform={perform} busy={busy} />
            <div className="mail-connection-footer"><Action danger onClick={() => disconnect(connected, perform)}>Disconnect from Alex</Action></div>
          </> : <p className="small muted mail-connection-footer">This connection is closed. Messages already delivered remain in this mailbox.</p>}
        </> : <div className="empty-inbox"><Icon name="mail" size={37} /><h2>You’re all caught up</h2><p>New messages from Alex will arrive here.</p></div>}
      </section>
    </div>
  </main>
}

function disconnect({ thread, channel }: MailLink, perform: Perform) {
  perform({ action: 'disconnectMail', thread, channel })
}

function ConnectionCard({ link, perform }: { link: MailLink; perform: Perform }) {
  const { thread, channel, expires, status } = link
  const pending = status === 'pending'
  return <Card title={pending ? 'Connection invitation from Alex' : 'Connected to Alex'} icon="mail">
    <p>{pending
      ? 'Alex is asking to connect through this mailbox. If you accept, Alex can choose to send a message for you to review here.'
      : 'Alex can now choose to send a message. You can end the connection whenever you like.'}</p>
    <p className="small muted">{channelName[channel]} · {expiration(expires)}</p>
    <div className="actions">{pending ? <>
      <Action onClick={() => perform({ action: 'acceptMail', thread, channel })}>Accept mailbox connection</Action>
      <Action secondary onClick={() => perform({ action: 'declineMail', thread, channel })}>Decline mailbox connection</Action>
    </> : <Action danger onClick={() => disconnect(link, perform)}>Disconnect from Alex</Action>}</div>
  </Card>
}

function Reply({ messages, perform, busy }: { messages: Message[]; perform: Perform; busy: boolean }) {
  const [body, setBody] = useState('')
  const [submittedAt, setSubmittedAt] = useState<number>()
  const { thread, channel } = messages[0] as { thread: string; channel: Channel }
  const sent = submittedAt !== undefined && messages.length > submittedAt && messages.at(-1)?.from === 'sam@example.test'
  const value = sent ? '' : body
  return <form className="reply-form" onSubmit={event => {
    event.preventDefault()
    if (!value.trim()) return
    setSubmittedAt(messages.length)
    perform({ action: 'reply', thread, channel, body: value.trim() })
  }}>
    <p className="small muted">Alex will review your reply personally. This test mailbox stores the thread locally, including sent copies. Use synthetic details only.</p>
    <label htmlFor="reply">Reply</label><textarea id="reply" value={value} onChange={event => { setSubmittedAt(undefined); setBody(event.target.value) }} rows={4} maxLength={1024} required placeholder="Write your reply to Alex…" />
    <div className="actions"><Action submit disabled={busy || !value.trim()}>Send reply</Action></div>
  </form>
}
