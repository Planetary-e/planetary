import { accepts, peerAllows, peerAllowsCopy, projectRequest, projectInstructions, resultInstructions, resultMail, stripRequest, withPermission } from './result-mail.ts'
import { alternative, mailSuggestion, openSource, renewed, renewedSource, renewedText, revisionMail,
  suggestionInstructions, suggestionSource, supportsRevision } from './negotiation.ts'
import { encode, inspectProposal, optionIds, proposalMail, proposalOffer, proposalSource, type Proposal, type ProposalView } from './proposal.ts'
import { vanOffer, type Round, type LearningView, type LearningCommand } from './workshop-learning.ts'
import { displayName, type RouteView } from './workshop-routing.ts'
import { createHash, randomUUID } from 'node:crypto'
import { liveWork, type Work, type WorkCommand, type Side } from './collaboration.ts'
import { exact, identifier } from './connection.ts'
import { requireThat } from './policy.ts'
import { alexAddress, samAddress, type mailClient, type Message } from './mail.ts'
import type { Command } from './contracts.ts'

export type TrialCommand = import('./alpha-two.ts').OfferReview | import('./alpha-two.ts').RoleReview | LearningCommand | import('./goal-memory.ts').NoteAction
  | {action:'sendResult',token:string}
  | {action:'suggestAlternative',label:string}
  | {action:'supportRevision',checked:true,stamp?:string,label:string,token?:string}
  | {action:'acceptRevision',result?:true,checked:true,stamp?:string,follow:string}
  | {action:'refuseRevision'}
  | {action:'allowRevision',result?:true,checked:true,stamp?:string,options:string}
  | ({action:'propose', checked:true,stamp?:string,options:string} & Proposal)
  | {action:'inviteHistory'|'acceptHistory'}
  | { action:'openWindow',minutes:number,tools:boolean,roster:boolean }
  | { action:'startGoal', options:string }
  | { action:'contribute',result?:true,keep?:true, options:string, checked?:true,stamp?:string }
  | { action:'offerInvitation' | 'acceptHelp' | 'refuseHelp' | 'publishHelp' | 'askPeer' | 'askVenue' | 'readVenue' }
  | { action:'shareChoice', token:string, option:string }

export type TrialView = {
  alpha?:import('./alpha-two.ts').AlphaView
  receipt?:ReturnType<ReturnType<typeof resultMail>['view']>
  memory?:import('./goal-memory.ts').NoteView
  choice?:ProposalView
  round?:Round, learning?:LearningView
  routes?:RouteView, recipient?:string,
  deadline:number, invitation?:string, sent?:boolean, uncertain?:boolean,
  review?:{ body:string, token:string, option?:string, suggestion?:string }
}

