import {privateWindowsFiles} from './windows-private.ts'
import {createCipheriv,createDecipheriv,createHash,hkdfSync,randomBytes,randomUUID} from 'node:crypto'
import {closeSync,lstatSync,mkdirSync,openSync,realpathSync} from 'node:fs'
import {homedir} from 'node:os'
import {isDeepStrictEqual} from 'node:util'
import {dirname,isAbsolute,join,resolve,sep} from 'node:path'
import type {DatabaseSync} from 'node:sqlite'
import {recoveryStation,type Writer,type Intent} from './recovery-station.ts'
import {Blocked,requireThat} from './policy.ts'
import {repo,runtime} from './runtime.ts'
import {display,pruned,type Workspace} from './objective/workspace.ts'

const local='planetary-owner-2',hardware='planetary-owner-3'
const max=4*1024*1024
const invalid='Recovery stopped. Check the file, code and both current recovery records. Close the original node first. A revoked or used backup cannot be restored.'
type Ticket={edited:boolean,id:string,issued:number,hash:string,generation:number,head:string,updated:number,share:string,progress?:string}
// Only in the encrypted source vault. The independent witness never stores
// the progress key, project IDs, code, file or the folder's share.
export type BackupLink={ticket:Ticket,writer?:Writer,follow?:{key:string,projects:string[]}}
const hash=(text:string)=>createHash('sha256').update(text).digest('hex')

// This is a private move for the same owner. No peer transport, identity,
// contact authorization, provider selection or trial jobs travel with it.
function portable(s:Workspace):Workspace{
  const {created,selected,guestAsked,spent,notes,headings,known,procedure,learning}=s
  const goals=s.goals.map(g=>{
    const {id,goal,criterion,confirmed,created,need,procedureGrant,procedureVersion,acceptedStep,
      grant,manual,completed,extra,closed,answers}=g
    return {documents:g.documents,planTurn:g.planTurn,...(g.thread?{thread:g.thread.map(({route,...turn})=>turn)}:{}),...(g.localDraft?{localDraft:g.localDraft}:{}),id,goal,criterion,confirmed,created,need,procedureGrant,procedureVersion,acceptedStep,
      grant,manual,completed:g.ai?completed.filter(task=>extra.includes(task)):completed,extra,closed,
      answers:answers.map(({id,at,until,status,expired})=>({id,at,until,status,expired}))}
  })
  return {...(s.personal?{personal:true as const}:{}),created,selected,guestAsked,spent,notes,headings,known,procedure,learning,goals,
    resources:{draft:'rules',dependency:'rules',memory:'rules'}}
}
// Compare the actual transition, including writes from a companion. The
// command name alone cannot establish that no permissions were removed.
export function ordinaryEdit(previous:Workspace,next:Workspace,now:number){
  const before=pruned(previous,now)
  // Compare persisted values. Unset optional fields disappear on disk.
  const stored=(value:unknown)=>JSON.parse(JSON.stringify([value]))
  const same=(a:unknown,b:unknown)=>isDeepStrictEqual(stored(a),stored(b))
  if(!before.notes.every(n=>same(n,next.notes.find(x=>x.id===n.id))&&same(before.headings?.[n.id],next.headings?.[n.id])))return false
  if(!before.goals.every(g=>{
    const row=next.goals.find(x=>x.id===g.id)
    if(!row||!g.extra.every((task,i)=>row.extra[i]===task))return false
    if(g.documents&&!g.documents.every((doc,i)=>same(doc,row.documents?.[i])))return false
    if(g.thread&&!g.thread.every((turn,i)=>same(turn,row.thread?.[i])))return false
    return same({...g,documents:row.documents,planTurn:row.planTurn,thread:row.thread,extra:row.extra,completed:row.completed,manual:row.manual,
      ai:row.ai,answer:row.answer,draftEngine:row.draftEngine},row)
  }))return false
  return same({...before,selected:next.selected,goals:next.goals,notes:next.notes,headings:next.headings,
    resources:next.resources,spent:next.spent},next)
}

