import { useEffect, useRef, useState } from 'react'
import { kinds, reflect, type Memory, type MemoryCommand, type Notebook, type Thought, type Topic, type Turn } from '../src/understanding.ts'
import { Icon } from './art.tsx'
import { Action } from './shared.tsx'

type Props = { peer: string, scope: string, token: string, goal?: string }
const labels = { goal: 'Goal', preference: 'Preference', need: 'Need' }
const date = (time: number) => new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function PersonalAgent(props: Props) {
  const [open, setOpen] = useState(false)
  return <>
    <button className="agent-launch" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Icon name="lock" size={16}/> Your private agent
    </button>
    {open && <Conversation {...props} close={() => setOpen(false)} />}
  </>
}

function Conversation({ token, peer, scope, goal, close }: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [recall, setRecall] = useState(true)
  const conversation = turns.map(t => t.text).join('\n')
  const [book, setBook] = useState<Notebook>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<{ thought: Thought, id?: string }>()
  const [now, setNow] = useState(Date.now)
  const saving = useRef(false)
  const sequence = useRef(0)
  const loadedRevision = useRef<number | undefined>(undefined)
  const reading = useRef(false)
  const [message, setMessage] = useState('')

  async function update(command: MemoryCommand, revision?: number) {
    if (saving.current || (command.action === 'read' && reading.current)) return
    if (command.action === 'read') reading.current = true
    const write = command.action !== 'read'
    const request = ++sequence.current
    if (write) {
      saving.current = true
      setBusy(true)
    }
    try {
      const response = await fetch('/api/memory', {
        method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
        headers: { authorization: 'Bearer ' + token, 'Planetary-Peer': peer, 'content-type': 'application/json' },
        body: JSON.stringify({ scope, command, revision }), signal: AbortSignal.timeout(5000)
      })
      const data = await response.json()
      if (request !== sequence.current) return
      if (!response.ok || data.scope !== scope || data.peer !== peer || !Array.isArray(data.notes)) {
        setError(data.error || 'Reopen your agent to check the latest notes.')
        setBook(undefined)
        setEditing(undefined)
        return
      }
      if (loadedRevision.current !== undefined && data.revision < loadedRevision.current) return
      if (!write && loadedRevision.current !== undefined && loadedRevision.current !== data.revision) {
        setEditing(undefined)
        setMessage('Your saved notes changed. Review them before continuing.')
      }
      loadedRevision.current = data.revision
      setBook({ revision: data.revision, notes: data.notes })
      setNow(Date.now())
      if (write) {
        setError('')
        setEditing(undefined)
        setMessage({ remember: 'Remembered in this workspace.', correct: 'Correction saved. Expiry unchanged.',
          forget: 'Note removed from active memory.', pause: 'Paused for future questions.', resume: 'Note available again.' }[command.action])
      }
    } catch {
      if (request === sequence.current) {
        setError('Cannot verify your notes. Check the local connection and reopen your agent.')
        setBook(undefined)
        setEditing(undefined)
      }
    } finally {
      if (write) { saving.current = false; setBusy(false) }
      else reading.current = false
    }
  }

  useEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    void update({ action: 'read' })
    const timer = setInterval(() => {
      setNow(Date.now())
      void update({ action: 'read' })
    }, 3000)
    return () => { clearInterval(timer); sequence.current++; dialog.close() }
  }, [])

  const instant = Math.max(now, Date.now())
  const notes = book?.notes.filter(n => n.expires > instant && n.updated <= instant) ?? []
  const active = notes.filter(n => !n.paused)
  const analysis = reflect(turns, recall ? notes : [], instant)
  const selected = editing?.id ? notes.find(n => n.id === editing.id) : undefined
  function review(thought: Thought, id?: string) {
    setMessage('')
    setError('')
    setEditing({ thought, id })
  }
  function submit() {
    if (!input.trim()) return
    setTurns([...turns, { text: input.trim(), answering: turns.length ? analysis.asking : undefined }])
    setInput('')
    setMessage('')
  }
  return <dialog ref={modal} className="agent-dialog" aria-labelledby="agent-title" onCancel={e => { e.preventDefault(); close() }}>
    <header>
      <div><p className="eyebrow">Only you · {peer === 'default' ? 'This workspace' : peer}</p>
        <h2 id="agent-title">Your private agent</h2></div>
      <button className="help-close" type="button" onClick={close} aria-label="Close private agent">×</button>
    </header>
    <p className="small">Try a fictional example in English or Spanish. Local rules read only what you enter here. Closing clears this conversation. Saving a note never grants permission to act.</p>
    {error && <p className="notice notice-error" role="alert">{error}</p>}
    <fieldset className="interaction" disabled={busy}>
      {editing && (!editing.id || selected)
        ? <Review key={editing.id ?? 'new'} initial={editing.thought} note={selected}
          save={command => update(command, book?.revision)} cancel={() => setEditing(undefined)} />
        : <>
          {notes.length > 0 && <label className="attest"><input type="checkbox" checked={recall}
            onChange={event => setRecall(event.target.checked)} />Use active notes for these questions</label>}
          {conversation && <section className="agent-analysis">
            <h3>What I understood</h3>
            <details><summary>Your words</summary><p>{conversation}</p></details>
            {analysis.suggestions.map(s => {
              const known = notes.find(n => n.kind === s.kind && n.text === s.text)
              return <article key={s.text}>
                <span className="agent-topic">{labels[s.kind]} · {s.inferred ? 'Inferred from your reply' : 'Suggested'}</span><p>{s.text}</p>
                {known ? <small>{known.paused ? 'Saved and paused' : 'Already saved'}</small>
                  : <Action secondary disabled={!book} onClick={() => review(s)}>Review note</Action>}
              </article>
            })}
            {analysis.related.length > 0 && <div className="agent-recall">
              <strong>Related notes you confirmed</strong>
              {analysis.related.map(n => <p key={n.id}>{n.text}</p>)}
              <small>Matched by topic. You decide what still applies.</small>
            </div>}
            <p className="agent-question">{analysis.question}</p>
            {recall && book && active.length > 0 && <LocalComparison
              key={[peer, scope, book.revision, turns.length, ...active.map(n => n.id)].join('/')}
              peer={peer} scope={scope} token={token} notes={active} revision={book.revision}
              text={turns.at(-1)!.text.replace(/\s+/g, ' ').trim()} />}
          </section>}
          <form onSubmit={event => { event.preventDefault(); submit() }}>
            <label htmlFor="private-thought">{conversation ? 'Continue in your own words' : 'What matters to you?'}</label>
            <textarea autoFocus autoComplete="off" spellCheck={false} id="private-thought" value={input} rows={3}
              maxLength={700} onChange={event => setInput(event.target.value)}
              placeholder="I want to start a repair café. I need a quiet room. I prefer mornings."/>
            <div className="actions">
              <Action submit disabled={!input.trim() || conversation.length + input.length > 3000}>Think it through</Action>
              {goal && !input && !conversation && <Action secondary onClick={() => setInput(goal)}>Use my project goal</Action>}
              {(conversation || input) && <Action secondary onClick={() => { setInput(''); setTurns([]); setMessage('') }}>Clear conversation</Action>}
            </div>
            {conversation.length + input.length > 3000 && <p>Clear this conversation to start another.</p>}
          </form>
          <div className="agent-notes">
            <h3>What I remember{book && ' · ' + notes.length}</h3>
            <p className="small">Only saved notes can inform later questions here. Pause a note to keep it out of suggestions. Forgetting removes the saved note. Clear your conversation separately.</p>
            <p role="status">{message}</p>
            {notes.map(n => <article key={n.id}>
              <span className="agent-topic">{labels[n.kind]} · {n.source === 'corrected' ? 'Corrected by you' : 'Confirmed by you'}{n.paused && ' · Paused'}</span>
              <p>{n.text}</p>
              <small>{date(n.updated)} · Expires {date(n.expires)}</small>
              <div className="actions">
                <Action secondary onClick={() => review(n, n.id)}>Correct</Action>
                <Action secondary onClick={() => update({ action: n.paused ? 'resume' : 'pause', id: n.id }, book?.revision)}>{n.paused ? 'Resume' : 'Pause'}</Action>
                <Action danger onClick={() => update({ action: 'forget', id: n.id }, book?.revision)}>Forget</Action>
              </div>
            </article>)}
            <Action secondary disabled={!book} onClick={() => review({ text: '', kind: 'goal' })}>Write my own note</Action>
          </div>
        </>}
    </fieldset>
  </dialog>
}

