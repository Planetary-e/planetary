import { useState } from 'react'
import type { TrialView } from '../src/shared-goal.ts'
import type { Advisor, Organizer, ChannelView } from '../src/contracts.ts'
import { Action, Card, Intro, type Perform } from './shared.tsx'
import { ChannelStatus } from './channel.tsx'

function Slots({owner,perform}:{owner:boolean,perform:Perform}) {
  const [picked,set]=useState<string[]>([])
  return <Card title={owner?'Which slots meet your budget and seating needs?':'Which slots have both tools and a volunteer?'}>
    <p>{owner?'Keep these checks private.':'Send only these IDs and the source “Tools and volunteer roster” to Alex. Only the chosen ID may be shared back.'}</p>
    {['A','B','C','D'].map(id=><label key={id} className="attest"><input type="checkbox" checked={picked.includes(id)}
      onChange={e=>set(e.target.checked?[...picked,id]:picked.filter(x=>x!==id))}/>Slot {id}</label>)}
    <Action onClick={()=>perform({action:owner?'startGoal':'contribute',options:[...picked].sort().join('')||'none'})}>
      {owner?'Save my checks':'Send my checks'}</Action>
    {!owner && <Action secondary onClick={()=>perform({action:'declineWork'})}>Decline task</Action>}
  </Card>
}

export function SharedGoal({trial,view,channel,perform}:{trial:TrialView,view:Organizer|Advisor,channel:ChannelView,perform:Perform}) {
  const a=view.role==='a', w=view.work, stage=channel.stage, r=trial.review
  const waiting=<p role="status">Waiting for the other participant or delivery.</p>
  function step() {
    if(w?.closed || trial.deadline<=Date.now() || stage==='stopped') return <p>Closed. Past recipients may still have copies.</p>
    if(!w) return a?<Slots owner perform={perform}/>:<Card title="Offer your help">
      <p>Publish general availability. Once you allow a channel, Alex can read “I can check tools and volunteers.”</p>
      <Action onClick={()=>perform({action:'publishHelp'})}>Publish availability</Action></Card>
    if(w.selection)return <Card title={'Selected slot '+w.selection}><p>{a?'Approved for Lee. Check the channel for pending delivery.':'Alex chose this option.'} No booking was made.</p></Card>
    if(w.decision==='declined'||w.declined)return <p>Declined. The goal stays unresolved.</p>
    if(channel.paused || channel.queued || channel.pending)return waiting
    if(a&&stage==='idle')return <Action onClick={()=>perform({action:'findWork'})}>Find a contributor</Action>
    if(a&&stage==='matched')return <Action onClick={()=>perform({action:'requestChannel'})}>Request private channel</Action>
    if(!a&&stage==='review')return <div className="actions">
      <Action onClick={()=>perform({action:'acceptChannel'})}>Allow private channel</Action>
      <Action secondary onClick={()=>perform({action:'declineChannel'})}>Decline channel</Action></div>
    if(stage!=='active')return waiting
    if(a&&!w.offer&&!channel.awaitingOffer)return <Action onClick={()=>perform({action:'inspectWork'})}>Verify and read offer</Action>
    if(!channel.verified)return waiting
    if(a&&w.offer&&!w.invitation)return <Card title="Lee’s offer"><p>{w.offer.text}</p>
      <Action onClick={()=>perform({action:'offerInvitation'})}>Invite Lee</Action></Card>
    if(!a&&w.invitation&&!w.decision)return <Card title="Work with Alex?">
      <p>You can still decline the task. No AI or relationship history.</p>
      <Action onClick={()=>perform({action:'acceptHelp'})}>Accept invitation</Action>
      <Action secondary onClick={()=>perform({action:'refuseHelp'})}>Decline invitation</Action></Card>
    if(a&&w.decision==='accepted'&&!w.request)return <Card title="Question for Lee">
      <p>Which repair workshop slots A–D have tools and a volunteer? Only the chosen ID will return. No booking.</p>
      <Action onClick={()=>perform({action:'askPeer'})}>Send question</Action></Card>
    if(!a&&w.request&&!w.response)return <><p>{w.request.text}</p><Slots owner={false} perform={perform}/></>
    if(!w.response)return waiting
    if(!a)return <p>Shared with Alex · {w.response.text}. You may still withdraw.</p>
    const paused=!!channel.resumeAt&&channel.resumeAt>Date.now()
    return <Card title="Check the same goal">
      <p>Lee’s staffed and equipped slots · {w.response.text}</p>
      {trial.invitation?<><p>To Sam at the test venue</p><p>{trial.invitation}</p>
        <Action disabled={paused} onClick={()=>perform({action:'askVenue'})}>Send one email</Action></>:
        trial.uncertain?<p>Delivery uncertain. Stop here to avoid duplicate contact.</p>:
        <><Action secondary onClick={()=>perform({action:'readVenue'})}>Check test email</Action>
        {r?<><h3>Private reply</h3><p>{r.body}</p>
          {r.option?<><p>Check all three sources. Only this ID goes to Lee. A later withdrawal cannot recall a delivered choice.</p>
            <Action disabled={paused} onClick={()=>perform({action:'shareChoice',option:r.option!,token:r.token})}>Confirm and share {r.option}</Action></>:
            <p>Unresolved. No unique authorized choice. Do not send another request.</p>}</>:
          <p>No reply reviewed yet. Check manually. No reminders will be sent.</p>}</>}
    </Card>
  }
  return <main className="planetary-main">
    <Intro eyebrow={a?'Organizer · Alex':'Contributor · Lee'} title="Repair workshop">
      <p>Choose one slot by {new Date(trial.deadline).toLocaleTimeString()}. Fictional exercise only. No booking or AI.</p>
      {a&&w?.criteria&&<p>Your budget and seating checks · {w.criteria}</p>}
    </Intro>
    <ChannelStatus channel={channel} organizer={a} perform={perform}/>
    {step()}
    {w&&!w.closed&&<Action danger onClick={()=>perform({action:'closeWork'})}>Withdraw and close</Action>}
  </main>
}
