import { fork } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { initialize, loadIdentity, pin, type PeerRole } from '../src/identity.ts'
import { listenMobile, mobileReview, type ProjectCheck, type SourceSession } from '../src/mobile-review.ts'
import { postPeer } from '../src/peer-tls.ts'
import { requireThat } from '../src/policy.ts'
import { mobilePage } from './alpha-six-mobile.ts'

type Book=Parameters<typeof mobileReview>[0]
type Card={cert:string,fingerprint:string}

// Existing identities use the runtime path only during synchronous setup.
// Never expose the temporary directory to another async owner operation.
function inRuntime<T>(root:string,run:()=>T){
  const before=process.env.PLANETARY_RUNTIME
  try{process.env.PLANETARY_RUNTIME=root;return run()}
  finally{
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
  }
}
function create(role:PeerRole):Card{
  const local=initialize(role,false,'default','software')
  return {cert:readFileSync(local.path,'utf8'),fingerprint:local.fingerprint}
}
function enroll(role:PeerRole,remote:Card){
  const path=join(process.env.PLANETARY_RUNTIME!,'remote.pem')
  writeFileSync(path,remote.cert,{mode:0o600,flag:'wx'})
  pin(role,path,remote.fingerprint)
  const identity=loadIdentity(role)
  requireThat(identity&&identity.address===undefined)
  return identity
}

// The separate client process owns its signing and TLS keys. Only the
// trusted launcher can supply a pinned card and the chosen loopback port.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  requireThat(process.send&&process.argv[2]==='--companion-client'&&process.env.PLANETARY_RUNTIME)
  process.once('disconnect',()=>process.exit(0))
  process.send(create('a'))
  const [{card,port}]=await once(process,'message')
  const device=enroll('a',card)
  process.on('message',async packet=>{
    try{
      requireThat(packet&&typeof packet==='object')
      process.send!({result:await postPeer(port,device,packet)})
    }catch{if(process.connected)process.send!({result:null})}
  })
  process.send({ready:true})
}

export async function beginCompanion(book:Book,project:string,headless=false){
  const {approve,close,active,page}=await startSession(book,project,headless)
  requireThat(page)
  return {approve,close,active,page}
}

// The disposable Simulator launcher owns both halves of this rehearsal.
export async function simulatorSession(book:Book,project:string,source?:SourceSession,controls?:ProjectCheck){
  requireThat(book.agent||source)
  const session=await startSession(book,project,true,source,controls)
  await session.approve(session.syntheticCode())
  return {request:session.request,close:session.close,active:session.active}
}

async function startSession(book:Book,project:string,headless:boolean,source?:SourceSession,controls?:ProjectCheck){
  const scope=mobileReview(book,project,()=>true)
  const stamp=scope.checkScope()
  const root=mkdtempSync(join(tmpdir(),'planetary-live-companion-'))
  const local=join(root,'node')
  const child=fork(new URL(import.meta.url),['--companion-client'],{
    env:{PATH:'/usr/bin:/bin',PLANETARY_RUNTIME:join(root,'device')},
    execArgv:[],stdio:['ignore','ignore','ignore','ipc']
  })
  const gone=once(child,'exit').catch(()=>undefined)
  let ui:Awaited<ReturnType<typeof mobilePage>>|undefined
  let socket:Awaited<ReturnType<typeof listenMobile>>|undefined
  let code=String(randomInt(100_000,1_000_000))
  let connected=false,closing:Promise<void>|undefined
  let generation=0,revision:string|undefined
  function lock(){generation++;revision=undefined}
  let timer:NodeJS.Timeout
  function close(){
    if(closing)return closing
    // Agent cancellation can consult active() again during teardown.
    // Publish the closing state before invalidating the project scope.
    closing=Promise.all([gone,ui?.close().catch(()=>undefined)]).then(()=>{
      rmSync(root,{recursive:true,force:true})
    })
    connected=false
    code=''
    lock()
    clearTimeout(timer)
    scope.stop()
    socket?.close()
    if(child.connected)child.disconnect()
    return closing
  }
  void gone.then(close)
  let last=Date.now(),deadline=last+90_000
  function active(){
    const now=Date.now()
    if(now<last||now>=deadline||!child.connected||ui?.page.isClosed())void close()
    last=now
    return !closing
  }
  let waiting=false
  async function receive(outgoing?:object){
    requireThat(!waiting&&active())
    waiting=true
    try{
      const answer=once(child,'message',{signal:AbortSignal.timeout(8000)})
      if(outgoing)child.send(outgoing)
      const reply=await Promise.race([answer,gone.then(()=>undefined)])
      requireThat(reply&&active())
      return reply[0]
    }catch(error){void close();throw error}
    finally{waiting=false}
  }
  try{
    const remote:Card=await receive()
    const card=inRuntime(local,()=>create('b'))
    async function request(packet:object){
      requireThat(connected&&active())
      const prior=revision
      lock()
      const issued=generation
      requireThat(packet&&'kind' in packet&&(packet.kind==='refresh'||
        (prior&&'revision' in packet&&packet.revision===prior)))
      const {result}=await receive(packet)
      requireThat(issued===generation&&result&&typeof result.revision==='string')
      revision=result.revision
      return result
    }
    if(!source&&!book.agent)ui=await mobilePage({get code(){return code},lock,request},headless)
    // The device worker may disappear during Chromium startup.
    if(closing)await ui?.close()
    requireThat(active())
    timer=setTimeout(()=>void close(),deadline-last).unref()
    ui?.page.once('close',()=>void close())
    ui?.page.once('crash',()=>void close())
    async function approve(input:string){
      try{
        requireThat(active()&&code&&input===code&&scope.checkScope()===stamp)
        code=''
        const node=inRuntime(local,()=>enroll('b',remote))
        const listener=await listenMobile(book,project,node,source,controls)
        if(!active()){listener.close();requireThat(false)}
        socket=listener
        requireThat((await receive({card,port:socket.port})).ready===true)
        requireThat(active()&&scope.checkScope()===stamp)
        clearTimeout(timer)
        deadline=last+300_000
        timer=setTimeout(()=>void close(),300_000).unref()
        connected=true
      }catch(error){await close();throw error}
    }
    return {approve,close,active,page:ui?.page,request,syntheticCode:()=>code}
  }catch(error){await close();throw error}
}
