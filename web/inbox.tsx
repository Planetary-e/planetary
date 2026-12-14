import { useState } from 'react'
import type { Inbox } from '../src/contracts.ts'
import type { Channel, Message } from '../src/mail.ts'
import { Icon } from './art.tsx'
import { Action, MessagePreview, channelName } from './shared.tsx'
import type { Perform } from './shared.tsx'

export function Mailbox({ view, perform, busy }: { view: Inbox; perform: Perform; busy: boolean }) {
  const [selected, setSelected] = useState<string>()
  const grouped = new Map<string, Message[]>()
  for (const message of view.messages) {
    const messages = grouped.get(message.thread) ?? []
    messages.push(message)
    grouped.set(message.thread, messages)
  }
  const threads = Array.from(grouped.values()).reverse()
  const current = threads.find(messages => messages[0].thread === selected) ?? threads[0]
  return <main className="mail-main" aria-label="Test mailbox">
    <section className="mail-heading"><p className="eyebrow">Isolated test mailbox</p><h1>Inbox</h1><p>sam@example.test</p></section>
    <div className="mail-layout">
      <aside className="mail-sidebar" aria-label="Conversations">
        <h2>Conversations</h2>
        {threads.length === 0 && <p>No conversations yet.</p>}
        {threads.map(messages => {
          const first = messages[0]
          return <button type="button" className={`thread-button${current === messages ? ' selected' : ''}`} key={first.thread} onClick={() => setSelected(first.thread)} aria-current={current === messages ? 'true' : undefined}><Icon name="mail" size={18}/><span><strong>Alex</strong><span>Venue visit · {channelName[first.channel]}</span><span>{first.body.slice(0, 68)}…</span></span></button>
        })}
      </aside>
      <section className="mail-thread">
        {current ? <><h2>Venue visit</h2>{current.map(message => <MessagePreview key={message.id} message={message} showTo={false} />)}<Reply key={current[0].thread} messages={current} perform={perform} busy={busy} /></> : <div className="empty-inbox"><Icon name="mail" size={37} /><h2>You’re all caught up</h2><p>New messages from Alex will arrive here.</p></div>}
      </section>
    </div>
  </main>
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
