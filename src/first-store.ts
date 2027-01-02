import {windowsKey} from './windows-key.ts'
import {localAccounts} from './eight/project-budget.ts'
import {portableRecovery} from './portable-workspace.ts'
import {deviceRecord} from './device-record.ts'
import { ordinaryEdit,recoveryRegister,type BackupLink } from './owner-recovery.ts'
import { expiration,forBackup,fresh as seed,pruned,type Workspace } from './objective/workspace.ts'
import { liveStudy,type PersonalStudy } from './tools/personal-advice.ts'
import { blank,pruneLibrary,type Library } from './tools/library.ts'
import { livePreparation } from './preparation.ts'
import { liveEvolution } from './evolution.ts'
import { liveComparison } from './outcome-learning.ts'
import { liveGuidance } from './guidance.ts'
import { liveLearning } from './evidence-learning.ts'
import { createCipheriv,createDecipheriv,randomBytes } from 'node:crypto'
import { closeSync, existsSync, openSync } from 'node:fs'
import { dirname,join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { Outcome } from './project-brief.ts'
import { portfolio, day, type Edit, type Portfolio } from './first-owner.ts'
import { memoryKey } from './memory-key.ts'
import { databasePath } from './storage.ts'
import { requireThat } from './policy.ts'

// Separate from Alpha 1 and 2. Acquire the single-owner lock before reading
// the key. Losing either half must never silently replace an existing vault.
export function firstStore(name:string,clock=Date.now,personalNode=false,daily=false) {
  requireThat(!daily||personalNode)
  const file=databasePath('a',name,'first-owner.sqlite')
  const fresh=!existsSync(file)
  requireThat(!fresh||!existsSync(join(dirname(file),'memory-key.json')),'Project database missing. Restore your original workspace.')
  if(fresh)closeSync(openSync(file,'wx',0o600))
  const db=new DatabaseSync(file)
  try {
    db.exec('PRAGMA locking_mode=EXCLUSIVE; BEGIN EXCLUSIVE; CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY CHECK(id=1), body BLOB NOT NULL) STRICT; COMMIT')
    const registry=recoveryRegister(db)
    registry.settle()
    const row=db.prepare('SELECT body FROM projects WHERE id=1').get()
    requireThat(row||fresh,'Project data missing. Restore your original workspace.')
    const key=process.platform==='win32'&&personalNode&&!daily?windowsKey(dirname(file),!!row):memoryKey('a',name,'software',!!row)
    // A previous build would export unknown fields in the owner record.
    // Builds without minimum reach (v3), evidence holds (v4) or learning controls (v5–16) or separate validity (v17) or attributed claims (v18) or memory processing and trials (v19) or context trials (v20) or separate headings (v21) or reader qualification (v22), role outcomes and conversation (v23) or an outstanding backup (v24, witnessed from v25, hardware station from v26) or personal workspaces (v27) must fail closed.
    const aad=(version:1|2|3|4|5|6|7|8|9|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27)=>Buffer.from('planetary/first-owner/v'+version+'/'+name)
    let link:BackupLink|undefined
    let workspace:Workspace|undefined
    let study:PersonalStudy|undefined
    let tools:Library|undefined
    function write(p:Portfolio,notes:Outcome[],saved=tools,personal:PersonalStudy|null|undefined=study,objectives=workspace,backup:BackupLink|null|undefined=link) {
      if(saved&&!saved.pending&&!saved.learning&&!Object.keys(saved.slots).length)saved=undefined
      registry.ready()
      const nonce=randomBytes(12)
      const cipher=createCipheriv('aes-256-gcm',key,nonce)
      const hasChecks=p.projects.some(project=>project.offers.some(o=>o.checks!==undefined))
      cipher.setAAD(aad(objectives?.personal?27:backup?.writer?26:backup?25:objectives?.goals.some(g=>g.answer?.earlier||g.answers.some(a=>a.reviewUntil))?23:objectives?.goals.some(g=>g.study?.pilot)?22:objectives?.headings?21:objectives?.goals.some(g=>g.study?.context)?20:objectives?.resources?.memory||objectives?.goals.some(g=>g.study)?19:
        objectives?.notes.some(n=>n.claim)?18:objectives?.notes.some(n=>n.validUntil!==undefined)?17:objectives?16:personal?13:saved?12:p.preparation?11:p.evolution?.trial?10:p.evolution?9:p.comparison?.version===2?8:p.comparison?7:p.guidance?6:p.learning?5:hasChecks?4:p.projects.some(project=>project.minimum)?3:notes.length?2:1))
      const state={...p,backup:backup??undefined,outcomes:notes.length?notes:undefined,personalStudy:personal??undefined,objectives}
      const body=Buffer.concat([nonce,cipher.update(JSON.stringify(saved?{...state,toolLibrary:saved}:state)),cipher.final(),cipher.getAuthTag()])
      db.prepare('INSERT OR REPLACE INTO projects VALUES(1,?)').run(body)
    }
    function load():Portfolio&{outcomes?:Outcome[],toolLibrary?:Library,personalStudy?:PersonalStudy,objectives?:Workspace,backup?:BackupLink} {
      if(!row){
        const initial:Portfolio=personalNode?{disabled:[],projects:[]}:portfolio(clock())
        write(initial,[])
        return initial
      }
      const buf=Buffer.from(row.body as Uint8Array)
      function open(version:1|2|3|4|5|6|7|8|9|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27){
        const decipher=createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
        decipher.setAAD(aad(version))
        decipher.setAuthTag(buf.subarray(-16))
        return Buffer.concat([decipher.update(buf.subarray(12,-16)),decipher.final()])
      }
      for(const version of [27,26,25,24,23,22,21,20,19,18,17,16,15,14,13,12,11,10,9,8,7,6,5,4,3,2] as const){
        let plain:Buffer
        try{plain=open(version)}catch{continue}
        return JSON.parse(plain.toString())
      }
      return JSON.parse(open(1).toString())
    }
    // Older rows contain only the portfolio. Keep outcomes out of the
    // portable owner object and update both atomically in one encrypted row.
    const {outcomes=[],toolLibrary,personalStudy,objectives,backup,...initial}=load()
    if(backup){
      registry.resume(backup)
      link=backup
    }
    workspace=objectives
    study=personalStudy
    tools=toolLibrary
    let owner=initial,notes=outcomes
    let timer:NodeJS.Timeout|undefined
    function schedule(){
      clearTimeout(timer)
      const deadlines=notes.map(n=>n.expires)
      const expires=workspace&&expiration(workspace)
      if(expires)deadlines.push(expires)
      if(study)deadlines.push(study.until)
      if(tools?.learning)deadlines.push(tools.learning.until)
      for(const t of Object.values(owner.guidance?.trials??{}))deadlines.push(t.until)
      if(owner.preparation)deadlines.push(owner.preparation.until)
      if(owner.evolution)deadlines.push(owner.evolution.until)
      if(owner.comparison)deadlines.push(owner.comparison.until)
      if(owner.learning){
        deadlines.push(owner.learning.until)
        for(const rule of owner.learning.rules)for(const s of [...rule.sources,...rule.prior?.sources??[]])deadlines.push(s.until)
      }
      if(deadlines.length)timer=setTimeout(expire,Math.min(2147483647,Math.max(1,Math.min(...deadlines)-clock()))).unref()
    }
    function expire(){
      if(registry.pending())return
      try{prune()}catch(error){
        if(!link?.writer)throw error
        // Reads still require pruning. An offline station must not crash the
        // launcher or allow expired work to return while waiting for it.
        if(!registry.pending())timer=setTimeout(expire,60000).unref()
      }
    }
    function commit(p:Portfolio,next:Outcome[]){
      write(p,next)
      owner=p
      notes=next
      schedule()
    }
    function saveObjectives(copy:Workspace,mode:'edit'|'expiry'|'revoke'='edit',valid=notes){
      const persist=(next:BackupLink|null)=>write(owner,valid,tools,study,copy,next)
      const now=clock()
      if(link&&workspace&&mode!=='revoke'&&now>=link.ticket.updated&&ordinaryEdit(workspace,copy,now)){
        link=registry.update(link,copy,now,mode==='edit',persist)
      }else{
        if(link)registry.invalidate(link,()=>persist(null))
        else persist(null)
        link=undefined
      }
      notes=valid
      workspace=copy
      schedule()
    }
    function pristine(){
      return !link&&!!workspace&&JSON.stringify(workspace)===JSON.stringify(pruned(seed(workspace.created,workspace.personal),clock()))
    }
    function prune(){
      registry.ready()
      const now=clock()
      const valid=notes.filter(n=>now>=n.saved&&now<n.expires)
      const live=liveLearning(owner,now)
      const changed=owner.learning?.rules.length!==live?.rules.length
      // The session keeps this same portfolio reference. Remove expired
      // authority there too so a later clock rollback cannot revive it.
      if(changed){
        if(live)owner.learning=live
        else delete owner.learning
      }
      const next=liveGuidance(owner.guidance,now)
      const removed=Object.keys(next?.trials??{}).length!==Object.keys(owner.guidance?.trials??{}).length
      if(removed){
        if(next)owner.guidance=next
        else delete owner.guidance
      }
      const expired=!!owner.comparison&&!liveComparison(owner,now)
      if(expired)delete owner.comparison
      const ended=!!owner.evolution&&!liveEvolution(owner,now)
      if(ended)delete owner.evolution
      const lapsed=!!owner.preparation&&!livePreparation(owner,now)
      if(lapsed)delete owner.preparation
      const due=workspace&&expiration(workspace)
      const refresh=!!workspace&&(now<workspace.created||workspace.notes.some(n=>n.at!==undefined&&n.at>now)||workspace.goals.some(g=>g.answer&&g.answer.at>now||g.study&&g.study.last>now||g.answers.some(a=>a.reviewUntil&&now<(a.outcome?.at??a.at)))||!!due&&now>=due||!!workspace.learning&&now<workspace.learning.since||!!workspace.procedure&&now<workspace.procedure.since)
      if(workspace&&refresh&&!link)workspace=pruned(workspace,now)
      const finished=!!study&&!liveStudy(study,now)
      if(finished)study=undefined
      const learning=tools?.learning
      if(tools)pruneLibrary(tools,now)
      if(refresh&&link&&workspace)saveObjectives(pruned(workspace,now),'expiry',valid)
      else if(refresh||finished||(learning&&!tools?.learning)||lapsed||ended||expired||removed||changed||valid.length!==notes.length)commit(owner,valid)
      else schedule()
    }
    function save(p:Portfolio,kind?:Edit['kind'],index?:number){
      if(kind==='erase'){
        write(p,[],blank(),null)
        study=undefined
        tools=blank()
        owner=p
        notes=[]
        schedule()
        return
      }
      const clear=kind==='reserve'||kind==='forget'
      const changed=kind==='offer'||kind==='quote'||kind==='revise'||kind?.endsWith('Evidence')
      const now=clock()
      commit(p,clear?[]:notes.filter(n=>n.saved<=now&&n.expires>now&&(!changed||n.index!==index)))
    }
    function keep({index,slot,saved,expires}:Outcome){
      const now=clock()
      requireThat([index,slot,saved,expires].every(Number.isSafeInteger)&&owner.projects[index]?.offers[slot]&&
        saved<=now&&now<expires&&expires<=Math.min(saved+day,owner.projects[index].deadline))
      commit(owner,[...notes.filter(n=>n.index!==index&&n.saved<=now&&now<n.expires),{index,slot,saved,expires}])
    }
    function forget(index:number,saved:number){
      requireThat(notes.some(n=>n.index===index&&n.saved===saved))
      commit(owner,notes.filter(n=>n.index!==index))
    }
    function checkDestination(){
      requireThat(workspace&&clock()>=workspace.created,'Check the device clock before restoring.')
      prune()
      requireThat(pristine(),'Restore only into a new workspace. Existing work cannot be replaced.')
    }
    // A changed ticket or a newly expired record needs a fresh review.
    const approval=(state:Workspace,head:string)=>head+'/'+(expiration(state)??'')
    prune()
    // Device-specific choices stay out of portable project backups.
    const choices=deviceRecord(db,key,name,'inference_choices','inference-choices')
    const copies=portableRecovery(clock)
    const stamps=daily?deviceRecord(db,key,name,'portable_state','portable-state'):undefined
    const execution=personalNode?deviceRecord(db,key,name,'execution_queue','project-execution'):undefined
    function emptyDestination(){
      const ledger=execution?.read()
      requireThat(daily&&workspace?.personal&&(!ledger||Object.entries(ledger).every(([k,v])=>
        k==='stamp'||(Array.isArray(v)&&v.length===0))),'Restore into an empty public workspace only.')
    }
    return {initial,save,keep,forget,readChoices:choices.read,saveChoices:choices.save,
      briefStore(){
        requireThat(personalNode)
        return deviceRecord(db,key,name,'public_brief','public-brief')
      },
      executionStore(){
        requireThat(execution)
        return execution
      },
      workspace(){
        prune()
        if(link?.writer)registry.resume(link)
        return workspace&&pruned(workspace,clock())
      },
      saveWorkspace(next:Workspace){
        saveObjectives(pruned(next,clock()))
      },
      recoveryState(){
        prune()
        const portable=stamps&&workspace?.personal?{...copies.status(workspace,execution?.read()??{},stamps.read()),
          methods:workspace.methods}:undefined
        return {...(portable&&{portable}),hardware:link?!!link.writer:registry.hardware,issued:link?.ticket.issued,edited:link?.ticket.edited,follow:link?!!link.follow:undefined,canRestore:pristine()}
      },
      portableBackup(){
        prune()
        requireThat(stamps&&workspace?.personal&&!link&&!pristine(),'Save work in the public workspace before creating a backup.')
        return copies.create(workspace,execution?.read()??{},stamps.save)
      },
      backup(excluded:string[]=[],follow=false){
        requireThat(!daily)
        prune()
        requireThat(workspace&&!link&&!pristine(),'Save work first or revoke the outstanding backup.')
        requireThat(typeof follow==='boolean'&&(!follow||workspace.goals.some(g=>!g.closed)))
        const result=registry.issue(forBackup(workspace,excluded),clock(),follow,next=>write(owner,notes,tools,study,workspace,next))
        link=result.link
        return {archive:result.archive,code:result.code}
      },
      revokeBackup(){
        requireThat(workspace&&link)
        saveObjectives(workspace,'revoke')
      },
      reviewBackup(archive:string,code:string){
        if(daily&&!pristine())return copies.review(archive,code,true)
        checkDestination()
        if(daily){
          emptyDestination()
          return copies.review(archive,code)
        }
        return registry.readBackup(archive,code,clock(),(s,t)=>{
          requireThat(s.personal===workspace?.personal,'Open the matching workspace to restore this backup.')
          return {review:approval(s,t.head),issued:t.issued,edited:t.edited,updated:t.updated,progress:!!t.progress,
          projects:s.goals.length,notes:s.notes.length}
        })
      },
      restore(archive:string,code:string,review?:string){
        checkDestination()
        if(daily){
          emptyDestination()
          requireThat(execution&&stamps)
          const next=copies.restore(archive,code,review)
          db.exec('BEGIN IMMEDIATE')
          try{
            write(owner,notes,tools,study,next.workspace,null)
            execution.save({jobs:[],stamp:clock(),shelves:next.shelves,...(next.assets&&{assets:next.assets}),...(next.books.length&&{books:next.books}),...localAccounts(next.limits)})
            stamps.save({})
            db.exec('COMMIT')
          }catch(error){db.exec('ROLLBACK');throw error}
          workspace=next.workspace
          schedule()
          return 'portable' as const
        }
        workspace=registry.readBackup(archive,code,clock(),(s,t)=>{
          requireThat(s.personal===workspace?.personal)
          requireThat(review===undefined||review===approval(s,t.head))
          return s
        },s=>write(owner,notes,tools,study,s,null))
        schedule()
      },
      personal(){prune();return structuredClone(study)},
      savePersonal(next:PersonalStudy|undefined){
        if(next)requireThat(liveStudy(next,clock()))
        write(owner,notes,tools,next??null)
        study=structuredClone(next)
        schedule()
      },
      tools(){prune();return structuredClone(tools??blank())},
      saveTools(next:Library){
        write(owner,notes,next)
        tools=structuredClone(next)
        schedule()
      },
      outcomes(){prune();return structuredClone(notes)},
      close(){clearTimeout(timer);key.fill(0);db.close()}}
  } catch(e) { db.close();throw e }
}

// As with enrollment, select the private runtime only during synchronous
// startup. No request or await can observe a different runtime. The store
// retains its own open database and key after the original path is restored.
export function openProjectBook(root:string){
  const original=process.env.PLANETARY_RUNTIME
  try{
    process.env.PLANETARY_RUNTIME=root
    return firstStore('first-owner')
  }finally{
    if(original===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=original
  }
}
