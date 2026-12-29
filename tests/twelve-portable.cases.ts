import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,realpathSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {databasePath} from '../src/storage.ts'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {openSnapshot,publicSnapshot} from '../src/owner-recovery.ts'
import {execution} from '../src/eight/execution.ts'
import {modify,propose,slots} from '../src/eight/software.ts'
import {fingerprint} from '../src/eight/sheets.ts'
import {preview} from '../src/tools/software.ts'
import {randomUUID} from 'node:crypto'
import {beginProcedure,observeProcedure} from '../src/objective/procedure.ts'
import type {Action} from '../src/eight/follow.ts'
import {hour} from '../src/policy.ts'

function trial(t:import('node:test').TestContext){
  const root=realpathSync(mkdtempSync(join(tmpdir(),'planetary-disaster-')))
  const before={...process.env}
  delete process.env.PLANETARY_RECOVERY_STATION
  let now=Date.now()
  const books=new Set<ReturnType<typeof firstStore>>()
  t.after(()=>{
    for(const book of books)book.close()
    process.env=before
    rmSync(root,{recursive:true,force:true})
  })
  const clock=()=>now
  function open(device:string){
    process.env.PLANETARY_RUNTIME=join(root,device)
    process.env.PLANETARY_RECOVERY_WITNESS_DIR=join(root,device,'witnesses')
    process.env.PLANETARY_RECOVERY_DIR=join(root,device,'recovery')
    const book=firstStore('first-owner',clock,true,true)
    books.add(book)
    if(!book.workspace())book.saveWorkspace(fresh(now,true))
    return book
  }
  function close(book:ReturnType<typeof open>){books.delete(book);book.close()}
  async function snapshot(){
    const book=open('lost')
    const signal=new AbortController().signal
    const state=await change(book.workspace()!,{kind:'new',goal:'Review changes in the public repository',criterion:''},now,signal)
    const row=state.goals[0]
    state.notes.push({id:'purpose',text:'Follow research notes',at:now,until:now+24*hour,project:row.id,
      state:'confirmed',category:'preference',source:'Fictional onboarding',topic:'review'})
    row.documents=[{id:'one',name:'Readme.md',text:'Synthetic changes.'}]
    const turn={source:'chatgpt' as const,at:now,message:'Remember my tests',answer:'Here is a table.',route:'DO-NOT-MOVE'}
    row.thread=[turn]
    row.procedureGrant=now
    const program=await preview(JSON.stringify({purpose:'Group changes',views:[{show:['name'],title:'Changes'}]}),
      'Log',{name:'Demo'},undefined,'records-1')
    const shelf=propose(undefined,row.id,fingerprint(turn),now,program,now+72*hour)
    const id=shelf.software!.offer!.id
    const {next}=await modify(shelf,row.id,{kind:'adopt',id})
    const update=await modify(next,row.id,{kind:'run',id,input:{name:'First patch'}})
    book.saveWorkspace(state)
    book.executionStore().save({stamp:now,shelves:[update.next],jobs:[{phase:'queued',instruction:'DO-NOT-MOVE'}],
      budgets:[{project:row.id,limits:{localAI:true,calls:1},usage:{calls:1,tokens:750,ms:200,searches:0,emails:0,people:0,unknown:0,interrupted:0},
        active:0,model:0,salt:'DO-NOT-MOVE',contacts:[]}],
      quick:[{route:'DO-NOT-MOVE'}],learning:[{permission:'DO-NOT-MOVE'}],holds:[{key:'DO-NOT-MOVE'}]})
    book.briefStore().save({source:'DO-NOT-MOVE'})
    book.saveChoices({client:'DO-NOT-MOVE'})
    const {archive,code}=book.portableBackup()
    assert.equal(book.recoveryState().portable?.edited,false)
    const check=book.reviewBackup(archive,code)
    assert('verifyOnly' in check&&check.verifyOnly)
    assert.throws(()=>book.restore(archive,code,check.review))
    state.goals[0].extra.push('After backup')
    book.saveWorkspace(state)
    assert.equal(book.recoveryState().portable?.edited,true)
    close(book)
    rmSync(join(root,'lost'),{recursive:true})
    return {archive,code,id,project:row.id}
  }
  return {loseFirst:()=>rmSync(join(root,'first-machine'),{recursive:true}),clock,advance:(ms:number)=>now+=ms,open,close,snapshot}
}

