import test from 'node:test'
import assert from 'node:assert/strict'
import {change,fresh} from '../src/objective/workspace.ts'
import {execution} from '../src/eight/execution.ts'
import {type Action,approvedCopy} from '../src/eight/follow.ts'
import {hint} from '../src/eight/language.ts'
import {hour} from '../src/policy.ts'

async function project(){
  let time=Date.now()
  const state=await change(fresh(time,true),{kind:'new',goal:'Workshop inventory',criterion:''},time,new AbortController().signal)
  const project=state.selected!,goal=state.goals[0]
  type Host=Parameters<typeof execution>[0]
  let saved:ReturnType<Host['storage']['read']>
  const launch=()=>execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,
    storage:{read:()=>structuredClone(saved),save(x){saved=structuredClone(x)}}})
  let queue=launch()
  const view=()=>queue.snapshot().follow!
  const command=(action:Action)=>({op:'follow',approved:true as const,project,token:queue.snapshot().token,action})
  const act=async(action:Action)=>queue.change(command(action))
  function add(person:string,item:string,direction:'me'|'them'='me',once=false){
    const message='I earmarked the '+item+' for '+person+'. What is next?'
    const followHint=hint(message,{person,item,signal:'promise',direction},true)
    assert(followHint)
    ;(goal.thread??=[]).push({message,answer:'No action taken',at:++time,source:'chatgpt',...(!once&&{route:'shared'}),
      work:{actions:['reviewed'],kind:'answer',followHint}})
  }
  function seed(){
    add('Alex','map')
    add('Sam','boat')
    add('Laurie','stove')
  }
  async function check(){
    const out=await queue.change({project,token:queue.snapshot().token,op:'scanFollow',approved:true,
      target:'draft',draft:'I earmarked the tray for Mayra.'})
    assert('scan' in out)
    return out.scan.candidates[0].result
  }
  return {add,act,command,view,goal,seed,check,run:async(c:ReturnType<typeof command>)=>queue.change(c),
    end:()=>queue.close(),restart(){queue.close();queue=launch()},advance(n:number){time+=n},
    copy:()=>approvedCopy(saved!.books![0],time),stored:()=>JSON.stringify(saved)}
}

test('Ordinary conversation proposes one reversible shortcut, with no row edits, extra requests or release',async()=>{
  const p=await project()
  try{
    p.seed()
    assert(!p.view().shortcut)
    await assert.rejects(p.act({kind:'acceptShortcut',id:'untrusted'}))
    await p.act({kind:'observeMessages'})
    const offer=p.view().shortcut!
    assert.equal(offer.examples.length,3)
    assert.equal(await p.check(),null)
    assert(!p.stored().includes('Alex'))
    await assert.rejects(p.act({kind:'acceptShortcut',id:'untrusted'}))
    await p.act({kind:'acceptShortcut',id:offer.id})
    p.restart()
    assert.deepEqual(await p.check(),{person:'Mayra',item:'tray',direction:'me',signal:'promise'})
    assert(!p.view().rows.length&&!p.stored().includes('Alex'))
    assert.throws(p.copy)
    await p.act({kind:'undoShortcut'})
    assert.equal(await p.check(),null)
    assert(!p.view().shortcut)
    p.restart()
    assert(!p.view().shortcut)
    assert.equal(p.goal.thread?.length,3)
    await p.act({kind:'stopObserving'})
    assert(!p.view().observing&&!p.stored().includes('earmarked'))
  }finally{p.end()}
})

test('Duplicate, one-off, mismatched and stale evidence cannot create or authorize a shortcut',async()=>{
  const p=await project()
  try{
    await p.act({kind:'observeMessages'})
    p.add('Sam','map')
    p.add('Sam','map')
    p.add('Alex','lamp')
    p.add('Rita','stove','me',true)
    assert(!p.view().shortcut)
    p.add('Uma','tent')
    const offer=p.view().shortcut!
    const pending=p.command({kind:'acceptShortcut',id:offer.id})
    p.add('Nia','flag','them')
    await assert.rejects(p.run(pending))
    assert(!p.view().shortcut)
    p.goal.thread!.pop()
    await p.act({kind:'skipShortcut',id:offer.id})
    p.add('Eri','cart')
    assert(!p.view().shortcut)
  }finally{p.end()}
})

test('Removal, conflicting interpretations, time reversal and expiry revoke active discovery',async()=>{
  for(const cause of ['remove','conflict','expire','rollback']){
    const p=await project()
    try{
      p.seed()
      await p.act({kind:'observeMessages'})
      await p.act({kind:'acceptShortcut',id:p.view().shortcut!.id})
      if(cause==='remove')p.goal.thread!.splice(0,1)
      if(cause==='conflict')p.add('Nia','flag','them')
      if(cause==='expire')p.advance(168*hour)
      if(cause==='rollback')p.advance(-100)
      assert(!p.view().usingShortcut)
      assert(!p.stored().includes('earmarked'))
      assert.equal(await p.check(),null)
    }finally{p.end()}
  }
})

test('Saving an owner correction retires only the matching discovery in the same revision',async()=>{
  const p=await project()
  try{
    p.seed()
    await p.act({kind:'observeMessages'})
    const id=p.view().shortcut!.id
    await p.act({kind:'acceptShortcut',id})
    const update={kind:'add' as const,person:'Mayra',item:'tray',direction:'them' as const,signal:'promise' as const}
    await assert.rejects(p.act({...update,rejectShortcut:'wrong'}))
    assert(p.view().usingShortcut&&!p.view().rows.length)
    await p.act({...update,rejectShortcut:id})
    p.restart()
    assert(!p.view().shortcut&&p.view().withdrawn)
    assert.equal(p.view().rows[0].direction,'them')
    assert.equal(await p.check(),null)
  }finally{p.end()}
})
