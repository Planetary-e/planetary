import {begin,liveWork,type Work} from './collaboration.ts'
import {exact,identifier} from './connection.ts'
import {requireThat} from './policy.ts'
import {createHash} from 'node:crypto'
import type {DatabaseSync} from 'node:sqlite'

export type BackupRef={peer:string,scope:string,revision:number,work:string}
export type PrepareBackup={action:'prepareBackup',approved:true,sources:BackupRef[]}
export type BackupMember={scope:string,evidence:()=>{work?:Work,available:boolean,revision:number}}

// A synchronous owner-only check. References select existing local records.
// Never copy a peer's answer, discovery text, grant or relationship history.
export function backupObjective(cmd:PrepareBackup,target:string,lookup:(name:string)=>BackupMember|undefined,now:number){
  exact(cmd,'action,approved,sources')
  requireThat(cmd.action==='prepareBackup'&&cmd.approved===true&&Array.isArray(cmd.sources)&&cmd.sources.length===3)
  const peers=new Set([target])
  const works=cmd.sources.map(ref=>{
    exact(ref,'peer,revision,scope,work')
    identifier(ref.work)
    requireThat(typeof ref.peer==='string'&&!peers.has(ref.peer))
    peers.add(ref.peer)
    const member=lookup(ref.peer)
    requireThat(member&&member.scope===ref.scope)
    const {work,available,revision}=member.evidence()
    liveWork(work,now)
    requireThat(available&&revision===ref.revision&&work.id===ref.work&&work.objective&&work.criteria&&
      !work.human&&!work.outcome&&!work.clarification,'Check the three original conversations before continuing.')
    return work
  })
  const {objective,criteria}=works[0]
  requireThat(objective&&criteria&&works.every(w=>w.objective===objective&&w.criteria===criteria))
  const refusals=works.filter(w=>(w.decision==='declined'||w.declined)&&!w.response)
  requireThat(new Set(works.map(w=>w.id)).size===3&&refusals.length===1&&
    works.filter(w=>w.decision==='accepted'&&w.request&&w.response&&!w.declined).length===2)
  const work=begin('a',{action:'objective',objective,criteria},now)
  work.expires=Math.min(work.expires,...works.map(w=>w.expires))
  return {work,refusal:refusals[0].id,refusalExpires:refusals[0].expires}
}

// Keep the refusal spent even if the other two replies expire earlier.
// Prune expired local markers on the next preparation.
export function reserveOnce(db:DatabaseSync,prepared:ReturnType<typeof backupObjective>,now:number,save:()=>void){
  liveWork(prepared.work,now)
  const marker=createHash('sha256').update(prepared.refusal).digest('hex')
  db.exec('CREATE TABLE IF NOT EXISTS backup_used (id TEXT PRIMARY KEY, expires INTEGER NOT NULL) STRICT')
  db.exec('BEGIN IMMEDIATE')
  try{
    db.prepare('DELETE FROM backup_used WHERE expires<=?').run(now)
    requireThat(db.prepare('INSERT OR IGNORE INTO backup_used VALUES (?,?)').run(marker,prepared.refusalExpires).changes===1,
      'A replacement was already prepared for this refusal.')
    save()
    db.exec('COMMIT')
  }catch(error){db.exec('ROLLBACK');throw error}
}
