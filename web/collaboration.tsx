import type { Assessment, Selection } from '../src/judgment.ts'
import { gemmaId, analysisMs, priorityWaitMs, briefBytes, briefSize, quick } from '../src/effort.ts'
import { EffortControls, LoopResult } from './effort.tsx'
import type { Progress } from '../src/deliberation.ts'
import { useEffect, useRef, useState } from 'react'
import { reviewOrder, savedOrder } from '../src/review-order.ts'
import { localSource, type Comparison } from '../src/limits.ts'
import { labels, overlap } from '../src/choices.ts'
import type { Work, Side } from '../src/collaboration.ts'
import type { ChannelView } from '../src/contracts.ts'
import type { Lesson } from '../src/experience.ts'
import type { LessonQuestion } from '../src/lesson-review.ts'
import { LessonEntry, LessonDecision } from './lesson.tsx'
import { solve, type Interpretation } from '../src/arithmetic.ts'
import { nextStep,type Verification } from '../src/constraint-step.ts'
import type { displayReview } from '../src/challenge.ts'
import type { Revision } from '../src/reconciliation.ts'
import type { Advice, Task } from '../src/reason.ts'
import type { Notebook } from '../src/understanding.ts'
import type { Message } from '../src/mail.ts'
import { planReview, promptFor } from '../src/personal-clarification.ts'
import { Action, Card, Disclosure, Intro, expiration, type Perform } from './shared.tsx'

type Props = { offer?:React.RefObject<HTMLTextAreaElement|null>, objective?:React.RefObject<HTMLTextAreaElement|null>, draft?: React.RefObject<HTMLTextAreaElement | null>, notebookEdit: number, role: Side, w?: Work, channel: ChannelView, perform: Perform, token: string,
  scope: string, peer: string, revision: number, humanReplies?: Message[] }
