import {createCipheriv,createDecipheriv,createHash,hkdfSync,randomBytes,randomUUID} from 'node:crypto'
import {closeSync,lstatSync,mkdirSync,openSync,realpathSync} from 'node:fs'
import {dirname,isAbsolute,join,resolve,sep} from 'node:path'
import type {DatabaseSync} from 'node:sqlite'
import {Blocked,requireThat} from './policy.ts'
import {repo,runtime} from './runtime.ts'
import {pruned,type Workspace} from './objective/workspace.ts'

const format='planetary-owner-1'
const max=4*1024*1024
const invalid='Recovery stopped. Check the file, code and current recovery folder. Close the original node first. A revoked or used backup cannot be restored.'
export type BackupLink={id:string,issued:number,hash:string}
const hash=(text:string)=>createHash('sha256').update(text).digest('hex')

// This is a private move for the same owner. No peer transport, identity,
// contact authorization, provider selection or trial jobs travel with it.
function portable(s:Workspace):Workspace{
  const {created,selected,guestAsked,spent,notes,headings,known,procedure,learning}=s
  const goals=s.goals.map(g=>{
    const {id,goal,criterion,confirmed,created,need,procedureGrant,procedureVersion,acceptedStep,
      grant,manual,completed,extra,closed,answers}=g
    return {id,goal,criterion,confirmed,created,need,procedureGrant,procedureVersion,acceptedStep,
      grant,manual,completed:g.ai?completed.filter(task=>extra.includes(task)):completed,extra,closed,
      answers:answers.map(({id,at,until,status,expired})=>({id,at,until,status,expired}))}
  })
  return {created,selected,guestAsked,spent,notes,headings,known,procedure,learning,goals,
    resources:{draft:'rules',dependency:'rules',memory:'rules'}}
}
function derive(secret:Uint8Array,code:string,id:string){
  return Buffer.from(hkdfSync('sha256',secret,code,format+'/'+id,32))
}
function seal(state:Workspace,issued:number,id:string,secret:Buffer){
  const code=randomBytes(24).toString('base64url')
  const key=derive(secret,code,id)
  try{
    const iv=randomBytes(12)
    const box=createCipheriv('aes-256-gcm',key,iv)
    box.setAAD(Buffer.from(format+'/'+id))
    const bytes=Buffer.concat([iv,box.update(JSON.stringify(portable(state))),box.final(),box.getAuthTag()])
    const archive=format+'.'+id+'.'+bytes.toString('base64url')
    requireThat(archive.length<=max,'This workspace is too large for a recovery file.')
    return {archive,code,link:{id,issued,hash:hash(archive)}}
  }finally{key.fill(0)}
}
function open(encoded:string,code:string,secret:Uint8Array,id:string,now:number){
  const key=derive(secret,code,id)
  try{
    const bytes=Buffer.from(encoded,'base64url')
    const box=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
    box.setAAD(Buffer.from(format+'/'+id))
    box.setAuthTag(bytes.subarray(-16))
    const raw=Buffer.concat([box.update(bytes.subarray(12,-16)),box.final()])
    // Only the exact bytes issued by this registry ever reach the decoder.
    return pruned(JSON.parse(raw.toString()),now)
  }finally{key.fill(0)}
}

function location(root:string,id:string,create:boolean){
  requireThat(isAbsolute(root)&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id))
  const dir=resolve(root)
  for(const path of [resolve(repo),resolve(repo,'../resonance')])
    requireThat(!(dir+sep).startsWith(path+sep))
  if(create){
    let ancestor=dir
    while(!lstatSync(ancestor,{throwIfNoEntry:false}))ancestor=dirname(ancestor)
    requireThat(realpathSync(ancestor)===ancestor,'Use a private recovery folder without symbolic links.')
    mkdirSync(dir,{recursive:true,mode:0o700})
  }
  const stat=lstatSync(dir)
  requireThat(realpathSync(dir)===dir&&stat.isDirectory()&&!(stat.mode&0o077)&&stat.uid===process.getuid?.())
  const path=join(dir,id+'.sqlite')
  if(create)closeSync(openSync(path,'wx',0o600))
  for(const suffix of ['','-journal','-wal','-shm']){
    const entry=lstatSync(path+suffix,{throwIfNoEntry:false})
    if(!entry&&suffix)continue
    requireThat(entry?.isFile()&&entry.nlink===1&&entry.uid===stat.uid&&!(entry.mode&0o077))
  }
  return path
}