function derive(format:string,secret:Uint8Array,share:string,code:string,id:string){
  return Buffer.from(hkdfSync('sha256',secret,share,format+'/'+id+'/'+code,32))
}
function seal(value:unknown,key:Buffer,context:string){
  const iv=randomBytes(12)
  const box=createCipheriv('aes-256-gcm',key,iv)
  box.setAAD(Buffer.from(context))
  return Buffer.concat([iv,box.update(JSON.stringify(value)),box.final(),box.getAuthTag()]).toString('base64url')
}
function open(encoded:string,key:Buffer,context:string){
  const bytes=Buffer.from(encoded,'base64url')
  const box=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
  box.setAAD(Buffer.from(context))
  box.setAuthTag(bytes.subarray(-16))
  return JSON.parse(Buffer.concat([box.update(bytes.subarray(12,-16)),box.final()]).toString())
}
function issueFile(s:Workspace,issued:number,secret:Buffer,track:boolean,format:string){
  const id=randomUUID(),code=randomBytes(24).toString('base64url'),share=randomBytes(32).toString('hex')
  const key=derive(format,secret,share,code,id)
  const follow=track?{key:randomBytes(32).toString('hex'),projects:s.goals.filter(g=>!g.closed).map(g=>g.id)}:undefined
  try{
    const archive=format+'.'+id+'.'+seal({state:portable(s),follow},key,format+'/'+id)
    requireThat(archive.length<=max,'This workspace is too large for a recovery file.')
    const ticket:Ticket={edited:false,id,issued,hash:hash(archive),generation:0,head:randomUUID(),updated:issued,share}
    return {archive,code,link:{ticket,follow}}
  }finally{key.fill(0)}
}
function advance(link:BackupLink,state:Workspace,now:number,edited:boolean):BackupLink{
  const {follow,writer}=link
  const format=writer?hardware:local
  const ticket={...link.ticket,edited:link.ticket.edited||edited,generation:link.ticket.generation+1,head:randomUUID(),updated:now}
  if(follow){
    // No new projects, notes, conversations, contacts or inferred text.
    // Represent generated checklist completions by their digest only.
    const progress=state.goals.filter(g=>follow.projects.includes(g.id)).map(g=>({
      id:g.id,extra:g.extra,done:g.completed.map(hash)
    }))
    const key=Buffer.from(follow.key,'hex')
    try{ticket.progress=seal(progress,key,format+'/'+ticket.id+'/'+ticket.head)}
    finally{key.fill(0)}
  }
  return {ticket,follow,writer}
}
function recoverFile(format:string,encoded:string,code:string,secret:Uint8Array,t:Ticket,now:number){
  const key=derive(format,secret,t.share,code,t.id)
  try{
    const {state,follow}=open(encoded,key,format+'/'+t.id) as {state:Workspace,follow:BackupLink['follow']}
    if(t.progress){
      requireThat(follow)
      const progressKey=Buffer.from(follow.key,'hex')
      try{
        const rows=open(t.progress,progressKey,format+'/'+t.id+'/'+t.head) as {id:string,extra:string[],done:string[]}[]
        for(const row of rows){
          const goal=state.goals.find(g=>g.id===row.id)
          requireThat(goal&&follow.projects.includes(row.id))
          goal.extra=row.extra
          const tasks=display({...state,selected:row.id},now).current!.tasks
          goal.completed=tasks.map(x=>x.text).filter(x=>row.done.includes(hash(x)))
        }
      }finally{progressKey.fill(0)}
    }
    return pruned(state,now)
  }finally{key.fill(0)}
}

function location(root:string,id:string,create:boolean){
  requireThat(isAbsolute(root)&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))
  const windows=process.platform==='win32'
  const dir=resolve(root)
  for(const path of [resolve(repo),resolve(repo,'../resonance')])
    requireThat(!(dir+sep).startsWith(path+sep))
  if(create){
    let ancestor=dir
    while(!lstatSync(ancestor,{throwIfNoEntry:false}))ancestor=dirname(ancestor)
    requireThat(realpathSync(ancestor)===ancestor,'Use a private recovery folder without symbolic links.')
    if(windows&&dir!==ancestor)privateWindowsFiles([dir],true)
    else mkdirSync(dir,{recursive:true,mode:0o700})
  }
  const stat=lstatSync(dir)
  requireThat(realpathSync(dir)===dir&&stat.isDirectory()&&(windows||!(stat.mode&0o077)&&stat.uid===process.getuid?.()))
  if(windows)privateWindowsFiles([dir])
  const files:string[]=[]
  const path=join(dir,id+'.sqlite')
  if(create)closeSync(openSync(path,'wx',0o600))
  for(const suffix of ['','-journal','-wal','-shm']){
    const entry=lstatSync(path+suffix,{throwIfNoEntry:false})
    if(!entry&&suffix)continue
    requireThat(entry?.isFile()&&entry.nlink===1&&(windows||entry.uid===stat.uid&&!(entry.mode&0o077)))
    files.push(path+suffix)
  }
  if(windows)privateWindowsFiles(files)
  return path
}