test('Lost device · file and separate code restore only eligible public data into an empty installation',async t=>{
  const {open,close,clock,snapshot}=trial(t)
  const {archive,code,id,project}=await snapshot()
  assert(!archive.includes('First patch'))
  assert(!JSON.stringify(openSnapshot(archive,code)).includes('DO-NOT-MOVE'))
  const replacement=open('replacement')
  assert.throws(()=>replacement.reviewBackup(archive,code.split('').reverse().join('')))
  assert.throws(()=>replacement.reviewBackup(archive+'b',code))
  assert.throws(()=>replacement.restore(archive,code))
  assert(replacement.recoveryState().canRestore)
  const queue=execution({clock,state:()=>replacement.workspace()!,storage:replacement.executionStore(),
    roles:()=>undefined,available:()=>true})
  const review=replacement.reviewBackup(archive,code)
  assert('tools' in review&&review.tools===1&&'turns' in review&&review.turns===1&&'documents' in review&&review.documents===1)
  assert.equal(replacement.restore(archive,code,review.review),'portable')
  queue.reloadRestored()
  assert(!replacement.readChoices()&&!replacement.briefStore().read())
  assert.deepEqual(Object.keys(replacement.executionStore().read()).sort(),['budgets','jobs','shelves','stamp'])
  assert.deepEqual(queue.snapshot().jobs,[])
  assert.deepEqual(queue.snapshot().resources?.limits,{localAI:true,calls:1})
  assert.equal(queue.snapshot().resources?.usage.calls,1)
  await assert.rejects(queue.meter(project,'external',new AbortController().signal,async()=>assert.fail()),/on-device/)
  const row=replacement.workspace()!.goals[0]
  assert.equal(row.thread?.[0].message,'Remember my tests')
  assert.equal(row.thread?.[0].route,undefined)
  assert.equal(row.documents?.[0].text,'Synthetic changes.')
  assert.equal(row.procedureGrant,undefined)
  assert.deepEqual(row.extra,[])
  const status=queue.snapshot()
  assert(status.software?.active?.disabled&&status.software.active.restored)
  assert.deepEqual(queue.findPrograms(project),[])
  const run=()=>queue.change({op:'software',token:queue.snapshot().token,project,approved:true,
    software:{kind:'run',id,input:{name:'Next patch'}}})
  await assert.rejects(async()=>run())
  await queue.change({op:'software',token:queue.snapshot().token,project,approved:true,software:{kind:'toggle',id}})
  await run()
  await queue.close()
  close(replacement)
  const restarted=open('replacement')
  assert.deepEqual(restarted.executionStore().read().shelves[0].software.active.result.state.rows,[{name:'First patch'},{name:'Next patch'}])
  assert.equal(restarted.workspace()!.notes[0].source,'Fictional onboarding')
  assert.throws(()=>restarted.restore(archive,code,review.review))
})

test('Preview is short-lived, version-specific and rechecks expiry and tool integrity',async t=>{
  const {open,snapshot,advance}=trial(t)
  const {archive,code}=await snapshot()
  const occupied=open('occupied')
  occupied.executionStore().save({stamp:Date.now(),jobs:[{phase:'queued'}]})
  assert.throws(()=>occupied.reviewBackup(archive,code),/empty public workspace/)
  assert.equal(occupied.executionStore().read().jobs.length,1)
  const b=open('another')
  const data=JSON.parse(JSON.stringify(openSnapshot(archive,code)))
  assert.equal(data.version,2)
  for(const incompatible of [{...data,version:3},{...data,version:1},{...data,books:undefined},{...data,workspace:{...data.workspace,personal:false}}]){
    const f=publicSnapshot(incompatible)
    assert.throws(()=>b.reviewBackup(f.archive,f.code))
  }
  data.shelves[0].software.active.program.name='Changed'
  const bad=publicSnapshot(data)
  assert.throws(()=>b.reviewBackup(bad.archive,bad.code))
  const initial=b.reviewBackup(archive,code)
  advance(120000)
  assert.throws(()=>b.restore(archive,code,initial.review))
  const swapped=publicSnapshot(openSnapshot(archive,code))
  assert.throws(()=>b.restore(swapped.archive,swapped.code,b.reviewBackup(archive,code).review))
  advance(72*hour)
  const next=b.reviewBackup(archive,code)
  assert('tools' in next&&next.tools===0&&next.notes===0)
  b.restore(archive,code,next.review)
  assert.deepEqual(b.executionStore().read().shelves,[])
})

