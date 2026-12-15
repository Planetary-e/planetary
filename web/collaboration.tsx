import { useEffect, useRef, useState } from 'react'
import { reviewOrder, savedOrder } from '../src/review-order.ts'
import { labels, overlap } from '../src/choices.ts'
import type { Work, Side } from '../src/collaboration.ts'
import type { ChannelView } from '../src/contracts.ts'
import type { Lesson } from '../src/experience.ts'
import { solve, type Interpretation } from '../src/arithmetic.ts'
import type { Verification } from '../src/verification.ts'
import type { displayReview } from '../src/challenge.ts'
import type { Revision } from '../src/reconciliation.ts'
import type { Advice, Task } from '../src/reason.ts'
import type { Notebook } from '../src/understanding.ts'
import type { Message } from '../src/mail.ts'
import { planReview, promptFor } from '../src/personal-clarification.ts'
import { Action, Card, Disclosure, Intro, expiration, type Perform } from './shared.tsx'

type Props = { draft?: React.RefObject<HTMLTextAreaElement | null>, notebookEdit: number, role: Side, w?: Work, channel: ChannelView, perform: Perform, token: string,
  scope: string, peer: string, revision: number, humanReplies?: Message[] }
const toggle = (form: FormData, key: string) => form.get(key) === 'on'
const field = (form: FormData, key: string) => String(form.get(key) || '').trim()
const model = <label className="attest"><input name="model" type="checkbox"/>Allow the recipient’s offline Qwen model to use this text for this task until closure or expiry.</label>
const agreement = <label className="attest"><input type="checkbox" name="history"/>Allow each of us to keep a private coordination lesson for 24 hours. Future use needs mutual consent again.</label>
function editor(title: string, label: string, button: string, submit: (f: FormData) => void, extra?: React.ReactNode, max = 400, draft?: Props['draft']) {
  return <Card title={title}><form onSubmit={e => { e.preventDefault(); submit(new FormData(e.currentTarget)) }}>
    <label>{label}<textarea ref={draft} name="text" rows={3} maxLength={max} required/></label>{extra}
    <div className="actions"><Action submit>{button}</Action></div>
  </form></Card>
}

function Human({ w, perform, humanReplies }: Props & { w: Work }) {
  const h = w.human!
  const [replies, setReplies] = useState<Message[]>([])
  useEffect(() => { if (humanReplies) setReplies(humanReplies) }, [humanReplies])
  const active = !w.closed && h.link.expires > Date.now() && h.link.status === 'connected'
  return <Card title="Private test email">
    <p>Sam · {h.link.status} · {expiration(h.link.expires)}</p>
    <Disclosure title={h.sent ? 'Sent to Sam' : 'Exact message for Sam'}><p>{h.body}</p></Disclosure>
    {active && replies.map(reply => <blockquote key={reply.id}>{reply.body}</blockquote>)}
    <p>Replies are for you alone. They never enter your agent’s context.</p>
    <div className="actions">
      {h.uncertain && <Action onClick={() => perform({ action: 'receiptHuman' })}>Check delivery receipt</Action>}
      {active && !h.uncertain && !h.sent && <Action onClick={() => perform({ action: 'sendHuman' })}>Send reviewed email</Action>}
      {!w.closed && <Action secondary onClick={() => perform({ action: 'checkHuman' })}>{h.sent ? 'Check for replies' : 'Check consent'}</Action>}
      <Action danger onClick={() => perform({ action: 'closeHuman' })}>{h.closing ? 'Retry withdrawal' : 'Close email thread'}</Action>
    </div>
  </Card>
}