// Only explicit, unqualified permission in this rehearsal can support release.
// A refusal, unknown wording or second reply stops the attempt.
export function assess(goal:string, w:Work, thread:string, replies:Message[], now:number, portable=false,project=false) {
  liveWork(w,now)
  requireThat(w.shared && w.id===goal && !!w.task && !w.outcome && w.decision==='accepted' &&
    !w.declined && !w.clarification && w.response?.model===false && w.request?.model===false)
  const reply=replies[0]
  if (replies.length!==1 || reply.thread!==thread || reply.channel!=='email' ||
      reply.from!==samAddress || reply.to!==alexAddress) return
  const proposal=portable?inspectProposal(w).proposal:undefined
  if(portable && (!proposal || w.response.source===suggestionSource))return
  const wording=portable? /^I checked and support ((?:[A-D], ){0,3}[A-D])\. You may share the choice\.$/i
    : /^Available ((?:[A-D], ){0,3}[A-D])\. You may share the choice\.$/i
  const body=stripRequest(reply.body.trim(),portable&&peerAllows(w))
  const allowed=wording.exec(project&&portable&&body.endsWith(projectRequest)?body.slice(0,-projectRequest.length):body)
  if (!allowed) return
  const approved=allowed[1].toUpperCase().split(', ')
  if (new Set(approved).size!==approved.length) return
  const count=proposal?.labels.length??4
  if(approved.some(id=>'ABCD'.indexOf(id)>=count))return
  const peer=optionIds(w.response.text,count)
  const possible=optionIds(w.criteria!,count).filter(id=>peer.includes(id) && approved.includes(id))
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
    mail?:Pick<ReturnType<typeof mailClient>,'send'|'replies'>, peer='default',round?:Round,portable=false,alpha=false,project=false) {
  requireThat(!project||alpha)
  requireThat(!alpha||portable)
  requireThat(!portable||(!round && peer==='default'))
  const pickup=round==='pickup'
  requireThat(Number.isSafeInteger(deadline) && deadline>Date.now())
  if(role==='a') identifier(thread!)
  const receipt=portable&&role==='a'&&mail&&thread?resultMail(thread,mail,deadline):undefined
  const recipient=displayName(peer)
  const replyBy=(w:Work)=>Math.min(deadline,w.expires)
  // A single replacement, no vote or mail grant survives the change.
  let amendment:{goal:string,task:string,label:string,code:string,original?:Message,attempted:boolean,delivered:boolean}|undefined
  function message(w:Work){
    if(!portable)return invitation(replyBy(w),recipient,round)
    const {proposal,overlap}=inspectProposal(w)
    if(amendment){
      if(proposal && amendment.goal===w.id && amendment.task===w.task && !amendment.attempted && renewed(w) &&
          w.clarification?.question.text===amendment.label)
        return revisionMail(proposal.goal,amendment.label,amendment.code,replyBy(w))+
          (peerAllows(w)?resultInstructions:'')
      return
    }
    if(proposal && overlap && !w.clarification)return proposalMail(proposal,replyBy(w),recipient)+(project?projectInstructions:'')+
      (accepts(w.response?.source,openSource)?suggestionInstructions():'')+(peerAllows(w)?resultInstructions:'')
  }
  let bound:string|undefined, sent=false
  // This check lives only in the session. A changed approval can yield
  // the same winning letter, even when its permissions have changed.
  function evidence(w:Work,body:string){
    return createHash('sha256').update(JSON.stringify([w.response?.text,w.response?.source,body])).digest('hex')
  }
  let confirmed:{id:string,task:string,option:string,evidence:string,until?:number}|undefined
  let pending:{ id:string, revision:number, review:NonNullable<TrialView['review']> }|undefined
  function reviewView(w:Work|undefined,revision:number):TrialView {
    if(role!=='a'||!w||w.closed||w.outcome||deadline<=Date.now()) {
      pending=undefined
      return {deadline}
    }
    const attempted=amendment?amendment.attempted:!!bound
    const delivered=amendment?amendment.delivered:sent
    return {deadline,invitation:attempted?undefined:message(w),sent:delivered,uncertain:attempted&&!delivered,
      review:delivered && bound===w.id && pending?.revision===revision ? pending.review : undefined}
  }
  function view(w:Work|undefined,revision:number):TrialView{
    const review=reviewView(w,revision)
    if(portable)review.choice=inspectProposal(w)
    if(receipt)review.receipt=receipt.view(w)
    return review
  }
  async function act(cmd:Command, w:Work|undefined, revision:number, check:()=>Promise<void>):Promise<Command|undefined> {
    if (['closeWork','retryChannel','pauseSync','resumeSync'].includes(cmd.action)) {
      pending=undefined
      return cmd
    }
    if(cmd.action==='sendResult'){
      exact(cmd,'action,token')
      requireThat(receipt)
      await receipt.send(w,cmd.token,check)
      return
    }
    requireThat(Date.now()<deadline && (!w || w.shared && w.expires<=deadline && !w.closed && !w.outcome))
    if (cmd.action==='propose') {
      exact(cmd,'action,checked,goal,labels,options')
      requireThat(cmd.checked===true)
      requireThat(portable && role==='a'&&!w&&!bound)
      const objective=encode(cmd)
      requireThat(optionIds(cmd.options,cmd.labels.length).length,'Choose at least one alternative you support.')
      return {action:'objective',objective,criteria:cmd.options}
    }
    if (cmd.action==='startGoal') {
      exact(cmd,'action,options')
      requireThat(!portable&&role==='a'&&!w&&!bound)
      optionIds(cmd.options)
      return {action:'objective',objective:pickup?'Choose one equipment pickup slot':'Choose one repair workshop slot',criteria:cmd.options}
    }
    if(cmd.action==='suggestAlternative'){
      exact(cmd,'action,label')
      const proposal=inspectProposal(w).proposal
      requireThat(portable && role==='b' && proposal && w?.request && !w.response)
      return {action:'replyWork',model:false,text:alternative(cmd.label,proposal.labels),source:suggestionSource}
    }
    if(cmd.action==='supportRevision'){
      exact(cmd,cmd.token===undefined?'action,checked,label':'action,checked,label,token')
      requireThat(cmd.checked===true)
      const {proposal,suggestion}=inspectProposal(w)
      requireThat(portable && role==='a' && w?.response && w.task && !w.clarification &&
        !amendment && proposal && thread && mail)
      const label=alternative(cmd.label,proposal.labels)
      const prior=pending
      pending=undefined
      let original:Message|undefined
      if(suggestion){
        requireThat(!bound && cmd.token===undefined && suggestion===label)
        await check()
      }else{
        requireThat(bound===w.id && sent && accepts(w.response.source,openSource) &&
          prior?.revision===revision && prior.review.token===cmd.token && prior.review.suggestion===label)
        await check()
        const replies=await mail.replies(thread,'email')
        requireThat(mailSuggestion(replies,thread,proposal.labels)===label && replies[0].id===prior.id,
          'The suggestion changed. Stop and review the thread.')
        original={...replies[0]}
      }
      liveWork(w,Date.now())
      amendment={goal:w.id,task:w.task,label,original,code:randomUUID().slice(0,8),attempted:false,delivered:false}
      return {action:'clarifyWork',model:false,text:label}
    }
    if(cmd.action==='acceptRevision'||cmd.action==='refuseRevision'){
      requireThat(portable && role==='b' && w?.clarification && inspectProposal(w).proposal)
      if(cmd.action==='refuseRevision'){
        exact(cmd,'action')
        return {action:'declineClarification'}
      }
      exact(cmd,cmd.result===undefined?'action,checked,follow':'action,checked,follow,result')
      requireThat(cmd.checked===true && cmd.follow===w.clarification.id)
      return {action:'answerWork',model:false,text:renewedText,source:withPermission(renewedSource,cmd.result)}
    }
    if (cmd.action==='contribute'||cmd.action==='allowRevision') {
      const keep=cmd.action==='contribute'?cmd.keep:undefined
      requireThat(keep===undefined||project&&keep===true)
      exact(cmd,portable?'action,checked,'+(keep?'keep,':'')+'options'+(cmd.result===undefined?'':',result'):'action,options')
      requireThat(role==='b' && (portable||cmd.action==='contribute'))
      if(portable){
        requireThat(cmd.checked===true)
        const {proposal}=inspectProposal(w)
        requireThat(proposal && w?.request && optionIds(cmd.options,proposal.labels.length).length)
        return {action:'replyWork',model:false,text:cmd.options,source:withPermission(cmd.action==='allowRevision'?openSource:proposalSource,cmd.result,keep)}
      }
      optionIds(cmd.options)
      return {action:'replyWork',model:false,text:cmd.options,source:pickup?'Vehicle log. Share only the chosen ID.':'Tools and volunteer roster. Share only the chosen ID.'}
    }
    if (cmd.action==='shareChoice') exact(cmd,'action,option,token')
    else exact(cmd,'action')
    switch(cmd.action) {
      case 'publishHelp': return {action:'offerWork',model:false,text:portable?proposalOffer:pickup?vanOffer:'I can check tools and volunteers.'}
      case 'inviteHistory':
        requireThat((round||alpha) && role==='a')
        return {action:'inviteWork',history:true}
      case 'acceptHistory':
        requireThat((round||alpha) && role==='b' && w?.requestedHistory)
        return {action:'decideWork',history:true,accept:true}
      case 'offerInvitation': return {action:'inviteWork',history:false}
      case 'acceptHelp': case 'refuseHelp': return {action:'decideWork',history:false,accept:cmd.action==='acceptHelp'}
      case 'askPeer':
        if(portable){
          requireThat(role==='a' && w?.objective && inspectProposal(w).proposal && w.offer && (alpha||w.offer.text===proposalOffer) && w.offer.model===false)
          return {action:'askWork',model:false,text:w.objective}
        }
        return {action:'askWork',model:false,text:pickup?'Which equipment pickup slots A–D have a van? Only the chosen ID will return. No booking.':'Which repair workshop slots A–D have tools and a volunteer? Only the chosen ID will return. No booking.'}
      case 'findWork': case 'requestChannel': case 'acceptChannel': case 'declineChannel':
      case 'inspectWork': case 'declineWork': return cmd
    }
    requireThat((cmd.action==='askVenue'||cmd.action==='readVenue'||cmd.action==='shareChoice') &&
      role==='a' && thread && mail && w?.response?.model===false && w.task)
    const previous=pending
    pending=undefined
    if(amendment){
      const change=amendment
      requireThat(change.goal===w.id && change.task===w.task && renewed(w) && w.clarification?.question.text===change.label)
      if(cmd.action==='askVenue'){
        const body=message(w)
        requireThat(body && !change.attempted)
        await check()
        if(change.original){
          const latest=await mail.replies(thread,'email')
          requireThat(latest.length===1 && latest[0].id===change.original.id && latest[0].body===change.original.body,
            'The original suggestion changed. Do not send again.')
        }
        liveWork(w,Date.now())
        change.attempted=true
        bound=w.id
        await mail.send({thread,id:change.original?randomUUID():thread,channel:'email',from:alexAddress,to:samAddress,body,
          ...(change.original&&{reviewedReply:change.original.id})})
        change.delivered=true
        return
      }
      requireThat(change.delivered && bound===w.id)
      if(cmd.action==='shareChoice'){
        requireThat(previous?.review.token===cmd.token && previous.revision===revision &&
          cmd.option==='revision' && previous.review.option==='revision')
        await check()
      }
      const replies=await mail.replies(thread,'email')
      liveWork(w,Date.now())
      const approved=supportsRevision(replies,thread,change.code,change.original,peerAllows(w))
      const last=replies.at(-1)
      if(cmd.action==='readVenue'){
        if(last && last.id!==change.original?.id)pending={id:last.id,revision,review:{
          body:last.body,token:randomUUID(),option:approved?'revision':undefined}}
        return
      }
      requireThat(approved && previous?.id===last?.id,'The decision changed. Stop and review the thread.')
      receipt?.prepare(w,'revision',replies,change.code)
      return {action:'reviewWork',accept:true,reason:'revision'}
    }
    if (cmd.action==='askVenue') {
      const body=message(w)
      requireThat(!bound,'A request has already been attempted. Do not send again.')
      requireThat(body,'No common alternative. Stop before contacting Sam.')
      await check()
      liveWork(w,Date.now())
      bound=w.id
      await mail.send({thread,id:thread,channel:'email',from:alexAddress,to:samAddress,body})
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
    const option=assess(bound,w,thread,replies,Date.now(),portable,project)
    if(cmd.action==='readVenue') {
      const p=portable && accepts(w.response.source,openSource) && inspectProposal(w).proposal
      const suggestion=p?mailSuggestion(replies,thread,p.labels):undefined
      if(replies.length)pending={id:replies[0].id,revision,review:{body:replies.at(-1)!.body,option,suggestion,token:randomUUID()}}
      return
    }
    requireThat(cmd.action==='shareChoice' && option && previous?.id===replies[0].id && option===cmd.option,
      'The evidence changed. Review the reply again.')
    requireThat(previous.review.body===replies[0].body,'The email changed. Check again.')
    const agreed=project&&peerAllowsCopy(w)&&stripRequest(replies[0].body.trim(),peerAllows(w)).endsWith(projectRequest)
    if(alpha)confirmed={id:previous.id,task:w.task,option,evidence:evidence(w,previous.review.body),until:agreed?Date.now()+86400000:undefined}
    receipt?.prepare(w,option,replies)
    return {action:'reviewWork',accept:true,reason:option} satisfies WorkCommand
  }
  // The same owner's temporary project view may show only the already
  // confirmed letter. A second email or a changed thread stops redisplay.
  async function verifyChoice(w:Work){
    requireThat(role==='a'&&alpha&&portable&&mail&&thread&&bound===w.id&&sent&&
      !amendment&&w.outcome==='accepted'&&w.selection&&Date.now()<deadline)
    const replies=await mail.replies(thread,'email')
    const original={...w,outcome:undefined}
    requireThat(confirmed&&confirmed.id===replies[0]?.id&&confirmed.task===w.task&&confirmed.option===w.selection&&
      confirmed.evidence===evidence(w,replies[0].body)&&assess(w.id,original,thread,replies,Date.now(),true,project)===w.selection,
      'The original reply is no longer the sole approval. Keep the private plan.')
    if(project&&confirmed.until&&peerAllowsCopy(w)&&
      stripRequest(replies[0].body.trim(),peerAllows(w)).endsWith(projectRequest))return confirmed.until
  }
  return {act,view,verifyChoice}
}
