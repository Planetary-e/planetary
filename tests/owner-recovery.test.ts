import {DatabaseSync} from 'node:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import {chmodSync,cpSync,mkdtempSync,readdirSync,realpathSync,rmSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {firstStore} from '../src/first-store.ts'
import {change,display,fresh} from '../src/objective/workspace.ts'
import type {ObjectiveAction} from '../src/objective/contract.ts'
import {hour} from '../src/policy.ts'

// Node may create the copy with default directory permissions. Make sure
// replay tests exercise freshness checks, not just rejection of public paths.
function snapshot(src:string,dest:string){
  cpSync(src,dest,{recursive:true})
  chmodSync(dest,0o700)
}

type Book=ReturnType<typeof firstStore>
function fixture(t:import('node:test').TestContext){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-recovery-')))
  const before=process.env.PLANETARY_RUNTIME,dir=process.env.PLANETARY_RECOVERY_DIR
  const station=process.env.PLANETARY_RECOVERY_STATION
  delete process.env.PLANETARY_RECOVERY_STATION
  const priorWitness=process.env.PLANETARY_RECOVERY_WITNESS_DIR
  const files=join(root,'separate')
  process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,'witness')
  process.env.PLANETARY_RECOVERY_DIR=files
  let now=Date.now()
  const books=new Set<Book>()
  t.after(()=>{
    for(const b of books)b.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    if(station!==undefined)process.env.PLANETARY_RECOVERY_STATION=station
    if(priorWitness===undefined)delete process.env.PLANETARY_RECOVERY_WITNESS_DIR
    else process.env.PLANETARY_RECOVERY_WITNESS_DIR=priorWitness
    if(dir===undefined)delete process.env.PLANETARY_RECOVERY_DIR
    else process.env.PLANETARY_RECOVERY_DIR=dir
    rmSync(root,{recursive:true,force:true})
  })
  function open(id:string,personal=false){
    process.env.PLANETARY_RUNTIME=join(root,id)
    const b=firstStore('first-owner',()=>now,personal)
    books.add(b)
    if(!b.workspace())b.saveWorkspace(fresh(now,personal))
    return b
  }
  async function edit(b:Book,cmd:ObjectiveAction){
    const next=await change(b.workspace()!,cmd,now,new AbortController().signal,{
      exchange:async()=> 'committed',reason:async()=>assert.fail('Inference disabled')
    })
    b.saveWorkspace(next)
  }
  const close=(b:Book)=>{books.delete(b);b.close()}
  const source=open('source')
  const view=(b:Book)=>display(b.workspace()!,now)
  return {source,files,root,open,close,edit,view,advance:(n:number)=>{now+=n}}
}
const start={kind:'new',goal:'Organize an accessible community workshop.',criterion:'Check workshop capacity'} as const
const note={kind:'record',text:'Six seats.',source:'Hall plan',topic:'seating',category:'fact',days:7,attached:true,approved:true,replace:''} as const

test('Recovery · the file and code need the current record, an empty destination and a closed source',async t=>{
  const {source,files,open,close,edit,advance}=fixture(t)
  const target=open('target')
  advance(2000)
  await edit(source,start)
  const {archive,code}=source.backup()
  assert(!archive.includes(start.goal)&&!archive.includes(code))
  assert.throws(()=>source.backup())
  assert.throws(()=>target.restore(archive,code))
  close(source)
  const busy=open('busy')
  await edit(busy,{kind:'addNote',text:'Do not overwrite this note.'})
  assert.throws(()=>busy.restore(archive,code))
  assert.equal(busy.workspace()!.notes[0].text,'Do not overwrite this note.')
  const prior=target.workspace()
  renameSync(files,files+'-missing')
  assert.throws(()=>target.restore(archive,code))
  renameSync(files+'-missing',files)
  assert.throws(()=>target.restore(archive,'X'.repeat(32)))
  assert.throws(()=>target.restore(archive.slice(0,-2)+'!!',code))
  assert.throws(()=>target.restore('planetary-owner-1.../bad',code))
  advance(-1000)
  assert.throws(()=>target.restore(archive,code))
  advance(1000)
  assert.deepEqual(target.workspace(),prior)
  target.restore(archive,code)
  assert.equal(target.workspace()!.goals[0].goal,start.goal)
  close(target)
  assert.throws(()=>open('source'))
  assert.throws(()=>open('another').restore(archive,code))
  assert.equal(open('target').workspace()!.goals[0].goal,start.goal)
})