function contributor(c:ChannelView){
  return c.team?c.team[0].toUpperCase()+c.team.slice(1):'Lee'
}
const toggle = (form: FormData, key: string) => form.get(key) === 'on'
const field = (form: FormData, key: string) => String(form.get(key) || '').trim()
// Keep dependencies on the local draft element, outside the peer command.
const copiedLessons = new WeakMap<HTMLTextAreaElement,string[]>()
const model = <label className="attest"><input name="model" type="checkbox"/>Allow the recipient’s offline Gemma 4 E4B model to use this text for this task until closure or expiry.</label>
const agreement = <label className="attest"><input type="checkbox" name="history"/>Allow each of us to keep a private coordination lesson for 24 hours. Future use needs mutual consent again.</label>
function editor(title: string, label: string, button: string, submit: (f: FormData) => void, extra?: React.ReactNode, max = 400, draft?: Props['draft']) {
  return <Card title={title}><form onSubmit={e => { e.preventDefault(); submit(new FormData(e.currentTarget)) }}>
    <label>{label}<textarea ref={draft} name="text" rows={3} maxLength={max} required
      onInput={e=>{if(!e.currentTarget.value)copiedLessons.delete(e.currentTarget)}}/></label>{extra}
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

function ReplyConsent(){
  const [allowed,setAllowed]=useState(false)
  return <>
    <label className="attest"><input name="model" type="checkbox" checked={allowed}
      onChange={event=>setAllowed(event.target.checked)}/>Allow Alex’s local Gemma 4 E4B to use this answer and evidence for this task until withdrawal or expiry.</label>
    {allowed&&<label className="attest"><input name="team" type="checkbox"/>Also allow Alex to combine it locally with other approved replies for this task. Other contributors receive nothing.</label>}
  </>
}

// A hold lives only in this tab. The draft stays editable, while unmounting
// the controls discards both fingerprint and model approvals.
function TeamOffer({offer,perform,channel}:Props){
  const [held,setHeld]=useState(false)
  const a=channel.attention
  const last=a&&a.limit-a.used===1
  return <Card title="Offer your knowledge"><form autoComplete="off" onSubmit={e=>{
    e.preventDefault()
    if(held||!channel.capabilitySearch)return
    const form=new FormData(e.currentTarget)
    if(toggle(form,'semantic'))perform({action:'offerSkill',text:field(form,'text'),model:toggle(form,'model'),approved:true})
  }}>
    <label>What could you contribute?<textarea ref={offer} name="text" rows={3} maxLength={400} required/></label>
    <p>Is this offer still accurate? Include only what you can help with now. You can copy a draft from My capabilities.</p>
    {last&&<p className="notice">One invitation left today. You can keep it for a better time.</p>}
    {held?<div className="lesson">
      <p role="status">Draft held in this tab. Reloading clears it. Nothing will publish automatically.</p>
      <Action secondary onClick={()=>setHeld(false)}>Review draft again</Action>
    </div>:<>
      <Action secondary onClick={()=>setHeld(true)}>Hold draft privately</Action>
      {channel.capabilitySearch?<>
        <p className="small">Only a verified peer can receive the exact offer after you allow a channel. The relay may infer the topic. Use fictional wording only.</p>
        {model}
        <label className="attest"><input name="semantic" required type="checkbox"/>Publish a capability fingerprint of this wording to the local Resonance relay.</label>
        <Action submit>Publish availability</Action>
      </>:<p>Capability search needs the offline matching files.</p>}
    </>}
  </form></Card>
}

function Next(props: Props) {
  const { w, channel: c, perform, role } = props
  const person=contributor(c)
  const dependencies=()=>props.draft?.current?copiedLessons.get(props.draft.current):undefined
  const a = role === 'a'
  if(!a&&c.attention&&!w&&c.attention.limit>0&&c.attention.used>=c.attention.limit)
    return <Card title="Daily limit reached"><p>Your offer stays private. You can publish again tomorrow or change your limit above.</p></Card>
  if(!a&&c.team&&!w)return <TeamOffer key={JSON.stringify([props.peer,props.scope])} {...props}/>
  if (!w) return a ? editor('Start with your own words', 'Private objective', 'Save objective',
    f => perform({ action: 'objective', objective: field(f, 'text'), criteria: field(f, 'criteria') }),
    <><label>What would count as success?<input name="criteria" maxLength={180} required/></label>
      <p className="small muted">This stays on your node. You’ll write a separate request if you need help.</p></>, 460,props.objective)
    : editor('Offer your knowledge', 'What could you contribute?', 'Publish availability',
      f => perform(toggle(f,'semantic') ? {action:'offerSkill',text:field(f,'text'),model:toggle(f,'model'),approved:true} :
        { action: 'offerWork', text: field(f, 'text'), model: toggle(f, 'model') }),
      <>{model}<p>Use My capabilities in your private agent to copy a confirmed draft. Your exact description goes to the verified peer after you allow a channel.</p>
        {c.capabilitySearch?<><label className="attest"><input name="semantic" required={!!c.team} type="checkbox"/>Publish a capability fingerprint of this wording to the local Resonance relay instead of a general signal.</label>
        <p className="small">The relay may infer the topic. Use fictional wording only. Both participants must choose the same discovery mode. Withdraw this separate offer here.</p></>:<p>Only general availability goes to the local relay. Capability search needs the offline matching files.</p>}</>,400,props.offer)
  if (w.human) return <Human {...props} w={w}/>
  if (w.closed) return <Card title={w.closed === 'expired' ? 'Permission expired' : 'Collaboration closed'}>
    <p>Future use has stopped here. Recipients may retain earlier copies.</p>
    <Action disabled={c.closing} onClick={() => perform({ action: 'clearWork' })}>Clear workspace</Action>
  </Card>
  if(!a&&c.team&&c.offerPaused)return <Card title="Availability paused">
    <p>{c.closing?'Stopped locally. Waiting for the relay to confirm withdrawal.':
      'Check that you can still provide the offer above. Publishing again sends a new fingerprint and keeps the original deadline. Close the collaboration to replace an outdated offer.'}</p>
    {!c.closing&&<Action disabled={w.expires<=Date.now()||!!(c.attention?.limit&&c.attention.used>=c.attention.limit)}
      onClick={()=>perform({action:'resumeOffer',approved:true})}>Publish again until original expiry</Action>}
  </Card>
  if(!a&&c.team&&c.stage==='listing')return <Card title="Open to a request">
    <p>Pause to withdraw this listing while keeping the offer here. A request may already be on its way.</p>
    <Action secondary onClick={()=>perform({action:'pauseOffer'})}>Pause availability</Action>
  </Card>
  if (a && ['idle','stopped'].includes(c.stage)) return <>
    {!c.team&&<Card title="Choose how to proceed">
      <p>Work privately with your agent or look for a contributor. The default search sends a general signal and deadline to Resonance. Matching is limited to this enrolled pair.</p>
      <div className="actions"><Action onClick={() => perform({ action: 'findWork' })}>Find a collaborator</Action></div>
    </Card>}
    {!c.team&&c.capabilitySearch&&editor('Search by capability','Discovery wording only','Find by capability',
      f=>perform({action:'findSkill',approved:true,wording:field(f,'text')}),
      <p>Send a fingerprint of this wording to the local Resonance relay. It may reveal the topic. Your private objective stays here. Matches only offers using capability fingerprints.</p>,240)}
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
    return <Card title={a ? 'Invite '+person+' to collaborate' : 'Alex wants to collaborate'}>
      <form onSubmit={e => {
        e.preventDefault()
        const history = toggle(new FormData(e.currentTarget), 'history')
        perform(a ? { action: 'inviteWork', history } : { action: 'decideWork', accept: true, history })
      }}>
        <p>Only the offer reference and your decision travel now. A request still needs separate approval.</p>
        {(a || w.requestedHistory) && agreement}
        <div className="actions"><Action submit>{a ? 'Invite '+person : 'Accept connection'}</Action>
          {!a && <Action secondary onClick={() => perform({ action: 'decideWork', accept: false, history: false })}>Decline connection</Action>}</div>
      </form>
    </Card>
  }
  if (!w.request) return a ? editor('Release a specific request', 'Exact question for '+person, 'Queue request',
    f => perform({ action: 'askWork', text: field(f, 'text'), model: toggle(f, 'model') }),
    <><p>To test an idea, describe the approach {person} should challenge. Omit private details. {person} can check only the text you approve.</p>{model}</>)
    : <Card title="Connected"><p>Waiting for Alex to release a request.</p></Card>
  if (!w.response) return a ? <Card title="Waiting for a contribution"><p>{c.queued ? 'Queued on your device.' : 'Awaiting '+person+'’s decision. A relay receipt does not prove delivery.'}</p></Card>
    : editor('Contribute what you know', 'Exact answer for Alex', 'Queue contribution',
      f => perform({ action: 'replyWork', text: field(f, 'text'), source: field(f, 'source'), model: toggle(f, 'model'), ...(toggle(f,'team')?{team:true as const}:{}) },dependencies()),
      <><p>For an independent comparison, send only eligible labels such as A,C or X for none. Check that the evidence is safe to share.</p>
        <p className="small">Alex’s separate check reads the supporting evidence without your draft. Include just the facts and restrictions you choose to release. If a necessary detail must stay private, say what remains unresolved or decline.</p>
        <label>Supporting evidence or limitation<input name="source" maxLength={140} required/></label>
        {c.team?<><p className="small">If the entire answer is a range, “Between 3 and 10 guests inclusive.” lets Alex compare limits locally. Keep any qualifications in your answer.</p><ReplyConsent/></>:model}
        <Action secondary onClick={() => perform({ action: 'declineWork' })}>Decline request</Action></>, 400, props.draft)
  const follow = w.clarification
  if (follow && follow.answer === undefined) {
    if (a) return <Card title="Waiting for clarification">
      <p>{c.queued ? 'Queued on your device.' : person+' can answer or decline.'} The original deadline still applies. You can close the collaboration at any time.</p>
    </Card>
    return editor('Clarify your contribution', 'Exact clarification for Alex', 'Queue clarification',
      f => perform({ action:'answerWork', text:field(f,'text'), source:field(f,'source'), model:toggle(f,'model') },dependencies()),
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
    {c.team&&!follow&&w.response.team&&<p className="notice">A follow-up makes this contribution unavailable for team synthesis. It remains in this conversation.</p>}
    {!follow && editor('Need one more fact?', 'Exact follow-up for '+person, 'Queue follow-up',
      f => perform({ action:'clarifyWork', text:field(f,'text'), model:toggle(f,'model') }),
      <><p>Ask one optional question before deciding. Share only the missing detail. {person} can decline. This does not extend the deadline.</p>{model}</>,240,props.draft)}
    {editor('Evaluate the result', 'Your private assessment against the success criterion', 'Record decision',
    f => perform({ action: 'reviewWork', accept: field(f, 'verdict') === 'accept', reason: field(f, 'text') }),
    <label>Verdict<select name="verdict" defaultValue="" required><option value="" disabled>Choose an outcome</option>
      <option value="accept">Meets the criterion</option><option value="reject">Needs revision</option></select></label>, 180)}
  </>
}

function CalculationReview({ reading,person }: { reading: Interpretation,person:string }) {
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
    <label>Which value is {person}’s {reading.supplied}?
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

function LimitFinding({result,contributor,copy}:{result:Comparison,contributor:boolean,copy:(answer:string,source:string)=>void}) {
  if(result.state!=='ready') return <section className="finding" role="status">
    <h3>Pause the comparison</h3>
    <p>{{
      prohibited:'Gemma found a possible restriction. Check the original terms.',
      incomplete:'A required fact appears to be missing. Respect any withheld information.',
      unsupported:'The records could not be checked safely. Check for restrictions, missing values or unsupported wording.',
      disagreement:'The evidence conflicts with a limit or a shared label. Check with the contributor before proceeding.'
    }[result.state]}</p>
    <p>No option was selected.</p>
  </section>
  const answer=result.matches.join(',')||'X'
  const source=localSource(result.limits[0].name)
  return <section className="finding" role="status">
    <h3>{contributor?'Your eligible labels':'Comparison of limits'}</h3>
    {result.limits.map((limit,i)=><div key={limit.name}>
      <strong>{i?'Contributor':'Your note'} · {limit.name} {limit.operator} {limit.bound}</strong>
      <p>{Object.entries(limit.values).sort().map(([k,v])=>k+' = '+v+
        (limit.eligible.includes(k)?' passes':' fails')).join(' · ')}</p>
    </div>)}
    {!contributor && !result.shared && <p>The contributor kept the measurements private. You are relying on their reported labels.</p>}
    <strong>{contributor?'Eligible labels · '+answer:result.matches.length===1?'Common label · '+answer:
      result.matches.length?'Several matches · '+answer:'No common label'}</strong>
    <p>Verify the units, labels and restrictions yourself. This calculation cannot grant permission or record a decision.</p>
    {contributor && <>
      <p>Only these labels and the following statement will be copied into an empty draft. They can reveal your preferences.</p>
      <blockquote>{source}</blockquote>
      <Action secondary onClick={()=>copy(answer,source)}>Copy labels and statement to draft</Action>
    </>}
  </section>
}

function ConstraintFinding({person,value,records,local,ask,declined}:{
  person:string,value:Verification,records:(string|undefined)[],local?:()=>void,ask?:()=>void,declined:boolean
}) {
  const {scope,record,alternative}=value
  const step=nextStep(value)
  return <section className="finding" role="status">
    <h3>Independent constraint check</h3>
    <strong>{{
      objective:'The objective itself appears blocked',
      approach:'The proposed method appears blocked',
      unknown:'An essential condition is unresolved',
      clear:'No blocking constraint identified'
    }[scope]}</strong>
    {record>0 && <><p className="small">Evidence cited by Gemma</p><blockquote>{records[record-1]}</blockquote></>}
    {alternative>0 && <><p className="small">Evidence for a different method</p>
      {alternative===record ? <p>Gemma cites the same record above.</p> : <blockquote>{records[alternative-1]}</blockquote>}</>}
    {step==='review' && <>
      <p>No joint plan was generated. Check whether the restriction covers the entire result. If permission was withdrawn, stop and close the collaboration.</p>
      <p>If the goal is impossible, review it with its owner. Only the owner can choose a different objective.</p>
    </>}
    {(step==='seek' || step==='clarify') && <>
      <p>No joint plan was generated. The objective remains open.</p>
      <strong>{step==='seek'?'What other method could satisfy the same requirements?':'Which missing fact would resolve this uncertainty?'}</strong>
      {local && <p>Add only what you know, then choose Compare with objective to recheck the original restrictions. A new fact cannot grant permission.</p>}
      <div className="actions">
        {local && <Action secondary onClick={local}>{step==='seek'?'Describe another method privately':'Add a private fact'}</Action>}
        {ask && <Action secondary onClick={ask}>Write a follow-up for {person}</Action>}
      </div>
      {declined && <p>{person} declined the follow-up. Respect that choice and leave unresolved facts open.</p>}
    </>}
    {step==='replace' && <p>Discard the blocked method. Check the suggested alternative against each original requirement before deciding.</p>}
    {step==='draft' && <p>Check all restrictions yourself. The model can miss a veto or cite the wrong record.</p>}
    <p className="small">Private assessment only. No permission or decision has changed.</p>
  </section>
}

function Reasoning({ role, token, scope, revision, peer, w, channel, draft }: Props) {
  const person=contributor(channel)
  const briefField=useRef<HTMLTextAreaElement>(null)
  const [brief,setBrief] = useState('')
  const [ownerQuestion,setOwnerQuestion] = useState<string|null>()
  const [ownerRecord,setOwnerRecord] = useState<number>()
  const [judgment,setJudgment] = useState<Assessment>()
  const [priority,setPriority] = useState<string>()
  const privateBrief = brief.trim().replace(/\s+/gu,' ') || undefined
  const size = briefSize(privateBrief ?? '')
  const [reasoning,setReasoning] = useState(quick)
  const [loopResult,setLoopResult] = useState<{progress:Progress,question?:string}>()
  const effortOnly = reasoning.effort==='off' ? undefined : {...reasoning,loop:false}
  const [options, setOptions] = useState(false)
  const [book, setBook] = useState<Notebook>()
  const [versions, setVersions] = useState<Lesson[]>([])
  const [ids, setIds] = useState<string[]>([])
  const [lessons, setLessons] = useState<string[]>([])
  const [showPlan,setShowPlan] = useState(false)
  type Suggestion = Advice | ReturnType<typeof displayReview> | (Revision & { draft:string })
  const [suggestion,setSuggestion] = useState<Suggestion>()
  const [comparison,setComparison] = useState<Comparison>()
  const [verification,setVerification] = useState<Verification>()
  function setAdvice(value?:Suggestion,checked?:Verification) {
    setComparison(undefined)
    setJudgment(undefined)
    setPriority(undefined)
    setOwnerQuestion(undefined)
    setOwnerRecord(undefined)
    setLoopResult(undefined)
    setSuggestion(value)
    setVerification(checked)
  }
  const advice = suggestion && 'proposal' in suggestion ? suggestion : undefined
  const review = suggestion && 'challenge' in suggestion ? suggestion : undefined
  const [override, setOverride] = useState<string>()
  const [pendingLesson,setPendingLesson]=useState<{draft:Record<string,string>,question:LessonQuestion}>()
  const [pairLesson, setPairLesson] = useState(false)
  const [lesson, setLesson] = useState('')
  const [observation,setObservation]=useState('')
  const preset = w?.mutual && savedOrder(versions.find(v => !v.withdrawn && !v.replacedBy && v.type === 'relationship' &&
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
  const actionName = ({ plan:'Think through objective', assess:'Assess fit', contribute:'Suggest an answer', combine:'Compare with objective' })[task]
  const follow = w?.clarification
  const canAnswer = follow ? follow.answer === undefined && follow.question.model===gemmaId : w?.request?.model===gemmaId && !w?.response
  const canCombine = w?.response?.model===gemmaId && (!follow || follow.answer === null || follow.answer?.model===gemmaId)
  const permitted = w && w.expires > Date.now() && !w.closed && !w.outcome && !w.declined && w.decision !== 'declined' &&
    (task === 'plan' || (!channel.paused && (task === 'assess' ? w.offer?.model===gemmaId :
      task === 'contribute' ? canAnswer : canCombine)))
  const objective = a && w ? w.objective + ' Success criterion: ' + w.criteria : permitted ? (follow?.question ?? w?.request)?.text : undefined
  const visible = versions.filter(v=>v.expires>Date.now())
  const selectable = visible.filter(v=>!v.replacedBy&&!v.withdrawn)
  const activeSubjects = new Set(selectable.map(v=>v.lineage??v.id))
  const currentLessons = lessons.every(id=>selectable.some(v=>v.id===id&&(v.type==='method'||w?.mutual)))
  function resetLessons(next:Lesson[],message:string){
    setPendingLesson(undefined)
    setVersions(next); setLessons([]); setOverride(undefined); setAdvice(undefined)
    setCalculation(undefined); setStatus(message)
  }
  useEffect(()=>{
    if(!versions.length)return
    const expires=Math.min(...versions.map(v=>v.expires))
    const timer=setTimeout(()=>{
      controller.current?.abort()
      resetLessons(versions.filter(v=>v.expires>Date.now()),'A lesson expired. Confirm current terms before continuing.')
    },Math.max(0,expires-Date.now()+1))
    return ()=>clearTimeout(timer)
  },[versions])
  useEffect(()=>{
    if(!lessons.length||busy)return
    let active=true
    const verify=async()=>{
      try{
        await local({action:'checkLessons',lessons})
      }catch{
        if(active)resetLessons([],'A selected lesson is unavailable. Review private inputs and confirm current terms.')
      }
    }
    const timer=setInterval(verify,5000)
    window.addEventListener('focus',verify)
    return ()=>{active=false;clearInterval(timer);window.removeEventListener('focus',verify)}
  },[lessons,busy,revision])
  async function local(command: Record<string, unknown>, version: number | undefined = revision) {
    const reserve = command.judgment!==undefined && command.task==='combine' ? priorityWaitMs : 0
    const signal = AbortSignal.timeout(reserve+analysisMs(command.reasoning as typeof reasoning | undefined,command.privateBrief as string | undefined,!!reserve && !!command.judgment)+5000)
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
  function saveLesson(draft:Record<string,string>,choice?:string){
    void run(async()=>{
      const review=choice ? {choice,token:pendingLesson?.question.token} : true
      const result=await local({action:'learnLesson',approved:true,...draft,review})
      if(result.question){
        setPendingLesson({draft,question:result.question})
        return
      }
      resetLessons(result.versions,choice&&choice!=='separate' ?
        'Correction saved. Review and select it before use. The original deadline still applies.' :
        'Saved locally for 24 hours. Select a version explicitly on a future task.')
      setLesson(''); setObservation('')
    })
  }
  useEffect(()=>{
    if(!pendingLesson)return
    const reset=()=>{
      setPendingLesson(undefined)
      setStatus('Check the current lessons and permissions before saving again.')
    }
    if(pendingLesson.draft.type==='relationship'&&(!w?.mutual||!channel.verified||channel.paused)){
      reset()
      return
    }
    const until=Math.min(...pendingLesson.question.candidates.map(c=>c.expires))
    const timer=setTimeout(reset,Math.max(0,until-Date.now()))
    return ()=>clearTimeout(timer)
  },[pendingLesson,w?.mutual,channel.verified,channel.paused])
  function consult(observation=false) {
    return run(async()=>{
      if (!book || privateBrief) return
      const value=await local({action:'reason',approved:true,consult:observation?'observation':true,task,book:book.revision,
        ids,lessons,options:false})
      setOwnerQuestion(value.ownerQuestion)
      setOwnerRecord(value.record)
    })
  }
  function draftWithPriority(selection:Selection|null) {
    return run(async()=>{
      if (!book || !reviewCurrent()) return
      if(task==='combine')setStatus('Checking for withdrawals. This may take a minute. You can stop at any time.')
      const result=await local({action:'reason',approved:true,task,book:book.revision,ids,lessons:[],
        options:false,reasoning,judgment:selection})
      setAdvice(result.advice,result.verification)
      setStatus('')
      setJudgment(result.judgment)
      if(selection && result.verification)setPriority(selection[selection.pick])
      if(selection && result.advice)setStatus('Your priority was used for this private draft only. Check it before sharing.')
    })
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
  const reviewLive = permitted && currentLessons && channel.verified && selected.every(Boolean)
  const resultLive = permitted && currentLessons && selected.every(Boolean) && (task==='plan' || channel.verified)
  const waitingForQuota = !!channel.resumeAt && channel.resumeAt > Date.now()
  const waitForSynthesis = task==='combine' && !!channel.synthesisAt
  function reviewCurrent() {
    const now=Date.now()
    if (w && now<w.expires && lessons.every(id=>selectable.some(v=>v.id===id&&now<v.expires)) &&
      selected.every(n=>n && n.updated<=now && now<n.expires)) return true
    setAdvice(undefined)
    setStatus('Review the current permissions and notes again.')
    return false
  }
  function copyToDraft(value:string) {
    const field = draft?.current
    if (!field || field.value) return setStatus('Clear your current draft before copying a suggestion.')
    if (new TextEncoder().encode(JSON.stringify(value)).length > field.maxLength + 2) return setStatus('Summarize this suggestion in your own words.')
    field.value = value
    copiedLessons.set(field,lessons.slice())
    field.focus()
    setStatus('Draft copied locally. Review it before sharing.')
  }
  function copyComparison(answer:string,source:string) {
    if (!reviewCurrent() || task!=='contribute' || !reviewLive || follow) return
    const field=draft?.current
    const evidence=field?.form?.elements.namedItem('source')
    const permission=field?.form?.elements.namedItem('model')
    if(!field || !(evidence instanceof HTMLInputElement) || !(permission instanceof HTMLInputElement) ||
      field.value || evidence.value || permission.checked || briefSize(source)>evidence.maxLength) {
      setStatus('Clear both draft fields and uncheck model permission before copying.')
      return
    }
    evidence.value=source
    copyToDraft(answer)
  }
  function challengeReply(updated=false) {
    return run(async()=>{
      if (!book) return
      const result = await local({action:'reason',approved:true,book:book.revision,
        task:updated?'challengeFollowup':'challenge',ids,lessons:[],options:false,reasoning:effortOnly})
      setAdvice(result.review,result.verification)
    })
  }
  const common = independent && advice && w?.response ? overlap(advice.proposal, w.response.text) : undefined
  return <Card title="Local reasoning" icon="lock">
    <p>Choose private inputs for one offline analysis with Gemma 4 E4B on this Mac. Suggestions are never sent or saved automatically.</p>
    <Action secondary disabled={busy} onClick={() => run(async () => {
      const current = await local({ action: 'read' })
      setBook(current); setIds([]); setLessons([]); setOverride(undefined)
      setVersions((await local({ action: 'history' })).versions)
    })}>Review private inputs</Action>
    {permitted && task === 'combine' && !follow && <div className="lesson">
      <p>Check for missing facts using only the shared question and {person}’s approved answer with evidence. Your private inputs stay out of this check.</p>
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
      {visible.length>0&&<h3>Private lessons</h3>}
      {visible.some(v=>!activeSubjects.has(v.lineage??v.id))&&
        <p role="status">A lesson was withdrawn or its correction is missing. Confirm current terms with the owner before using that subject.</p>}
      {visible.map(v=><LessonEntry key={v.id+(v.withdrawn||v.replacedBy?'/history':'')} item={v} selected={lessons.includes(v.id)} busy={busy}
        allowed={!!w&&!w.closed&&(v.type==='method'||!!w.mutual)}
        edit={(command,message)=>run(async()=>resetLessons((await local(command)).versions,message))}
        toggle={()=>{
          setCalculation(undefined); setAdvice(undefined)
          if(v.type==='relationship')setOverride(undefined)
          setLessons(lessons.includes(v.id)?lessons.filter(id=>id!==v.id):
            [...lessons.filter(id=>versions.find(x=>x.id===id)?.type!==v.type),v.id])
        }}/>)}
      {permitted ? <><p className="small muted">Includes {task === 'contribute' ? (follow ? 'only the approved follow-up' : 'the approved request') :
        task === 'combine' ? (follow ? 'your objective, criterion, approved answer and follow-up exchange' :
          'your objective, criterion and the approved answer with evidence') :
        task === 'assess' ? 'your objective, criterion and the approved offer' : 'your objective and criterion'} plus your selections.</p>
        {waitForSynthesis && <p role="status">Waiting for enough relay allowance to check for withdrawals during planning. Your deadline stays unchanged.</p>}
        {task==='combine' && <p className="small">Before joint planning, Gemma separately checks your objective, success criterion, released question, selected notes, {person}’s source and any approved follow-up answer with its source. It cannot see either draft or your lessons during that check.</p>}
        <label className="attest"><input type="checkbox" checked={options} disabled={busy}
          onChange={event => { setOptions(event.target.checked); setAdvice(undefined); setCalculation(undefined) }}/>Compare options labelled A, B and C in these records. X means no supported option.</label>
        {options && !follow && (task==='combine' || task==='contribute') && <div className="lesson">
          <h3>Compare numerical limits</h3>
          <p>Use this when each person checks one quantity. Select one complete note with whole numbers and no lessons. For example, “Width A=8, B=12, C=9. Minimum width is 9.”</p>
          <p>{a?'Use the approved labels with '+person+'’s statement or check them against the measurements '+person+' chose to share.':
            'You can share just the eligible labels and the quantity name, or write your supporting measurements yourself.'}</p>
          {privateBrief && <p>Private context is present. Turn off labelled comparison to review it before continuing.</p>}
          <Action secondary disabled={busy || waitForSynthesis || !!privateBrief || ids.length!==1 || !!lessons.length}
            onClick={()=>run(async()=>{
              const result=await local({action:'reason',approved:true,task:'limits',ids,lessons:[],options:true,book:book.revision})
              setComparison(result.comparison)
            })}>Check numerical limits</Action>
        </div>}
        {task === 'combine' && !follow && w?.response && labels(w.response.text) && <>
          <p>Check only your part of the shared question using your selections. The model won’t see {person}’s answer or evidence. Compare the two sets afterwards.</p>
          <Action secondary disabled={busy} onClick={() => run(async () => {
            const value = await local({ action: 'reason', approved: true, book: book.revision, task: 'check', ids, lessons, options: true })
            setIndependent(true)
            setAdvice(value.advice)
          })}>Cross-check independently</Action>
        </>}
        {!options && <>
          {!privateBrief && ownerQuestion===undefined && a && (task==='plan'||task==='combine') &&
            !!ids.length && !lessons.length && !reasoning.loop && <div className="lesson">
            {!judgment && <>
              <h3>Let me choose the priority</h3>
              <p>Gemma can draft privately and pause for one choice if two priorities in a selected note compete. It may miss a conflict. Review the result yourself.</p>
              <Action secondary disabled={busy} onClick={()=>draftWithPriority(null)}>Draft and ask only if needed</Action>
            </>}
            {judgment?.status==='ask' && resultLive && <div role="status">
              <h3>Which matters more here?</h3>
              <p>Choose once to draft privately. Nothing is sent, saved as a preference or authorized.</p>
              <div className="actions">
                {(['left','right'] as const).map(pick=><Action key={pick} secondary disabled={busy}
                  onClick={()=>draftWithPriority({...judgment.choice,pick})}>{judgment.choice[pick]}</Action>)}
                <Action secondary disabled={busy} onClick={()=>{setAdvice();setStatus('Skipped. No draft was made.')}}>Skip this choice</Action>
              </div>
              <details><summary>Check the original note</summary><blockquote>{selected[judgment.choice.record-1]?.text}</blockquote></details>
            </div>}
            {judgment?.status==='pause' && resultLive && <div role="status">
              <p>Gemma paused. Check the original restrictions and any missing evidence. A preference cannot grant permission.</p>
              <Action secondary onClick={()=>setAdvice()}>Dismiss pause</Action>
            </div>}
          </div>}
          {!privateBrief && !judgment && ownerQuestion===undefined && <>
            <h3>Ask me privately</h3>
            <p className="small">Check for one missing fact. Questions may be wrong. Skip requests for personal details or credentials.</p>
            {!!ids.length && !lessons.length && <>
              <Action secondary disabled={busy || waitForSynthesis} onClick={()=>consult(true)}>Check selected notes for a gap</Action>
              <p className="small">Uses only your selected notes. Choose notes relevant to this task. You can ignore an unrelated question.</p>
            </>}
            <Action secondary disabled={busy || waitForSynthesis} onClick={()=>consult()}>Check if you need my input</Action>
            <p className="small">Uses all inputs listed above. The question stays here.</p>
          </>}
          {ownerQuestion!==undefined && resultLive && <div className="finding" role="status">
            {ownerRecord && <><p className="small">Selected note behind this question</p><blockquote>{selected[ownerRecord-1]?.text}</blockquote></>}
            {ownerQuestion ? <><h3>Question for you</h3><blockquote>{ownerQuestion}</blockquote>
              <p>Answer only what you choose in the private context below. Review it before selecting <strong>{actionName}</strong>. You can skip this question.</p></> :
              <p>Gemma found no question for you. Check the facts yourself before proceeding.</p>}
            <Action secondary disabled={busy} onClick={()=>{setAdvice(); setBrief('')}}>
              {ownerQuestion?'Skip and clear answer':'Dismiss check'}
            </Action>
          </div>}
          <label>Extra private context for {actionName}
            <textarea ref={briefField} autoComplete="off" spellCheck={false} rows={3} disabled={busy} value={brief}
              onChange={e=>{setBrief(e.target.value); if (ownerQuestion===undefined) setAdvice()}}/>
          </label>
          <p className="small">{size.toLocaleString('en-US')} / 10,000 bytes. Only this action uses this context{task==='combine'?' including its constraint check':''}. It stays local. Check suggestions for private details before sharing.</p>
          {privateBrief && task==='combine' && w?.response && reviewLive && <details className="finding">
            <summary>Review evidence before the independent check</summary>
            <p>Goal · {w.objective}</p><p>Success · {w.criteria}</p>
            <p>Original request · {w.request?.text}</p>
            {selected.map(n=><p key={n!.id}>Selected note · {n!.text}</p>)}
            <p>Contributor evidence · {w.response.source}</p>
            {follow?.answer && <p>Approved follow-up · {follow.answer.text} · {follow.answer.source}</p>}
            <p>Your private input · {privateBrief}</p>
            <p>Check that your answer names what changed. All restrictions still apply. If the evidence is incomplete, pause or ask for clarification.</p>
          </details>}
          {size>briefBytes && <p role="alert">Shorten the private context. Nothing has been submitted.</p>}
        </>}
        {!options && <EffortControls value={reasoning} busy={busy} text={privateBrief} action={actionName}
          change={value=>{setReasoning(value); setAdvice()}}/>}
        {!options && (task==='combine' || task==='contribute') && <p className="small">Thinking effort also applies to assumption checks and two-draft reviews. Those keep their own review steps.</p>}
        {!options && (task==='combine' || task==='contribute') && <div className="lesson">
          <h3>Challenge assumptions</h3>
          <p>{a ? 'Test '+person+'’s reply against your records. If there is enough evidence, Gemma then looks for a plan that respects both sides.' :
            'Test Alex’s approach against your records. Look for an assumption that fails and a possible alternative.'}</p>
          <p className="small">Select one to three notes and leave lessons unchecked. Results stay private unless you share them.</p>
          {waitingForQuota && <p role="status">Wait for the relay quota so withdrawal checks can run.</p>}
          <Action secondary disabled={busy || !ids.length || !!lessons.length || !reviewLive || waitingForQuota || waitForSynthesis}
            onClick={()=>challengeReply()}>{a ? 'Challenge reply before planning' : 'Challenge the request'}</Action>
          {a && follow?.question.model===gemmaId && follow.answer?.model===gemmaId && <>
            <p>Did you propose a different method in your follow-up? Check it against the same goal, original question and all selected evidence.</p>
            <Action secondary disabled={busy || !ids.length || !!lessons.length || !reviewLive || waitingForQuota || waitForSynthesis}
              onClick={()=>challengeReply(true)}>Check revised approach</Action>
          </>}
        </div>}
        {task === 'combine' && !options && <div className="lesson">
          <h3>Compare two drafts</h3>
          <p>After the constraint check, draft from your objective, criterion, selected notes and method. Then review that draft alongside {person}’s approved answer, evidence and any selected coordination lesson.</p>
          {preset && <p>Selected lesson suggests checking {preset === 'peer' ? person+'’s' : 'your'} evidence first. You can change the order for this review.</p>}
          <label>Review order<select disabled={busy} value={order}
            onChange={e => { setOverride(e.target.value); setAdvice(undefined); setCalculation(undefined) }}>
            <option value="simple">Combine both drafts directly</option>
            <option value="local">Check my evidence first for conflicts</option>
            <option value="peer">Check {person}’s evidence first for conflicts</option>
          </select></label>
          <Action secondary disabled={busy || waitForSynthesis} onClick={() => run(async () => {
            const {revisionPlan,verification} = await local({ action:'reason', approved:true, book:book.revision,
              task:order === 'simple' ? 'synthesize' : order === 'peer' ? 'reconcilePeer' : 'reconcileLocal', ids, lessons, options:false, reasoning:effortOnly })
            setAdvice(revisionPlan,verification)
          })}>Draft privately and reconcile</Action>
        </div>}
        {task === 'combine' && !options && follow?.answer !== null && <details className="lesson">
          <summary>Check two quantities</summary>
          <p>Use this when your objective names two positive whole numbers in order. Select one note giving their total, difference or product, and no lessons. {person} must supply one of the numbers. Use digits and check units yourself.</p>
          <Action secondary disabled={busy || ids.length !== 1 || lessons.length !== 0} onClick={() => run(async () => {
            const value = await local({ action:'reason', approved:true, book:book.revision, task:'calculate', ids, lessons:[], options:false })
            if (value.calculation) setCalculation(value.calculation)
            else setStatus('No calculation available. Check both records for one clear positive integer each.')
          })}>Calculate locally</Action>
        </details>}
        <Action disabled={busy || waitForSynthesis || (!options && size>briefBytes)} onClick={() => run(async () => {
          const value = await local({ action: 'reason', approved: true, book: book.revision, task, ids, lessons, options,
            reasoning:options ? undefined : reasoning, privateBrief:options ? undefined : privateBrief })
          setAdvice(value.advice,value.verification)
          if (value.progress) setLoopResult({progress:value.progress,question:value.question})
        })}>{actionName}</Action>
      </> : <p>A current task and explicit permission are required for analysis.</p>}
    </>}
    {busy && <Action secondary onClick={() => controller.current?.abort()}>Stop analysis</Action>}
    {status && <p role="status">{status}</p>}
    {loopResult && resultLive && <>
      <LoopResult {...loopResult}/>
      {!suggestion && !verification && <Action secondary onClick={()=>setAdvice()}>Discard review</Action>}
    </>}
    {comparison && reviewLive && <LimitFinding result={comparison} contributor={!a} copy={copyComparison}/>}
    {calculation && permitted && <CalculationReview person={person} reading={calculation}/>}
    {verification && reviewLive && <>
      <ConstraintFinding person={person} value={verification} declined={follow?.answer===null}
        local={!options && !busy ? ()=>{if(reviewCurrent())briefField.current?.focus()}:undefined}
        ask={!follow && !busy ? ()=>{if(reviewCurrent())draft?.current?.focus()}:undefined}
        records={[...selected.map(n=>n?.text),w?.response?.source,
         ...(follow?.answer ? [follow.answer.text,follow.answer.source] : []),priority ? 'Your choice for this draft · '+priority : privateBrief]}/>
      {!suggestion && <Action secondary onClick={()=>setAdvice()}>Discard assessment</Action>}
    </>}
    {review && reviewLive && <div className="finding" role="status">
      <h3>Assumption under review</h3><p>{review.challenge.assumption}</p>
      <strong>{{conflict:'Possible conflict',supported:'Possible support',uncertain:'Insufficient evidence'}[review.challenge.finding]}</strong>
      {selected.map(n=>n && <div key={n.id}>
        <p className="small">{n===cited ? 'Record cited by Gemma' : 'Other selected record'}</p>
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
        <p>Gemma can miss an explicit prohibition. Compare the original records with {person}’s reply. Discard this review if a restriction rules it out.</p>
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
    {advice && resultLive && <div className="finding"><h3>Model suggestion</h3><p>{advice.proposal}</p>
      {common && <><h3>Independent comparison</h3>
        <p>Local · {advice.proposal} · {person} · {w?.response?.text}</p>
        <p>{common.length === 0 ? 'No overlap. Ask for clarification before deciding.' :
          common.length === 1 ? 'Shared option · ' + common[0] : 'Several possibilities remain · ' + common.join(', ')}</p>
        <p>Check the original evidence. Agreement can still be wrong.</p></>}
      <p>Basis · {advice.evidence}</p>
      {!/^none[.]?$/i.test(advice.question) && <p>Open question · {advice.question}</p>}
      {task === 'contribute' && <><p>Suggestions can include private details. Check the draft and enter your own evidence before sharing.</p>
        <Action secondary disabled={busy} onClick={()=>{
          if(!reviewCurrent())return
          if(!lessons.length)return copyToDraft(advice.proposal)
          void run(async()=>{
            await local({action:'checkLessons',lessons})
            if(reviewCurrent())copyToDraft(advice.proposal)
          })
        }}>Copy proposal into draft</Action></>}
    </div>}
    {w?.response && !w.closed && (!a || w.outcome) && <form onSubmit={e => {
      e.preventDefault()
      if(busy||pendingLesson)return
      const f = new FormData(e.currentTarget)
      saveLesson({type:field(f,'type'),text:field(f,'lesson'),reason:field(f,'why'),outcome:w.outcome??field(f,'rating')})
    }}>
      <h3>Keep a lesson</h3>
      <p>Saving checks for possible changes to your active lessons in this scope. You decide what to replace. For a missed change, use Correct lesson in Review private inputs. Exclude peer content and personal details.</p>
      {pairLesson&&waitingForQuota&&<p role="status">Waiting for relay allowance to check mutual consent. Your lesson stays private.</p>}
      <fieldset className="lesson-fields" disabled={busy||!!pendingLesson}>
        {!a && <label>Your assessment<select name="rating"><option value="accepted">Useful</option><option value="rejected">Needs revision</option></select></label>}
        <label>Scope<select name="type" onChange={e => setPairLesson(e.target.value === 'relationship')}><option value="method">My method</option>{w.mutual && <option value="relationship">Coordination with this peer</option>}</select></label>
        {a && pairLesson && w.mutual && !lesson && <>
          <p>Was evidence overlooked? Choose a starting point or write your own lesson.</p>
          <Action secondary disabled={busy} onClick={() => setLesson(reviewOrder.local)}>My evidence was overlooked</Action>
          <Action secondary disabled={busy} onClick={() => setLesson(reviewOrder.peer)}>{person}’s evidence was overlooked</Action>
        </>}
        <label>What should change?<input name="lesson" value={lesson} onChange={e => setLesson(e.target.value)} maxLength={240} required/></label>
        <label>What did you observe?<input name="why" value={observation} onChange={e=>setObservation(e.target.value)} maxLength={180} required/></label>
        {!pendingLesson&&<Action submit disabled={busy||(pairLesson&&waitingForQuota)}>Save private version</Action>}
      </fieldset>
      {pendingLesson&&<LessonDecision incoming={pendingLesson.draft.text} question={pendingLesson.question} busy={busy} waiting={pairLesson&&waitingForQuota}
        choose={id=>saveLesson(pendingLesson.draft,id)} cancel={()=>setPendingLesson(undefined)}/>}
    </form>}
  </Card>
}

export function Collaboration(props: Props) {
  const { role, w, perform } = props
  const {attention,offerPaused,closing}=props.channel
  const person=contributor(props.channel)
  const draft = useRef<HTMLTextAreaElement>(null)
  return <div className="open-work">
    <Intro eyebrow={role === 'a' ? 'Alex · Requester' : person+' · Contributor'}
      title={role === 'a' ? props.channel.team ? w?.human?'Test email with Sam':'Private work · '+person : 'What would you like to achieve?' : 'What can you help with?'}>
      Work privately, compare evidence and decide what to share. Use invented details only.
    </Intro>
    <div className="workspace">
      <div className="main-column">
        {role==='b'&&attention&&<section className="lesson" aria-label="Private availability">
          <strong>{attention.limit?`Invitations today · ${attention.used} of ${attention.limit}`:'No daily limit set'}</strong>
          {(!w||w.closed||offerPaused)&&!closing&&<form key={attention.limit} onSubmit={e=>{
            e.preventDefault()
            perform({action:'setAttention',limit:Number(new FormData(e.currentTarget).get('limit'))})
          }}>
            <label>Daily invitation limit<select name="limit" defaultValue={attention.limit}>
              <option value="0">Off</option>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}
            </select></label>
            <p className="small">Counts requests shown for review here, including passes. Resets at midnight UTC. Turning it off clears the count. No automatic publication.</p>
            <Action secondary submit>Save private limit</Action>
          </form>}
        </section>}
        {w && !w.closed && <Card title={w.objective || 'Your offer'}><p className="small muted">{expiration(w.expires)}</p>
          {w.criteria && <p>Success · {w.criteria}</p>}
          {w.offer && <blockquote>{person} · {w.offer.text}</blockquote>}
          {w.request && <blockquote>Alex · {w.request.text}</blockquote>}
          {w.response && <blockquote>{person} · {w.response.text}<br/>Source · {w.response.source}</blockquote>}
          {w.clarification && <blockquote>Alex · {w.clarification.question.text}</blockquote>}
          {w.clarification?.answer && <blockquote>{person} · {w.clarification.answer.text}<br/>Source · {w.clarification.answer.source}</blockquote>}
          {w.clarification?.answer === null && <p>{person} declined the follow-up. Treat the missing information as unknown.</p>}
        </Card>}
        <Next {...props} draft={draft}/>
        {w && !w.closed && !w.human && <Action danger onClick={() => perform({ action: 'closeWork' })}>
          {w.response && role === 'b' ? 'Revoke contribution' : 'Close collaboration'}</Action>}
      </div>
      {(!w?.human && !w?.closed) && <aside><Reasoning draft={draft} key={props.revision + '/' + props.notebookEdit} {...props}/></aside>}
    </div>
  </div>
}