test('A failed ledger import rolls back workspace and permits an explicit retry',async t=>{
  const {open,close,snapshot}=trial(t)
  const {archive,code}=await snapshot()
  close(open('target'))
  const db=new DatabaseSync(databasePath('a','first-owner','first-owner.sqlite'))
  db.exec("CREATE TRIGGER stop BEFORE INSERT ON execution_queue BEGIN SELECT RAISE(ABORT,'storage full'); END;")
  db.close()
  const b=open('target')
  assert.throws(()=>b.restore(archive,code,b.reviewBackup(archive,code).review),/storage full/)
  assert(b.recoveryState().canRestore)
  close(b)
  const reopened=new DatabaseSync(databasePath('a','first-owner','first-owner.sqlite'))
  reopened.exec('DROP TRIGGER stop')
  reopened.close()
  const clean=open('target')
  assert(clean.recoveryState().canRestore)
  assert.equal(clean.restore(archive,code,clean.reviewBackup(archive,code).review),'portable')
})

test('A direct Stage A tool survives day 30 and must pass owner-requested sandbox replay before reactivation',async t=>{
  const {open,close,clock,advance}=trial(t)
  const b=open('initial')
  const state=await change(b.workspace()!,{kind:'new',goal:'Track daily build counts',criterion:''},clock(),new AbortController().signal)
  const project=state.selected!
  const turn={source:'chatgpt' as const,at:clock(),message:'Total my builds',answer:'Check the counter',
    work:{kind:'answer' as const,actions:['built' as const,'reviewed' as const]}}
  state.goals[0].thread=[turn]
  b.saveWorkspace(state)
  const queue=execution({daily:true,clock,state:()=>b.workspace()!,storage:b.executionStore(),roles:()=>undefined,available:()=>true})
  const tool=await preview('(data,state)=>({text:String((state.total||0)+data.builds),state:{total:(state.total||0)+data.builds}})','Counter',{builds:1})
  queue.proposeTool(project,turn,tool)
  const id=queue.snapshot().software!.offer!.id
  assert(queue.snapshot().software!.offer!.year)
  await queue.change({op:'software',token:queue.snapshot().token,project,approved:true,software:{kind:'keepYear',id}})
  await queue.change({op:'software',token:queue.snapshot().token,project,approved:true,software:{kind:'run',id,input:{builds:6}}})
  const {archive,code}=b.portableBackup()
  await queue.close()
  close(b)
  advance(30*24*hour)
  const c=open('replacement')
  c.restore(archive,code,c.reviewBackup(archive,code).review)
  const restored=execution({daily:true,clock,state:()=>c.workspace()!,storage:c.executionStore(),roles:()=>undefined,available:()=>true})
  const approve=async()=>restored.change({op:'software',token:restored.snapshot().token,project,approved:true,software:{kind:'toggle',id}})
  const replay=async()=>restored.change({op:'software',token:restored.snapshot().token,project,approved:true,software:{kind:'replay',id,input:{builds:4}}})
  await assert.rejects(approve)
  await replay()
  assert.equal(restored.snapshot().software!.replay?.text,'10')
  assert.equal(restored.snapshot().software!.active?.result?.state.total,6)
  advance(121000)
  await assert.rejects(approve)
  await replay()
  await approve()
  assert.equal(restored.findPrograms(project).length,1)
  await restored.change({op:'software',token:restored.snapshot().token,project,approved:true,software:{kind:'run',id,input:{builds:3}}})
  assert.equal(restored.snapshot().software!.active?.result?.state.total,9)
  advance(365*24*hour)
  assert.equal(restored.findPrograms(project).length,0)
  await restored.close()
})

test('Public v1 migrates in memory and preserves the original encrypted file',async t=>{
  const {snapshot,open}=trial(t)
  const {archive,code}=await snapshot()
  const legacy=JSON.parse(JSON.stringify(openSnapshot(archive,code)))
  delete legacy.books
  legacy.version=1
  const old=publicSnapshot(legacy)
  const destination=open('upgrade')
  const review=destination.reviewBackup(old.archive,old.code)
  assert('format' in review&&review.format===1&&'tools' in review&&review.tools===1&&'followUps' in review&&review.followUps===0)
  assert(destination.recoveryState().canRestore)
  destination.restore(old.archive,old.code,review.review)
  const current=destination.portableBackup()
  assert.deepEqual(openSnapshot(old.archive,old.code),legacy)
  const migrated=JSON.parse(JSON.stringify(openSnapshot(current.archive,current.code)))
  assert.equal(migrated.version,2)
  assert.deepEqual(migrated.books,[])
  assert.deepEqual(migrated.workspace,legacy.workspace)
  assert.deepEqual(migrated.shelves,legacy.shelves)
})

