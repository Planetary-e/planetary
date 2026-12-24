import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {mailbox} from '../src/mailbox.ts'
import {alexAddress,samAddress,mailboxWindow,sendLoopbackEmail} from '../src/mail.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {execution} from '../src/eight/execution.ts'
import {allLocal} from '../src/eight/mac-roles.ts'
import type {Action} from '../src/eight/follow.ts'

test('Real loopback email supersedes a decision and withdrawal removes the linked follow-up across restart',async()=>{
  const db=new DatabaseSync(':memory:'),secret=randomUUID()
  const incoming:Buffer[]=[]
  const box=await mailbox(db,0,secret,undefined,(raw,to)=>{if(to===alexAddress)incoming.push(raw)})
  type Host=Parameters<typeof execution>[0]
  type Ledger=Parameters<Host['storage']['save']>[0]
  let data:Ledger|undefined
  const time=Date.now()
  const state=await change(fresh(time,true),{kind:'new',goal:'Restore the workshop tools',criterion:''},time,new AbortController().signal)
  const project=state.selected!
  const create=()=>execution({state:()=>state,roles:()=>allLocal('gemma'),available:()=>true,
    storage:{read:()=>structuredClone(data),save:value=>{data=structuredClone(value)}},
    outbox:()=>({version:'test',from:alexAddress,recipients:[samAddress],async send(letter,id){
      box.connection('invite',{thread:id,channel:'email',expires:Date.now()+mailboxWindow})
      box.decide(id,'email','accept')
      await sendLoopbackEmail(box.smtpPort,secret,{id,thread:id,channel:'email',from:alexAddress,to:samAddress,body:letter.body})
    }})})
  let queue=create()
  const view=()=>queue.snapshot()
  const auth=()=>({project,token:view().token,approved:true as const})
  const follow=(action:Action)=>queue.change({...auth(),op:'follow',action})
  const task={kind:'outreach' as const,to:samAddress,subject:'Missing cable',
    body:'Can I mark the cable returned? You may confirm, correct, decline or withdraw. May I record a reply for up to seven days?'}
  try{
    await queue.change({...auth(),op:'add',task,due:0})
    await queue.tick()
    const job=view().jobs[0]
    assert.equal(job.phase,'accepted')
    const id=job.id
    assert(box.delivered(id,'email'))
    await follow({kind:'learn'})
    await follow({kind:'add',source:'mail-'+id,person:'Sam',direction:'them',item:'Cable return',signal:'request'})
    const row=()=>view().follow!.rows[0]
    const key=row().id
    const reply=async(body:string,decision:'record'|'withdrawn')=>{
      await box.reply(id,'email',body)
      const raw=incoming.shift()!.toString('base64')
      const preview=await queue.change({project,token:view().token,op:'previewReply',id,raw})
      assert('review' in preview&&preview.review.body.includes(body))
      await queue.change({...auth(),op:'importReply',id,raw,attachment:false,decision})
    }
    await reply('I left it at reception. You can save this for seven days.','record')
    await follow({kind:'correct',id:key,signal:'delivered',label:'done'})
    assert.equal(row().label,'done')
    const stale=auth()
    await reply('Correction, that was a plug. I still have the cable. You may save this for seven days.','record')
    assert.equal(row().label,'review')
    assert.equal(view().follow!.examples,0)
    assert(!JSON.stringify(view().follow).includes('plug'))
    await assert.rejects(async()=>queue.change({...stale,op:'follow',action:{kind:'correct',id:key,signal:'delivered',label:'done'}}))
    await follow({kind:'correct',id:key,signal:'update',label:'open'})
    assert.equal(row().label,'open')
    await reply('Withdraw. Please delete my update.','withdrawn')
    await queue.close()
    queue=create()
    assert.equal(view().follow!.rows.length,0)
    assert(!JSON.stringify(data).includes('plug'))
    await assert.rejects(async()=>queue.change({...auth(),op:'add',task,due:0}))
  }finally{await queue.close();await box.close();db.close()}
})
