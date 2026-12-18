import { fork,type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync,mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { initialize,pin,readPairing } from '../src/identity.ts'
import { runtime,writeLauncher } from '../src/runtime.ts'
import { startRelay } from '../src/resonance-browser.mjs'
import { requireThat } from '../src/policy.ts'

process.umask(0o077)
const [checkout,dependencies=checkout]=process.argv.slice(2)
const models=process.env.RESONANCE_MODELS
const base=Number(process.env.PLANETARY_PORT||4830)
requireThat(checkout&&models&&Number.isInteger(base)&&base>=1024&&base<=65510,
  'Provide a pinned checkout and a local RESONANCE_MODELS directory.')
const backup=process.env.PLANETARY_BACKUP==='1'
const names=backup?['lee','mina','noa','ravi']:['lee','mina','noa']
const root=join(runtime(),backup?'team-backup':'team')
const fresh=!existsSync(root)
if(fresh)mkdirSync(root,{mode:0o700})
const directory=(owner:string)=>join(root,owner)
const routes:Record<string,string>={}
const relays:Awaited<ReturnType<typeof startRelay>>[]=[]
const children:ChildProcess[]=[]
const links:string[]=[]
const key=()=>randomBytes(32).toString('hex')
const mail=key()
let closing=false
async function stop(code:number){
  if(closing)return
  closing=true
  for(const child of children)child.kill()
  await Promise.allSettled(relays.map(r=>r.close()))
  process.exit(code)
}
process.once('SIGINT',()=>void stop(0))
process.once('SIGTERM',()=>void stop(0))
async function launch(owner:string,port:number,settings?:Record<string,string>){
  const role=owner==='alex'?'a':owner==='sam'?'c':'b'
  const token=key()
  const child=fork(new URL('../src/server.ts',import.meta.url),[role],{env:{
    BASE:String(role==='b'?port-1:base),OWNER:token,MAIL:role==='b'?undefined:mail,
    PLANETARY_GENERAL:role==='c'?'1':undefined,
    PLANETARY_RUNTIME:directory(owner),PLANETARY_TEAM:JSON.stringify(settings),
    ...(settings&&{RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:dependencies,RESONANCE_MODELS:models})
  }})
  children.push(child)
  child.once('exit',()=>void stop(1))
  await new Promise(resolve=>child.once('message',resolve))
  links.push(`<a href="http://127.0.0.1:${port}/#${token}" rel="noreferrer" target="_blank">${owner} · ${role==='a'?'coordinate':role==='c'?'test email':'contribute'}</a>`)
}
try{
  for(const [i,name] of names.entries()){
    const port=base+12+i
    // Provision separate enrollments once. Never repair missing trust automatically.
    if(fresh){
      process.env.PLANETARY_RUNTIME=directory('alex')
      const a=initialize('a',false,name,'software')
      process.env.PLANETARY_RUNTIME=directory(name)
      const b=initialize('b',false,name,'software')
      pin('b',a.path,a.fingerprint,name,port)
      process.env.PLANETARY_RUNTIME=directory('alex')
      pin('a',b.path,b.fingerprint,name,port)
    }
    for(const role of ['a','b'] as const){
      process.env.PLANETARY_RUNTIME=directory(role==='a'?'alex':name)
      requireThat(readPairing(role,name)?.active(),'Restore the original local enrollment.')
    }
    // One ordinary relay per pre-enrolled route so an opaque discovery hit
    // never substitutes a peer pin. There is no shared contributor database.
    const relay=await startRelay(directory(name),checkout,dependencies,true,true)
    relays.push(relay)
    routes[name]=JSON.stringify({...JSON.parse(relay.settings),team:name,reserve:backup&&name==='ravi'})
  }
  await launch('alex',base,routes)
  for(const [i,name] of names.entries())await launch(name,base+4+i,{[name]:routes[name]})
  await launch('sam',base+2)
  const file=join(root,'planetary-team.html')
  writeLauncher(file,`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Planetary · Alpha 1</title><style>body{background:#f5f5ee;color:#223a31;font:18px/1.6 system-ui;margin:10vh auto;max-width:36rem;padding:1rem}
a{display:block;color:white;background:#235849;margin-bottom:1rem;padding:1rem;border-radius:.6rem;text-transform:capitalize}</style>
<h1>Planetary · Alpha 1</h1><p>Start with Alex. Open a separate tab for each contributor or use Sam’s test mailbox without an agent.</p><p>Fictional data only. Keep these private access links on this computer.</p>${links.join('')}`)
  console.log('Open the private team launcher',pathToFileURL(file).href)
}catch(error){console.error(error);await stop(1)}
