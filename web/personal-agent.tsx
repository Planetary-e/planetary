import { RecallOrder } from './recall-order.tsx'
import { Capabilities } from './capabilities.tsx'
import { Delegation } from './delegation.tsx'
import { analysisMs, briefBytes, briefSize, quick } from '../src/effort.ts'
import { EffortControls, LoopResult } from './effort.tsx'
import type { Progress } from '../src/deliberation.ts'
import { useEffect, useRef, useState } from 'react'
import { capabilityCue, kinds, reflect, type Memory, type MemoryCommand, type Notebook, type Thought, type Topic, type Turn } from '../src/understanding.ts'
import { correctionDraft, planReview, promptFor, resolveAnswer, type Resolution, type ReviewPlan } from '../src/personal-clarification.ts'
import type { Advice } from '../src/reason.ts'
import { Icon } from './art.tsx'
import { Action } from './shared.tsx'

type Props = { preparation?: boolean, copyGoal?: (text:string)=>boolean, offer?:React.RefObject<HTMLTextAreaElement|null>, objective?:React.RefObject<HTMLTextAreaElement|null>, peer: string, scope: string, token: string, goal?: string, onEdit?: () => void }
const labels = { goal: 'Goal', preference: 'Preference', need: 'Need', knowledge: 'Knowledge' }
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

