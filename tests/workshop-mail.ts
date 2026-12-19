import { proposalMail, type Proposal } from '../src/proposal.ts'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { testMail } from '../scripts/shared-goal.ts'
import { invitation } from '../src/shared-goal.ts'
import { alexAddress, samAddress, wireMessageId } from '../src/mail.ts'

const clock=()=>Math.round(performance.now())
export const runMail=(config:object)=>new Promise<void>((resolve,reject)=>{
  const child=execFile('python3',['tests/ordinary-mail.py'],error=>{
    if(error)reject(Error(error.code===23?'Mail consent expired or withdrawn':'SMTP client failed'))
    else resolve()
  })
  child.stdin!.end(JSON.stringify(config))
})
type Mail=Awaited<ReturnType<typeof testMail>>
export function reply(dir:string,m:Mail,body:string) {
  return runMail({...m.account,inbox:join(dir,'inbox'),body})
}
export function answer(ids:string){return ids==='decline'?'No thanks. VENUE_REFUSAL':'Available '+[...ids].join(', ')+'. You may share the choice.'}

// The manual team communicates by plain email alone. Two isolated test
// accounts use different SMTP ports and credentials for the two contacts.
export async function manual(root:string,checks:string,staff:string,available:string,pickup=false,proposal?:Proposal) {
  const start=clock(),deadline=Date.now()+600000
  const venue=await testMail(join(root,'venue'),deadline)
  const peer=await testMail(join(root,'peer'),deadline)
  const setup=clock()-start
  async function send(to:Mail,body:string,id=to.thread) {
    await runMail({address:alexAddress,root:samAddress,port:to.account.port,password:to.secret,
      id:wireMessageId(id),inbox:join(root,to===venue?'venue':'peer','sent'),body})
  }
  try {
    if(proposal)await send(peer,proposalMail(proposal,deadline,'you'))
    else await send(peer,(pickup?'Alex here. For one fictional equipment pickup, which slots A–D have a van? ':
      'Alex here. For one fictional repair workshop, which slots A–D have tools and a volunteer? ')+
      'Reply by '+new Date(deadline).toISOString()+'. Participation is optional. No booking or reuse. Only the chosen ID will return.')
    const support=(ids:string)=>answer(ids).replace('Available ','I checked and support ')
    await reply(join(root,'peer'),peer,proposal?support(staff):staff)
    await send(venue,proposal?proposalMail(proposal,deadline,'Lee'):invitation(deadline,'Lee',pickup?'pickup':'workshop'))
    await reply(join(root,'venue'),venue,proposal?support(available):answer(available))
    const read=(m:Mail)=>m.box.replies(m.thread,'email')[0].body.trim()
    const roster=read(peer), note=read(venue)
    // An idealized manual checklist, independent of the product or answer key.
    function allowed(line:string,id:string){
      return line.startsWith('I checked and support ') && line.endsWith('. You may share the choice.') &&
        line.split('.')[0].slice('I checked and support '.length).split(', ').includes(id)
    }
    const options=proposal?[...checks].filter(id=>allowed(roster,id)&&allowed(note,id)):[...checks].filter(id=>roster.includes(id) && note.startsWith('Available ') &&
      note.endsWith('You may share the choice.') && note.split('.')[0].slice(10).split(', ').includes(id))
    const result=options.length===1?options[0]:'unresolved'
    if(result!=='unresolved'){
      const id=randomUUID()
      peer.box.connection('invite',{thread:id,channel:'email',expires:deadline})
      peer.box.decide(id,'email','accept')
      await send(peer,result,id)
      assert.equal(peer.box.inbox().at(-1)?.body.trim(),result)
    }
    assert.equal(venue.box.inbox().length,2)
    assert.equal(peer.box.inbox().length,result==='unresolved'?2:3)
    return {result,setup,elapsed:clock()-start,onTime:Date.now()<deadline,actions:[result==='unresolved'?2:3,1,1]}
  } finally {await venue.close();await peer.close()}
}