test('Owner follow-ups retain source and corrections after loss. Rules require trial and adoption again',async t=>{
  const {open,close,clock,advance}=trial(t)
  const original=open('before')
  const state=await change(original.workspace()!,{kind:'new',goal:'Prepare a fictional release review',criterion:''},clock(),new AbortController().signal)
  const project=state.selected!
  state.known=[{id:'fjord',until:clock()+hour}]
  state.procedure=beginProcedure(clock())
  for(const criterion of ['public milestones','release blockers']){
    state.procedure=observeProcedure(state.procedure,{criterion,id:randomUUID(),outside:false,
      tasks:['Check '+criterion+' against evidence'],success:true},clock())
  }
  assert(state.procedure.candidate)
  state.goals[0].documents=[{id:'release',name:'Review.md',text:'Fictional review'}]
  state.notes.push({project,id:'scope',until:clock()+hour,state:'confirmed',text:'Plan first',source:'Fictional scope'})
  original.saveWorkspace(state)
  const start=(store:typeof original)=>execution({daily:true,clock,state:()=>store.workspace()!,storage:store.executionStore(),
    roles:()=>undefined,available:()=>true})
  let queue=start(original)
  const act=async(action:Action)=>{await queue.change({op:'follow',token:queue.snapshot().token,project,approved:true,action})}
  const view=()=>queue.snapshot().follow!
  await act({kind:'learn'})
  for(const person of ['Uma','Elio']){
    await act({kind:'add',person,item:'draft',direction:'me',signal:'update'})
    await act({kind:'correct',id:view().rows.at(-1)!.id,signal:'update',label:'open'})
  }
  await act({kind:'activate',id:view().pending!.id})
  await act({kind:'add',person:'Luca',item:'outline',direction:'them',signal:'update',source:'doc-release'})
  await act({kind:'add',person:'Ewa',item:'milestones',direction:'them',signal:'request',source:'note-scope'})
  assert.equal(view().rows[2].label,'open')
  await queue.close()
  const raw=original.executionStore().read()
  const rows=raw.books[0].rows
  rows[0].sample='NEVER-SHARE'
  rows.push({...rows[2],id:'external',item:'NEVER-SHARE',link:'mail-one'})
  rows.push({...rows[2],id:'stale',item:'NEVER-SHARE',fingerprint:'stale'})
  original.executionStore().save(raw)
  const {archive,code}=original.portableBackup()
  const data=JSON.parse(JSON.stringify(openSnapshot(archive,code)))
  assert(!JSON.stringify(data).includes('NEVER-SHARE'))
  assert(!JSON.stringify(data).includes(state.procedure.key))
  assert.equal(data.books[0].rows.length,4)
  close(original)
  const modified=open('bad')
  data.books[0].recovered.rules[0].label='done'
  const bad=publicSnapshot(data)
  assert.throws(()=>modified.reviewBackup(bad.archive,bad.code))
  assert(modified.recoveryState().canRestore)
  const replacement=open('after')
  const review=replacement.reviewBackup(archive,code)
  assert('followUps' in review&&review.followUps===4&&'recoveredRules' in review&&review.recoveredRules===1&&
    'history' in review&&review.history===2)
  replacement.restore(archive,code,review.review)
  assert.deepEqual(replacement.workspace()!.known,[])
  assert.equal(replacement.workspace()!.procedure,undefined)
  const history=replacement.recoveryState().portable!.methods!
  assert(history.some(m=>m.text.includes('Alva'))&&history.some(m=>m.text.includes('[criterion]')))
  queue=start(replacement)
  assert(!view().active&&!view().enabled&&!view().learning&&!view().pending&&view().recovered)
  assert.deepEqual(view().rows.map(r=>r.label),['open','open','review','review'])
  assert.equal(view().rows[2].source,'Review.md')
  await assert.rejects(act({kind:'enable'}))
  await assert.rejects(act({kind:'activate',id:raw.books[0].active.id}))
  await act({kind:'testRecovered'})
  assert(!view().active&&view().pending&&view().learning&&!view().enabled)
  assert.equal(view().pending!.checks,8)
  await act({kind:'activate',id:view().pending!.id})
  assert.equal(view().rows[2].label,'open')
  advance(hour)
  assert.equal(view().rows.length,3)
  assert(!replacement.recoveryState().portable!.methods!.some(m=>m.text.includes('Alva')))
  advance(168*hour)
  assert(!view().rows.length&&!view().active)
  await queue.close()
  // Rewind is unnecessary. A fully expired book is omitted before any attempt to use it.
  const ignored=modified.reviewBackup(bad.archive,bad.code)
  assert('followUps' in ignored&&ignored.followUps===0&&'recoveredRules' in ignored&&ignored.recoveredRules===0)
})

