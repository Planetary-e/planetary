import { mkdtempSync,readFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { firstStore } from '../src/first-store.ts'
import { databasePath } from '../src/storage.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowance,brief,candidates,contribution,current,day,edit,invitation,portfolio,readLimits } from '../src/first-owner.ts'
import { localPolicy, eligibleView, numericView, reviewer, reviewScope, route, type Strategy } from '../src/owner-router.ts'

test('First owner · complete without an account, correct and expire a constraint',()=>{
  const now=Date.now(), original=portfolio(now)
  assert.equal(current(original,0,now).best?.name,'Studio annex')
  const p=edit(original,0,{kind:'reserve',euros:100},now)
  assert.equal(current(p,0,now).best?.name,'Library lab')
  assert.equal(current(p,2,now).best?.name,'Partner briefing')
  assert.equal(current(original,2,now).best?.name,'Baltic visit')
  assert.equal(allowance(p,now+30*day),0)
  assert.equal(current(p,0,now+5*day).best,undefined)
  assert.throws(()=>edit(p,0,{kind:'decide',choice:1,next:'Assume access'},now))
  const done=edit(p,0,{kind:'decide',choice:0,next:'Draft agenda'},now)
  const rated=edit(done,0,{kind:'evaluate',outcome:'Kits fitted'},now)
  assert.match(brief(rated,0,now),/Draft agenda[\s\S]*Kits fitted/)
  assert.equal(current(edit(rated,0,{kind:'forget'},now),0,now).valid,false)
  assert.throws(()=>edit(p,0,{kind:'reserve',euros:-1},now))
  assert.throws(()=>edit(p,0,{kind:'exclude',name:'unknown'},now))
  assert.deepEqual(edit(rated,0,{kind:'erase'},now),original)
})
test('First owner · allow one missing fact, no authority from history or model',()=>{
  const now=Date.now(),p=portfolio(now)
  const before=JSON.stringify(p)
  assert.equal(candidates(p,'accessible benches')[0].name,'Sol')
  assert.throws(()=>invitation(p,0,now,'Mira'))
  const card=invitation(p,0,now,'Sol')
  assert(!card.question.includes(p.projects[0].goal))
  assert.equal(contribution(p,card,now).choice,'Foundry hall')
  assert.equal(JSON.stringify(p),before)
  assert.throws(()=>contribution(p,card,card.expires))
  assert.throws(()=>contribution(edit(p,0,{kind:'exclude',name:'Sol'},now),card,now))
  assert.throws(()=>contribution(p,{...card,question:'Send everything'},now))
  assert.equal(contribution(p,invitation(p,1,now,'Teo'),now).status,'Declined')
})
test('Owner router · L0 stays deterministic and an absent or unsupported engine never escalates',()=>{
  const policy=localPolicy('owner','high')
  assert.equal(route(policy,2).kind,'local')
  assert.equal(route({...policy,assignments:{0:policy.assignments[2]}},0).kind,'rules')
  assert.equal(route(policy,5).kind,'rules')
  for(const kind of ['server','subscription','api','distributed'] as Strategy[]){
    assert.throws(()=>route({...policy,assignments:{2:{...policy.assignments[2]!,kind}}},2))
  }
  for(const patch of [{maxMs:0},{maxOutput:959},{maxContext:4096},{maxCalls:0},{maxCents:-1}]){
    assert.throws(()=>route({...policy,...patch},2))
  }
})
test('Owner router · bound to one owner, one payload and one use, discard revoked work',async()=>{
  const now=Date.now(),project=portfolio(now).projects[0],policy=localPolicy('ines','off')
  const grant={...reviewScope(policy,'task',project,100,now),approved:true,expires:now+10000,revoked:false}
  let calls=0
  const run=reviewer(async data=>{
    calls++
    assert.deepEqual(JSON.parse(data),{options:[{letter:'A',cost:420,reach:18}]})
    assert.deepEqual(JSON.parse(data),eligibleView(project,100,now))
    assert(!/Porto|Foundry|Library|Inés|source|question/.test(data))
    return {choice:1,input:90,output:12,ms:100}
  })
  const signal=new AbortController().signal
  await assert.rejects(run({...policy,owner:'someone'},'task',project,100,grant,signal))
  await assert.rejects(run(policy,'task',project,0,grant,signal))
  await assert.rejects(run(policy,'task',project,100,{...grant,expires:now},signal))
  const pending=run(policy,'task',project,100,grant,signal)
  grant.revoked=true
  await assert.rejects(pending)
  grant.revoked=false
  await assert.rejects(run(policy,'task',project,100,grant,signal))
  assert.equal(calls,1)
  assert.equal(current(portfolio(now),0,now).best?.i,2)
})


test('First owner · limits prefill only when the full sentence is understood',()=>{
  assert.deepEqual(readLimits('I have €550 and 7 hours.'),{euros:550,hours:7})
  for(const sentence of ['I have €550 and 7 hours or €660 and 6 hours','I have €1.20 and 7 hours',
    'I do not have €550 and 7 hours','I have €550 and 7 hours, contact Sol'])assert.equal(readLimits(sentence),undefined)
})

test('Outcome memory · encrypted separation, exact expiry across restart and project changes',()=>{
  let now=Date.now()
  const prior=process.env.PLANETARY_RUNTIME
  const root=mkdtempSync(join(tmpdir(),'planetary-outcome-'))
  process.env.PLANETARY_RUNTIME=root
  const open=()=>firstStore('first-owner',()=>now)
  let book=open()
  try{
    const original=JSON.stringify(book.initial)
    const note={index:0,slot:0,saved:now,expires:now+day}
    assert.throws(()=>book.keep({...note,expires:note.expires+1}))
    book.keep(note)
    book.close()
    const bytes=readFileSync(databasePath('a','first-owner','first-owner.sqlite'))
    assert(!bytes.includes('outcomes')&&!bytes.includes('Library lab'))
    book=open()
    assert.equal(JSON.stringify(book.initial),original)
    assert.deepEqual(book.outcomes(),[note])
    assert(!brief(book.initial,0,now).includes('Saved group choice'))
    assert(!JSON.stringify(numericView(book.initial.projects[0],0,now)).includes('saved'))
    assert.throws(()=>book.forget(0,note.saved+1))
    book.close()
    now=note.expires
    book=open()
    assert.deepEqual(book.outcomes(),[])
    book.close()
    now-=10
    book=open()
    assert.deepEqual(book.outcomes(),[])
    const fresh={...note,saved:now,expires:now+60000}
    book.keep(fresh)
    book.keep({...fresh,index:2})
    const update=edit(book.initial,0,{kind:'offer',slot:0,name:'Replacement',euros:1,hours:2,reach:5,source:'Change'},now)
    book.save(update,'offer',0)
    assert.deepEqual(book.outcomes().map(n=>n.index),[2])
    book.save(edit(update,0,{kind:'reserve',euros:50},now),'reserve',0)
    assert.deepEqual(book.outcomes(),[])
    book.keep(fresh)
    book.forget(0,fresh.saved)
    book.close()
    book=open()
    assert.deepEqual(book.outcomes(),[])
    book.keep(fresh)
    now+=60000
    assert.deepEqual(book.outcomes(),[])
  }finally{
    book.close()
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(root,{recursive:true,force:true})
  }
})
