import { createHash, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { firstStore } from './first-store.ts'
import type { Identity } from './identity.ts'
import { authenticated, peerListener } from './peer-tls.ts'
import { loopback, peerHost } from './peer-route.ts'
import { change, display, type Workspace } from './objective/workspace.ts'
import type { ObjectiveAction } from './objective/contract.ts'
import { line, requireThat } from './policy.ts'
import { shape } from './tools/contract.ts'

export type PhoneAgent={
  view():{phase:'ready'|'working'|'complete'|'paused'|'stopped'|'failed',message:string,answer:string}
  ask(text:string):void
  stop():void
}
type Book=Pick<ReturnType<typeof firstStore>,'workspace'|'saveWorkspace'>&{agent?:PhoneAgent}
const sessionMs=5*60_000, approvalMs=60_000
const fingerprint=(state:Workspace)=>createHash('sha256').update(JSON.stringify(state)).digest('hex')

export type SourceView={status:'ready'|'review'|'applied'|'undone'|'clarify'|'stopped'|'found',message:string,diff:string,request:string}
export type SourceSession={
  view:()=>SourceView
  preview:(request:string)=>SourceView
  discard:()=>void
  commit:(action:'apply'|'undo',save:(patch:string)=>Promise<void>)=>Promise<void>
}
export type ProjectCheck={
  view:()=>{phase:'idle'|'running'|'complete'|'failed'|'cancelled',message:string}
  start:()=>void
  stop:()=>void
}

// Only a dedicated simulator pairing can mount a source session. A packet
// cannot select a repository, supply a patch or upgrade a task review.
export function mobileReview(book:Book,project:string,active:()=>boolean,clock=Date.now,tick=()=>performance.now(),source?:SourceSession,controls?:ProjectCheck){
  // A project-control grant is only constructed by the disposable launcher.
  // Keep the older task-only and source-only grants narrow.
  requireThat(!controls||source)
  requireThat(!book.agent||!controls&&!source)
  const updates=new Set<string>()
  let last=clock(), lastTick=tick(), stopped=false, busy=false
  // Bind successive reads to this one project session, without exposing a stable project ID.
  const scope=randomUUID()
  const deadline=last+sessionMs, endTick=lastTick+sessionMs
  let pending:{revision:string,stamp:string,expires:number,end:number,review?:string}|undefined
  let sourceStamp:string|undefined
  function stop(){stopped=true; pending=undefined; source?.discard(); controls?.stop(); book.agent?.stop()}
  function check(){
    const now=clock(),time=tick()
    if(!active()||now<last||time<lastTick||now>=deadline||time>=endTick)stop()
    requireThat(!stopped)
    last=now
    lastTick=time
    return now
  }
  function inspect(state=book.workspace(),added?:string){
    const now=check()
    requireThat(state&&state.selected===project)
    const row=state.goals.find(g=>g.id===project)
    const {current:w,expires}=display(state,now)
    requireThat(row&&w&&!row.closed&&!row.ai&&!row.answer&&!row.acceptedStep&&!row.answers.length)
    requireThat(!w.catchUp.conflicts.length&&!w.grounding?.blocked&&w.plan.mode!=='reconsider')
    const tasks=w.tasks.filter(t=>row.extra.includes(t.text))
    const journal=(row.documents??[]).filter(d=>updates.has(d.id)||d.id===added).map(d=>d.text)
    if(controls){
      // Reserve space for the source patch, job receipt and one-use envelope
      // before persisting a change. The peer channel accepts at most 16 KiB.
      requireThat(state.personal&&Buffer.byteLength(JSON.stringify([row.goal,row.criterion,tasks,journal]))<=7600)
    }
    const data={goal:row.goal,criterion:row.criterion,tasks,editable:w.canChange&&!row.completed.length,
      ...(controls?{journal,check:controls.view()}:{})}
    return {state,stamp:fingerprint(state),data,all:w.tasks,expires}
  }
  function present(snapshot:ReturnType<typeof inspect>){
    const now=check()
    // Leave clock-skew margin inside the companion’s 60 second ceiling.
    const window=book.agent?45000:approvalMs
    const expires=Math.min(now+window,deadline,snapshot.expires??Infinity)
    const end=Math.min(lastTick+window,endTick)
    requireThat(expires>now)
    if(source&&snapshot.stamp!==sourceStamp){
      if(sourceStamp)source.discard()
      sourceStamp=snapshot.stamp
    }
    const development=source?.view()
    const agent=book.agent?.view()
    // Streaming progress may change while a stop command is in flight.
    pending={revision:randomUUID(),stamp:snapshot.stamp,expires,end,review:agent?.phase??JSON.stringify([development,snapshot.data.check])}
    const data:typeof snapshot.data & {agent?:ReturnType<PhoneAgent['view']>}=agent?
      {goal:snapshot.data.goal,criterion:'',tasks:[],editable:false,agent}:snapshot.data
    const result={...data,scope,revision:pending.revision,expires,...(development?{development}:{})}
    requireThat(!agent||Buffer.byteLength(JSON.stringify(result))<=16384)
    return result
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
      if(book.agent){
        valid()
        const view=book.agent.view()
        requireThat(grant.review===view.phase)
        if(data.kind==='ask'){
          shape(data,'approved,kind,revision,text')
          requireThat(view.phase!=='working')
          book.agent.ask(line(data.text,600))
        }else{
          shape(data,'approved,kind,revision')
          requireThat(data.kind==='stopAgent'&&view.phase==='working')
          book.agent.stop()
        }
        return present(inspect())
      }
      if(controls&&(data.kind==='checkSource'||data.kind==='stopCheck')){
        shape(data,'approved,kind,revision')
        valid()
        requireThat(snapshot.state.personal&&snapshot.stamp===sourceStamp&&
          JSON.stringify([source?.view(),controls.view()])===grant.review)
        if(data.kind==='checkSource')controls.start()
        else controls.stop()
        return present(inspect())
      }
      if(source&&(!controls||!['confirm','addTask','task','record'].includes(String(data.kind)))){
        valid()
        const review=source.view()
        requireThat(snapshot.state.personal&&snapshot.stamp===sourceStamp&&JSON.stringify([review,controls?.view()])===grant.review)
        if(data.kind==='develop'){
          shape(data,'approved,kind,revision,text')
          source.preview(line(data.text,200))
        }else{
          shape(data,'approved,kind,revision')
          if(data.kind==='discard')source.discard()
          else{
            const action=data.kind
            requireThat(action==='apply'||action==='undo')
            requireThat(review.status===(action==='apply'?'review':'applied'))
            await source.commit(action,async patch=>{
              if(action==='apply')requireThat(patch===review.diff)
              const next=await change(snapshot.state,{kind:'saveDocument',project,
                name:action==='apply'?'Proposed change.patch.txt':'Reversal.patch.txt',text:patch},valid(),signal,{clock})
              inspect(next)
              requireThat(inspect().stamp===grant.stamp)
              valid()
              book.saveWorkspace(next)
              sourceStamp=fingerprint(next)
            })
          }
        }
        return present(inspect())
      }
      let command:ObjectiveAction
      if(controls&&data.kind==='record'){
        shape(data,'approved,kind,revision,text')
        requireThat(snapshot.state.personal&&updates.size<12)
        command={kind:'saveDocument',project,name:'Project update.txt',text:line(data.text,200)}
      }else if(data.kind==='confirm'){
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
      const added=command.kind==='saveDocument'?next.goals.find(x=>x.id===project)!.documents!.at(-1)!.id:undefined
      inspect(next,added) // A correction must not strand the companion behind a hold.
      requireThat(inspect().stamp===grant.stamp)
      valid()
      book.saveWorkspace(next)
      if(added)updates.add(added)
      return present(inspect())
    }finally{busy=false}
  }
  return {handle,stop,checkScope:()=>inspect().stamp}
}

// Each call has a fresh authenticated peer socket. Authority is bounded
// across sockets and local to this one client certificate and project.
export async function listenMobile(book:Book,project:string,identity:Identity,source?:SourceSession,controls?:ProjectCheck){
  requireThat(identity.role==='b'&&identity.address===undefined&&identity.active())
  return startMobile(book,project,identity,loopback,0,source,controls)
}

// Only the separate owner-approved development host can open a private
// listener. The ordinary mobile listener above remains loopback-only.
export function listenPrivateMobile(book:Book,project:string,identity:Identity,until:number){
  const host=peerHost(identity.address)
  requireThat(book.agent&&identity.role==='b'&&identity.allowed&&identity.protection==='enclave'&&identity.active())
  requireThat(host!==loopback&&identity.port&&identity.port>=49152&&Number.isSafeInteger(until)&&
    until>Date.now()&&until<=Date.now()+sessionMs)
  return startMobile(book,project,identity,host,identity.port,undefined,undefined,until)
}

async function startMobile(book:Book,project:string,identity:Identity,host:string,port:number,
  source?:SourceSession,controls?:ProjectCheck,until=Date.now()+sessionMs){
  const expires=performance.now()+Math.min(until-Date.now(),sessionMs)
  const valid=()=>Date.now()<until&&performance.now()<expires&&identity.active()
  const session=mobileReview(book,project,valid,Date.now,()=>performance.now(),source,controls)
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
      const body=JSON.stringify(view)
      res.writeHead(200,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body),'Cache-Control':'no-store'})
      res.end(body)
    }catch{res.destroy()}
  })
  server.listen(port,host)
  await once(server,'listening')
  const address=server.address()
  requireThat(address&&typeof address!=='string'&&address.address===host)
  let closed=false
  const timeout=setTimeout(close,Math.max(0,expires-performance.now())).unref()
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