test('An active owner formula returns as a review. No import, blocked formula, previous result or permission travels',async t=>{
  const {open,close,clock,advance}=trial(t)
  const before=open('source')
  const state=await change(before.workspace()!,{kind:'new',goal:'Review fictional public unit costs',criterion:''},clock(),new AbortController().signal)
  const project=state.selected!
  const turn={source:'chatgpt' as const,at:clock(),message:'Calculate totals units,price 8,5 9,7',answer:'Check the totals',
    work:{kind:'answer' as const,actions:['reviewed' as const]}}
  state.goals[0].thread=[turn]
  before.saveWorkspace(state)
  const start=(book:typeof before)=>execution({daily:true,clock,state:()=>book.workspace()!,storage:book.executionStore(),roles:()=>undefined,available:()=>true})
  let queue=start(before)
  const command=async(sheet:import('../src/eight/sheets.ts').SheetAction)=>queue.change({op:'sheet',token:queue.snapshot().token,project,approved:true,sheet})
  const view=()=>queue.snapshot().sheet!
  const program={columns:['units','price'],labels:['Cost'],formulas:['$1 $2 *']}
  queue.proposeSheet(project,turn,{program,results:[[40,63]]})
  const id=view().offer!.id
  await command({kind:'adopt',id})
  await command({kind:'run',id,csv:'units,price\n111,983\n33,11'})
  const {archive,code}=before.portableBackup()
  assert(!JSON.stringify(openSnapshot(archive,code)).includes(String(111*983)))
  const store=before.executionStore()
  const owned=store.read()
  await command({kind:'import',blank:JSON.stringify({version:1,width:2,formulas:['$1 sum']}),csv:'units,price\n4,1\n2,1'})
  await command({kind:'adopt',id:view().offer!.id})
  await queue.close()
  function excluded(){
    const file=before.portableBackup()
    assert.deepEqual((openSnapshot(file.archive,file.code) as {shelves:unknown[]}).shelves,[])
  }
  excluded()
  const {digest}=await import('../src/tools/runner.ts')
  owned.shelves[0].guard={blocked:[{hash:digest({version:1,width:2,formulas:program.formulas}),until:clock()+hour}]}
  store.save(owned)
  excluded()
  close(before)
  const after=open('replacement')
  after.restore(archive,code,after.reviewBackup(archive,code).review)
  queue=start(after)
  assert(!view().active&&view().offer?.restored)
  assert.deepEqual(view().offer?.results,[])
  const repeated=after.portableBackup()
  const second=open('second-replacement')
  const secondReview=second.reviewBackup(repeated.archive,repeated.code)
  assert('tools' in secondReview&&secondReview.tools===1)
  second.restore(repeated.archive,repeated.code,secondReview.review)
  const paused=start(second)
  assert(paused.snapshot().sheet?.offer?.restored&&!paused.snapshot().sheet?.active)
  await paused.close()
  close(second)
  await assert.rejects(command({kind:'adopt',id}))
  const csv='units,price\n2,3\n5,7'
  await assert.rejects(command({kind:'run',id,csv}))
  await assert.rejects(command({kind:'testRecovered',id,csv,expected:[[6,33]]}),/differs/)
  assert(view().offer?.restored)
  await command({kind:'testRecovered',id,csv,expected:[[6,35]]})
  assert(!view().active&&!view().offer?.restored)
  await assert.rejects(command({kind:'adopt',id}))
  await command({kind:'adopt',id:view().offer!.id})
  await command({kind:'run',id:view().active!.id,csv:'units,price\n2,5\n3,6'})
  assert.deepEqual(view().active?.results,[[10,18]])
  const turnless=after.workspace()!
  delete turnless.goals[0].thread
  after.saveWorkspace(turnless)
  assert(!view().active)
  await queue.close()
  advance(168*hour)
  const other=open('expired')
  const review=other.reviewBackup(archive,code)
  assert('tools' in review&&review.tools===0)
})