function Next(props: Props) {
  const { w, channel: c, perform, role } = props
  const a = role === 'a'
  if (!w) return a ? editor('Start with your own words', 'Private objective', 'Save objective',
    f => perform({ action: 'objective', objective: field(f, 'text'), criteria: field(f, 'criteria') }),
    <><label>What would count as success?<input name="criteria" maxLength={180} required/></label>
      <p className="small muted">This stays on your node. You’ll write a separate request if you need help.</p></>, 460)
    : editor('Offer your knowledge', 'What could you contribute?', 'Publish availability',
      f => perform({ action: 'offerWork', text: field(f, 'text'), model: toggle(f, 'model') }),
      <>{model}<p>Only a general availability signal goes to the local relay. Your exact description goes to the verified peer after you allow a channel.</p></>)
  if (w.human) return <Human {...props} w={w}/>
  if (w.closed) return <Card title={w.closed === 'expired' ? 'Permission expired' : 'Collaboration closed'}>
    <p>Future use has stopped here. Recipients may retain earlier copies.</p>
    <Action disabled={c.closing} onClick={() => perform({ action: 'clearWork' })}>Clear workspace</Action>
  </Card>
  if (a && ['idle','stopped'].includes(c.stage)) return <>
    <Card title="Choose how to proceed">
      <p>Work privately with your agent or look for a contributor. Resonance sees one general collaboration signal and its deadline. Matching is limited to this enrolled pair.</p>
      <div className="actions"><Action onClick={() => perform({ action: 'findWork' })}>Find a collaborator</Action></div>
    </Card>
    {editor('Ask a person directly', 'Your email to Sam', 'Invite Sam to connect',
      f => perform({ action: 'inviteHuman', body: field(f, 'text') }),
      <p>Sam needs no agent or Planetary account. The invitation contains only the thread and deadline. Review the message again after acceptance.</p>, 700)}
  </>
  if (c.stage === 'matched') return <Card title="A contributor is available">
    <p>Request a private channel to verify the peer and inspect their offer. No task details will be shared.</p>
    <Action onClick={() => perform({ action: 'requestChannel' })}>Request private channel</Action>
  </Card>
  if (c.stage === 'review') return <Card title="Review a channel request">
    <p>After mutual key verification, share only this offer with Alex.</p><blockquote>{w.offer?.text}</blockquote>
    <div className="actions"><Action onClick={() => perform({ action: 'acceptChannel' })}>Allow private channel</Action>
      <Action secondary onClick={() => perform({ action: 'declineChannel' })}>Pass silently</Action></div>
  </Card>
  if (c.stage !== 'active') return <Card title="Waiting for a match or review"><p>Sync runs automatically. Your private notes stay here.</p></Card>
  if (a && !w.offer) return <Card title="Check the contributor">
    {c.awaitingOffer ? <p>Waiting for the signed offer.</p> :
      <Action onClick={() => perform({ action: 'inspectWork' })}>Verify and read offer</Action>}
  </Card>
  if (w.decision === 'declined' || w.declined) return <Card title="Contribution declined"><p>No further task details will be sent.</p></Card>
  if (!w.decision) {
    if (a ? !!w.invitation : !w.invitation) return <Card title="Waiting for a connection decision"><p>Both people must agree before the task can leave Alex’s workspace.</p></Card>
    return <Card title={a ? 'Invite Lee to collaborate' : 'Alex wants to collaborate'}>
      <form onSubmit={e => {
        e.preventDefault()
        const history = toggle(new FormData(e.currentTarget), 'history')
        perform(a ? { action: 'inviteWork', history } : { action: 'decideWork', accept: true, history })
      }}>
        <p>Only the offer reference and your decision travel now. A request still needs separate approval.</p>
        {(a || w.requestedHistory) && agreement}
        <div className="actions"><Action submit>{a ? 'Invite Lee' : 'Accept connection'}</Action>
          {!a && <Action secondary onClick={() => perform({ action: 'decideWork', accept: false, history: false })}>Decline connection</Action>}</div>
      </form>
    </Card>
  }
  if (!w.request) return a ? editor('Release a specific request', 'Exact question for Lee', 'Queue request',
    f => perform({ action: 'askWork', text: field(f, 'text'), model: toggle(f, 'model') }),
    <><p>To test an idea, describe the approach Lee should challenge. Omit private details. Lee can check only the text you approve.</p>{model}</>)
    : <Card title="Connected"><p>Waiting for Alex to release a request.</p></Card>
  if (!w.response) return a ? <Card title="Waiting for a contribution"><p>{c.queued ? 'Queued on your device.' : 'Awaiting Lee’s decision. A relay receipt does not prove delivery.'}</p></Card>
    : editor('Contribute what you know', 'Exact answer for Alex', 'Queue contribution',
      f => perform({ action: 'replyWork', text: field(f, 'text'), source: field(f, 'source'), model: toggle(f, 'model') }),
      <><p>For an independent comparison, send only eligible labels such as A,C or X for none. Check that the evidence is safe to share.</p><label>Supporting evidence or limitation<input name="source" maxLength={140} required/></label>{model}
        <Action secondary onClick={() => perform({ action: 'declineWork' })}>Decline request</Action></>, 400, props.draft)
  const follow = w.clarification
  if (follow && follow.answer === undefined) {
    if (a) return <Card title="Waiting for clarification">
      <p>{c.queued ? 'Queued on your device.' : 'Lee can answer or decline.'} The original deadline still applies. You can close the collaboration at any time.</p>
    </Card>
    return editor('Clarify your contribution', 'Exact clarification for Alex', 'Queue clarification',
      f => perform({ action:'answerWork', text:field(f,'text'), source:field(f,'source'), model:toggle(f,'model') }),
      <><label>Source or limitation<input name="source" maxLength={80} required/></label>{model}
        <p>Declining leaves your first answer in place. Revoke the contribution to end access.</p>
        <Action secondary onClick={() => perform({ action:'declineClarification' })}>Decline clarification</Action></>,240,props.draft)
  }
  if (!a && follow) return <Card title={follow.answer ? 'Clarification approved' : 'Clarification declined'}>
    <p>{c.queued ? 'Queued on your device.' : 'Deposited for Alex.'} You can still withdraw future access.</p>
  </Card>
  if (!a) return <Card title="Contribution approved"><p>{c.queued ? 'Waiting for relay delivery.' : 'Deposited for Alex.'} You can still withdraw future access.</p></Card>
  if (w.outcome) return <Card title={w.outcome === 'accepted' ? 'Outcome accepted' : 'More work needed'}><p>{w.review}</p></Card>
  return <>
    {!follow && editor('Need one more fact?', 'Exact follow-up for Lee', 'Queue follow-up',
      f => perform({ action:'clarifyWork', text:field(f,'text'), model:toggle(f,'model') }),
      <><p>Ask one optional question before deciding. Share only the missing detail. Lee can decline. This does not extend the deadline.</p>{model}</>,240,props.draft)}
    {editor('Evaluate the result', 'Your private assessment against the success criterion', 'Record decision',
    f => perform({ action: 'reviewWork', accept: field(f, 'verdict') === 'accept', reason: field(f, 'text') }),
    <label>Verdict<select name="verdict" defaultValue="" required><option value="" disabled>Choose an outcome</option>
      <option value="accept">Meets the criterion</option><option value="reject">Needs revision</option></select></label>, 180)}
  </>
}

