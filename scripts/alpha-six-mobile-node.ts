import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomInt } from 'node:crypto'
import { firstStore } from '../src/first-store.ts'
import { initialize, loadIdentity, pin, unpin } from '../src/identity.ts'
import { listenMobile } from '../src/mobile-review.ts'
import { requireThat } from '../src/policy.ts'
import { change, fresh } from '../src/objective/workspace.ts'

requireThat(process.send&&process.argv[2]==='--synthetic-only'&&process.env.PLANETARY_RUNTIME)
const local=initialize('b',false,'default','software')
const book=firstStore('mobile-fiction')
const signal=new AbortController().signal
const now=Date.now()
const goal='Organize a repair workshop with an accessible entrance.'
const other=await change(fresh(now),{kind:'new',goal:'Keep this unrelated route private',criterion:''},now,signal)
const state=await change(other,{kind:'new',goal,criterion:''},now,signal)
book.saveWorkspace(await change(state,{kind:'addTask',text:'Check step-free access with the host.'},now,signal))
const project=state.selected!
const code=String(randomInt(100_000,1_000_000))
const until=Date.now()+90_000
let listener:Awaited<ReturnType<typeof listenMobile>>|undefined
let paired=false
let timeout=setTimeout(shutdown,90_000)
function shutdown(){
  clearTimeout(timeout)
  listener?.close()
  if(paired)unpin('b')
  book.close()
  process.exit(0)
}
process.once('disconnect',shutdown)
process.once('SIGTERM',shutdown)
process.send({cert:readFileSync(local.path,'utf8'),fingerprint:local.fingerprint})
// Bootstrap only over the launcher's private IPC. No certificate, code
// or enrollment endpoint is discoverable on the network.
process.once('message',packet=>{
  requireThat(packet&&typeof packet==='object'&&'cert' in packet&&'fingerprint' in packet)
  const {cert,fingerprint}=packet
  requireThat(typeof cert==='string'&&typeof fingerprint==='string')
  const file=join(process.env.PLANETARY_RUNTIME!,'companion.pem')
  writeFileSync(file,cert,{mode:0o600,flag:'wx'})
  process.send!({code})
  process.once('message',async request=>{
    if(request!==code||Date.now()<now||Date.now()>=until)return shutdown()
    pin('b',file,fingerprint)
    paired=true
    listener=await listenMobile(book,project,loadIdentity('b')!)
    clearTimeout(timeout)
    timeout=setTimeout(shutdown,300_000)
    process.once('message',shutdown)
    process.send!({port:listener.port})
  })
})
