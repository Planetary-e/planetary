import test from 'node:test'
import assert from 'node:assert/strict'
import {execution} from '../src/eight/execution.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {approvedCopy,importTrial,type Action} from '../src/eight/follow.ts'
import {synthesize,evaluate,pack,unpack,resolve,validate,type Example} from '../src/tools/follow.ts'
import {hour} from '../src/policy.ts'

test('A blank definition can only express ordered, bounded signal rules',async()=>{
  const ex:Example={signal:'update',label:'open'}
  assert.equal(synthesize([ex]),undefined)
  const m=synthesize([ex,ex])!
  assert.equal(await validate(m,[ex,ex]),8)
  const text=pack(m)
  assert.deepEqual(unpack(text),m)
  for(const x of [{...m,name:'Private'}, {...m,code:'execute'}, {...m,rules:[ex,ex]},
    {...m,rules:[{...ex,label:'done'}]}, {...m,rules:[{signal:'unclear',label:'open'}]},
    {...m,rules:[{...ex,credential:'secret'}]}])assert.throws(()=>unpack(JSON.stringify(x)))
  assert.throws(()=>unpack(text+' '))
  await assert.rejects(evaluate(m,Array(129).fill('promise')))
  await assert.rejects(evaluate(m,['update'],AbortSignal.abort()))
  const conflict=synthesize([ex,ex,{...ex,label:'review'}])!
  assert.deepEqual(await evaluate(conflict,['update','delivered']),['review','review'])
  const e={source:'x',person:'Ada',item:'tape',project:'p',at:10,until:20,direction:'me',signal:'update'} as const
  assert.deepEqual(await resolve(m,[e,{...e,signal:'withdrawn'}],'p',11),[])
  assert.deepEqual(await resolve(m,[e,{...e,at:12,until:13}],'p',14),[])
  const found=await resolve(m,[e,{...e,at:12,signal:'declined'},{...e,project:'q',signal:'withdrawn'},
    {...e,person:'Ben'},{...e,person:'Ben',source:'y',direction:'them'}],'p',11)
  assert.deepEqual(found.map(r=>r.label),['open','review'])
})

type Host=Parameters<typeof execution>[0]
type Ledger=Parameters<Host['storage']['save']>[0]
async function owner(){
  let now=Date.now(),data:Ledger|undefined
  const state=await change(fresh(now,true),{kind:'new',goal:'Stage a shadow play',criterion:''},now,new AbortController().signal)
  const project=state.selected!
  const start=()=>execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>now,
    storage:{read:()=>structuredClone(data),save:d=>{data=structuredClone(d)}}})
  let queue=start()
  const status=()=>queue.snapshot()
  const view=()=>status().follow!
  const cmd=(action:Action)=>({op:'follow',project,token:status().token,approved:true as const,action})
  const act=async(action:Action)=>{await queue.change(cmd(action));return view()}
  const add=async(item:string,source?:string)=>(await act({kind:'add',direction:'me',person:'Ada',item,signal:'update',...(source&&{source})})).rows.at(-1)!.id
  async function train(){
    await act({kind:'learn'})
    for(const text of ['Draft','Plan'])await act({kind:'correct',id:await add(text),signal:'update',label:'open'})
    assert(!view().active)
    await act({kind:'activate',id:view().pending!.id})
  }
  return {state,project,view,act,cmd,add,train,status,get queue(){return queue},get now(){return now},
    book:()=>structuredClone(data!.books![0]),advance:(delta:number)=>{now+=delta},restart:async()=>{await queue.close();queue=start()}}
}

