import { AlphaTwo, type Owner } from './alpha-two.tsx'
import { GoalMemory, ReviewContext } from './goal-memory.tsx'
import { interpretNeed } from '../src/requirement.ts'
import { PrivateCheck } from './private-check.tsx'
import { ProposalForm, ChoiceList } from './proposal.tsx'
import { useState } from 'react'
import type { TrialView } from '../src/shared-goal.ts'
import type { Advisor, Organizer, ChannelView } from '../src/contracts.ts'
import { Action, Card, Intro, type Perform } from './shared.tsx'
import { ChannelStatus } from './channel.tsx'

function Learning({trial,perform,w,channel}:{trial:TrialView,perform:Perform,w:Organizer['work'],channel:ChannelView}) {
  const m=trial.learning
  if(!m)return null
  const completed=trial.round==='workshop'&&w?.selection&&!w.closed
  const review=trial.round==='pickup'&&w?.mutual&&!w.request&&!w.closed
  const ready=channel.verified&&!channel.queued&&!channel.paused&&!channel.pending&&!channel.unavailable&&
    !(channel.resumeAt&&channel.resumeAt>Date.now())
  const choose=(choice:import('../src/workshop-learning.ts').LessonAction)=>perform({action:'workshopLesson',choice})
  return <Card title="Private notes for these two exercises">
    <p>Optional. Kept on Alex’s node until the rehearsal ends. No messages, replies or permissions carry over.</p>
    {!w&&<p>Costs today · {m.prices.map((price,i)=>'ABCD'[i]+' €'+price).join(' · ')}</p>}
    {m.limit?<><p>{m.source==='corrected'?'Corrected':'Saved'} limit €{m.limit} · Within budget today {m.affordable||'none'}. Check other requirements yourself.</p>
      {!w&&m.limit===70&&<Action secondary onClick={()=>choose('correctLimit')}>Correct my limit to €50</Action>}
      <Action secondary onClick={()=>choose('forgetLimit')}>Forget my limit</Action></>
      :completed&&<Action secondary onClick={()=>choose('saveLimit')}>Remember my €70 limit</Action>}
    {m.enabled?<><p>Method 2 · Check for a common slot before emailing Sam.</p>
      <Action secondary onClick={()=>choose('restoreManual')}>Restore manual review</Action></>
      :<><p>Method 1 · Review the slots yourself before sending.</p>
        {completed&&<Action secondary onClick={()=>choose('adoptCheck')}>Check for overlap before email</Action>}</>}
    {m.roles?<p>{m.roles} {m.changed&&'That has changed. Lee now checks the van only. Ask Sam about staffing.'}</p>:
      completed&&w.mutual?<Action secondary disabled={!ready} onClick={()=>choose('rememberRoles')}>Remember Lee checked equipment and shifts</Action>:
      review?<Action secondary disabled={!ready} onClick={()=>choose('reviewRoles')}>Review earlier responsibilities</Action>:null}
    <Action secondary onClick={()=>choose('forgetRoles')}>Clear any role note</Action>
  </Card>
}

function Slots({owner,perform,pickup}:{owner:boolean,perform:Perform,pickup:boolean}) {
  const [picked,set]=useState<string[]>([])
  return <Card title={pickup?(owner?'Which pickup slots meet your budget and schedule?':'When is a van available?'):owner?'Which slots meet your budget and seating needs?':'Which slots have both tools and a volunteer?'}>
    <p>{owner?'Keep these checks private.':pickup?'Send these IDs and the source “Vehicle log” to Alex. Only the chosen ID may be shared back.':'Send only these IDs and the source “Tools and volunteer roster” to Alex. Only the chosen ID may be shared back.'}</p>
    {['A','B','C','D'].map(id=><label key={id} className="attest"><input type="checkbox" checked={picked.includes(id)}
      onChange={e=>set(e.target.checked?[...picked,id]:picked.filter(x=>x!==id))}/>Slot {id}</label>)}
    <Action onClick={()=>perform({action:owner?'startGoal':'contribute',options:[...picked].sort().join('')||'none'})}>
      {owner?'Save my checks':'Send my checks'}</Action>
    {!owner && <Action secondary onClick={()=>perform({action:'declineWork'})}>Decline task</Action>}
  </Card>
}