function Conversation({ preparation, copyGoal, token, peer, scope, goal, objective, offer, close, onEdit }: Props & { close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const [input, setInput] = useState('')
  const [suggested,setSuggested]=useState('')
  const [skills,setSkills]=useState(false)
  const [delegating,setDelegating]=useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [recall, setRecall] = useState(!preparation)
  const conversation = turns.map(t => t.text).join('\n')
  const inputSize = briefSize(input.trim().replace(/\s+/gu,' '))
  const conversationFull = conversation.length + input.length > 30_000
  const [book, setBook] = useState<Notebook>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<{ thought: Thought, id?: string, reply?: string }>()
  const [context, setContext] = useState<{ key: string, withheld: Set<string>, confirmed: Set<string> }>()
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
        setContext(undefined)
        setEditing(undefined)
        return
      }
      if (loadedRevision.current !== undefined && data.revision < loadedRevision.current) return
      if (!write && loadedRevision.current !== undefined && loadedRevision.current !== data.revision) {
        setEditing(undefined)
        setContext(undefined)
        setMessage('Your saved notes changed. Review them before continuing.')
      }
      loadedRevision.current = data.revision
      setBook({ revision: data.revision, notes: data.notes })
      setNow(Date.now())
      if (write) {
        onEdit?.()
        setContext(undefined)
        setError('')
        setEditing(undefined)
        setMessage({ remember: 'Remembered in this workspace.', correct: 'Correction saved. Expiry unchanged.',
          forget: 'Note removed from active memory.', pause: 'Paused for future questions.', resume: 'Note available again.' }[command.action])
      }
    } catch {
      if (request === sequence.current) {
        setError('Cannot verify your notes. Check the local connection and reopen your agent.')
        setBook(undefined)
        setContext(undefined)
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
  const key = [peer, scope, book?.revision, turns.length, ...active.map(n => n.id)].join('/')
  const checked = context?.key === key ? context : undefined
  // A new selection or discarded correction must not silently restore a
  // note the owner has excluded from the current question.
  function applyContext(plan: ReviewPlan, answer?: Resolution) {
    setContext(previous => {
      const current = previous?.key === key ? previous : undefined
      const withheld = new Set(current?.withheld)
      const confirmed = new Set(current?.confirmed)
      for (const id of plan.withheld) {
        withheld.add(id)
        confirmed.delete(id)
      }
      if (answer === 'yes' && plan.question) {
        confirmed.add(plan.question.id)
        withheld.delete(plan.question.id)
      }
      return { key, withheld, confirmed }
    })
  }
  const usable = active.filter(n => !checked?.withheld.has(n.id))
  const cue=capabilityCue(turns.at(-1)?.text??'')
  const analysis = reflect(turns, recall ? usable : [], instant, checked?.confirmed)
  const selected = editing?.id ? notes.find(n => n.id === editing.id) : undefined
  function review(thought: Thought, id?: string, reply?: string) {
    setMessage('')
    setError('')
    setEditing({ thought, id, reply })
  }
  function submit() {
    if (!input.trim() || inputSize>briefBytes || conversationFull) return
    setContext(undefined)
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
    <p className="small">Try a fictional example in English or Spanish. Only selected inputs go to local Gemma. Closing clears this conversation. Saving a note never grants permission to act.</p>
    {error && <p className="notice notice-error" role="alert">{error}</p>}
    <fieldset className="interaction" disabled={busy}>
      {!editing && <div className="actions">
        {!delegating&&<Action secondary onClick={()=>{setSuggested('');setSkills(v=>!v)}}>{skills?'Back to notes and reflection':'My capabilities'}</Action>}
        {!skills&&<Action secondary disabled={!book} onClick={()=>setDelegating(v=>!v)}>{delegating?'Back to notes and reflection':'Delegate a task'}</Action>}
      </div>}
      {skills ? <Capabilities preparation={preparation} suggestion={suggested} token={token} peer={peer} scope={scope} latest={(input||turns.at(-1)?.text||'').trim().replace(/\s+/gu,' ')} offer={offer} close={close}/> :
      delegating ? book && <Delegation key={key} token={token} scope={scope} peer={peer} revision={book.revision}
        notes={recall?usable:[]} initial={input||goal||''} objective={objective} close={close}/> :
      editing && (!editing.id || selected)
        ? <Review key={editing.id ?? 'new'} initial={editing.thought} note={selected} reply={editing.reply}
          save={command => update(command, book?.revision)} cancel={() => setEditing(undefined)} />
        : <>
          {notes.length > 0 && <label className="attest"><input type="checkbox" checked={recall}
            onChange={event => { setContext(undefined); setRecall(event.target.checked) }} />Use active notes for these questions</label>}
          {conversation && <section className="agent-analysis">
            <h3>What I understood</h3>
            <details><summary>Your words</summary><p>{conversation}</p></details>
            {cue&&<article><p>Would you like to keep this experience as a possible capability?</p>
              <Action secondary onClick={()=>{setSuggested(cue);setSkills(true)}}>Review this experience</Action>
            </article>}
            {analysis.suggestions.map(s => {
              const known = notes.find(n => n.kind === s.kind && n.text === s.text)
              return <article key={s.text}>
                <span className="agent-topic">{labels[s.kind]} · {s.inferred ? 'Inferred from your reply' : 'Suggested'}</span><p>{s.text}</p>
                {known ? <small>{known.paused ? 'Saved and paused' : 'Already saved'}</small>
                  : <Action secondary disabled={!book} onClick={() => review(s)}>Review note</Action>}
              </article>
            })}
            {recall && usable.length > 0 && <RecallOrder
              key={JSON.stringify([peer,scope,book?.revision,usable.map(n => n.id)])}
              turns={turns} related={analysis.related} confirmed={!!checked?.confirmed.size}
              until={Math.min(...usable.map(n => n.expires))} now={instant}/>}
            <p className="agent-question">{analysis.question}</p>
            {book && <LocalComparison
              key={key + '/' + recall} review={review}
              onContext={applyContext} withheld={checked?.withheld} reset={() => setContext(undefined)}
              peer={peer} scope={scope} token={token} notes={recall ? active : []} revision={book.revision}
              text={turns.at(-1)!.text.replace(/\s+/g, ' ').trim()} />}
          </section>}
          <form onSubmit={event => { event.preventDefault(); submit() }}>
            <label htmlFor="private-thought">{conversation ? 'Continue in your own words' : 'What matters to you?'}</label>
            <textarea autoFocus autoComplete="off" spellCheck={false} id="private-thought" value={input} rows={3}
              onChange={event => setInput(event.target.value)}
              placeholder="I want to start a repair café. I need a quiet room. I prefer mornings."/>
            <div className="actions">
              <Action secondary disabled={!book || !input.trim() || input.trim().length > 240}
                onClick={() => review({ kind: 'knowledge', text: input.trim() })}>Review as knowledge</Action>
              <Action submit disabled={!input.trim() || conversationFull || inputSize>briefBytes}>Think it through</Action>
              {copyGoal && input.trim() && <Action secondary disabled={input.trim().length>96} onClick={()=>{
                if(!copyGoal(input.trim()))return setError('Review the existing goal first. Nothing was copied.')
                close()
              }}>Copy only this message to my goal</Action>}
              {objective&&input.trim()&&<Action secondary disabled={inputSize>460} onClick={()=>{
                const field=objective.current
                if(!field||field.value||inputSize>field.maxLength||input.trim().length>field.maxLength){
                  setError('Use an empty objective field and a shorter message. Nothing was copied.')
                  return
                }
                field.value=input.trim()
                close()
                field.focus()
              }}>Copy this message to my private objective</Action>}
              {goal && !input && !conversation && <Action secondary onClick={() => setInput(goal)}>Use my project goal</Action>}
              {(conversation || input) && <Action secondary onClick={() => { setInput(''); setTurns([]); setContext(undefined); setMessage('') }}>Clear conversation</Action>}
            </div>
            <p className="small">{inputSize.toLocaleString('en-US')} / 10,000 bytes for the latest message. Only this message and your selected notes go to Gemma.</p>
            {inputSize>briefBytes && <p role="alert">Shorten the message. Nothing has been submitted.</p>}
            {conversationFull && <p>Clear this conversation to start another.</p>}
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

function Review({ initial, note, reply, save, cancel }: {
  initial: Thought, note?: Memory, reply?: string, save: (c: MemoryCommand) => void, cancel: () => void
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
    {reply && note && <div className="agent-recall">
      <strong>Current note</strong><p>{note.text}</p>
      <strong>Your private clarification</strong><p>{reply}</p>
      <small>Check the proposed wording or write the complete replacement below. Only the wording you confirm will be saved.</small>
    </div>}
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

function LocalComparison({ token, peer, scope, text, notes, revision, review, onContext, withheld, reset }: Props & {
  review: (thought: Thought, id: string, reply: string) => void
  onContext: (plan: ReviewPlan, answer?: Resolution) => void
  withheld?: ReadonlySet<string>
  reset: () => void
  text: string, notes: Memory[], revision: number
}) {
  const [ids, setIds] = useState<string[]>([])
  const [clarify, setClarify] = useState(false)
  const [reasoning,setReasoning] = useState(quick)
  const [loopResult,setLoopResult] = useState<{progress:Progress,question?:string}>()
  const [advice, setAdvice] = useState<Advice & {promptTokens?:number}>()
  const [plan, setPlan] = useState<ReviewPlan>()
  const [reply, setReply] = useState('')
  const [answer, setAnswer] = useState<Resolution>()
  const interpretation = resolveAnswer(reply)
  const target = notes.find(n => n.id === plan?.question?.id)
  const prompt = target && plan?.question && promptFor(text, target, plan.question.reason)
  const suggested = notes.filter(n => plan?.suggested.includes(n.id) && !withheld?.has(n.id))
  function show(next?: ReviewPlan) {
    setAdvice(undefined)
    setLoopResult(undefined)
    setPlan(next)
    setAnswer(undefined)
    setReply('')
    if (next?.question) onContext(next)
  }
  function respond(value: Resolution) {
    if (!plan || !target || target.expires <= Date.now() || target.updated > Date.now()) return clear()
    setAnswer(value)
    onContext(plan, value)
  }
  const [error, setError] = useState('')
  const [running, setRunning] = useState<'compare' | 'privatePlan'>()
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  function clear() {
    pending.current?.abort()
    pending.current = null
    setRunning(undefined)
    setIds([])
    setError('')
    show()
  }
  async function infer(action:'compare' | 'privatePlan') {
    if (pending.current || (action === 'compare' && !ids.length)) return
    const controller = new AbortController()
    pending.current = controller
    const config = action==='privatePlan' && (reasoning.loop || reasoning.effort!=='off') ? reasoning : undefined
    setRunning(action)
    show()
    setError('')
    try {
      const response = await fetch('/api/memory', {
        method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
        headers: { authorization: 'Bearer ' + token, 'Planetary-Peer': peer, 'content-type': 'application/json' },
        body: JSON.stringify({ scope, revision, command: { action, text, ids, approved: true, reasoning:config } }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(analysisMs(config,text)+5000)])
      })
      const data = await response.json()
      if (controller.signal.aborted) return
      if (!response.ok || data.peer !== peer || data.scope !== scope || data.revision !== revision) throw Error()
      const selected = notes.filter(n => ids.includes(n.id))
      const now = Date.now()
      if (selected.length !== ids.length || selected.some(n=>n.updated > now || n.expires <= now)) throw Error()
      if (action === 'privatePlan') {
        if (data.progress) {
          setLoopResult({progress:data.progress,question:data.question})
          if (!data.advice) return
        }
        if (![data.advice?.proposal,data.advice?.evidence,data.advice?.question].every(x=>typeof x==='string' && x.trim())) throw Error()
        setAdvice({...data.advice,promptTokens:data.promptTokens})
        return
      }
      if (!Array.isArray(data.matches) || !data.matches.every((id: string) => ids.includes(id))) throw Error()
      show(clarify ? planReview(text, selected, data.matches, Date.now())
        : { suggested: data.matches, withheld: [] })
    } catch {
      if (!controller.signal.aborted) setError(action==='privatePlan' ? 'No plan available. Check local Gemma or continue with the questions above.' : 'No reliable comparison. Check your notes and local Gemma installation. To decide here without the model, select one note and choose Clarify in this tab.')
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setRunning(undefined)
        setIds([])
      }
    }
  }
  return <details onToggle={e => {
    // Collapsing a completed check must not reinstate a note the owner excluded.
    if (!e.currentTarget.open && !plan) clear()
  }}>
    <summary>{notes.length ? 'Compare meaning on this Mac' : 'Plan privately with Gemma'}</summary>
    <p className="small">Gemma 4 E4B running offline on this computer can use the message below{notes.length ? ' and up to three notes you select' : ''} for one plan. Nothing is sent to a peer or saved.</p>
    {!!notes.length && <p className="small">Compare checks the message separately against each selected note. To clarify without Gemma, choose one note and select Clarify in this tab.</p>}
    <blockquote>{text}</blockquote>
    {notes.map(n => <label key={n.id} className="attest">
      <input type="checkbox" checked={ids.includes(n.id)} disabled={!!running || (ids.length >= 3 && !ids.includes(n.id))}
        onChange={e => {
          show()
          setError('')
          setIds(e.target.checked ? [...ids, n.id] : ids.filter(id => id !== n.id))
        }} />{n.text}
    </label>)}
    {!!notes.length && <label className="attest">
      <input type="checkbox" checked={clarify} disabled={!!running} onChange={event => {
        setClarify(event.target.checked)
        show()
      }} />Ask me about uncertain context
    </label>}
    <EffortControls value={reasoning} busy={!!running} text={text} action="Draft a private plan"
      change={value=>{setReasoning(value); setAdvice(undefined); setLoopResult(undefined)}}/>
    <div className="actions">
      {running ? <Action secondary onClick={clear}>{running==='compare' ? 'Cancel comparison' : 'Cancel planning'}</Action>
        : <>
          <Action secondary disabled={ids.some(id=>withheld?.has(id))} onClick={()=>infer('privatePlan')}>Draft a private plan</Action>
          {!!notes.length && text.length>700 && <p>Note comparison needs a message of 700 characters or fewer. Planning uses the full preview.</p>}
          {!!notes.length && <Action secondary disabled={text.length>700 || !ids.length} onClick={()=>infer('compare')}>Compare once on this Mac</Action>}
        </>}
      {!running && ids.length === 1 && <Action secondary onClick={() => {
        show({ suggested: [], withheld: ids, question: { id: ids[0], reason: 'context' } })
        setIds([])
      }}>Clarify in this tab</Action>}
    </div>
    <div role="status">
      {running && (running==='compare' ? 'Comparing selected notes…' : 'Drafting on this Mac…')}
      {loopResult && <><LoopResult {...loopResult}/>
        {!advice && <Action secondary onClick={clear}>Discard review</Action>}</>}
      {advice && <article>
        <strong>Private Gemma suggestion</strong><p>{advice.proposal}</p>
        {advice.promptTokens && <small>{advice.promptTokens.toLocaleString('en-US')} prompt tokens used</small>}
        <small>Check the evidence</small><p>{advice.evidence}</p>
        <small>What might still be missing</small><p>{advice.question}</p>
        <Action secondary onClick={clear}>Discard plan</Action>
      </article>}
      {error}
      {plan && (suggested.length ? <>
        <strong>Possible connections</strong>
        {suggested.map(n => <p key={n.id}>{n.text}</p>)}
        <small>Do these still apply? The model can be wrong. Nothing has been changed.</small>
      </> : 'No clear connection found. You decide what applies.')}
    </div>
    {plan && prompt && target && <form className="agent-recall" onSubmit={e => {
      e.preventDefault()
      if (reply.trim()) respond(interpretation)
    }}>
      <p>{prompt.why}</p>
      <blockquote>{target.text}</blockquote>
      <label>{prompt.question}
        <input autoComplete="off" spellCheck={false} maxLength={700} value={reply}
          placeholder="Yes, for this request only / No, esta vez no" onChange={e => {
            setReply(e.target.value)
            setAnswer(undefined)
            onContext(plan)
          }} />
      </label>
      <small>Your answer guides this message only and stays in this tab. Skipping leaves this note out.</small>
      {reply.trim() && !answer && <p role="status">{interpretation === 'yes'
        ? 'I think this note applies. Shall I include it this time?'
        : interpretation === 'no' ? 'I think this note does not apply. Shall I leave it out this time?'
        : 'I cannot tell whether this note applies. I will leave it out unless you choose otherwise.'}</p>}
      <div className="actions">
        {!answer && <Action submit disabled={!reply.trim()}>Use this interpretation</Action>}
        <Action secondary onClick={() => { setReply(''); respond('unsure') }}>Skip</Action>
      </div>
      {answer && <p role="status">{answer === 'yes' ? 'Included for this message only.'
        : answer === 'no' ? 'Left out for this message only.'
        : 'No decision. I will leave this note out.'} Your saved note is unchanged.</p>}
      {reply.trim() && <div className="actions">
        {answer !== 'yes' && <Action secondary onClick={() => respond('yes')}>Include this time</Action>}
        {answer !== 'no' && <Action secondary onClick={() => respond('no')}>Leave out this time</Action>}
        {answer && <Action secondary onClick={() => {
          if (target.expires <= Date.now() || target.updated > Date.now()) return clear()
          review(correctionDraft(target, reply), target.id, reply.trim())
        }}>Review a correction</Action>}
      </div>}
      {plan && plan.withheld.length > 1 && <p className="small">Other uncertain notes stay out of this comparison.</p>}
    </form>}
    {(plan || withheld) && <div className="actions"><Action secondary onClick={() => {
      clear()
      reset()
    }}>Return to topic rules</Action></div>}
  </details>
}
