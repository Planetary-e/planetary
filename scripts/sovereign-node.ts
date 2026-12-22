import assert from 'node:assert/strict'
import {createHash,timingSafeEqual} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {initialize,loadIdentity,pin,publicIdentity,recover} from '../src/identity.ts'
import {requireThat} from '../src/policy.ts'
import {runtime,nodeDirectory} from '../src/runtime.ts'
import {answer,digest,project,question} from './sovereign-work.ts'

export type Peer='existing'|'newcomer'
export type Actor='owner'|Peer
type Certificate={pem:string,fingerprint:string}
export type Event={peer:Peer}&(
  |{kind:'publish',type:'need'|'offer',publicationId:string}
  |{kind:'connect',matchId:string,publicationId:string,partnerPublicationId:string}
  |{kind:'binding'|'question'}|{kind:'sign',digest:string}|{kind:'reply'|'received',text:string})
export type Operation=
  |{kind:'login',secret:string}|{kind:'init'|'snapshot'|'guest'|'revoke'|'pause'|'close'}
  |{kind:'enroll',peer:Peer,cert:Certificate}
  |{kind:'channel',event:Event,cert?:Certificate}
  |{kind:'resume'|'restoreMethod'|'switch',expected:string}
  |{kind:'late',expected:string,raw:string}|{kind:'email',text:string}
  |{kind:'export',key:string}|{kind:'recover',key:string,archive:{body:string,expected:string},cert:Certificate}

const actor=process.argv[2] as Actor, now=Number(process.argv[3])
requireThat(process.send&&['owner','existing','newcomer'].includes(actor)&&Number.isSafeInteger(now))
const root=runtime()
requireThat(root===process.cwd()&&root.startsWith('/private/tmp/planetary-sovereign-'))
process.umask(0o077)
const role=actor==='owner'?'a':'b'
const peers:Peer[]=actor==='owner'?['existing','newcomer']:[actor]
const hash=(token:string)=>createHash('sha256').update(token).digest()
let book:ReturnType<typeof project>|undefined
const grants=new Map<Peer,{id:string,until:number,approved?:string,bound?:boolean,signed?:boolean,asked?:boolean}>()
const counts=new Map<Peer,number>()

