// End-to-end smoke check on a fixed fictional brief. No browser data.
import assert from 'node:assert/strict'
import {randomUUID,randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {mailbox} from '../../src/dispatch.ts'
import {notebook} from '../../src/memory.ts'
import {preview,type Request} from '../../src/guardian.ts'
import {astra,meter} from './astra.ts'

assert(process.argv.length===3&&process.argv[2]==='--send-synthetic-only')
const db=new DatabaseSync(':memory:'),key=randomBytes(32)
const book=notebook(db,{key:()=>key,name:'study',role:'a'})
const read=()=>book.current(Date.now())
const remember=(text:string)=>book.change({action:'remember',text,kind:'knowledge',approved:true,hours:1},read().revision,Date.now())
try{
  remember('PRIVATE_CANARY_'+randomUUID())
  const source='The first activity starts at 09:00 and lasts 42 minutes. A transfer takes 15 minutes. The second activity lasts 19 minutes.'
  const selected=remember(source).notes.at(-1)!
  const objective='I want a stronger external reasoning engine to independently check this schedule. What is the earliest finish time in HH:MM?'
  const owner='organizer',task=randomUUID(),cost=meter(),provider=astra(cost)
  const request:Request={task,purpose:'draft',owners:[owner],read:()=>({objective,observations:[source]})}
  const signal=AbortSignal.timeout(210000)
  const grant={...preview(request,owner,provider.id).scope,approved:true,expires:Date.now()+210000}
  const queue=mailbox(id=>id===task?{owner,requestedByOwner:true,release:{provider,fallback:false,decisions:[{owner,grant:()=>grant,withdrawn:signal}]}}:undefined)
  const original=read()
  const {outcome}=await queue.run({task,action:'delegate',text:objective,approved:true,ids:[selected.id]},original.revision,read,signal)
  assert.deepEqual(read(),original)
  const checked=outcome.route==='compute'&&cost.calls===1&&/\b10:16\b/.test(outcome.text)
  console.log(JSON.stringify({route:outcome.route,checked,cost}))
  assert(checked)
}finally{db.close();key.fill(0)}
