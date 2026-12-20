import { randomUUID } from 'node:crypto'
import type { Work } from './collaboration.ts'
import { alexAddress, samAddress, type Message, type mailClient } from './mail.ts'
import { requireThat } from './policy.ts'

export const proposalSource='My supported alternatives. Return only the chosen ID.'
export const openSource='Return one chosen ID or ask once about a new alternative.'
export const renewedSource='Share only the decision for this revision.'
const projectPermission=' Keep option offline for this project for up to 24h.'
export const projectRequest=' Keep the choice in this project for up to 24 hours.'
export const projectInstructions='\nOptional. Only if everyone agrees, Alex may keep just the chosen option offline in this project for up to 24 hours from confirmation, including after closure. No AI, export or other use. Withdraw before confirmation. Saved copies cannot be recalled remotely. To allow this, append this exact sentence before any receipt request.'+projectRequest
const peerPermission=' Sam may get one result.'
export const resultRequest=' Email me the result once.'
export const resultInstructions='\nOptional. You can request one result in this thread. Reply again before it is sent to cancel. To request it, append this sentence to your approval.'+resultRequest

export function withPermission(source:string,allowed?:true,keep?:true){
  requireThat(allowed===undefined||allowed===true)
  requireThat(keep===undefined||keep===true&&source===proposalSource)
  return source+(allowed?peerPermission:'')+(keep?projectPermission:'')
}

export function accepts(source:string|undefined,base:string){
  return source===base||source===base+peerPermission||base===proposalSource&&
    (source===base+projectPermission||source===base+peerPermission+projectPermission)
}

export function peerAllows(w:Work){
  const approval=w.clarification?w.clarification.answer:w.response
  const eligible=w.clarification?[renewedSource]:[openSource,proposalSource]
  return approval?.model===false&&eligible.some(source=>approval.source===source+peerPermission||
    source===proposalSource&&approval.source===source+peerPermission+projectPermission)
}

export function peerAllowsCopy(w:Work){
  return !w.clarification&&w.response?.model===false&&accepts(w.response.source,proposalSource)&&
    w.response.source.endsWith(projectPermission)
}

export function stripRequest(body:string,permitted:boolean){
  return permitted&&body.endsWith(resultRequest)?body.slice(0,-resultRequest.length):body
}

// Prepared only from an already validated decision. Neither this grant nor
// the reply is persisted. Reopening a work record cannot issue another email.
export function resultMail(thread:string,mail:Pick<ReturnType<typeof mailClient>,'send'|'replies'>,deadline:number){
  type Status='ready'|'uncertain'|'sent'|'stopped'
  let grant:{goal:string,task:string,follow?:string,option:string,body:string,token:string,
    expected:Message[],status:Status}|undefined
  function prepare(w:Work,option:string,replies:Message[],code?:string){
    grant=undefined
    if(!peerAllows(w)||!replies.at(-1)?.body.trim().endsWith(resultRequest))return
    requireThat(w.task&&!!code===!!w.clarification)
    const result=code?'revision '+code:'option '+option
    grant={goal:w.id,task:w.task,option,follow:w.clarification?.id,token:randomUUID(),
      expected:replies.map(r=>({...r})),status:'ready',
      body:'Alex here. Our nonbinding recommendation is '+result+'. No action or reply needed.'}
  }
  function view(w:Work|undefined){
    if(!grant||!w||!w.shared||w.closed||w.declined||w.decision!=='accepted'||w.outcome!=='accepted'||w.id!==grant.goal||
      w.task!==grant.task||w.selection!==grant.option||w.clarification?.id!==grant.follow||
      !peerAllows(w)||Date.now()>=Math.min(w.expires,deadline))return
    const {status,body,token}=grant
    return {status,body,token}
  }
  async function send(w:Work|undefined,token:string,check:()=>Promise<void>){
    const current=grant
    requireThat(current&&w&&view(w)?.status==='ready'&&token===current.token)
    await check()
    const replies=await mail.replies(thread,'email')
    const same=replies.length===current.expected.length&&replies.every((r,i)=>{
      const original=current.expected[i]
      return r.id===original.id&&r.body===original.body&&r.channel==='email'&&r.thread===thread&&
        r.from===samAddress&&r.to===alexAddress
    })
    if(!same)current.status='stopped'
    requireThat(same,'The reply changed. No result was sent.')
    requireThat(view(w)?.token===token&&current.status==='ready')
    current.status='uncertain'
    await mail.send({thread,id:randomUUID(),channel:'email',from:alexAddress,to:samAddress,
      body:current.body,reviewedReply:replies.at(-1)!.id})
    current.status='sent'
  }
  return {prepare,view,send}
}
