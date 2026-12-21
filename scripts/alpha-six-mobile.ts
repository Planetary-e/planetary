import { fork } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline/promises'
import { chromium } from 'playwright'
import { initialize, loadIdentity, pin } from '../src/identity.ts'
import { postPeer } from '../src/peer-tls.ts'
import { requireThat } from '../src/policy.ts'

// The synthetic launcher stands in for trusted device enrollment. Its
// private IPC carries only public cards, the pairing check and a local port.
export async function companion(){
  const root=mkdtempSync(join(tmpdir(),'planetary-companion-'))
  const owner=fork(new URL('./alpha-six-mobile-node.ts',import.meta.url),['--synthetic-only'],{
    env:{PATH:'/usr/bin:/bin',PLANETARY_RUNTIME:join(root,'owner')},execArgv:[],stdio:['ignore','ignore','ignore','ipc']
  })
  const exited=once(owner,'exit')
  const gone=exited.then(()=>undefined)
  const receive=async()=>{
    const signal=AbortSignal.timeout(10_000)
    const result=await Promise.race([once(owner,'message',{signal}),gone])
    requireThat(result,'The synthetic node closed. Start a fresh pairing.')
    return result[0]
  }
  let stopped=false,port:number|undefined
  async function revoke(){
    if(stopped)return gone
    stopped=true
    if(owner.connected)owner.disconnect()
    await gone
    rmSync(root,{recursive:true,force:true})
  }
  try{
    const {cert,fingerprint}=await receive()
    const previous=process.env.PLANETARY_RUNTIME
    function device(){
      try{
        process.env.PLANETARY_RUNTIME=join(root,'client')
        const local=initialize('a',false,'default','software')
        const file=join(root,'node.pem')
        writeFileSync(file,cert,{mode:0o600,flag:'wx'})
        pin('a',file,fingerprint)
        owner.send({cert:readFileSync(local.path,'utf8'),fingerprint:local.fingerprint})
        return loadIdentity('a')!
      }finally{
        if(previous===undefined)delete process.env.PLANETARY_RUNTIME
        else process.env.PLANETARY_RUNTIME=previous
      }
    }
    const identity=device()
    const {code}=await receive()
    let attempted=false
    async function approve(input:string){
      requireThat(!attempted&&!stopped&&owner.connected)
      attempted=true
      owner.send(input)
      const result=await receive()
      port=result.port
    }
    // A disconnected or backgrounded companion loses its single outstanding
    // approval locally, even if the server cannot receive a cancellation.
    let generation=0,revision:string|undefined
    function lock(){generation++;revision=undefined}
    async function request(packet:object){
      requireThat(port&&!stopped&&identity.active()&&identity.address===undefined)
      const grant=revision
      lock()
      const issued=generation
      requireThat('kind' in packet&&(packet.kind==='refresh'||
        (grant&&'revision' in packet&&packet.revision===grant)))
      const result=await postPeer(port,identity,packet)
      requireThat(!stopped&&generation===issued&&typeof result==='object'&&result&&
        'revision' in result&&typeof result.revision==='string')
      revision=result.revision
      return result
    }
    return {code,approve,request,lock,revoke,gone}
  }catch(error){await revoke();throw error}
}

type CompanionDisplay={code:string,lock:()=>void,request:(packet:object)=>Promise<unknown>}
export async function mobilePage(client:CompanionDisplay,headless:boolean){
  const browser=await chromium.launch({headless,executablePath:process.env.CHROMIUM_PATH})
  try{
    const context=await browser.newContext({viewport:{width:375,height:812},isMobile:true,hasTouch:true,serviceWorkers:'block'})
    const page=await context.newPage()
    // No HTTP bridge or desktop launcher secret. Only this in-memory,
    // locally supplied page can request a call through the pinned client.
    const origin='https://companion.invalid/'
    await context.route('**/*',route=>{
      const req=route.request()
      const type=req.url()===origin?'html':req.url()===origin+'client.js'?'js':undefined
      if(!type||req.method()!=='GET'||req.frame()!==page.mainFrame())return route.abort()
      return route.fulfill({body:readFileSync(new URL('../web/alpha-six-mobile.'+type,import.meta.url)),
        headers:{'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
          'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'},
        contentType:type==='html'?'text/html; charset=utf-8':'application/javascript'})
    })
    await page.exposeBinding('companion',async(source,packet)=>{
      if(source.frame!==page.mainFrame()||source.frame.url()!==origin)return null
      if(packet==='pair')return client.code
      if(packet==='lock'){client.lock();return null}
      try{return await client.request(packet)}catch{return null}
    })
    page.on('close',client.lock)
    page.on('crash',client.lock)
    page.on('framenavigated',frame=>{if(frame===page.mainFrame())client.lock()})
    await page.goto(origin)
    return {page,close:()=>browser.close()}
  }catch(error){await browser.close();throw error}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  requireThat(process.argv.length===3&&process.argv[2]==='--synthetic-only'&&process.stdin.isTTY)
  const client=await companion()
  const terminal=createInterface({input:process.stdin,output:process.stdout})
  try{
    const ui=await mobilePage(client,false)
    const closed=new Promise<void>(resolve=>ui.page.once('close',()=>resolve()))
    try{
      console.log('One fictional workshop project')
      console.log('This companion can read the goal, confirm the success criterion and manage owner tasks for five minutes.')
      console.log('Check both screens · '+client.code)
      const answer=await Promise.race([terminal.question('Enter the matching code to allow access, or press Return to cancel. '),client.gone,closed])
      if(answer===client.code){
        await client.approve(client.code)
        await Promise.race([terminal.question('Open the project on the companion. Press Return here to revoke access. '),client.gone,closed])
      }
    }finally{await Promise.all([client.revoke(),ui.close()])}
  }finally{terminal.close();await client.revoke()}
}
