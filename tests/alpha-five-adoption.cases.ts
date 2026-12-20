import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { openProjectBook } from '../src/first-store.ts'
import { isOrder } from '../src/objective/learning.ts'
import { correspond } from '../src/objective/letters.ts'
import { change, display, fresh, type Workspace } from '../src/objective/workspace.ts'
import type { ObjectiveAction } from '../src/objective/contract.ts'
import { authorize, requireThat, type Grant } from '../src/policy.ts'

// The decision to enroll is local to the scripted guest. Neither the message
// text nor the inviter supplies any of the new owner's data or permissions.
function enroll(root:string, approved:boolean) {
  requireThat(approved===true && !existsSync(root))
  const book=openProjectBook(root)
  try {
    book.save({projects:[],disabled:[]},'erase')
    book.saveWorkspace({...fresh(Date.now()),notes:[]})
  } finally { book.close() }
}

const step=(s:Workspace,cmd:ObjectiveAction)=>change(s,cmd,Date.now(),new AbortController().signal)
const view=(s:Workspace)=>display(s,Date.now())
// Replay the public application bytes from the separate Resonance exercise.
// Test-only import gate. Raw peer data never becomes learner state.
const payload='["fallback","source","limits","consent","review"]'
const scope={owner:'Mira',operation:'inspect',recipient:'guest',channel:'local replay',
  task:'one review',purpose:'compare order',payload}
function compare(s:Workspace,wire:string,grant:Grant) {
  authorize(grant,{...scope,payload:wire},Date.now())
  const order:unknown=JSON.parse(wire)
  const c=view(s).learning?.candidate
  requireThat(isOrder(order) && JSON.stringify(order)===wire && c?.ready && !c.active &&
    c.order.join()===order.join())
  return c.version
}

test('A guest can decline enrollment or start with an independent empty vault and compare a method',async t=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-adoption-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const host=openProjectBook(join(root,'sender'))
  t.after(()=>host.close())
  host.saveWorkspace(await step(fresh(Date.now()),{kind:'addNote',text:'Fictional host-only supplier margin'}))
  const guest=join(root,'recipient')
  const letter=await correspond('Can we discuss a public pilot?',new AbortController().signal)
  assert.equal(letter.status,'reply')
  assert.throws(()=>enroll(guest,false))
  assert(!existsSync(guest))
  enroll(guest,true)
  assert.throws(()=>enroll(guest,true))
  const book=openProjectBook(guest)
  let s:Workspace
  try {
    assert.deepEqual(book.initial,{projects:[],disabled:[]})
    s=book.workspace()!
    assert.deepEqual(JSON.parse(JSON.stringify(s)),{created:s.created,goals:[],known:[],notes:[]})
    const inspected={...scope,approved:true,expires:Date.now()+60_000}
    assert.throws(()=>compare(s,payload,inspected))
    s=await step(s,{kind:'start',delivery:true,approved:true})
    // Independent corrections, written without consulting the transferred list.
    for(const goal of ['Plan a translator rota','Coordinate shared repairs','Prepare a joint archive audit']){
      s=await step(s,{kind:'new',goal,criterion:'A working brief for the group'})
      s=await step(s,{kind:'need',need:'outside'})
      s=await step(s,{kind:'order',checks:['fallback','source','limits','consent','review']})
      for(const [at] of view(s).current!.tasks.entries())s=await step(s,{kind:'task',at,done:true})
      s=await step(s,{kind:'finish',success:true,outcome:'Reviewed the fictional brief'})
      if(s.goals.length<3)assert.throws(()=>compare(s,payload,inspected))
    }
    const before=JSON.stringify(s)
    for (const grant of [{...inspected,revoked:true},{...inspected,owner:'sender'},
      {...inspected,expires:Date.now()},{...inspected,approved:false}])
      assert.throws(()=>compare(s,payload,grant))
    for (const wire of ['["source"]',JSON.stringify({order:JSON.parse(payload),note:'private'}),
      '["source","limits","consent","fallback","review"]'])
      assert.throws(()=>compare(s,wire,{...inspected,payload:wire}))
    const version=compare(s,payload,inspected)
    assert.equal(JSON.stringify(s),before)
    assert.equal(view(s).learning?.candidate?.active,false)
    const approved=await step(s,{kind:'learn',action:{kind:'approve',version,approved:true}})
    const local=await step(s,{kind:'learn',action:{kind:'approve',version:1,approved:true}})
    assert.deepEqual(approved,local)
    book.saveWorkspace(approved)
  } finally { book.close() }
  const restart=openProjectBook(guest)
  try {
    s=restart.workspace()!
    assert.deepEqual(s.notes,[])
    assert.deepEqual(s.known,[])
    assert.equal(s.goals.length,3)
    assert(!JSON.stringify(s).includes(letter.text))
    assert(!JSON.stringify(s).includes('supplier margin'))
    const next=await step(s,{kind:'new',goal:'Arrange shared garden deliveries',criterion:'A rota'})
    const joint=await step(next,{kind:'need',need:'outside'})
    assert.equal(JSON.stringify(view(joint).current!.checks),payload)
    const solo=await step(joint,{kind:'need',need:'solo'})
    assert.equal(view(solo).current!.checks[0],'source')
    const stopped=await step(joint,{kind:'learn',action:{kind:'stop'}})
    assert.equal(view(stopped).current!.checks[0],'source')
    restart.saveWorkspace(stopped)
    assert.equal(host.workspace()!.notes[0].text,'Fictional host-only supplier margin')
    assert.equal(host.workspace()!.learning,undefined)
  } finally { restart.close() }
})