// Each outstanding file has an independent, single-use secret outside the
// workspace. Attach it to the exclusive owner connection. SQLite rollback
// journals commit revocation and the encrypted workspace update together.
export function recoveryRegister(db:DatabaseSync){
  const root=process.env.PLANETARY_RECOVERY_DIR??join(runtime(),'recovery')
  let attached=false
  function detach(){
    if(attached)db.exec('DETACH DATABASE recovery')
    attached=false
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
  function attach(id:string,create=false){
    requireThat(!attached)
    db.prepare('ATTACH DATABASE ? AS recovery').run(location(root,id,create))
    attached=true
    db.exec('PRAGMA recovery.locking_mode=EXCLUSIVE; PRAGMA recovery.secure_delete=ON; PRAGMA recovery.synchronous=FULL')
    for(const name of ['main','recovery']){
      requireThat(db.prepare('PRAGMA '+name+'.journal_mode').get()?.journal_mode==='delete')
    }
  }
  function current(link:BackupLink){
    const row=db.prepare('SELECT digest,issued FROM recovery.ticket WHERE slot=1').get()
    requireThat(row&&row.digest===link.hash&&row.issued===link.issued,
      'This workspace has already moved or its recovery record changed. Open the current owner node.')
  }
  function consume(){
    requireThat(db.prepare('DELETE FROM recovery.ticket WHERE slot=1').run().changes===1)
  }
  return {
    resume(link:BackupLink){
      try{
        attach(link.id)
        transaction(()=>current(link))
      }catch(error){
        if(error instanceof Blocked)throw error
        throw new Blocked('Cannot open the current recovery record. Reconnect the original recovery folder or use the recovered workspace.')
      }
    },
    issue(s:Workspace,now:number,save:(link:BackupLink)=>void){
      const id=randomUUID(),secret=randomBytes(32)
      try{
        const result=seal(s,now,id,secret)
        attach(id,true)
        transaction(()=>{
          db.exec('CREATE TABLE recovery.ticket(slot INTEGER PRIMARY KEY CHECK(slot=1), digest TEXT, issued INTEGER, secret BLOB) STRICT')
          db.prepare('INSERT INTO recovery.ticket VALUES(1,?,?,?)').run(result.link.hash,now,secret)
          save(result.link)
        })
        return result
      }catch(error){detach();throw error}
      finally{secret.fill(0)}
    },
    invalidate(link:BackupLink,save:()=>void){
      transaction(()=>{current(link);consume();save()})
      detach()
    },
    restore(archive:string,code:string,now:number,save:(state:Workspace)=>void){
      requireThat(typeof archive==='string'&&archive.length<=max&&typeof code==='string'&&/^[\w-]{32}$/.test(code),invalid)
      const [version,id,encoded,extra]=archive.split('.',4)
      requireThat(version===format&&encoded&&extra===undefined,invalid)
      try{
        attach(id)
        return transaction(()=>{
          const row=db.prepare('SELECT digest,issued,secret FROM recovery.ticket WHERE slot=1').get()
          requireThat(row&&row.secret instanceof Uint8Array)
          try{
            requireThat(row.digest===hash(archive)&&typeof row.issued==='number'&&row.issued<=now)
            const s=open(encoded,code,row.secret,id,now)
            consume()
            save(s)
            return s
          }finally{row.secret.fill(0)}
        })
      }catch{throw new Blocked(invalid)}
      finally{detach()}
    }
  }
}
