import { fork, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdirSync, mkdtempSync, renameSync, writeFileSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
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
export async function testMail(root:string,deadline:number,port=0) {
  const thread=randomUUID(), secret=key(), password=key()
  const db=new DatabaseSync(':memory:')
  for(const name of ['inbox','sent']) for(const child of ['cur','tmp','new'])
    mkdirSync(join(root,name,child),{recursive:true,mode:0o700})
  const box=await mailbox(db,port,secret,password,(raw,to)=>{
    const dir=join(root,to===samAddress?'inbox':'sent')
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

export async function launch(root:string,base:number,deadline:number) {
  requireThat(Number.isInteger(base) && base>=1024 && base<=65531)
  const checkout=realpathSync(process.env.RESONANCE_CHECKOUT!)
  const deps=realpathSync(process.env.RESONANCE_DEPENDENCIES||checkout)
  const children:ChildProcess[]=[]
  const logs:string[]=[]
  const a=join(root,'organizer'), b=join(root,'contributor')
  const prior=process.env.PLANETARY_RUNTIME
  try {
    process.env.PLANETARY_RUNTIME=a
    const left=initialize('a',false,'default','software')
    process.env.PLANETARY_RUNTIME=b
    const right=initialize('b',false,'default','software')
    pin('b',left.path,left.fingerprint)
    process.env.PLANETARY_RUNTIME=a
    pin('a',right.path,right.fingerprint)
  } finally {
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
  }
  const relay=await startRelay(root,checkout,deps,true,true)
  const mail=await testMail(join(root,'venue'),deadline,base+3).catch(async e=>{await relay.close();throw e})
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
  async function close(){
    await Promise.all(children.map(async c=>{
      if(c.exitCode!==null||c.signalCode)return
      const done=once(c,'close')
      c.kill()
      await done
    }))
    server.close()
    await mail.close()
    await relay.close()
  }
  try {
    server.listen(base+2,host)
    await once(server,'listening')
    async function owner(role:'a'|'b',dir:string) {
      const token=key(), port=base+Number(role==='b')
      // Deny the other owner's entire runtime, including its launcher.
      // The supervisor remains privileged and handles enrollment only here.
      const child=fork(new URL('../src/server.ts',import.meta.url),[role],{
        ...(process.platform==='darwin' && {
          execPath:'/usr/bin/sandbox-exec',
          execArgv:['-p','(version 1)(allow default)(deny file-read* file-write* '+
            [role==='a'?b:a,join(root,'venue'),join(root,'relay')].map(path=>'(subpath '+JSON.stringify(realpathSync(path))+')').join(' ')+')',
            process.execPath,'--experimental-transform-types']
        }),
        silent:true,env:{OWNER:token,BASE:String(base),PLANETARY_RUNTIME:realpathSync(dir),
          PLANETARY_CHANNEL:relay.settings,PLANETARY_SHARED_UNTIL:String(deadline),
          RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:deps,
          ...(role==='a'?{MAIL:mail.secret,TRIAL_THREAD:mail.thread}:{})}
      })
      children.push(child)
      for(const pipe of [child.stdout!,child.stderr!])pipe.on('data',d=>logs.push(String(d)))
      await new Promise<void>((ready,fail)=>{
        child.once('message',()=>ready())
        child.once('exit',()=>fail(Error('Owner failed to start. Check the prepared checkout and local ports.')))
      })
      const url='http://'+host+':'+port+'/#'+token
      writeLauncher(join(dir,'open.html'),'<meta name="referrer" content="no-referrer"><a href="'+url+'">Open my workshop</a>')
      return url
    }
    const alex=await owner('a',a), lee=await owner('b',b)
    return {alex,lee,mail,logs,close}
  } catch(e){await close();throw e}
}

if(import.meta.url===pathToFileURL(process.argv[1]).href) {
  process.umask(0o077)
  const root=mkdtempSync(join(tmpdir(),'planetary-workshop-'))
  try {
    const run=await launch(root,Number(process.env.PLANETARY_PORT||4930),Date.now()+1200000)
    console.log('Synthetic test only. Separate organizer and contributor launchers and venue mail settings in',root)
    await Promise.race([once(process,'SIGINT'),once(process,'SIGTERM')])
    await run.close()
  } finally {rmSync(root,{recursive:true,force:true})}
}
