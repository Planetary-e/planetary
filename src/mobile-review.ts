import { createHash, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { firstStore } from './first-store.ts'
import type { Identity } from './identity.ts'
import { authenticated, peerListener } from './peer-tls.ts'
import { loopback } from './peer-route.ts'
import { change, display, type Workspace } from './objective/workspace.ts'
import type { ObjectiveAction } from './objective/contract.ts'
import { requireThat } from './policy.ts'
import { shape } from './tools/contract.ts'

type Book=Pick<ReturnType<typeof firstStore>,'workspace'|'saveWorkspace'>
const sessionMs=5*60_000, approvalMs=60_000
const fingerprint=(state:Workspace)=>createHash('sha256').update(JSON.stringify(state)).digest('hex')

// This narrow interface is only mounted behind a dedicated device identity.
// No general workspace commands or generated text may cross this boundary.
export function mobileReview(book:Book,project:string,active:()=>boolean,clock=Date.now,tick=()=>performance.now()){
  let last=clock(), lastTick=tick(), stopped=false, busy=false
  // Bind successive reads to this one project session, without exposing a stable project ID.
  const scope=randomUUID()
  const deadline=last+sessionMs, endTick=lastTick+sessionMs
  let pending:{revision:string,stamp:string,expires:number,end:number}|undefined
  function stop(){stopped=true; pending=undefined}
  function check(){
    const now=clock(),time=tick()
    if(!active()||now<last||time<lastTick||now>=deadline||time>=endTick)stop()
    requireThat(!stopped)
    last=now
    lastTick=time
    return now
  }
  function inspect(state=book.workspace()){
    const now=check()
    requireThat(state&&state.selected===project)
    const row=state.goals.find(g=>g.id===project)
    const {current:w,expires}=display(state,now)
    requireThat(row&&w&&!row.closed&&!row.ai&&!row.answer&&!row.acceptedStep&&!row.answers.length)
    requireThat(!w.catchUp.conflicts.length&&!w.grounding?.blocked&&w.plan.mode!=='reconsider')
    const tasks=w.tasks.filter(t=>row.extra.includes(t.text))
    const data={goal:row.goal,criterion:row.criterion,tasks,editable:w.canChange&&!row.completed.length}
    return {state,stamp:fingerprint(state),data,all:w.tasks,expires}
  }
  function present(snapshot:ReturnType<typeof inspect>){
    const now=check()
    const expires=Math.min(now+approvalMs,deadline,snapshot.expires??Infinity)
    const end=Math.min(lastTick+approvalMs,endTick)
    requireThat(expires>now)
    pending={revision:randomUUID(),stamp:snapshot.stamp,expires,end}
    return {...snapshot.data,scope,revision:pending.revision,expires}
  }
  async function handle(request:unknown,signal:AbortSignal){
    signal.throwIfAborted()
    requireThat(!busy)
    busy=true
    const grant=pending
    pending=undefined
    try{
      const data=request as Record<string,unknown>
      const snapshot=inspect()
      if(data?.kind==='refresh'){
        shape(data,'kind')
        return present(snapshot)
      }
      requireThat(grant&&data?.revision===grant.revision&&data.approved===true)
      const valid=()=>{
        signal.throwIfAborted()
        const now=check()
        requireThat(now<grant.expires&&lastTick<grant.end&&snapshot.stamp===grant.stamp)
        return now
      }
      let command:ObjectiveAction
      if(data.kind==='confirm'){
        shape(data,'approved,criterion,kind,revision')
        requireThat(snapshot.data.editable&&typeof data.criterion==='string')
        command={kind:'confirm',criterion:data.criterion}
      }else if(data.kind==='addTask'){
        shape(data,'approved,kind,revision,text')
        requireThat(snapshot.data.criterion&&typeof data.text==='string')
        command={kind:'addTask',text:data.text}
      }else{
        shape(data,'approved,done,kind,revision,text')
        requireThat(data.kind==='task'&&typeof data.done==='boolean'&&snapshot.data.criterion)
        requireThat(snapshot.data.tasks.some(t=>t.text===data.text&&t.done!==data.done))
        command={kind:'task',at:snapshot.all.findIndex(t=>t.text===data.text),done:data.done}
      }
      const next=await change(snapshot.state,command,valid(),signal,{clock})
      inspect(next) // A correction must not strand the companion behind a hold.
      requireThat(inspect().stamp===grant.stamp)
      valid()
      book.saveWorkspace(next)
      return present(inspect())
    }finally{busy=false}
  }
  return {handle,stop,checkScope:()=>inspect().stamp}
}

// Each call has a fresh authenticated peer socket. Authority is bounded
// across sockets and local to this one client certificate and project.
export async function listenMobile(book:Book,project:string,identity:Identity){
  requireThat(identity.role==='b'&&identity.address===undefined&&identity.active())
  const session=mobileReview(book,project,identity.active)
  const server=peerListener(identity,async(req,res)=>{
    const control=new AbortController()
    res.once('close',()=>control.abort())
    try{
      requireThat(authenticated(req.socket,identity)&&!req.headers.origin&&!req.headers.authorization)
      requireThat(req.headers['content-type']==='application/json'&&!req.headers['transfer-encoding'])
      requireThat(Number(req.headers['content-length'])<=2048)
      const chunks:Buffer[]=[]
      let size=0
      for await(const part of req){
        size+=part.length
        requireThat(size<=2048)
        chunks.push(part)
      }
      requireThat(req.complete&&authenticated(req.socket,identity))
      const packet=JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const view=await session.handle(packet,control.signal)
      requireThat(authenticated(req.socket,identity))
      res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(JSON.stringify(view))
    }catch{res.destroy()}
  })
  server.listen(0,loopback)
  await once(server,'listening')
  const address=server.address()
  requireThat(address&&typeof address!=='string'&&address.address===loopback)
  let closed=false
  const timeout=setTimeout(close,sessionMs).unref()
  function close(){
    if(closed)return
    closed=true
    session.stop()
    clearTimeout(timeout)
    server.close()
    server.closeAllConnections()
  }
  return {port:address.port,close}
}