test('Recovery · revocation, correction, withdrawal, forgetting and erase each retire a real backup',async t=>{
  const {source,root,open,close,edit,view}=fixture(t)
  await edit(source,start)
  await edit(source,note)
  const id='street'
  const person=view(source).current!.contacts.find(c=>c.id===id)!
  await edit(source,{kind:'invite',id,message:person.message,approved:true})
  await edit(source,{kind:'remember',id,approved:true})
  const target=open('target')
  const file=join(root,'source','node-a','peer-first-owner','first-owner.sqlite')
  const revoked=source.backup()
  close(source)
  const previous=readFileSync(file)
  let live=open('source')
  live.revokeBackup()
  close(live)
  assert.throws(()=>target.restore(revoked.archive,revoked.code))
  // Even the original protected vault from before the revocation must fail.
  const current=readFileSync(file)
  writeFileSync(file,previous)
  assert.throws(()=>open('source'))
  writeFileSync(file,current)
  live=open('source')
  const stale=async(cmd:ObjectiveAction)=>{
    const backup=live.backup()
    await edit(live,cmd)
    close(live)
    assert.throws(()=>target.restore(backup.archive,backup.code))
    live=open('source')
    assert(!live.recoveryState().issued)
    assert(target.recoveryState().canRestore)
  }
  await stale({...note,text:'Eight seats.',replace:live.workspace()!.notes[0].id})
  await stale({kind:'withdraw',id})
  assert.equal(view(live).current!.replies[0].status,'withdrawn')
  assert(!live.workspace()!.known.length)
  await stale({kind:'forgetNote',id:live.workspace()!.notes[0].id})
  await stale({kind:'erase'})
})

test('Recovery · private scope, correction and opt-in learning survive without renewing deadlines',async t=>{
  const {source,open,close,view,advance,edit}=fixture(t)
  await edit(source,{kind:'startProcedure',approved:true})
  for(const [goal,criterion] of [['Audit the travel receipts','the expense summary'],
    ['Review my thesis notes','the citation list'],['Draft the museum exhibit','the exhibit dates']]){
    await edit(source,{kind:'new',goal,criterion})
    await edit(source,{kind:'addTask',text:'Verify '+criterion+' with a second source.'})
    for(const at of view(source).current!.tasks.keys())await edit(source,{kind:'task',at,done:true})
    await edit(source,{kind:'finish',success:true,outcome:'Reviewed the available evidence.'})
  }
  await edit(source,{kind:'procedure',action:{kind:'approve',version:1,approved:true}})
  await edit(source,{kind:'procedure',action:{kind:'pause',version:1}})
  await edit(source,start)
  await edit(source,note)
  await edit(source,{...note,text:'Eight seats.',replace:source.workspace()!.notes[0].id})
  const corrected=source.workspace()!.notes[0]
  await edit(source,{...note,topic:'inspection',days:1,text:'Valid today only.'})
  for(const id of ['street','access']){
    const person=view(source).current!.contacts.find(c=>c.id===id)!
    await edit(source,{kind:'invite',id,message:person.message,approved:true})
    await edit(source,{kind:'remember',id,approved:true})
  }
  await edit(source,{kind:'withdraw',id:'access'})
  const saved=source.workspace()!
  const {archive,code}=source.backup()
  close(source)
  advance(24*hour)
  const target=open('target')
  target.restore(archive,code)
  const state=target.workspace()!
  assert.equal(state.selected,saved.selected)
  assert.deepEqual(state.resources,{draft:'rules',memory:'rules',dependency:'rules'})
  assert.deepEqual(state.notes[0],corrected)
  assert(!state.notes.some(n=>n.text==='Valid today only.'||n.text===note.text))
  assert.deepEqual(state.known,saved.known)
  assert.equal(view(target).relationships[0].name,'Noa')
  assert(state.goals.at(-1)!.answers.some(a=>a.id==='access'&&a.status==='withdrawn'&&!a.expired))
  assert(state.goals.at(-1)!.answers.some(a=>a.id==='street'&&a.expired))
  assert.deepEqual(state.procedure,saved.procedure)
  assert(view(target).procedure?.candidate?.paused)
  await edit(target,{kind:'procedure',action:{kind:'resume',version:1,approved:true}})
  assert(view(target).procedure?.candidate?.active)
  advance(6*24*hour)
  assert(!view(target).procedure&&!view(target).relationships.length)
  assert(!target.workspace()!.notes.some(n=>n.id===corrected.id))
})

