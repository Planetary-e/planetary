import { reviewRequest } from './relationships.ts'
import { randomBytes,randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { alexAddress,samAddress,mailboxWindow,sendLoopbackEmail } from '../mail.ts'
import { mailbox } from '../mailbox.ts'
import { requireThat } from '../policy.ts'
import type { Contact } from './contract.ts'
import { listingById } from './owner.ts'

// Fictional contributors control these replies independently of owner planning.
// No objective, other recipients, portfolio, labels or model prompt enter here.
const offers:Record<string,string>={
  vale:'Vale Lab reserves two researcher hours next week to reproduce one public fault trace. No private dataset.',
  estela:'Estela can host a third test site in week two with synthetic data only. The board has not signed a partnership.',
  cedar:'Two independent EU institutions are required. No waiver. File a two-page concept note before day 21.',
  power:'Nine households want a quote. None has ordered. The supplier minimum is not yet met.',
  street:'I can host a 45-minute accessible library session on Thursday for up to 18 households. No names will be collected.',
  coop:'I will check the warranty on Friday. Do not collect deposits or recommend a product before review.',
  field:'I can test the public package on Linux on Tuesday and return a reproducible installation log.',
  access:'I can inspect the venue entrance tomorrow. I cannot certify the lift.'
}
function respond(id:string,text:string){
  const listing=listingById(id)
  requireThat(listing&&(listing.message===text||listing.message+reviewRequest===text))
  if(id==='fjord')return 'Declined. No time for a review this month. Please do not follow up.'
  requireThat(Object.hasOwn(offers,id))
  // Only these synthetic participants explicitly allow this extra use.
  return offers[id]+(text.endsWith(reviewRequest)&&['vale','field'].includes(id)?grant:'')
}
const grant=' You may record a private delivery outcome for this role for seven days.'
export type Exchange=(contact:Contact,signal:AbortSignal)=>Promise<'declined'|'committed'|'reviewable'>
export const exchange:Exchange=async({id,message,channel},signal)=>{
  const listing=listingById(id)
  requireThat(listing&&listing.channel===channel&&(listing.message===message||listing.message+reviewRequest===message))
  signal.throwIfAborted()
  if(channel==='Local peer'){
    if(respond(id,message).endsWith(grant))return 'reviewable'
    return id==='fjord'?'declined':'committed'
  }
  const db=new DatabaseSync(':memory:')
  const secret=randomBytes(32).toString('hex')
  try{
    const box=await mailbox(db,0,secret)
    const thread=randomUUID()
    const ref={thread,channel:'email' as const,expires:Date.now()+mailboxWindow}
    try{
      signal.throwIfAborted()
      requireThat(box.connection('invite',ref).status==='pending')
      // The simulated agentless participant opts into this thread only.
      box.decide(thread,'email','accept')
      await sendLoopbackEmail(box.smtpPort,secret,{id:thread,thread,channel:'email',from:alexAddress,to:samAddress,body:message})
      signal.throwIfAborted()
      const inbox=box.inbox()
      requireThat(inbox.length===1&&inbox[0].thread===thread)
      const answer=respond(id,inbox[0].body.trim())
      await box.reply(thread,'email',answer)
      signal.throwIfAborted()
      const replies=box.replies(thread,'email')
      requireThat(replies.length===1&&replies[0].body.trim()===answer)
      return answer.endsWith(grant)?'reviewable':'committed'
    }finally{
      try{box.connection('close',ref)}finally{await box.close()}
    }
  }finally{db.close()}
}

// Participants allow this public synthetic summary only for the current exercise.
export function commitment(id:string){
  requireThat(Object.hasOwn(offers,id))
  return offers[id]
}