// The witness must be outside both the node and the recovery folder. Each
// participant uses the same locally configured paths on every launch.
// A path in an uploaded file can never select a witness or create one.
export function recoveryRegister(db:DatabaseSync){
  const station=recoveryStation()
  const home=runtime()
  const folder=process.env.PLANETARY_RECOVERY_DIR??join(home,'recovery')
  const witness=process.env.PLANETARY_RECOVERY_WITNESS_DIR??join(homedir(),
    process.platform==='darwin'?'Library/Application Support':'.local/state','Planetary','recovery-witness')
  const attached=new Set<string>()
  const damaged='The recovery records disagree or this backup has been retired. Use the current owner workspace.'
  function detach(){
    for(const name of attached){
      db.exec('DETACH DATABASE '+name)
      attached.delete(name)
    }
  }
  function transaction<T>(work:()=>T){
    db.exec('BEGIN EXCLUSIVE')
    try{
      const result=work()
      db.exec('COMMIT')
      return result
    }catch(error){
      if(db.isTransaction)db.exec('ROLLBACK')
      throw error
    }
  }
  // The station cannot participate in SQLite's local transaction. Stage
  // both encrypted rows durably first. A marker prevents earlier builds
  // from reading an undecided vault. Never stage plaintext, codes or keys.
  const interrupted='Recovery was interrupted. Reconnect the original station and restart this workspace before continuing.'
  let pending=false
  type Stage={station:string,epoch:string,prior:Uint8Array,candidate:Uint8Array,marker:Uint8Array}
  function intent(s:Stage):Intent{
    const receipt=createHash('sha256').update('planetary/station/commit/'+s.station+s.epoch)
      .update(s.marker).update(createHash('sha256').update(s.prior).digest()).update(s.candidate).digest('hex')
    return {station:s.station,epoch:s.epoch,receipt}
  }
  function finish(stage:Stage,accepted:boolean){
    transaction(()=>{
      const body=accepted?stage.candidate:stage.prior
      requireThat(db.prepare('UPDATE projects SET body=? WHERE id=1 AND body=?').run(body,stage.marker).changes===1,interrupted)
      db.exec('DROP TABLE station_pending')
    })
    pending=false
  }
  function settle(){
    if(!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='station_pending'").get())return
    const stage=db.prepare('SELECT * FROM station_pending').get() as Stage
    requireThat(stage&&stage.marker instanceof Uint8Array&&stage.marker.length===32,interrupted)
    finish(stage,station.resolve(intent(stage)))
  }
  function withStation(save:()=>void,submit:(intent:Intent)=>void){
    requireThat(!pending,interrupted)
    const status=station.status()
    const stage=transaction(()=>{
      const body=()=>db.prepare('SELECT body FROM projects WHERE id=1').get()!.body as Uint8Array
      const prior=body()
      save()
      const candidate=body(),marker=randomBytes(32)
      db.exec('CREATE TABLE station_pending(station TEXT,epoch TEXT,prior BLOB,candidate BLOB,marker BLOB) STRICT')
      db.prepare('INSERT INTO station_pending VALUES(?,?,?,?,?)').run(status.station,status.epoch,prior,candidate,marker)
      db.prepare('UPDATE projects SET body=? WHERE id=1').run(marker)
      return {...status,prior,candidate,marker}
    })
    pending=true
    const request=intent(stage)
    try{
      submit(request)
    }catch{
      let accepted
      try{accepted=station.resolve(request)}catch{throw new Blocked(interrupted)}
      finish(stage,accepted)
      requireThat(accepted,invalid)
      return
    }
    finish(stage,true)
  }
  function attach(name:'recovery'|'witness',id:string,create=false){
    for(const dir of [home,folder]){
      const a=resolve(dir)+sep,b=resolve(witness)+sep
      requireThat(!a.startsWith(b)&&!b.startsWith(a),'Choose a separate private witness outside the workspace and recovery folder.')
    }
    const root=name==='witness'?witness:folder
    db.prepare('ATTACH DATABASE ? AS '+name).run(location(root,id,create))
    attached.add(name)
    db.exec('PRAGMA '+name+'.locking_mode=EXCLUSIVE; PRAGMA '+name+'.secure_delete=ON; PRAGMA '+name+'.synchronous=FULL')
    for(const schema of ['main',name]){
      requireThat(db.prepare('PRAGMA '+schema+'.journal_mode').get()?.journal_mode==='delete')
    }
  }
  const install='CREATE TABLE recovery.ticket(slot INTEGER PRIMARY KEY CHECK(slot=1), body TEXT NOT NULL) STRICT'
  function verify(ticket:Ticket){
    const row=db.prepare('SELECT digest FROM witness.live WHERE slot=1').get()
    requireThat(row&&row.digest===hash(JSON.stringify(ticket)),damaged)
  }
  function current(ticket:Ticket){
    verify(ticket)
    const row=db.prepare('SELECT body FROM recovery.ticket WHERE slot=1').get()
    requireThat(row?.body===JSON.stringify(ticket),damaged)
  }
  function consume(){
    requireThat(db.prepare('DELETE FROM recovery.ticket WHERE slot=1').run().changes===1)
    requireThat(db.prepare('DELETE FROM witness.live WHERE slot=1').run().changes===1)
  }
  return {
    hardware:station.enabled,
    settle,
    pending:()=>pending,
    ready(){requireThat(!pending,interrupted)},
    resume(link:BackupLink){
      requireThat(link.ticket,'An older backup has no independent witness. Retire it from the original version before upgrading.')
      const t=link.ticket
      if(link.writer)return station.maintain('check',t,link.writer)
      try{
        attach('witness',t.id)
        transaction(()=>verify(t))
        // Only the current source can repair a missing or older folder.
        // Never bootstrap a witness from the source or a downloaded backup.
        const missing=!lstatSync(join(folder,t.id+'.sqlite'),{throwIfNoEntry:false})
        attach('recovery',t.id,missing)
        transaction(()=>{
          verify(t)
          const body=JSON.stringify(t)
          if(missing){
            db.exec(install)
            db.prepare('INSERT INTO recovery.ticket VALUES(1,?)').run(body)
          }else{
            const row=db.prepare('SELECT body FROM recovery.ticket WHERE slot=1').get()
            // Never replace a spent, different or newer record. Clocks can
            // tie across saves, so order repairs by generation.
            requireThat(typeof row?.body==='string',damaged)
            if(row.body!==body){
              const prior=JSON.parse(row.body) as Ticket
              requireThat(prior.id===t.id&&prior.hash===t.hash&&prior.share===t.share&&prior.issued===t.issued&&
                prior.updated<=t.updated&&Number.isSafeInteger(prior.generation)&&prior.generation>=0&&
                prior.generation<t.generation,damaged)
              db.prepare('UPDATE recovery.ticket SET body=? WHERE slot=1').run(body)
            }
          }
          current(t)
        })
      }catch(error){
        if(error instanceof Blocked)throw error
        throw new Blocked('Cannot open the current recovery records. Check the original witness and recovery folder.')
      }
    },
    issue(s:Workspace,now:number,track:boolean,save:(link:BackupLink)=>void){
      const secret=randomBytes(32)
      try{
        const result=issueFile(s,now,secret,track,station.enabled?hardware:local)
        const t=result.link.ticket
        if(station.enabled){
          const writer=station.prepare(t.id)
          const link={...result.link,writer}
          withStation(()=>save(link),request=>station.issue(t,writer,result.code,secret,request))
          return {...result,link}
        }
        attach('witness',t.id,true)
        attach('recovery',t.id,true)
        transaction(()=>{
          db.exec(install)
          db.exec('CREATE TABLE witness.live(slot INTEGER PRIMARY KEY CHECK(slot=1), digest TEXT NOT NULL, secret BLOB NOT NULL) STRICT')
          db.prepare('INSERT INTO recovery.ticket VALUES(1,?)').run(JSON.stringify(t))
          db.prepare('INSERT INTO witness.live VALUES(1,?,?)').run(hash(JSON.stringify(t)),secret)
          save(result.link)
        })
        return result
      }catch(error){detach();throw error}
      finally{secret.fill(0)}
    },
    update(link:BackupLink,s:Workspace,now:number,edited:boolean,save:(next:BackupLink)=>void){
      const next=advance(link,s,now,edited)
      const {ticket,writer}=link
      if(writer){
        withStation(()=>save(next),request=>station.maintain('update',ticket,writer,request,next.ticket))
        return next
      }
      const text=JSON.stringify(next.ticket)
      transaction(()=>{
        current(link.ticket)
        db.prepare('UPDATE recovery.ticket SET body=? WHERE slot=1').run(text)
        db.prepare('UPDATE witness.live SET digest=? WHERE slot=1').run(hash(text))
        save(next)
      })
      return next
    },
    invalidate(link:BackupLink,save:()=>void){
      const {ticket,writer}=link
      if(writer)return withStation(save,request=>station.maintain('revoke',ticket,writer,request))
      transaction(()=>{current(link.ticket);consume();save()})
      detach()
    },
    readBackup<T>(archive:string,code:string,now:number,review:(state:Workspace,t:Ticket)=>T,save?:(state:Workspace)=>void){
      requireThat(typeof archive==='string'&&archive.length<=max&&typeof code==='string'&&/^[\w-]{32}$/.test(code),invalid)
      const [version,id,encoded,extra]=archive.split('.',4)
      requireThat(encoded&&extra===undefined,invalid)
      if(version===hardware){
        requireThat(/^[a-f0-9-]{36}$/.test(id),invalid)
        const {body,secret}=station.read(id,code)
        try{
          const t=JSON.parse(body) as Ticket
          requireThat(t.id===id&&t.hash===hash(archive)&&t.issued<=t.updated&&t.updated<=now)
          const s=recoverFile(hardware,encoded,code,secret,t,now)
          const result=review(s,t)
          if(save)withStation(()=>save(s),request=>station.consume(id,code,body,request))
          return result
        }catch(error){
          if(error instanceof Blocked&&error.message===interrupted)throw error
          throw new Blocked(invalid)
        }finally{secret.fill(0)}
      }
      requireThat(version===local&&!station.enabled,invalid)
      try{
        attach('witness',id)
        attach('recovery',id)
        return transaction(()=>{
          const row=db.prepare('SELECT body FROM recovery.ticket WHERE slot=1').get()
          const live=db.prepare('SELECT digest,secret FROM witness.live WHERE slot=1').get()
          requireThat(live&&live.secret instanceof Uint8Array)
          try{
            requireThat(typeof row?.body==='string'&&live.digest===hash(row.body))
            const t=JSON.parse(row.body) as Ticket
            requireThat(t.id===id&&t.hash===hash(archive)&&t.issued<=t.updated&&t.updated<=now)
            const s=recoverFile(local,encoded,code,live.secret,t,now)
            const result=review(s,t)
            if(save){
              consume()
              save(s)
            }
            return result
          }finally{live.secret.fill(0)}
        })
      }catch{throw new Blocked(invalid)}
      finally{detach()}
    }
  }
}

// An owner-held copy of public work has no online witness and carries no
// transferable authority. Never interpret a witnessed archive in this path.
const publicFile='planetary-public-1.'
export function isPublicFile(value:unknown):value is string{
  return typeof value==='string'&&value.startsWith(publicFile)
}
export function publicSnapshot(value:unknown){
  const key=randomBytes(32)
  try{
    const archive=publicFile+seal(value,key,publicFile)
    requireThat(archive.length<=max,'This workspace is too large for a 4 MB backup. No backup was created.')
    return {archive,code:key.toString('base64url')}
  }finally{key.fill(0)}
}
export function openSnapshot(archive:string,code:string):unknown{
  const invalid='Cannot verify this backup. Check its version, the original file and its separate 43-character code.'
  requireThat(isPublicFile(archive)&&archive.length<=max&&typeof code==='string'&&code.length===43,invalid)
  const key=Buffer.from(code,'base64url')
  try{
    const encoded=archive.slice(publicFile.length)
    requireThat(key.length===32&&key.toString('base64url')===code&&Buffer.from(encoded,'base64url').toString('base64url')===encoded)
    return open(encoded,key,publicFile)
  }catch{throw new Blocked(invalid)}
  finally{key.fill(0)}
}