test('Recovery · a failed destination write rolls back ticket consumption',async t=>{
  const {root,source,open,close,edit}=fixture(t)
  await edit(source,start)
  const {archive,code}=source.backup()
  close(source)
  close(open('target'))
  const file=join(root,'target','node-a','peer-first-owner','first-owner.sqlite')
  function configure(sql:string){
    const db=new DatabaseSync(file)
    try{db.exec(sql)}finally{db.close()}
  }
  configure("CREATE TRIGGER stop BEFORE INSERT ON projects BEGIN SELECT RAISE(ABORT,'test failure'); END")
  const failed=open('target')
  assert.throws(()=>failed.restore(archive,code))
  assert(failed.recoveryState().canRestore)
  close(failed)
  configure('DROP TRIGGER stop')
  const target=open('target')
  target.restore(archive,code)
  assert.equal(target.workspace()!.goals[0].goal,start.goal)
})

test('Recovery · leaving a note behind also removes its saved heading without editing the source',async t=>{
  const {source,edit,close,open}=fixture(t)
  await edit(source,start)
  await edit(source,{...note,heading:'Private measurements'})
  const id=source.workspace()!.notes[0].id
  assert.throws(()=>source.backup(['nonexistent']))
  assert.throws(()=>source.backup([id,id]))
  const {archive,code}=source.backup([id])
  assert.equal(source.workspace()!.headings?.[id],'Private measurements')
  close(source)
  const target=open('target')
  target.restore(archive,code)
  assert(!target.workspace()!.headings)
  assert(!target.workspace()!.notes.some(n=>n.id===id))
})

test('Recovery · rolling the folder and vault back together cannot undo revocation',async t=>{
  const {root,source,open,close,files,edit}=fixture(t)
  await edit(source,start)
  const {archive,code}=source.backup()
  close(source)
  const folder=join(root,'old-folder'),vault=join(root,'old-vault')
  snapshot(files,folder)
  snapshot(join(root,'source'),vault)
  const live=open('source')
  live.revokeBackup()
  close(live)
  renameSync(files,files+'-retired')
  renameSync(folder,files)
  const clean=open('clean')
  assert.throws(()=>clean.restore(archive,code))
  assert(clean.recoveryState().canRestore)
  assert.throws(()=>open('old-vault'),/records disagree/)
  renameSync(files,files+'-stale')
  assert.throws(()=>open('old-vault'),/records disagree/)
  assert(!open('source').recoveryState().issued)
})

test('Recovery · rollback of either individual record after a move cannot spend the file twice',async t=>{
  const {root,source,open,close,files,edit}=fixture(t)
  await edit(source,start)
  const {archive,code}=source.backup()
  close(source)
  const witness=join(root,'witness')
  for(const path of [witness,files])snapshot(path,path+'-copy')
  const first=open('first')
  first.restore(archive,code)
  close(first)
  for(const path of [witness,files]){
    renameSync(path,path+'-retired')
    renameSync(path+'-copy',path)
    const second=open('second')
    assert.throws(()=>second.restore(archive,code))
    assert(second.recoveryState().canRestore)
    close(second)
    renameSync(path,path+'-old')
    renameSync(path+'-retired',path)
  }
})

test('Recovery · only the current source can rebuild a missing folder, never a missing witness',async t=>{
  const {root,source,files,open,close,edit}=fixture(t)
  await edit(source,start)
  const {archive,code}=source.backup()
  close(source)
  const witness=join(root,'witness')
  renameSync(witness,witness+'-away')
  assert.throws(()=>open('source'))
  const target=open('target')
  assert.throws(()=>target.restore(archive,code))
  renameSync(witness+'-away',witness)
  renameSync(files,files+'-away')
  assert.throws(()=>target.restore(archive,code))
  const live=open('source')
  assert(live.recoveryState().issued)
  close(live)
  target.restore(archive,code)
  assert.equal(target.workspace()!.goals[0].goal,start.goal)
})

for(const follow of [false,true])test('Recovery · ordinary saves keep the file usable, follow tasks = '+follow,async t=>{
  const {root,source,files,open,close,edit,advance,view}=fixture(t)
  await edit(source,start)
  await edit(source,note)
  const id=source.workspace()!.selected
  const {archive,code}=source.backup([source.workspace()!.notes[0].id],follow)
  const issued=source.recoveryState().issued
  const task='Check the library tables.'
  advance(5000)
  await edit(source,{kind:'addTask',text:task})
  await edit(source,{kind:'task',at:view(source).current!.tasks.findIndex(x=>x.text===task),done:true})
  await edit(source,{kind:'addNote',text:'Later private record.'})
  await edit(source,{kind:'new',goal:'New personal objective',criterion:'A separate list'})
  await edit(source,{kind:'addTask',text:'New project only.'})
  await edit(source,{kind:'open',id:id!})
  await edit(source,{kind:'resources',selection:{draft:'rules',dependency:'rules',memory:'rules'}})
  assert(issued&&source.recoveryState().edited)
  assert.equal(source.recoveryState().issued,issued)
  close(source)
  const live=open('source')
  assert.equal(live.recoveryState().follow,follow)
  close(live)
  for(const dir of [files,join(root,'witness')]){
    for(const f of readdirSync(dir)){
      const buffer=readFileSync(join(dir,f))
      for(const value of [task,code,note.text,'Later private record.'])assert(!buffer.includes(value))
    }
  }
  const target=open('target')
  target.restore(archive,code)
  assert.equal(view(target).current!.id,id)
  assert.equal(target.workspace()!.goals.length,1)
  assert.equal(view(target).current!.tasks.some(x=>x.text===task&&x.done),follow)
  assert(!target.workspace()!.notes.some(n=>n.text===note.text||n.text==='Later private record.'))
  assert.equal(view(target).spent.calls,0)
})