function CalculationReview({ reading }: { reading: Interpretation }) {
  const [relation,setRelation] = useState(reading.relation)
  const [given,setGiven] = useState(reading.given)
  const value = solve({...reading,relation,given})
  return <div className="finding">
    <h3>Check the model’s assumptions</h3>
    <p>Verify the order, units and sources. Changes stay in this view and do not record a decision.</p>
    <label>What does your {reading.local} represent?
      <select value={relation} onChange={e=>setRelation(e.target.value as Interpretation['relation'])}>
        <option value="unknown">Unsure</option><option value="sum">Sum</option>
        <option value="difference">Difference · second minus first</option><option value="product">Product</option>
      </select>
    </label>
    <label>Which value is Lee’s {reading.supplied}?
      <select value={given} onChange={e=>setGiven(e.target.value as Interpretation['given'])}>
        <option value="unknown">Unsure</option><option value="first">First</option><option value="second">Second</option>
      </select>
    </label>
    {value ? <><p>First · {value.first} · Second · {value.second}</p>
      <p>{relation === 'difference' ? value.second+' − '+value.first :
        value.first+(relation === 'sum' ? ' + ' : ' × ')+value.second} = {reading.local}</p></> :
      <p>No positive whole-number result for this interpretation.</p>}
    {(relation !== reading.relation || given !== reading.given) &&
      <Action secondary onClick={()=>{setRelation(reading.relation); setGiven(reading.given)}}>Restore model assumptions</Action>}
  </div>
}

function ConstraintFinding({value,records}:{value:Verification,records:(string|undefined)[]}) {
  const {scope,record,alternative}=value
  const stop=scope==='objective' || scope==='unknown' || (scope==='approach' && !alternative)
  return <section className="finding" role="status">
    <h3>Independent constraint check</h3>
    <strong>{{
      objective:'The objective itself appears blocked',
      approach:'The proposed method appears blocked',
      unknown:'An essential condition is unresolved',
      clear:'No blocking constraint identified'
    }[scope]}</strong>
    {record>0 && <><p className="small">Evidence cited by Qwen</p><blockquote>{records[record-1]}</blockquote></>}
    {alternative>0 && <><p className="small">Evidence for a different method</p>
      {alternative===record ? <p>Qwen cites the same record above.</p> : <blockquote>{records[alternative-1]}</blockquote>}</>}
    {stop ? <p>No joint plan was generated. {scope==='objective' ?
      'Changing the method cannot resolve a restriction on the goal. Review the original terms.' :
      'Review what is missing before deciding. Never infer consent from silence.'}</p> :
      <p>Check all restrictions yourself. The model can miss a veto or cite the wrong record.</p>}
    {stop && <p>If Qwen misread a fact, you can add an observation in <strong>Your private agent</strong>. Select it alongside the original restrictions and run the check again. A new observation cannot grant someone else’s permission.</p>}
    <p className="small">Private assessment only. No permission or decision has changed.</p>
  </section>
}