function Review({ initial, note, save, cancel }: {
  initial: Thought, note?: Memory, save: (c: MemoryCommand) => void, cancel: () => void
}) {
  const [text, setText] = useState(initial.text)
  const [kind, setKind] = useState(initial.kind)
  const [hours, setHours] = useState<1 | 24 | 168>(1)
  return <form className="agent-review" onSubmit={e => {
    e.preventDefault()
    if (text.trim()) save(note
      ? { action: 'correct', id: note.id, kind, text: text.trim(), approved: true }
      : { action: 'remember', kind, text: text.trim(), hours, approved: true })
  }}>
    <h3>{note ? 'Correct a saved note' : 'Review before saving'}</h3>
    <label>What to remember<input autoFocus autoComplete="off" spellCheck={false} maxLength={240} value={text} onChange={e => setText(e.target.value)} required /></label>
    <div className="field-row">
      <label>Category<select value={kind} onChange={e => setKind(e.target.value as Topic)}>
        {kinds.map(k => <option key={k} value={k}>{labels[k]}</option>)}
      </select></label>
      {note ? <p className="small">Expires {date(note.expires)}{note.paused && ' · Remains paused'}</p>
        : <label>Keep for<select value={hours} onChange={e => setHours(Number(e.target.value) as typeof hours)}>
          <option value="1">1 hour</option><option value="24">1 day</option><option value="168">7 days</option>
        </select></label>}
    </div>
    <p className="small">Only this note and its review details are saved on this device for private questions in this workspace. Saved notes are encrypted. The software demo keeps the key on the same device. Other project data is unencrypted. Use fictional information.</p>
    <div className="actions"><Action submit disabled={!text.trim()}>{note ? 'Save correction' : 'Remember this'}</Action><Action secondary onClick={cancel}>Discard</Action></div>
  </form>
}