test('Mac · portable recovery keeps programs and entries but drops on-change processing and chat bindings',async t=>{
  const {open,close,clock,advance}=trial(t)
  const b=open('initial')
  const state=await change(b.workspace()!,{kind:'new',goal:'Public proposals',criterion:''},clock(),new AbortController().signal)
  const project=state.selected!
  state.goals[0].thread=[]
  b.saveWorkspace(state)
  const queue=execution({daily:true,clock,state:()=>b.workspace()!,storage:b.executionStore(),roles:()=>undefined,available:()=>true})
  const send=async(software:import('../src/eight/software.ts').SoftwareAction)=>queue.change(
    {op:'software',token:queue.snapshot().token,project,approved:true,software})
  async function install(tool:Awaited<ReturnType<typeof preview>>){
    advance(10)
    const turn={source:'chatgpt' as const,at:clock(),message:'Make '+tool.program.name,answer:'Check the example.',
      work:{kind:'answer' as const,actions:['built' as const,'reviewed' as const]}}
    state.goals[0].thread!.push(turn)
    b.saveWorkspace(state)
    queue.proposeTool(project,turn,tool)
    const id=queue.snapshot().software!.offer!.id
    await send({kind:'adopt',id})
    return id
  }
  const source=await install(await preview(JSON.stringify({purpose:'Public',views:[{title:'Summary',show:['count']}]}),
    'Daily builds',{count:3},undefined,'records-1'))
  await send({kind:'run',id:source,input:{count:7}})
  const id=await install(await preview('(input,state)=>({text:"Temporary analysis "+input.rows,state:{}})','Analysis',{rows:'[]'}))
  await send({kind:'connectView',id,source,view:0})
  await queue.tick()
  assert.match(queue.snapshot().software!.active!.service!.last!.text,/Temporary analysis/)
  const calc=await install(await preview('(input,state)=>({text:String(input.n+1),state:{}})','Next',{n:1}))
  await send({kind:'bind',id:calc,message:'Example phrase 7'})
  await send({kind:'automate',id:calc})
  assert(queue.snapshot().software!.active!.automatic)
  const {archive,code}=b.portableBackup()
  await queue.close()
  close(b)
  const c=open('replacement')
  c.restore(archive,code,c.reviewBackup(archive,code).review)
  const restored=execution({daily:true,clock,state:()=>c.workspace()!,storage:c.executionStore(),roles:()=>undefined,available:()=>true})
  await restored.tick()
  const book=restored.snapshot().software!
  assert.equal(restored.library().length,3)
  assert(restored.library().every(tool=>tool.disabled))
  assert(!book.active?.automatic&&!book.active?.routine)
  assert(!book.others?.[0].active?.service)
  assert.deepEqual(book.others?.[1].active?.result?.state.rows,[{count:7}])
  await restored.close()
})

test('Interactive app · restore a pending step, test in isolation and continue without granting a service',async t=>{
  const {queueCode}=await import('./application-fixture.ts')
  const {startInput}=await import('../src/tools/application.ts')
  const {open,close,clock}=trial(t)
  const b=open('initial')
  const state=await change(b.workspace()!,{kind:'new',goal:'Queue public changes',criterion:''},clock(),new AbortController().signal)
  const project=state.selected!
  const turn={source:'chatgpt' as const,at:clock(),message:'Make an app',answer:'Check the queue.',
    work:{kind:'answer' as const,actions:['built' as const,'reviewed' as const]}}
  state.goals[0].thread=[turn]
  b.saveWorkspace(state)
  const node=(store:typeof b)=>execution({daily:true,clock,state:()=>store.workspace()!,storage:store.executionStore(),roles:()=>undefined,available:()=>true})
  let queue=node(b)
  const send=async(software:import('../src/eight/software.ts').SoftwareAction)=>queue.change(
    {op:'software',token:queue.snapshot().token,project,approved:true,software})
  queue.proposeTool(project,turn,await preview(queueCode,'Queue',startInput,undefined,'app-1'))
  const id=queue.snapshot().software!.offer!.id
  await send({kind:'adopt',id})
  await send({kind:'run',id,input:startInput})
  await send({kind:'run',id,input:{action:'prepare',values:'{"reference":"PX-12","minutes":8}'}})
  const {archive,code}=b.portableBackup()
  await queue.close()
  close(b)
  const c=open('replacement')
  c.restore(archive,code,c.reviewBackup(archive,code).review)
  queue=node(c)
  await assert.rejects(send({kind:'toggle',id}))
  await send({kind:'replay',id,input:startInput})
  assert.equal(queue.snapshot().software!.active!.result!.text,'PX-12 for 8 minutes')
  await send({kind:'toggle',id})
  await send({kind:'run',id,input:{action:'confirm',values:'{}'}})
  assert.equal(queue.snapshot().software!.active!.result!.text,'1 open, 0 due')
  await assert.rejects(send({kind:'launchApp',id,timed:true}))
  await queue.close()
})