test('Recovery · stale progress cannot be substituted or rebuilt by an older source',async t=>{
  const {root,source,files,open,close,edit}=fixture(t)
  await edit(source,start)
  const {archive,code}=source.backup([],true)
  close(source)
  snapshot(files,files+'-old')
  snapshot(join(root,'source'),join(root,'older'))
  const live=open('source')
  await edit(live,{kind:'addTask',text:'Bring the floor plan.'})
  close(live)
  renameSync(files,files+'-latest')
  renameSync(files+'-old',files)
  const target=open('target')
  assert.throws(()=>target.restore(archive,code))
  assert.throws(()=>open('older'),/records disagree/)
  close(open('source'))
  target.restore(archive,code)
  assert(target.workspace()!.goals[0].extra.includes('Bring the floor plan.'))
})

test('Recovery · normal expiry keeps the backup with the original retention limits',async t=>{
  const {source,open,close,edit,advance}=fixture(t)
  await edit(source,start)
  await edit(source,{...note,days:1})
  const {archive,code}=source.backup([],true)
  const target=open('target')
  advance(24*hour)
  assert(source.recoveryState().issued)
  close(source)
  advance(-1000)
  assert.throws(()=>target.restore(archive,code))
  advance(1000)
  target.restore(archive,code)
  assert(!target.workspace()!.notes.some(n=>n.text===note.text))
})

test('Recovery · the vault and witness cannot downgrade a newer folder even with tied clocks',async t=>{
  const {root,source,open,close,edit}=fixture(t)
  await edit(source,start)
  const {archive,code}=source.backup([],true)
  close(source)
  const witness=join(root,'witness')
  snapshot(witness,witness+'-old')
  snapshot(join(root,'source'),join(root,'older'))
  const live=open('source')
  await edit(live,{kind:'addTask',text:'Book the room.'})
  close(live)
  renameSync(witness,witness+'-current')
  renameSync(witness+'-old',witness)
  assert.throws(()=>open('older'),/records disagree/)
  const target=open('target')
  assert.throws(()=>target.restore(archive,code))
  renameSync(witness,witness+'-stale')
  renameSync(witness+'-current',witness)
  target.restore(archive,code)
  assert(target.workspace()!.goals[0].extra.includes('Book the room.'))
})

test('Recovery · do not put the independent record in the recovery folder or node',async t=>{
  const {files,root,edit,open,close}=fixture(t)
  for(const [id,path] of [['one',files],['two',join(files,'witness')],['three',join(root,'three','private')]]){
    process.env.PLANETARY_RECOVERY_WITNESS_DIR=path
    const book=open(id)
    await edit(book,start)
    assert.throws(()=>book.backup(),/separate private witness/)
    assert.equal(book.recoveryState().issued,undefined)
    close(book)
  }
})

test('Recovery · an ordinary edit cannot mask forgetting or revive the old folder',async t=>{
  const {source,files,open,close,edit}=fixture(t)
  await edit(source,start)
  await edit(source,note)
  const {archive,code}=source.backup([],true)
  close(source)
  snapshot(files,files+'-old')
  const live=open('source')
  const state=live.workspace()!
  state.notes=[]
  state.goals[0].extra.push('Visit the hall.')
  live.saveWorkspace(state)
  assert.equal(live.recoveryState().issued,undefined)
  close(live)
  renameSync(files,files+'-new')
  renameSync(files+'-old',files)
  assert.throws(()=>open('target').restore(archive,code))
})