function Availability({perform}:{perform:Perform}) {
  const [tools,setTools]=useState(false)
  const [roster,setRoster]=useState(false)
  const [minutes,setMinutes]=useState(5)
  return <Card title="Can you check both records?">
    <p>Only offer help if you can check both for the repair workshop. Leaving this blank keeps you out of the search.</p>
    <label className="attest"><input type="checkbox" checked={tools} onChange={e=>setTools(e.target.checked)}/>I can check the equipment list</label>
    <label className="attest"><input type="checkbox" checked={roster} onChange={e=>setRoster(e.target.checked)}/>I can check volunteer shifts</label>
    <label>Offer time for one invitation and the work
      <select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>
        {[1,5,10].map(n=><option key={n} value={n}>{n} {n===1?'minute':'minutes'}</option>)}
      </select>
    </label>
    <p>Publish the category and its expiry. You can still decline. The work ends when this time runs out or the workshop closes, whichever comes first.</p>
    <Action disabled={!tools||!roster} onClick={()=>perform({action:'openWindow',minutes,tools,roster})}>Offer to check both</Action>
  </Card>
}

export function SharedGoal({owner,trial,view,channel,perform:submit}:{owner?:Owner,trial:TrialView,view:Organizer|Advisor,channel:ChannelView,perform:Perform}) {
  const draft=useState('')
  const a=view.role==='a', w=view.work, stage=channel.stage, r=trial.review
  const pickup=trial.round==='pickup'
  const choice=trial.choice, proposal=choice?.proposal
  const memory=trial.memory
  const [notice,setNotice]=useState<string>()
  const perform:Perform=(command)=>submit(memory&&'checked' in command?
    {...command,stamp:memory.version}:command)
  const rule=memory?.using&&memory.note?interpretNeed(memory.note.text,memory.note.cue):undefined
  const follow=choice?w?.clarification:undefined
  const label=(id:string)=>id==='revision'&&follow?follow.question.text:proposal?id+' · '+proposal.labels['ABCD'.indexOf(id)]:id
  const person=trial.recipient??'Lee'
  const routes=trial.routes
  const until=Math.min(trial.deadline,w?.expires??Infinity,channel.matchUntil??Infinity)
  const other=routes?.current && routes.current!==channel.team
  const waiting=<p role="status">Waiting for the other participant or delivery.</p>
  function step() {
    if(w?.closed || trial.deadline<=Date.now() || stage==='stopped') return <p>Closed. Past recipients may still have copies.</p>
    if(choice?.invalid)return <p>Cannot verify this proposal. Stop without sharing.</p>
    if(choice && !w && a)return <ProposalForm draft={owner?draft:undefined} perform={perform}/>
    if(owner&&!a&&!w)return null
    if(other && !w)return <p>Finish the current conversation before starting a new search.</p>
    if(!a&&trial.recipient&&!w)return <Availability perform={perform}/>
    if(!w && routes?.criteria)return <Action onClick={()=>perform({action:'startGoal',options:routes.criteria!})}>Use my checks for this route</Action>
    if(!w) return a?<Slots pickup={pickup} owner perform={perform}/>:<Card title="Offer your help">
      <p>Publish general availability. Once you allow a channel, Alex can read {choice?'“I can review a short list of fictional alternatives.”':pickup?'“I can check the van only.”':'“I can check tools and volunteers.”'}</p>
      <Action onClick={()=>perform({action:'publishHelp'})}>Publish availability</Action></Card>
    const receipt=trial.receipt
    if(w.selection)return <Card title={choice?'Supported proposal '+label(w.selection):'Selected slot '+w.selection}><p>{a?'Approved for '+person+'. Check the channel for pending delivery.':'Alex chose this option.'} {choice?'No commitment was made.':'No booking was made.'}</p>
      {a&&receipt&&<div>
        <h3>Sam requested one result</h3>
        {receipt.status==='ready'?<>
          <p>Lee allowed this reply in the original thread. Only the result goes to Sam.</p>
          <p>{receipt.body}</p>
          <Action disabled={channel.pending||channel.paused||channel.queued||!channel.verified||channel.unavailable||!!owner&&!!channel.resumeAt&&channel.resumeAt>Date.now()}
            onClick={()=>perform({action:'sendResult',token:receipt.token})}>Email result to Sam</Action>
        </>:<p role="status">{receipt.status==='sent'?'Result sent to the test mailbox.':
          receipt.status==='stopped'?'The thread changed. No result was sent.':'Delivery uncertain. Do not send again.'}</p>}
      </div>}
    </Card>
    if(w.decision==='declined'||w.declined)return <p>Declined. The goal stays unresolved.</p>
    if(channel.paused || channel.queued || channel.pending)return waiting
    if(other)return <p>Wait for the current contributor. Only a clear refusal frees another invitation.</p>
    if(a&&stage==='idle')return <Action onClick={()=>perform({action:'findWork'})}>Find a contributor</Action>
    if(channel.matchUntil && channel.matchUntil<=Date.now())return <p>Match expired. Choose another route.</p>
    if(a&&stage==='matched')return <Action onClick={()=>perform({action:'requestChannel'})}>Request private channel</Action>
    if(!a&&stage==='review')return <div className="actions">
      <Action onClick={()=>perform({action:'acceptChannel'})}>Allow private channel</Action>
      <Action secondary onClick={()=>perform({action:'declineChannel'})}>Decline channel</Action></div>
    if(stage!=='active')return waiting
    if(a&&!w.offer&&!channel.awaitingOffer)return <Action onClick={()=>perform({action:'inspectWork'})}>Verify and read offer</Action>
    if(!channel.verified)return waiting
    if(a&&w.offer&&!w.invitation)return <Card title={person+'’s offer'}><p>{w.offer.text}</p>
      <Action onClick={()=>perform({action:'offerInvitation'})}>Invite {person}</Action>
      {owner&&<><p>Optional. With Lee’s agreement, {trial.alpha?.edition==='first'?'you can remember that Lee reviewed alternatives for one later exercise':'you can check a previous reviewer note before asking'}. No replies or preferences are retained in the note.</p>
          <Action secondary onClick={()=>perform({action:'inviteHistory'})}>Invite and ask about role history</Action></>}
      {trial.round&&<><p>Optional for both people. Alex may keep a role note for this rehearsal and consult it only with renewed agreement. No answers or permissions are saved.</p>
        <Action secondary onClick={()=>perform({action:'inviteHistory'})}>Invite and ask about role history</Action></>}</Card>
    if(!a&&w.invitation&&!w.decision)return <Card title="Work with Alex?">
      <p>You can still decline the task. {owner?'Neither assistant can read your response.':'No AI.'} Accepting alone excludes role history.</p>
      <Action onClick={()=>perform({action:'acceptHelp'})}>Accept invitation</Action>
      {owner&&w.requestedHistory&&<><p>Alex may {trial.alpha?.edition==='first'?'keep a private note that you reviewed alternatives until the rehearsal ends':'look at a previous note that you reviewed alternatives'}. Your answers are excluded. Withdraw to stop further access here.</p>
        <Action secondary onClick={()=>perform({action:'acceptHistory'})}>Accept and allow role history</Action></>}
      {trial.round&&w.requestedHistory&&<><p>Alex may {pickup?'review the previous role note':'save that you checked equipment and shifts for the second exercise'}. No answers or contact rights. Close the collaboration to stop further use here.</p>
        <Action secondary onClick={()=>perform({action:'acceptHistory'})}>Accept and allow role history</Action></>}
      <Action secondary onClick={()=>perform({action:'refuseHelp'})}>Decline invitation</Action></Card>
    if(a&&w.decision==='accepted'&&!w.request)return <Card title={'Question for '+person}>
      {choice?<p>Share the goal and named alternatives above. Your own choices stay private.</p>:<p>{pickup?'Which equipment pickup slots A–D have a van?':'Which repair workshop slots A–D have tools and a volunteer?'} Only the chosen ID will return. No booking.</p>}
      <Action onClick={()=>perform({action:'askPeer'})}>Send question</Action></Card>
    if(!a&&w.request&&!w.response&&proposal)return <ProposalForm key={w.task} canKeep={trial.alpha?.canKeep} proposal={proposal} perform={perform}/>
    if(!a&&w.request&&!w.response)return <><p>{w.request.text}</p><Slots pickup={pickup} owner={false} perform={perform}/></>
    if(!w.response)return waiting
    const paused=!!channel.resumeAt&&channel.resumeAt>Date.now()
    const consider=(name:string,token?:string)=><Card title="Review a new alternative">
      <p><strong>{name}</strong></p>
      <p>Replace the original list with this name only. Earlier choices no longer count. Lee and Sam must each approve again.</p>
      <PrivateCheck key={JSON.stringify([w.task,name,token])} fromMail={!!token} names={[name]}>
        {checked=><Action disabled={paused||!checked}
          onClick={()=>perform({action:'supportRevision',label:name,checked:true,...(token&&{token})})}>Support and ask Lee</Action>}
      </PrivateCheck>
    </Card>
    if(!follow&&choice?.suggestion)return a?consider(choice.suggestion):<p>Suggested · {choice.suggestion}. Waiting for Alex. No approval yet.</p>
    if(follow){
      if(follow.answer===null)return <p>Revision declined. No further requests.</p>
      if(!follow.answer)return a?waiting:<Card title="Review the revision">
        <p>Only this alternative is under review. Your earlier choices no longer count.</p>
        <p>Alex may share this name with Sam. Only the decision returns to you.</p>
        <label className="attest"><input type="checkbox" checked={notice===follow.id}
          onChange={e=>setNotice(e.target.checked?follow.id:undefined)}/>
          Let Alex email Sam the revision code once if Sam asks.</label>
        <PrivateCheck key={follow.id} fromMail={!choice?.suggestion} names={[follow.question.text]}>
          {checked=><Action disabled={!checked} onClick={()=>perform({action:'acceptRevision',checked:true,follow:follow.id,...(notice===follow.id&&{result:true})})}>Support this revision</Action>}
        </PrivateCheck>
        <Action secondary onClick={()=>perform({action:'refuseRevision'})}>Decline revision</Action>
      </Card>
      if(!a)return <p>You supported this revision. You may still withdraw.</p>
    }
    if(!a)return <p>Shared with Alex · {w.response.text}. You may still withdraw.</p>
    return <Card title="Check the same goal">
      {follow?<p>Lee supports the new alternative. Sam's approval is still required.</p>:<p>{person}’s {choice?'supported alternatives':pickup?'van availability':'staffed and equipped slots'} · {w.response.text}</p>}
      {!follow&&choice?.overlap!==undefined&&<p>{choice.overlap?'Common alternatives · '+choice.overlap:'No common alternative. Stop without emailing Sam.'}</p>}
      {trial.learning?.overlap!==undefined&&<p>{trial.learning.overlap?'Common slots · '+trial.learning.overlap:'No common slot. Stop without emailing Sam.'}</p>}
      {trial.learning?.overlap===''||choice?.overlap===''?null:trial.invitation?<><p>{choice?'One private test email to Sam':'To Sam at the test venue'}</p><p style={{whiteSpace:'pre-line'}}>{trial.invitation}</p>
        <Action disabled={paused} onClick={()=>perform({action:'askVenue'})}>Send one email</Action></>:
        trial.uncertain?<p>Delivery uncertain. Stop here to avoid duplicate contact.</p>:
        <><Action secondary onClick={()=>perform({action:'readVenue'})}>Check test email</Action>
        {r?<><h3>Private reply</h3><p>{r.body}</p>
          {r.suggestion?consider(r.suggestion,r.token):r.option?<><p>Check all three sources. Only the decision goes to {person}. A later withdrawal cannot recall a delivered choice.</p>
            <Action disabled={paused} onClick={()=>perform({action:'shareChoice',option:r.option!,token:r.token})}>Confirm and share {label(r.option)}</Action></>:
            <p>Unresolved. No unique authorized choice. Do not send another request.</p>}</>:
          <p>No reply reviewed yet. Check manually. No reminders will be sent.</p>}</>}
    </Card>
  }
  const task=<>
    {proposal&&!w?.closed&&(follow?<Card title={proposal.goal}>
      <p>Revision 2 · <strong>{follow.question.text}</strong></p>
      <p>Original choices retired. No commitment follows.</p>
    </Card>:<ChoiceList proposal={proposal}/>)}
    <ReviewContext.Provider value={memory&&{version:memory.version,rule}}>{step()}</ReviewContext.Provider>
  </>
  if(owner&&trial.alpha)return <AlphaTwo owner={owner} trial={trial} work={w} organizer={a} channel={channel}
    perform={perform} draft={draft} until={until}>{task}</AlphaTwo>
  return <main className="planetary-main">
    <Intro eyebrow={a?'Organizer · Alex':'Contributor · '+person} title={choice?'Choose together':pickup?'Equipment pickup':'Repair workshop'}>
      <p>{choice?'A nonbinding recommendation. No payments, votes or commitments.':'Choose one slot.'} This route ends at {new Date(until).toLocaleTimeString()}. Fictional exercise only. No booking or AI.</p>
      {a&&!follow&&w?.criteria&&<p>Your private checks · {w.criteria}</p>}
    </Intro>
    {memory&&!w?.closed&&Date.now()<until&&<GoalMemory key={memory.version} memory={memory} perform={perform} finished={!!w?.outcome}/>}
    {routes&&<Card title="Find someone who can check both records">
      <p>Choose a workspace above. Each search publishes the workshop category and deadline on one route. Only a channel request invites someone.</p>
      <ul>{routes.choices.map(c=><li key={c.name}>{c.name} · {c.status}</li>)}</ul>
    </Card>}
    {channel.receiveUntil&&<p>Open to a new invitation until {new Date(channel.receiveUntil).toLocaleTimeString()}.</p>}
    <ChannelStatus channel={channel} organizer={a} perform={perform}/>
    {trial.learning&&<Learning trial={trial} w={w} channel={channel} perform={perform}/>}
    {task}
    {w&&!w.closed&&<Action danger onClick={()=>perform({action:'closeWork'})}>{routes?'Close this route':'Withdraw and close'}</Action>}
  </main>
}