function Reasoning({ role, token, scope, revision, peer, w, channel, draft }: Props) {
  const [options, setOptions] = useState(false)
  const [book, setBook] = useState<Notebook>()
  const [versions, setVersions] = useState<Lesson[]>([])
  const [ids, setIds] = useState<string[]>([])
  const [lessons, setLessons] = useState<string[]>([])
  const [showPlan,setShowPlan] = useState(false)
  type Suggestion = Advice | ReturnType<typeof displayReview> | (Revision & { draft:string })
  const [suggestion,setSuggestion] = useState<Suggestion>()
  const [verification,setVerification] = useState<Verification>()
  function setAdvice(value?:Suggestion,checked?:Verification) {
    setSuggestion(value)
    setVerification(checked)
  }
  const advice = suggestion && 'proposal' in suggestion ? suggestion : undefined
  const review = suggestion && 'challenge' in suggestion ? suggestion : undefined
  const [override, setOverride] = useState<string>()
  const [pairLesson, setPairLesson] = useState(false)
  const [lesson, setLesson] = useState('')
  const preset = w?.mutual && savedOrder(versions.find(v => v.type === 'relationship' &&
    lessons.includes(v.id) && v.expires > Date.now())?.text)
  const order = override ?? (preset || 'simple')
  const [calculation, setCalculation] = useState<Interpretation>()
  const [question, setQuestion] = useState<string>()
  const [independent, setIndependent] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const a = role === 'a'
  const task: Task = !a ? 'contribute' : w?.response ? 'combine' : w?.offer && !w.invitation ? 'assess' : 'plan'
  const follow = w?.clarification
  const canAnswer = follow ? follow.answer === undefined && follow.question.model : w?.request?.model && !w?.response
  const canCombine = w?.response?.model && (!follow || follow.answer === null || follow.answer?.model)
  const permitted = w && w.expires > Date.now() && !w.closed && !w.outcome && !w.declined && w.decision !== 'declined' &&
    (task === 'plan' || (!channel.paused && (task === 'assess' ? w.offer?.model :
      task === 'contribute' ? canAnswer : canCombine)))
  const objective = a && w ? w.objective + ' Success criterion: ' + w.criteria : permitted ? (follow?.question ?? w?.request)?.text : undefined
  async function local(command: Record<string, unknown>, version: number | undefined = revision) {
    const signal = AbortSignal.timeout(28000)
    const result = await fetch('/api/memory', { method: 'POST', credentials: 'omit', redirect: 'error',
      headers: { authorization: 'Bearer ' + token, 'Planetary-Peer': peer, 'content-type': 'application/json' },
      body: JSON.stringify({ scope, command, revision: command.action === 'read' ? undefined : version }),
      signal: controller.current ? AbortSignal.any([signal, controller.current.signal]) : signal })
    const value = await result.json()
    controller.current?.signal.throwIfAborted()
    signal.throwIfAborted()
    if (!result.ok || value.scope !== scope || value.peer !== peer) throw Error(value.error || 'Check this workspace again.')
    return value
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return
    setShowPlan(false)
    setCalculation(undefined); setQuestion(undefined); setIndependent(false); setBusy(true); setStatus(''); setAdvice(undefined)
    controller.current = new AbortController()
    try { await fn() } catch (error) { setStatus(error instanceof Error ? error.message : 'Local analysis unavailable.') }
    finally { setBusy(false); controller.current = null }
  }
  function checkGap(numerical:boolean) {
    return run(async () => {
      const value = await local({ action:'reason', approved:true, book:0, task:numerical ? 'numberGap' : 'gap',
        ids:[], lessons:[], options:false })
      if (value.question) setQuestion(value.question)
      else setStatus(numerical ? 'No question suggested. Check any number already in the answer and source.' :
        'The model found no specific gap. Check the original evidence yourself.')
    })
  }
  const pick = (items: string[], id: string) => items.includes(id) ? items.filter(n => n !== id) : [...items, id]
  const notes = book?.notes.filter(n => !n.paused && n.updated <= Date.now() && n.expires > Date.now()) ?? []
  const selected = ids.map(id=>notes.find(n=>n.id===id))
  const cited = review && selected[review.challenge.record-1]
  const reviewLive = permitted && channel.verified && selected.every(Boolean)
  const waitingForQuota = !!channel.resumeAt && channel.resumeAt > Date.now()
  const waitForSynthesis = task==='combine' && !!channel.synthesisAt
  function reviewCurrent() {
    const now=Date.now()
    if (w && now<w.expires && selected.every(n=>n && n.updated<=now && now<n.expires)) return true
    setAdvice(undefined)
    setStatus('Review the current permissions and notes again.')
    return false
  }
  function copyToDraft(value:string) {
    const field = draft?.current
    if (!field || field.value) return setStatus('Clear your current draft before copying a suggestion.')
    if (new TextEncoder().encode(JSON.stringify(value)).length > field.maxLength + 2) return setStatus('Summarize this suggestion in your own words.')
    field.value = value
    field.focus()
    setStatus('Draft copied locally. Review it before sharing.')
  }
  function challengeReply(updated=false) {
    return run(async()=>{
      if (!book) return
      const result = await local({action:'reason',approved:true,book:book.revision,
        task:updated?'challengeFollowup':'challenge',ids,lessons:[],options:false})
      setAdvice(result.review,result.verification)
    })
  }
  const common = independent && advice && w?.response ? overlap(advice.proposal, w.response.text) : undefined
  return <Card title="Local reasoning" icon="lock">
    <p>Choose private inputs for one offline analysis with Qwen3.5-4B on this Mac. Suggestions are never sent or saved automatically.</p>
    <Action secondary disabled={busy} onClick={() => run(async () => {
      const current = await local({ action: 'read' })
      setBook(current); setIds([]); setLessons([]); setOverride(undefined)
      setVersions((await local({ action: 'history' })).versions)
    })}>Review private inputs</Action>
    {permitted && task === 'combine' && !follow && <div className="lesson">
      <p>Check for missing facts using only the shared question and Lee’s approved answer with evidence. Your private inputs stay out of this check.</p>
      <div className="actions">
        <Action secondary disabled={busy} onClick={() => checkGap(false)}>Suggest a follow-up</Action>
        <Action secondary disabled={busy} onClick={() => checkGap(true)}>Ask about a missing number</Action>
      </div>
      {question && <><p>{question}</p><p>Check for private details before sharing.</p>
        <Action secondary onClick={() => {
          const field = draft?.current
          if (!field || field.value) return setStatus('Clear your current draft before copying a suggestion.')
          field.value = question
          field.focus()
        }}>Copy question into draft</Action></>}
    </div>}
    {book && <>
      {notes.length === 0 && <p className="small muted">Add knowledge in Your private agent, then refresh these inputs.</p>}
      {notes.map(n => <label className="attest" key={n.id}><input type="checkbox" checked={ids.includes(n.id)}
        disabled={busy || (!ids.includes(n.id) && ids.length === 3)} onChange={() => { setCalculation(undefined); setAdvice(undefined); setIds(pick(ids,n.id)) }}/>{n.text}</label>)}
      {!!ids.length && objective && <Action secondary disabled={busy} onClick={() => run(async () => {
        const { matches } = await local({ action: 'workRelevance', approved: true, book: book.revision, task: a ? 'plan' : 'contribute', ids, lessons: [], options: false })
        const plan = planReview(objective, notes.filter(n => ids.includes(n.id)), matches, Date.now())
        setIds(plan.suggested)
        const q = plan.question
        setStatus(q ? notes.find(n => n.id === q.id)!.text + ' · ' + promptFor(objective, notes.find(n => n.id === q.id)!, q.reason).question + ' Select again only if it applies.' :
          'Only relevant notes remain selected. Review the selection before use.')
      })}>Check relevance locally</Action>}
      {versions.filter(v => v.expires > Date.now()).map(v => <div key={v.id} className="lesson">
        <label className="attest"><input type="checkbox" disabled={busy || (v.type === 'relationship' && !w?.mutual)}
          checked={lessons.includes(v.id)} onChange={() => { setCalculation(undefined); setAdvice(undefined)
            if (v.type === 'relationship') setOverride(undefined)
            setLessons(lessons.includes(v.id) ?
            lessons.filter(id => id !== v.id) : [...lessons.filter(id => versions.find(x => x.id === id)?.type !== v.type), v.id]) }}/>
          {v.type} · {v.text}</label><p className="small muted">{v.outcome} · {v.reason} · {new Date(v.expires).toLocaleString()}</p>
        <Action secondary disabled={busy} onClick={() => run(async () => {
          setVersions((await local({ action: 'forgetLesson', id: v.id })).versions)
          if (v.type === 'relationship') setOverride(undefined)
          setLessons(lessons.filter(id => id !== v.id))
        })}>Forget version</Action>
      </div>)}
      {permitted ? <><p className="small muted">Includes {task === 'contribute' ? (follow ? 'only the approved follow-up' : 'the approved request') :
        task === 'combine' ? (follow ? 'your objective, criterion, approved answer and follow-up exchange' :
          'your objective, criterion and the approved answer with evidence') :
        task === 'assess' ? 'your objective, criterion and the approved offer' : 'your objective and criterion'} plus your selections.</p>
        {waitForSynthesis && <p role="status">Waiting for enough relay allowance to check for withdrawals during planning. Your deadline stays unchanged.</p>}
        {task==='combine' && <p className="small">Before joint planning, Qwen separately checks your objective, success criterion, released question, selected notes, Lee’s source and any approved follow-up answer with its source. It cannot see either draft or your lessons during that check.</p>}
        <label className="attest"><input type="checkbox" checked={options} disabled={busy}
          onChange={event => { setOptions(event.target.checked); setAdvice(undefined); setCalculation(undefined) }}/>Compare options labelled A, B and C in these records. X means no supported option.</label>
        {task === 'combine' && !follow && w?.response && labels(w.response.text) && <>
          <p>Check only your part of the shared question using your selections. The model won’t see Lee’s answer or evidence. Compare the two sets afterwards.</p>
          <Action secondary disabled={busy} onClick={() => run(async () => {
            const value = await local({ action: 'reason', approved: true, book: book.revision, task: 'check', ids, lessons, options: true })
            setIndependent(true)
            setAdvice(value.advice)
          })}>Cross-check independently</Action>
        </>}
        {!options && (task==='combine' || task==='contribute') && <div className="lesson">
          <h3>Challenge assumptions</h3>
          <p>{a ? 'Test Lee’s reply against your records. If there is enough evidence, Qwen then looks for a plan that respects both sides.' :
            'Test Alex’s approach against your records. Look for an assumption that fails and a possible alternative.'}</p>
          <p className="small">Select one to three notes and leave lessons unchecked. Results stay private unless you share them.</p>
          {waitingForQuota && <p role="status">Wait for the relay quota so withdrawal checks can run.</p>}
          <Action secondary disabled={busy || !ids.length || !!lessons.length || !reviewLive || waitingForQuota || waitForSynthesis}
            onClick={()=>challengeReply()}>{a ? 'Challenge reply before planning' : 'Challenge the request'}</Action>
          {a && follow?.question.model && follow.answer?.model && <>
            <p>Did you propose a different method in your follow-up? Check it against the same goal, original question and all selected evidence.</p>
            <Action secondary disabled={busy || !ids.length || !!lessons.length || !reviewLive || waitingForQuota || waitForSynthesis}
              onClick={()=>challengeReply(true)}>Check revised approach</Action>
          </>}
        </div>}
        {task === 'combine' && !options && <div className="lesson">
          <h3>Compare two drafts</h3>
          <p>After the constraint check, draft from your objective, criterion, selected notes and method. Then review that draft alongside Lee’s approved answer, evidence and any selected coordination lesson.</p>
          {preset && <p>Selected lesson suggests checking {preset === 'peer' ? 'Lee’s' : 'your'} evidence first. You can change the order for this review.</p>}
          <label>Review order<select disabled={busy} value={order}
            onChange={e => { setOverride(e.target.value); setAdvice(undefined); setCalculation(undefined) }}>
            <option value="simple">Combine both drafts directly</option>
            <option value="local">Check my evidence first for conflicts</option>
            <option value="peer">Check Lee’s evidence first for conflicts</option>
          </select></label>
          <Action secondary disabled={busy || waitForSynthesis} onClick={() => run(async () => {
            const {revisionPlan,verification} = await local({ action:'reason', approved:true, book:book.revision,
              task:order === 'simple' ? 'synthesize' : order === 'peer' ? 'reconcilePeer' : 'reconcileLocal', ids, lessons, options:false })
            setAdvice(revisionPlan,verification)
          })}>Draft privately and reconcile</Action>
        </div>}
        {task === 'combine' && !options && follow?.answer !== null && <details className="lesson">
          <summary>Check two quantities</summary>
          <p>Use this when your objective names two positive whole numbers in order. Select one note giving their total, difference or product, and no lessons. Lee must supply one of the numbers. Use digits and check units yourself.</p>
          <Action secondary disabled={busy || ids.length !== 1 || lessons.length !== 0} onClick={() => run(async () => {
            const value = await local({ action:'reason', approved:true, book:book.revision, task:'calculate', ids, lessons:[], options:false })
            if (value.calculation) setCalculation(value.calculation)
            else setStatus('No calculation available. Check both records for one clear positive integer each.')
          })}>Calculate locally</Action>
        </details>}
        <Action disabled={busy || waitForSynthesis} onClick={() => run(async () => {
          const value = await local({ action: 'reason', approved: true, book: book.revision, task, ids, lessons, options })
          setAdvice(value.advice,value.verification)
        })}>{({ plan: 'Think through objective', assess: 'Assess fit', contribute: 'Suggest an answer', combine: 'Compare with objective' })[task]}</Action>
      </> : <p>A current task and explicit permission are required for analysis.</p>}
    </>}
    {busy && <Action secondary onClick={() => controller.current?.abort()}>Stop analysis</Action>}
    {status && <p role="status">{status}</p>}
    {calculation && permitted && <CalculationReview reading={calculation}/>}
    {verification && reviewLive && <>
      <ConstraintFinding value={verification} records={[...selected.map(n=>n?.text),w?.response?.source,
        follow?.answer?.text,follow?.answer?.source]}/>
      {!suggestion && <Action secondary onClick={()=>setAdvice()}>Discard assessment</Action>}
    </>}
    {review && reviewLive && <div className="finding" role="status">
      <h3>Assumption under review</h3><p>{review.challenge.assumption}</p>
      <strong>{{conflict:'Possible conflict',supported:'Possible support',uncertain:'Insufficient evidence'}[review.challenge.finding]}</strong>
      {selected.map(n=>n && <div key={n.id}>
        <p className="small">{n===cited ? 'Record cited by Qwen' : 'Other selected record'}</p>
        <blockquote>{n.text}</blockquote>
      </div>)}
      {review.outcome!=='hold' && <p>{review.challenge.objection}</p>}
      {review.outcome==='review' && <>
        <p>Check for private details before sharing. Only the objection is copied. Add your own source.</p>
        <Action secondary onClick={()=>{
          if (reviewCurrent()) copyToDraft(review.challenge.objection)
        }}>Copy objection into draft</Action>
      </>}
      {review.outcome==='hold' && <>
        <h3>Pause for review</h3>
        {review.challenge.finding==='conflict' && <p>The reply may violate your record. Check the original constraint before changing the approach.</p>}
        <p>{follow?.answer===null ? 'The follow-up was declined. Respect that choice.' :
          follow ? 'Review the remaining uncertainty yourself.' : 'Consider asking for the one missing fact before deciding.'}</p>
      </>}
      {review.outcome==='proposal' && <>
        <p>Qwen can miss an explicit prohibition. Compare the original records with Lee’s reply. Discard this review if a restriction rules it out.</p>
        {showPlan ? <><h3>Proposed joint plan</h3><p>{review.plan}</p><p>Check · {review.check}</p></> :
          <Action secondary onClick={()=>{
            if (reviewCurrent()) setShowPlan(true)
          }}>Inspect proposed plan</Action>}
      </>}
      <p>Verify the model’s interpretation. No decision has been recorded.</p>
      <Action secondary onClick={()=>setAdvice(undefined)}>Discard challenge</Action>
    </div>}
    {suggestion && 'draft' in suggestion && reviewLive && <div className="finding">
      <h3>Independent draft</h3><p>{suggestion.draft}</p>
      <h3>Model review</h3><p>{suggestion.review}</p>
      <h3>Proposed joint plan</h3><p>{suggestion.plan}</p>
      <p>Check · {suggestion.check}</p>
      <p>Confirm both people’s constraints yourself. No decision has been recorded.</p>
    </div>}
    {advice && permitted && (!verification || reviewLive) && <div className="finding"><h3>Model suggestion</h3><p>{advice.proposal}</p>
      {common && <><h3>Independent comparison</h3>
        <p>Local · {advice.proposal} · Lee · {w?.response?.text}</p>
        <p>{common.length === 0 ? 'No overlap. Ask for clarification before deciding.' :
          common.length === 1 ? 'Shared option · ' + common[0] : 'Several possibilities remain · ' + common.join(', ')}</p>
        <p>Check the original evidence. Agreement can still be wrong.</p></>}
      <p>Basis · {advice.evidence}</p><p>Open question · {advice.question}</p>
      {task === 'contribute' && <><p>Suggestions can include private details. Check the draft and enter your own evidence before sharing.</p>
        <Action secondary onClick={()=>copyToDraft(advice.proposal)}>Copy proposal into draft</Action></>}
    </div>}
    {w?.response && !w.closed && (!a || w.outcome) && <form onSubmit={e => {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      void run(async () => {
        const result = await local({ action: 'learnLesson', approved: true, type: field(f,'type'),
          text: field(f,'lesson'), reason: field(f,'why'), outcome: w.outcome ?? field(f,'rating') })
        setVersions(result.versions); setStatus('Saved locally for 24 hours. Select a version explicitly on a future task.')
      })
    }}>
      <h3>Keep a lesson</h3><p>Write your own process correction. Exclude peer content and personal details.</p>
      {!a && <label>Your assessment<select name="rating"><option value="accepted">Useful</option><option value="rejected">Needs revision</option></select></label>}
      <label>Scope<select name="type" onChange={e => setPairLesson(e.target.value === 'relationship')}><option value="method">My method</option>{w.mutual && <option value="relationship">Coordination with this peer</option>}</select></label>
      {a && pairLesson && w.mutual && !lesson && <>
        <p>Was evidence overlooked? Choose a starting point or write your own lesson.</p>
        <Action secondary disabled={busy} onClick={() => setLesson(reviewOrder.local)}>My evidence was overlooked</Action>
        <Action secondary disabled={busy} onClick={() => setLesson(reviewOrder.peer)}>Lee’s evidence was overlooked</Action>
      </>}
      <label>What should change?<input name="lesson" value={lesson} onChange={e => setLesson(e.target.value)} maxLength={240} required/></label>
      <label>What did you observe?<input name="why" maxLength={180} required/></label>
      <Action submit disabled={busy}>Save private version</Action>
    </form>}
  </Card>
}

