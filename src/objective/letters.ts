import { randomBytes, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { alexAddress, isMessageBody, mailboxWindow, samAddress, sendLoopbackEmail } from '../mail.ts'
import { mailbox } from '../mailbox.ts'
import { requireThat } from '../policy.ts'

type Letter = {status:'reply'|'declined'|'withdrawn', text:string}

// This fictional actor sees only the approved question. She can discuss a
// public pilot but cannot commit her employer to a partnership or purchase.
function mira(question:string) {
  if (!/\b(?:pilot|trial|commercial|customer|business)\b/i.test(question))
    return 'Mira here. Could you clarify which part of the project needs a commercial perspective?'
  return 'I can discuss one public pilot for 20 minutes on Friday. I cannot promise funding or a contract. Please keep this between us. — Mira'
}

// Disposable synthetic transport only. The caller must authorize the exact
// question first. A reply is private text for owner review, never a grant.
export async function correspond(question:string, signal:AbortSignal,
  actor:(question:string)=>string=mira):Promise<Letter> {
  signal.throwIfAborted()
  requireThat(isMessageBody(question))
  const thread=randomUUID()
  const ref={thread,channel:'email' as const,expires:Date.now()+mailboxWindow}
  const secret=randomBytes(32).toString('hex')
  const db=new DatabaseSync(':memory:')
  try {
    const box=await mailbox(db,0,secret)
    try {
      signal.throwIfAborted()
      requireThat(box.connection('invite',ref).status==='pending')
      // The scripted recipient opts in to receive one question on this thread.
      box.decide(thread,'email','accept')
      await sendLoopbackEmail(box.smtpPort,secret,{id:thread,thread,channel:'email',
        from:alexAddress,to:samAddress,body:question})
      signal.throwIfAborted()
      const inbox=box.inbox()
      requireThat(inbox.length===1 && inbox[0].thread===thread &&
        box.connection('check',ref).status==='connected')
      const answer=actor(inbox[0].body.trim())
      signal.throwIfAborted()
      requireThat(isMessageBody(answer))
      await box.reply(thread,'email',answer)
      signal.throwIfAborted()
      const replies=box.replies(thread,'email')
      requireThat(replies.length===1 && replies[0].thread===thread)
      const text=replies[0].body.trim()
      // Reserved whole-message controls on this test route. Natural language
      // (even "yes") has no implicit effect on permissions or commitments.
      if (text==='WITHDRAW' || text==='DECLINE') {
        box.decide(thread,'email','disconnect')
        return {status:text==='WITHDRAW'?'withdrawn':'declined',text:''}
      }
      return {status:'reply',text}
    } finally {
      try { box.connection('close',ref) } finally { await box.close() }
      signal.throwIfAborted()
    }
  } finally { db.close() }
}
