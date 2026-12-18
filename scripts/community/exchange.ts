import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {begin,decide,applyMessage,projectMessage,liveWork,type WorkCommand,type Work} from '../../src/collaboration.ts'
import {authorize,Blocked,type Grant} from '../../src/policy.ts'
import {mailboxWindow} from '../../src/mail.ts'
import {offer,projects,question} from './wording.ts'
import type {Goal,Listing} from './district.ts'

const clock=(minute:number)=>Date.UTC(2026,11,1)+minute*60000
export function exchange(g:Goal,p:Listing,q:number,accepted:boolean,history:boolean,now:number){
  const at=clock(now)
  const owner=begin('a',{action:'objective',objective:projects[g.project][0]+' PRIVATE_HOME',
    criteria:'PRIVATE_CRITERION'},clock(g.start))
  const scope={owner:String(p.id),recipient:String(g.owner),purpose:'one request',operation:'review',
    task:String(g.id),channel:p.mail?'email':'local',payload:'commitment'}
  const grant:Grant={...scope,approved:accepted,expires:Math.min(owner.expires,clock(g.deadline),
    p.mail?clock(g.start)+mailboxWindow:Infinity)}
  let peer:Work|undefined
  let bytes=0
  function send(from:'a'|'b',to:Work,cmd?:WorkCommand){
    const work=from==='a'?owner:peer!
    const kind=cmd?decide(work,from,cmd,at)!:'offer'
    const message=projectMessage(work,from,kind,randomUUID(),at)
    const wire=JSON.stringify(message)
    assert(!wire.includes('PRIVATE_'))
    if(!accepted)assert(!wire.includes('"request"'))
    bytes+=Buffer.byteLength(wire)
    applyMessage(to,from==='a'?'b':'a',JSON.parse(wire),at)
  }
  if(!p.mail){
    peer=begin('b',{action:'offerWork',text:offer(p.wording),model:false},at)
    send('b',owner)
    send('a',peer,{action:'inviteWork',history})
    send('b',owner,{action:'decideWork',accept:accepted,history})
    if(!accepted)assert.throws(()=>decide(owner,'a',{action:'askWork',text:'blocked',model:false},at),Blocked)
  }
  if(!accepted){
    assert.throws(()=>authorize(grant,scope,at),Blocked)
    return
  }
  authorize(grant,scope,at)
  if(peer)send('a',peer,{action:'askWork',text:question(q),model:false})
  else bytes+=Buffer.byteLength(question(q)) // simulated one-to-one email, no agent
  return {
    respond(able:boolean){
      if(peer)send('b',owner,able?{action:'replyWork',text:offer(p.wording),source:'Confirmed by contributor',model:false}
        :{action:'declineWork'})
      else if(able)bytes+=Buffer.byteLength(offer(p.wording))
      if(able&&peer)assert.equal(owner.response?.model,false)
    },
    close(minute:number){
      grant.revoked=true
      owner.closed='withdrawn'
      assert.throws(()=>authorize(grant,scope,clock(minute)),Blocked)
      assert.throws(()=>liveWork(owner,clock(minute)),Blocked)
    },
    confirm(minute:number){
      authorize(grant,scope,clock(minute))
      liveWork(owner,clock(minute))
      if(peer)decide(owner,'a',{action:'reviewWork',accept:true,reason:'Verified completion'},clock(minute))
    },
    mutual:!!owner.mutual&&!p.mail,
    bytes:()=>bytes
  }
}