function LocalComparison({ token, peer, scope, text, notes, revision }: Props & {
  text: string, notes: Memory[], revision: number
}) {
  const [ids, setIds] = useState<string[]>([])
  const [matches, setMatches] = useState<string[]>()
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  function clear() {
    pending.current?.abort()
    pending.current = null
    setRunning(false)
    setIds([])
    setError('')
    setMatches(undefined)
  }
  async function compare() {
    if (pending.current || !ids.length) return
    const controller = new AbortController()
    pending.current = controller
    setRunning(true)
    setMatches(undefined)
    setError('')
    try {
      const response = await fetch('/api/memory', {
        method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
        headers: { authorization: 'Bearer ' + token, 'Planetary-Peer': peer, 'content-type': 'application/json' },
        body: JSON.stringify({ scope, revision, command: { action: 'compare', text, ids, approved: true } }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)])
      })
      const data = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok || data.peer !== peer || data.scope !== scope || data.revision !== revision ||
        !Array.isArray(data.matches) || !data.matches.every((id: string) => ids.includes(id))) {
        throw Error()
      }
      setMatches(data.matches)
    } catch {
      if (!controller.signal.aborted) setError('Comparison unavailable. Check your notes and on-device model. You can keep using local rules.')
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setRunning(false)
        setIds([])
      }
    }
  }
  return <details onToggle={e => { if (!e.currentTarget.open) clear() }}>
    <summary>Compare meaning on this Mac</summary>
    <p className="small">Choose up to three notes. For this comparison only, the local app gives Apple’s on-device model each selected note with this last message. No conversation is saved.</p>
    <blockquote>{text}</blockquote>
    {notes.map(n => <label key={n.id} className="attest">
      <input type="checkbox" checked={ids.includes(n.id)} disabled={running || (ids.length >= 3 && !ids.includes(n.id))}
        onChange={e => {
          setMatches(undefined)
          setError('')
          setIds(e.target.checked ? [...ids, n.id] : ids.filter(id => id !== n.id))
        }} />{n.text}
    </label>)}
    <div className="actions">
      {running ? <Action secondary onClick={clear}>Cancel comparison</Action>
        : <Action secondary disabled={!ids.length} onClick={compare}>Compare once on this Mac</Action>}
    </div>
    <div role="status">
      {running && 'Comparing selected notes…'}
      {error}
      {matches && (matches.length ? <>
        <strong>Possible connections</strong>
        {notes.filter(n => matches.includes(n.id)).map(n => <p key={n.id}>{n.text}</p>)}
        <small>Do these still apply? The model can be wrong. Nothing has been changed.</small>
      </> : 'No clear connection found. You decide what applies.')}
    </div>
  </details>
}