test('Recovery · a review cannot approve a later edit or an expired record',async t=>{
  const {source,edit,open,close,advance}=fixture(t)
  await edit(source,start)
  await edit(source,{...note,days:1})
  const {archive,code}=source.backup([],true)
  close(source)
  const target=open('target')
  const preview=target.reviewBackup(archive,code)
  assert.equal(preview.edited,false)
  const live=open('source')
  await edit(live,{kind:'addTask',text:'Send draft.'})
  close(live)
  assert.throws(()=>target.restore(archive,code,preview.review))
  const changed=target.reviewBackup(archive,code)
  assert(changed.edited&&changed.progress)
  assert.equal(changed.projects,1)
  advance(24*hour)
  assert.throws(()=>target.restore(archive,code,changed.review))
  const now=target.reviewBackup(archive,code)
  assert.equal(now.notes,changed.notes-1)
  target.restore(archive,code,now.review)
  assert(target.workspace()!.goals[0].extra.includes('Send draft.'))
})

test('Recovery · a failed ordinary save leaves all three records at the last committed edit',async t=>{
  const {source,edit,open,close,root}=fixture(t)
  await edit(source,start)
  const {archive,code}=source.backup([],true)
  await edit(source,{kind:'addTask',text:'First committed task.'})
  close(source)
  const file=join(root,'source','node-a','peer-first-owner','first-owner.sqlite')
  const db=new DatabaseSync(file)
  try{db.exec("CREATE TRIGGER stop BEFORE INSERT ON projects BEGIN SELECT RAISE(ABORT,'test failure'); END")}
  finally{db.close()}
  const live=open('source')
  await assert.rejects(edit(live,{kind:'addTask',text:'Failed change.'}),/test failure/)
  close(live)
  close(open('source'))
  const target=open('target')
  target.restore(archive,code)
  assert.deepEqual(target.workspace()!.goals[0].extra,['First committed task.'])
})

test('Recovery · saved drafts and workspaces stay separate from rehearsals',async t=>{
  const {source:rehearsal,open,close,edit,view}=fixture(t)
  const personal=open('personal',true)
  assert.equal(personal.initial.projects.length,0)
  assert.equal(view(personal).notes.length,0)
  await edit(personal,start)
  const project=view(personal).current!.id
  const draft='Set aside a quiet room.'
  await edit(personal,{kind:'keepLocalDraft',approved:true,project,text:draft})
  const {archive,code}=personal.backup()
  assert(!archive.includes(draft))
  close(personal)
  assert.throws(()=>rehearsal.reviewBackup(archive,code))
  assert.throws(()=>rehearsal.restore(archive,code))
  const destination=open('destination',true)
  const {review}=destination.reviewBackup(archive,code)
  destination.restore(archive,code,review)
  assert.equal(view(destination).current?.localDraft?.text,draft)
  assert.equal(view(destination).current?.contacts.length,0)
  const next=destination.backup()
  await edit(destination,{kind:'forgetLocalDraft',project})
  close(destination)
  const empty=open('empty',true)
  assert.throws(()=>empty.restore(next.archive,next.code))
})

test('Mac recovery restores personal work without inheriting cloud context or reviving deleted conversations',async t=>{
  const {open,close,edit,view}=fixture(t)
  const personal=open('conversation',true)
  await edit(personal,start)
  const project=view(personal).current!.id
  await edit(personal,{kind:'saveDocument',project,name:'minutes.md',text:'Fictional meeting notes'})
  const state=personal.workspace()!
  const at=state.created
  state.goals[0].thread=[{at,message:'What next?',answer:'Schedule another visit.',source:'chatgpt',route:'previous-registration'}]
  personal.saveWorkspace(state)
  await edit(personal,{kind:'pinPlan',project,at})
  const {archive,code}=personal.backup()
  assert(!archive.includes('Schedule another visit.'))
  assert(!JSON.stringify(view(personal)).includes('Fictional meeting notes'))
  close(personal)
  const target=open('personal-move',true)
  target.restore(archive,code,target.reviewBackup(archive,code).review)
  const row=target.workspace()!.goals[0]
  assert.equal(row.thread?.[0].answer,'Schedule another visit.')
  assert.equal(row.thread?.[0].route,undefined)
  assert.equal(row.planTurn,at)
  assert.equal(row.documents?.[0].text,'Fictional meeting notes')
  const stale=target.backup()
  await edit(target,{kind:'clearThread',project})
  assert(!target.workspace()!.goals[0].thread&&!target.workspace()!.goals[0].planTurn)
  assert(!target.recoveryState().issued)
  await edit(target,{kind:'forgetDocument',project,id:row.documents![0].id})
  assert(!target.workspace()!.goals[0].documents)
  close(target)
  assert.throws(()=>open('empty-personal',true).restore(stale.archive,stale.code))
})
