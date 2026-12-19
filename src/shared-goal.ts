import { vanOffer, type Round, type LearningView, type LearningCommand } from './workshop-learning.ts'
import { displayName, type RouteView } from './workshop-routing.ts'
import { randomUUID } from 'node:crypto'
import { liveWork, type Work, type WorkCommand, type Side } from './collaboration.ts'
import { exact, identifier } from './connection.ts'
import { requireThat } from './policy.ts'
import { alexAddress, samAddress, type mailClient, type Message } from './mail.ts'
import type { Command } from './contracts.ts'

export type TrialCommand = LearningCommand
  | {action:'inviteHistory'|'acceptHistory'}
  | { action:'openWindow',minutes:number,tools:boolean,roster:boolean }
  | { action:'startGoal' | 'contribute', options:string }
  | { action:'offerInvitation' | 'acceptHelp' | 'refuseHelp' | 'publishHelp' | 'askPeer' | 'askVenue' | 'readVenue' }
  | { action:'shareChoice', token:string, option:string }

export type TrialView = {
  round?:Round, learning?:LearningView
  routes?:RouteView, recipient?:string,
  deadline:number, invitation?:string, sent?:boolean, uncertain?:boolean,
  review?:{ body:string, token:string, option?:string }
}

function options(value:string) {
  requireThat(typeof value==='string' && /^(?:A?B?C?D?|none)$/.test(value) && value.length>0)
  return value==='none' ? [] : [...value]
}

// Only explicit, unqualified permission in this rehearsal can support release.
// A refusal, unknown wording or second reply stops the attempt.
export function assess(goal:string, w:Work, thread:string, replies:Message[], now:number) {
  liveWork(w,now)
  requireThat(w.shared && w.id===goal && !!w.task && !w.outcome && w.decision==='accepted' &&
    !w.declined && !w.clarification && w.response?.model===false && w.request?.model===false)
  const reply=replies[0]
  if (replies.length!==1 || reply.thread!==thread || reply.channel!=='email' ||
      reply.from!==samAddress || reply.to!==alexAddress) return
  const allowed=/^Available ((?:[A-D], ){0,3}[A-D])\. You may share the choice\.$/i.exec(reply.body.trim())
  if (!allowed) return
  const venue=allowed[1].toUpperCase().split(', ')
  if (new Set(venue).size!==venue.length) return
  const staffed=options(w.response.text)
  const possible=options(w.criteria!).filter(id=>staffed.includes(id) && venue.includes(id))
  if (possible.length===1) return possible[0]
}

export function invitation(deadline:number,recipient='Lee',round?:Round) {
  return (round==='pickup'
    ? 'Alex here. For one fictional equipment pickup, which slots A, B, C or D have loading access and a volunteer? '
    : 'Alex here. For one fictional repair workshop, which slots A, B, C or D are available? ') +
    'I will read your reply privately. Only the chosen letter may go to '+recipient+'. No booking, AI or reuse. ' +
    'Reply by '+new Date(deadline).toISOString()+'. Participation is optional. Ignore, decline or withdraw by reply before confirmation. '+
    'No reminders. If you agree, use this wording with your own letters, for example “Available A, D. You may share the choice.”'
}

