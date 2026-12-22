import {DatabaseSync} from 'node:sqlite'
import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {firstStore} from '../src/first-store.ts'
import {change,display,fresh} from '../src/objective/workspace.ts'
import type {ObjectiveAction} from '../src/objective/contract.ts'
import {hour} from '../src/policy.ts'

type Book=ReturnType<typeof firstStore>
function fixture(t:import('node:test').TestContext){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-recovery-')))
  const before=process.env.PLANETARY_RUNTIME,dir=process.env.PLANETARY_RECOVERY_DIR
  const files=join(root,'separate')
  process.env.PLANETARY_RECOVERY_DIR=files
  let now=Date.now()
  const books=new Set<Book>()
  t.after(()=>{
    for(const b of books)b.close()
    if(before===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=before
    if(dir===undefined)delete process.env.PLANETARY_RECOVERY_DIR
    else process.env.PLANETARY_RECOVERY_DIR=dir
    rmSync(root,{recursive:true,force:true})
  })
  function open(id:string){
    process.env.PLANETARY_RUNTIME=join(root,id)
    const b=firstStore('first-owner',()=>now)
    books.add(b)
    if(!b.workspace())b.saveWorkspace(fresh(now))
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