test('EXP-174 · unfinished Astra apps resume after a full store restart and encrypted recovery',async t=>{
  const {replayApp}=await import('./astra-applications.ts')
  const {startInput}=await import('../src/tools/application.ts')
  const {open,close,clock,advance}=trial(t)
  const b=open('original')
  const state=await change(b.workspace()!,{kind:'new',goal:'Fictional workshop',criterion:''},clock(),new AbortController().signal)
  const project=state.selected!
  state.goals[0].thread=[]
  b.saveWorkspace(state)
  const node=(store:typeof b)=>execution({daily:true,clock,state:()=>store.workspace()!,storage:store.executionStore(),roles:()=>undefined,available:()=>true})
  let queue=node(b)
  const send=async(software:import('../src/eight/software.ts').SoftwareAction)=>queue.change(
    {op:'software',token:queue.snapshot().token,project,approved:true,software})
  const result=(id:string)=>slots(queue.snapshot().software).find(s=>s.active!.id===id)!.active!.result!
  const run=async(id:string,action:string,values:Record<string,string|number|boolean>={})=>{
    await send({kind:'run',id,input:{action,values:JSON.stringify(values)}})
    return result(id)
  }
  async function install(index:0|1){
    advance(10)
    const tool=await replayApp(index)
    const turn={source:'chatgpt' as const,at:clock(),message:'Make '+tool.program.name,answer:'Review this example.',
      work:{kind:'answer' as const,actions:['built' as const,'reviewed' as const]}}
    state.goals[0].thread!.push(turn)
    b.saveWorkspace(state)
    queue.proposeTool(project,turn,tool)
    const id=queue.snapshot().software!.offer!.id
    await send({kind:'adopt',id})
    await send({kind:'run',id,input:startInput})
    return id
  }
  const first=await install(0),second=await install(1)
  const draft=await run(first,'preview',{issue:'PX-413',minutes:4})
  assert.match(draft.text,/CHECK ENTRY\s+PX-413 · 4 min/)
  assert.match((await run(second,'review',{size:'Large',rush:true})).text,/Estimate — 44/)
  assert.match((await run(second,'accept')).text,/Running total — 44/)
  await assert.rejects(run(second,'accept'))
  assert.match((await run(second,'review',{size:'Small',rush:true})).text,/Estimate — 27/)
  assert.match((await run(second,'discard')).text,/Running total — 44/)
  assert.match((await run(second,'review',{size:'Small',rush:false})).text,/Estimate — 18/)
  const phrase='What is my workshop status?'
  await send({kind:'describeReport',id:first,partner:second,phrase})
  await send({kind:'enableSkill',id:first})
  const report=()=>queue.localReport(project,phrase,()=>true)
  const ids=[first,second]
  const before=ids.map(result)
  await queue.close()
  close(b)
  const reopened=open('original')
  queue=node(reopened)
  assert.deepEqual(ids.map(result),before)
  const priorReport=await report()
  const {archive,code}=reopened.portableBackup()
  assert.equal((openSnapshot(archive,code) as {version:number}).version,3)
  await queue.close()
  close(reopened)
  const c=open('replacement')
  c.restore(archive,code,c.reviewBackup(archive,code).review)
  queue=node(c)
  try{
    for(const id of ids){
      await assert.rejects(send({kind:'toggle',id}))
      await send({kind:'replay',id,input:startInput})
      await send({kind:'toggle',id})
      await assert.rejects(send({kind:'launchApp',id,timed:true}))
    }
    assert.deepEqual(ids.map(result),before)
    assert.equal(queue.describe(project,first)?.skill?.enabled,false)
    await assert.rejects(report())
    await send({kind:'enableSkill',id:first})
    assert.equal((await report()).text,priorReport.text)
    assert.deepEqual(ids.map(result),before)
    assert.match((await run(first,'confirm')).text,/UPCOMING \(1\)\s+• PX-413 · 4 min/)
    assert.match((await run(second,'accept')).text,/Running total — 62/)
    await assert.rejects(run(second,'review',{size:'Other',rush:true}))
    assert.equal(result(second).state.total,62)
    assert.match((await run(first,'preview',{issue:'px-413',minutes:2})).text,/already in the queue/)
    assert.equal(result(first).state.pending,null)
  }finally{await queue.close()}
})