test('Exact approval, atomic invalidation, evidence retraction and rollback without rewinding memory',async()=>{
  const f=await owner()
  const initial=f.cmd({kind:'learn'})
  await assert.rejects(f.queue.change({...initial,approved:undefined}) as Promise<unknown>)
  assert.throws(()=>f.queue.change({...initial,project:'another'}))
  await f.train()
  assert.throws(()=>f.queue.change(initial))
  const id=await f.add('New flyer')
  assert.equal(f.view().rows.at(-1)!.label,'open')
  const expiry=f.view().until!,first=f.view().active!
  assert(!approvedCopy(f.book(),f.now).includes('Ada'))
  await assert.rejects(importTrial(f.book(),approvedCopy(f.book(),f.now),f.now))
  const inFlight=f.act({kind:'run'})
  await f.act({kind:'disable'})
  await assert.rejects(inFlight)
  assert.equal(f.view().rows.at(-1)!.label,'review')
  assert.throws(()=>approvedCopy(f.book(),f.now))
  await f.act({kind:'enable'})
  await f.act({kind:'teach',text:'Please review progress updates.'})
  assert.equal(f.view().pending!.checks,7) // Six signals and one owner instruction
  await assert.rejects(f.act({kind:'activate',id:first.id}))
  await f.act({kind:'activate',id:f.view().pending!.id})
  assert.equal(f.view().rows.find(r=>r.id===id)!.label,'review')
  await f.restart()
  await f.act({kind:'rollback'})
  assert.equal(f.view().active?.id,first.id)
  assert.equal(f.view().examples,2)
  assert.equal(f.view().until,expiry)
  assert.equal(f.view().rows.at(-1)!.label,'open')
  await f.act({kind:'correct',id:f.view().rows[0].id,signal:'unclear',label:'review'})
  assert(!f.view().active&&!f.view().previous&&!f.view().pending)
  await assert.rejects(f.act({kind:'rollback'}))
  await f.act({kind:'clear'})
  assert(!f.view().rows.length)
  await f.queue.close()
})

test('Source expiry and removal are selective. Closing or reversing the clock invalidates grants',async()=>{
  const f=await owner()
  await f.train()
  const before=f.view().until
  f.state.notes.push({project:f.project,id:'n',text:'Event board',source:'Minutes',state:'confirmed',until:f.now+50})
  f.state.goals[0].documents=[{id:'d',name:'Plan',text:'HIDDEN'}]
  await f.add('Note','note-n')
  const linked=await f.add('Document','doc-d')
  await f.act({kind:'correct',id:linked,signal:'delivered',label:'done'})
  assert.equal(f.view().examples,2)
  assert(!JSON.stringify(f.view()).includes('HIDDEN'))
  assert.equal(f.view().until,before)
  f.advance(50)
  assert.equal(f.view().rows.length,3)
  delete f.state.goals[0].documents
  assert.equal(f.view().rows.length,2)
  assert(f.view().enabled)
  await assert.rejects(f.add('Forged','doc-d'))
  await f.act({kind:'retire'})
  assert(!f.view().active&&!f.view().enabled)
  assert.equal(f.view().rows.length,2)
  f.advance(-100)
  assert(!f.view().rows.length)
  await f.train()
  f.advance(168*hour)
  await f.restart()
  assert(!f.view().rows.length&&!f.view().active)
  await f.train()
  f.state.goals[0].closed={success:true,outcome:'Finished'}
  assert.equal(f.status().follow,undefined)
  delete f.state.goals[0].closed
  assert(!f.view().rows.length)
  await f.queue.close()
})

test('Personal agent answers an authorized question with source handles and no model access',async()=>{
  const {nodeAgent}=await import('../src/eight/node-agent.ts')
  const f=await owner()
  const agent=nodeAgent(async()=>{throw Error('Inference forbidden')})
  try{
    await f.train()
    const third=await f.add('Flyer')
    const question='Who is waiting on me, and who am I waiting on?'
    let runs=0
    const read=async()=>{runs++;return f.act({kind:'run'})}
    await assert.rejects(agent.outstanding(question,read,()=>false))
    await assert.rejects(agent.outstanding('Publish these commitments',read,()=>true))
    assert.equal(runs,0)
    const result=await agent.outstanding(question,read,()=>true)
    assert.equal(result.mine.length,3)
    assert(result.mine.includes(third))
    assert(!JSON.stringify(result).includes('Ada'))
    assert.equal(f.status().jobs.length,0)
    assert.equal(agent.status(),undefined)
    assert.equal(runs,1)
  }finally{await agent.close();await f.queue.close()}
})
