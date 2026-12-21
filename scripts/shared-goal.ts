import { superviseEngine } from './alpha-engine.ts'
import type { Round } from '../src/workshop-learning.ts'
import { fork, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, renameSync, writeFileSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { initialize, pin } from '../src/identity.ts'
import { mailbox } from '../src/mailbox.ts'
import { samAddress } from '../src/mail.ts'
import { requireThat } from '../src/policy.ts'
import { startRelay } from '../src/resonance-browser.mjs'
import { writeLauncher } from '../src/runtime.ts'

const key=()=>randomBytes(32).toString('hex')
const host='127.0.0.1'

// One opt-in test account per person. Only the test supervisor provisions
// the pre-agreed, single-use address. The venue has no Planetary session.
export async function testMail(root:string,deadline:number,port=0,replies=join(root,'sent')) {
  const thread=randomUUID(), secret=key(), password=key()
  const db=new DatabaseSync(':memory:')
  for(const dir of [join(root,'inbox'),replies]) for(const child of ['cur','tmp','new'])
    mkdirSync(join(dir,child),{recursive:true,mode:0o700})
  const box=await mailbox(db,port,secret,password,(raw,to)=>{
    const dir=to===samAddress?join(root,'inbox'):replies
    const file=randomUUID()
    writeFileSync(join(dir,'tmp',file),raw,{flag:'wx',mode:0o600})
    renameSync(join(dir,'tmp',file),join(dir,'new',file))
  })
  const ref={thread,expires:deadline,channel:'email' as const}
  box.connection('invite',ref)
  box.decide(thread,'email','accept')
  const account={port:box.smtpPort,password,address:samAddress}
  writeFileSync(join(root,'smtp.json'),JSON.stringify(account),{mode:0o600,flag:'wx'})
  return {thread,secret,account,box,async close(){await box.close();db.close()}}
}

export async function launch(root:string,base:number,deadline:number,routed=false,round?:Round,portable=false,continueOwners=false,alpha=false,projectRoot?:string,
    workshop?:{exclude:string,stopped:()=>void}) {
  requireThat(!workshop||alpha&&process.platform==='darwin'&&!projectRoot&&!continueOwners)
  requireThat(!projectRoot||alpha&&!continueOwners&&process.platform==='darwin'&&realpathSync(projectRoot)===projectRoot)
  requireThat(!alpha||portable)
  requireThat(Number(!!round)+Number(routed)+Number(portable)<=1)
  requireThat(Number.isInteger(base) && base>=1024 && base<=(routed?65522:65531))
  const checkout=realpathSync(process.env.RESONANCE_CHECKOUT!)
  const deps=realpathSync(process.env.RESONANCE_DEPENDENCIES||checkout)
  const children:ChildProcess[]=[]
  const logs:string[]=[]
  const a=join(root,'organizer')
  const names=routed?['lee','mina','noa']:['default']
  const homes=names.map(name=>join(root,routed?name:'contributor'))
  const prior=process.env.PLANETARY_RUNTIME
  requireThat(!continueOwners||portable)
  if(round!=='pickup'&&!continueOwners)try {
    for(const [i,name] of names.entries()){
      const port=routed?base+10+i:undefined
      process.env.PLANETARY_RUNTIME=a
      const left=initialize('a',false,name,'software')
      process.env.PLANETARY_RUNTIME=homes[i]
      const right=initialize('b',false,name,'software')
      pin('b',left.path,left.fingerprint,name,port)
      process.env.PLANETARY_RUNTIME=a
      pin('a',right.path,right.fingerprint,name,port)
    }
  } finally {
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
  }
  const relays:Awaited<ReturnType<typeof startRelay>>[]=[]
  const settings:Record<string,string>={}
  const relayRoots=names.map(name=>routed?join(root,'links',name):root)
  const stopRelays=()=>Promise.all(relays.map(r=>r.close()))
  const mail=await testMail(join(root,'venue'),deadline,base+3)
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    try {
      requireThat(req.method==='POST' && req.url==='/peer' && !req.headers.origin &&
        req.headers.host===host+':'+(base+2) && req.headers.authorization==='Bearer '+mail.secret)
      let body=''
      for await(const part of req){body+=part;requireThat(body.length<256)}
      const q=JSON.parse(body)
      requireThat(q.thread===mail.thread && q.channel==='email')
      res.end(JSON.stringify(mail.box.replies(mail.thread,'email')))
    }catch{res.writeHead(400);res.end()}
  })
  const engines:(()=>Promise<void>)[]=[]
  const scratch=alpha&&process.platform==='darwin'?mkdtempSync('/private/tmp/planetary-alpha-'):undefined
  if(scratch)for(const role of ['a','b'])mkdirSync(join(scratch,role),{mode:0o700})
  async function close(){
    await Promise.all(children.map(async c=>{
      if(c.exitCode!==null||c.signalCode)return
      const done=once(c,'close')
      c.kill()
      await done
    }))
    await Promise.all(engines.map(close=>close()))
    if(scratch)rmSync(scratch,{recursive:true,force:true})
    server.close()
    await mail.close()
    await stopRelays()
  }
  try {
    for(const [i,name] of names.entries()){
      if(routed)mkdirSync(relayRoots[i],{recursive:true,mode:0o700})
      const relay=await startRelay(relayRoots[i],checkout,deps,true,true)
      relays.push(relay)
      settings[name]=routed?JSON.stringify({...JSON.parse(relay.settings),team:name}):relay.settings
    }
    server.listen(base+2,host)
    await once(server,'listening')
    async function owner(role:'a'|'b',dir:string,i=0) {
      const token=key(), port=role==='a'?base:i===0?base+1:base+3+i
      const blocked=[a,...homes,join(root,'venue'),routed?join(root,'links'):join(root,'relay')].filter(path=>path!==dir)
      if(projectRoot&&role==='b')blocked.push(projectRoot)
      if(workshop)blocked.push(workshop.exclude)
      if(scratch)blocked.push(join(scratch,role==='a'?'b':'a'))
      // Deny the other owner's entire runtime, including its launcher.
      // The supervisor remains privileged and handles enrollment only here.
      const child=fork(new URL('../src/server.ts',import.meta.url),[role],{
        ...(process.platform==='darwin' && {
          execPath:'/usr/bin/sandbox-exec',
          execArgv:['-p','(version 1)(allow default)(deny file-read* file-write* '+
            blocked.map(path=>'(subpath '+JSON.stringify(realpathSync(path))+')').join(' ')+')',
            process.execPath,'--experimental-transform-types']
        }),
        silent:true,env:{
          ...(projectRoot&&{PLANETARY_PROJECT_TRIAL:'1'}),
          ...(projectRoot&&role==='a'&&{PLANETARY_FIRST_ROOT:projectRoot}),
          ...(alpha && ['reference','candidate'].includes(process.env.PLANETARY_LATENCY??'') && {PLANETARY_LATENCY:process.env.PLANETARY_LATENCY}),
          ...(alpha && {PLANETARY_ALPHA_TWO:continueOwners?'return':'first'}),...(portable && {PLANETARY_PROPOSAL:'1'}),...(round && {PLANETARY_LEARNING_ROUND:round}),OWNER:token,BASE:String(port-Number(role==='b')),PLANETARY_RUNTIME:realpathSync(dir),
          ...(routed ? {PLANETARY_TEAM:JSON.stringify(role==='a'?settings:{[names[i]]:settings[names[i]]})}
            : {PLANETARY_CHANNEL:settings.default}),PLANETARY_SHARED_UNTIL:String(deadline),
          RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:deps,
          ...(role==='a'?{MAIL:mail.secret,TRIAL_THREAD:mail.thread}:{})}
      })
      children.push(child)
      if(workshop)child.once('exit',workshop.stopped)
      if(scratch)engines.push(superviseEngine(child,join(scratch,role),deadline))
      for(const pipe of [child.stdout!,child.stderr!]){
        if(workshop)pipe.resume()
        else pipe.on('data',d=>logs.push(String(d)))
      }
      await new Promise<void>((ready,fail)=>{
        child.once('message',()=>ready())
        child.once('exit',()=>fail(Error('Owner failed to start. Check the prepared checkout and local ports.')))
      })
      const url='http://'+host+':'+port+(projectRoot&&role==='a'?'/projects#':'/#')+token
      writeLauncher(join(dir,'open.html'),'<meta name="referrer" content="no-referrer"><a href="'+url+'">Open my '+(alpha?'Planetary workspace':'workshop')+'</a>')
      return url
    }
    const alex=await owner('a',a)
    const contributors:Record<string,string>={}
    for(const [i,name] of names.entries())contributors[name]=await owner('b',homes[i],i)
    return {alex,lee:contributors[names[0]],contributors,mail,logs,close}
  } catch(e){await close();throw e}
}

if(import.meta.main) {
  process.umask(0o077)
  const root=mkdtempSync(join(tmpdir(),'planetary-workshop-'))
  try {
    const routed=process.argv.includes('--routes')
    const run=await launch(root,Number(process.env.PLANETARY_PORT||4930),Date.now()+1200000,routed,undefined,process.argv.includes('--choices'))
    console.log('Synthetic test only. Separate owner launchers and venue mail settings in',root)
    await Promise.race([once(process,'SIGINT'),once(process,'SIGTERM')])
    await run.close()
  } finally {rmSync(root,{recursive:true,force:true})}
}