export function Collaboration(props: Props) {
  const { role, w, perform } = props
  const draft = useRef<HTMLTextAreaElement>(null)
  return <div className="open-work">
    <Intro eyebrow={role === 'a' ? 'Alex · Requester' : 'Lee · Contributor'}
      title={role === 'a' ? 'What would you like to achieve?' : 'What can you help with?'}>
      Work privately, compare evidence and decide what to share. Use invented details only.
    </Intro>
    <div className="workspace">
      <div className="main-column">
        {w && !w.closed && <Card title={w.objective || 'Your offer'}><p className="small muted">{expiration(w.expires)}</p>
          {w.criteria && <p>Success · {w.criteria}</p>}
          {w.offer && <blockquote>Lee · {w.offer.text}</blockquote>}
          {w.request && <blockquote>Alex · {w.request.text}</blockquote>}
          {w.response && <blockquote>Lee · {w.response.text}<br/>Source · {w.response.source}</blockquote>}
          {w.clarification && <blockquote>Alex · {w.clarification.question.text}</blockquote>}
          {w.clarification?.answer && <blockquote>Lee · {w.clarification.answer.text}<br/>Source · {w.clarification.answer.source}</blockquote>}
          {w.clarification?.answer === null && <p>Lee declined the follow-up. Treat the missing information as unknown.</p>}
        </Card>}
        <Next {...props} draft={draft}/>
        {w && !w.closed && !w.human && <Action danger onClick={() => perform({ action: 'closeWork' })}>
          {w.response && role === 'b' ? 'Revoke contribution' : 'Close collaboration'}</Action>}
      </div>
      {(!w?.human && !w?.closed) && <aside><Reasoning draft={draft} key={props.revision + '/' + props.notebookEdit} {...props}/></aside>}
    </div>
  </div>
}