// One pre-consented synthetic mailbox and one goal for the lifetime of this
// trial. No reload of a saved work record can mint another mail authorization.
export function sharedGoal(role:Side, deadline:number, thread?:string,
    mail?:Pick<ReturnType<typeof mailClient>,'send'|'replies'>, peer='default',round?:Round) {
  const pickup=round==='pickup'
  requireThat(Number.isSafeInteger(deadline) && deadline>Date.now())
  if(role==='a') identifier(thread!)
  const recipient=displayName(peer)
  const replyBy=(w:Work)=>Math.min(deadline,w.expires)
  let bound:string|undefined, sent=false
  let pending:{ id:string, revision:number, review:NonNullable<TrialView['review']> }|undefined
  function view(w:Work|undefined,revision:number):TrialView {
    if(role!=='a'||!w||w.closed||w.outcome||deadline<=Date.now()) {
      pending=undefined
      return {deadline}
    }
    return {deadline,invitation:bound?undefined:invitation(replyBy(w),recipient,round),sent,uncertain:!!bound&&!sent,
      review:sent && bound===w.id && pending?.revision===revision ? pending.review : undefined}
  }
  async function act(cmd:Command, w:Work|undefined, revision:number, check:()=>Promise<void>):Promise<Command|undefined> {
    if (['closeWork','retryChannel','pauseSync','resumeSync'].includes(cmd.action)) {
      pending=undefined
      return cmd
    }
    requireThat(Date.now()<deadline && (!w || w.shared && w.expires<=deadline && !w.closed && !w.outcome))
    if (cmd.action==='startGoal') {
      exact(cmd,'action,options')
      requireThat(role==='a'&&!w&&!bound)
      options(cmd.options)
      return {action:'objective',objective:pickup?'Choose one equipment pickup slot':'Choose one repair workshop slot',criteria:cmd.options}
    }
    if (cmd.action==='contribute') {
      exact(cmd,'action,options')
      requireThat(role==='b')
      options(cmd.options)
      return {action:'replyWork',model:false,text:cmd.options,source:pickup?'Vehicle log. Share only the chosen ID.':'Tools and volunteer roster. Share only the chosen ID.'}
    }
    if (cmd.action==='shareChoice') exact(cmd,'action,option,token')
    else exact(cmd,'action')
    switch(cmd.action) {
      case 'publishHelp': return {action:'offerWork',model:false,text:pickup?vanOffer:'I can check tools and volunteers.'}
      case 'inviteHistory':
        requireThat(round && role==='a')
        return {action:'inviteWork',history:true}
      case 'acceptHistory':
        requireThat(round && role==='b' && w?.requestedHistory)
        return {action:'decideWork',history:true,accept:true}
      case 'offerInvitation': return {action:'inviteWork',history:false}
      case 'acceptHelp': case 'refuseHelp': return {action:'decideWork',history:false,accept:cmd.action==='acceptHelp'}
      case 'askPeer': return {action:'askWork',model:false,text:pickup?'Which equipment pickup slots A–D have a van? Only the chosen ID will return. No booking.':'Which repair workshop slots A–D have tools and a volunteer? Only the chosen ID will return. No booking.'}
      case 'findWork': case 'requestChannel': case 'acceptChannel': case 'declineChannel':
      case 'inspectWork': case 'declineWork': return cmd
    }
    requireThat((cmd.action==='askVenue'||cmd.action==='readVenue'||cmd.action==='shareChoice') &&
      role==='a' && thread && mail && w?.response?.model===false && w.task)
    const previous=pending
    pending=undefined
    if (cmd.action==='askVenue') {
      requireThat(!bound)
      await check()
      liveWork(w,Date.now())
      bound=w.id
      await mail.send({thread,id:thread,channel:'email',from:alexAddress,to:samAddress,body:invitation(replyBy(w),recipient,round)})
      sent=true
      return
    }
    requireThat(sent && bound===w.id)
    if(cmd.action==='shareChoice') {
      requireThat(previous?.review.token===cmd.token && previous?.revision===revision &&
        previous.review.option && cmd.option===previous.review.option)
      await check()
    }
    const replies=await mail.replies(thread,'email')
    const option=assess(bound,w,thread,replies,Date.now())
    if(cmd.action==='readVenue') {
      if(replies.length) pending={id:replies[0].id,revision,review:{body:replies.at(-1)!.body,option,token:randomUUID()}}
      return
    }
    requireThat(cmd.action==='shareChoice' && option && previous?.id===replies[0].id && option===cmd.option,
      'The evidence changed. Review the reply again.')
    return {action:'reviewWork',accept:true,reason:option} satisfies WorkCommand
  }
  return {act,view}
}