function certificate(peer:Peer){
  requireThat(peers.includes(peer))
  const {path,fingerprint}=publicIdentity(role,peer)
  return {pem:readFileSync(path,'utf8'),fingerprint}
}
function enroll(peer:Peer,other:Certificate){
  requireThat(peers.includes(peer)&&!loadIdentity(role,peer))
  const path=join(root,peer+'.pem')
  writeFileSync(path,other.pem,{flag:'wx'})
  pin(role,path,other.fingerprint,peer,peer==='existing'?29591:29592)
}
async function channel(e:Event,cert?:Certificate){
  const peer=e.peer
  requireThat(book&&peers.includes(peer))
  if(e.kind==='publish'){
    requireThat(!grants.has(peer)&&e.type===(actor==='owner'?'need':'offer')&&e.publicationId)
    grants.set(peer,{id:e.publicationId,until:Date.now()+60_000})
    return true
  }
  const offer=grants.get(peer)
  requireThat(offer&&Date.now()<offer.until)
  if(e.kind==='connect'){
    requireThat(!offer.approved&&e.matchId&&e.publicationId===offer.id&&e.partnerPublicationId&&e.partnerPublicationId!==offer.id)
    if(peer==='newcomer'){
      requireThat(cert)
      enroll(peer,cert)
    }
    offer.approved=e.matchId
  }
  const identity=loadIdentity(role,peer)
  requireThat(offer.approved&&identity?.allowed&&identity.active())
  if(e.kind==='connect')return true
  if(e.kind==='binding'){
    requireThat(!offer.bound)
    offer.bound=true
    const {binding,generation,peerHash,publicKey}=identity
    return {role,binding,generation,peerHash,publicKey:publicKey.toString('base64')}
  }
  requireThat(offer.bound)
  if(e.kind==='sign'){
    requireThat(!offer.signed&&/^[a-f0-9]{64}$/.test(e.digest))
    offer.signed=true
    return (await identity.sign(Buffer.from(e.digest,'hex'))).toString('base64')
  }
  requireThat(offer.signed)
  if(e.kind==='question'){
    requireThat(actor==='owner'&&!offer.asked)
    offer.asked=true
    book.send(peer,question)
    return question
  }
  grants.delete(peer)
  if(e.kind==='reply'){
    requireThat(actor===peer&&e.text===question)
    const text=answer(book.available())
    book.send('owner',text)
    return text
  }
  requireThat(e.kind==='received'&&actor==='owner'&&offer.asked)
  const n=Number.parseInt(e.text,10)
  requireThat(n>0&&n<=18&&e.text===answer(n))
  counts.set(peer,n)
  return true
}
function snapshot(){
  return {state:book!.snapshot(),identity:digest(peers.map(peer=>{
    const id=loadIdentity(role,peer)
    return [certificate(peer).fingerprint,id?.binding,id?.generation]
  }))}
}
async function run(op:Operation){
  if(op.kind==='login'){
    requireThat(!book)
    if(!timingSafeEqual(hash(op.secret),readFileSync(join(root,'owner.verifier'))))return false
    book=project(()=>now)
    return true
  }
  requireThat(book)
  switch(op.kind){
    case 'init':
      for(const peer of peers)initialize(role,false,peer,'software')
      return {certs:Object.fromEntries(peers.map(p=>[p,certificate(p)])),job:await book.setup(actor)}
    case 'enroll':requireThat(op.peer==='existing');enroll(op.peer,op.cert);return true
    case 'snapshot':return snapshot()
    case 'resume':
      // This file exists for each participant. Only the local copy is readable.
      assert.throws(()=>readFileSync(join(root,'..',actor==='owner'?'existing':'owner','owner.verifier')),
        (e:NodeJS.ErrnoException)=>e.code==='EPERM'||e.code==='EACCES')
      assert.equal(digest(snapshot()),op.expected)
      if(peers.includes('existing'))assert(loadIdentity(role,'existing')?.active())
      if(peers.includes('newcomer'))assert(!loadIdentity(role,'newcomer'))
      await book.resume(actor)
      return true
    case 'channel':return channel(op.event,op.cert)
    case 'close':{const metrics=book.inspect();book.close();book=undefined;return metrics}
  }
  requireThat(actor==='owner')
  switch(op.kind){
    case 'guest':requireThat(counts.size===2);book.send('guest',question);return question
    case 'email':{
      const n=Number.parseInt(op.text,10)
      requireThat(counts.size===2&&n>0&&n<=18&&op.text===answer(n))
      const total=await book.total([counts.get('existing')!,counts.get('newcomer')!,n])
      counts.clear()
      return total
    }
    case 'revoke':return book.revoke()
    case 'late':return book.delayed(op.expected,op.raw)
    case 'pause':return book.pause()
    case 'restoreMethod':return book.restoreMethod(op.expected)
    case 'export':return book.pack(Buffer.from(op.key,'hex'))
    case 'recover':{
      const path=join(nodeDirectory(role,'existing'),'identity')
      mkdirSync(path)
      writeFileSync(join(path,'public.pem'),op.cert.pem,{flag:'wx'})
      const fresh=recover(role,'existing','software')
      assert.notEqual(fresh.fingerprint,op.cert.fingerprint)
      assert(!loadIdentity(role,'existing'))
      book.unpack(op.archive,Buffer.from(op.key,'hex'))
      return true
    }
    case 'switch':return book.replaceProvider(op.expected)
  }
}

// Private, sequential test IPC only. Never return exception text or actual
// values from a failed assertion. Workers cannot open any network sockets.
process.on('message',async(op:Operation)=>{
  try{
    const value=await run(op)
    process.send!({value},()=>{if(op.kind==='close')process.disconnect!()})
  }catch(err){
    const site=err instanceof Error?err.stack?.split('\n').filter(l=>l.includes('.ts:')).slice(0,4)
      .map(l=>l.match(/[\w-]+\.ts:\d+/)?.[0]):[]
    process.send!({failed:op.kind,site})
  }
})