test('Personal skill · remove source, lose the whole computer, revalidate and undo against the latest records',async t=>{
  const {open,close,advance,clock,loseFirst}=trial(t)
  const {emergentApp}=await import('./emergent-app.ts')
  const {startInput}=await import('../src/tools/application.ts')
  const book=open('first-machine')
  const state=await change(book.workspace()!,{kind:'new',goal:'Fictional studio hours',criterion:''},clock(),new AbortController().signal)
  const project=state.selected!
  const thread=[0,1,2].map(n=>({source:'chatgpt' as const,at:clock(),message:'Only in original '+n,answer:'Receipt '+n,route:'no-transfer'}))
  const last=Object.assign(thread[2],{work:{kind:'answer' as const,actions:['reviewed','built','reviewed'] as ('reviewed'|'built')[]}})
  state.goals[0].thread=thread
  book.saveWorkspace(state)
  const start=(store:typeof book)=>execution({daily:true,clock,state:()=>store.workspace()!,storage:store.executionStore(),
    roles:()=>undefined,available:()=>true})
  let q=start(book)
  t.after(()=>q.close())
  const send=async(software:import('../src/eight/software.ts').SoftwareAction)=>q.change({
    project,token:q.snapshot().token,op:'software',software,approved:true})
  const app=()=>q.snapshot().software!.personal![0]
  q.proposeTool(project,last,{...emergentApp(0),learnedFrom:thread.slice(0,2).map(fingerprint)})
  const original=q.snapshot().software!.offer!.id
  await send({kind:'adopt',id:original})
  await send({kind:'run',id:original,input:startInput})
  const entry=(id:string,shifts:number,used:number)=>send({kind:'run',id,input:{action:'add',values:JSON.stringify({shifts,used})}})
  await entry(original,21,0)
  await send({kind:'preserve',id:original})
  const {id,installed:copy}=app()
  assert(copy&&copy!==original)
  state.goals[0].thread=[]
  book.saveWorkspace(state)
  advance(9*24*hour)
  const active=()=>q.snapshot().software!.active!
  assert.equal(active().id,copy)
  assert(!active().result)
  assert.equal(q.library().length,1)
  await send({kind:'run',id:copy,input:startInput})
  await entry(copy,4,3)
  await send({kind:'repair',id})
  assert.match(active().result!.text,/Shifts to clear overdraft: 5/)
  await send({kind:'teachReport',id,phrase:'What is left for me?'})
  await send({kind:'allowReport',id})
  const ask=()=>send({kind:'report',id:copy,message:'What is left for me?'})
  await ask()
  const {archive,code}=book.portableBackup()
  assert.equal(book.recoveryState().portable?.edited,false)
  const data=openSnapshot(archive,code) as {version:number,assets:import('../src/eight/personal.ts').Asset[]}
  assert.equal(data.version,3)
  assert(!/Only in original|no-transfer|reportUntil/.test(JSON.stringify(data)))
  await q.close()
  close(book)
  loseFirst()
  const clean=open('replacement-machine')
  const changed=structuredClone(data)
  changed.assets[0].program.code+=' '
  const bad=publicSnapshot(changed)
  assert.throws(()=>clean.reviewBackup(bad.archive,bad.code))
  const review=clean.reviewBackup(archive,code)
  assert('tools' in review&&review.tools===1)
  clean.restore(archive,code,review.review)
  q=start(clean)
  assert(app().restored&&app().rollback&&app().id===id&&!active().reportUntil)
  await assert.rejects(ask())
  await assert.rejects(entry(copy,1,0))
  await send({kind:'check',id})
  assert(app().restored)
  await send({kind:'resumePersonal',id})
  await assert.rejects(ask())
  await entry(copy,2,0)
  assert.match(active().result!.text,/Shifts to clear overdraft: 3/)
  await send({kind:'rollbackPersonal',id})
  assert.equal(app().version,1)
  assert.match(active().result!.text,/Full shifts: 6/)
  assert.doesNotMatch(active().result!.text,/Shifts to clear overdraft/)
  await send({kind:'allowReport',id})
  const response=await ask()
  assert(response&&'localResult' in response&&String(response.localResult).includes('Hours overdrawn: 1'))
})
