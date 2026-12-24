import test from 'node:test'
import assert from 'node:assert/strict'
import {execution} from '../src/eight/execution.ts'
import type {SheetAction} from '../src/eight/sheets.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {hour} from '../src/policy.ts'
import {analyze} from '../src/tools/runner.ts'
import {inspectFile,publish,type Guard} from '../src/tools/guardian.ts'
import {parseCSV} from '../src/tools/sheet.ts'
import {preview} from '../src/tools/software.ts'

const past=Date.now()-100
const example='completed,assigned\n1,2\n2,2'
const csv='finished,total\n1,2\n8,8'
const right='$1 sum $2 sum /',wrong='$1 $2 / mean'
const program=(formula=right)=>({columns:['completed','assigned'],labels:['Private result'],formulas:[formula]})
const receive=(file:string,pin:string,expected=[[0.9]])=>({kind:'receive',file,pin,csv,expected} as const)
async function node(){
  let time=past
  type Record=Parameters<Parameters<typeof execution>[0]['storage']['save']>[0]
  let saved:Record|undefined
  const state=await change(fresh(time,true),{kind:'new',goal:'Check tasks',criterion:''},time,new AbortController().signal)
  const project=state.selected!
  const start=()=>execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,
    storage:{read:()=>structuredClone(saved),save:value=>{saved=structuredClone(value)}}})
  let queue=start()
  const status=()=>queue.snapshot()
  const apply=async(sheet:SheetAction,token=status().token,current=()=>true)=>
    queue.change({op:'sheet',token,project,sheet,approved:true},current)
  const issue=async(formula=right)=>{
    const turn:ProjectTurn={source:'chatgpt',message:example,answer:'Local calculation',at:time,work:{kind:'answer',actions:['calculated','reviewed']}}
    ;(state.goals[0].thread??=[]).push(turn)
    queue.proposeTool(project,turn,await analyze(program(formula),parseCSV(example)))
    const id=status().sheet!.offer!.id
    await apply({kind:'adopt',id})
    const response=await apply({kind:'publish',id})
    assert('blank' in response&&response.blank)
    assert(!JSON.stringify(response).includes('PRIVATE KEY'))
    return {file:response.blank,pin:status().sheet!.publisher!}
  }
  return {state,project,issue,status,apply,advance:(amount:number)=>time+=amount,get queue(){return queue},
    restart:async(edit?:(value:Record)=>void)=>{await queue.close();if(edit)edit(saved!);queue=start()}}
}

test('Guardian rejects changes, unknown formats, mismatched signer, expired and oversized packages before adoption',async()=>{
  const sender=await node(),recipient=await node()
  const {pin,file}=await sender.issue()
  const pkg=JSON.parse(file)
  assert.equal(pin.length,43)
  for(const marker of ['PRIVATE KEY','Private result','completed','assigned',sender.project,'Local calculation'])
    assert(!file.includes(marker))
  const changes=[{approved:true},{permissions:['network']},{dependencies:['library']},{state:{}},{code:'return 1'},
    {profile:'javascript'},{key:'unexpected'},{edition:2},{issued:past-1},{until:past+hour},
    {tool:{...pkg.tool,formulas:[wrong]}},{tool:{...pkg.tool,code:'unused'}},{signature:pkg.signature.slice(1)}]
  for(const changed of changes)assert.throws(()=>inspectFile(JSON.stringify({...pkg,...changed}),past,pin))
  for(const malformed of ['','{}',file+' ',file.repeat(2),'{"edition":1,'+file.slice(1)])
    assert.throws(()=>inspectFile(malformed,past,pin))
  assert.throws(()=>inspectFile(file,past-1,pin))
  assert.throws(()=>inspectFile(file,pkg.until,pin))
  await assert.rejects(recipient.apply(receive(file,'x'.repeat(43))))
  await assert.rejects(recipient.apply({...receive(file,pin),approved:true} as SheetAction))
  await assert.rejects(recipient.apply({...receive(file,pin),csv:'a,b\n1,2\n1,2',expected:[[0.5]]}))
  assert(!recipient.status().sheet?.offer)
  await Promise.all([sender.queue.close(),recipient.queue.close()])
})

test('A genuine signature on the wrong method fails an independent sample, with no outward action',async()=>{
  const sender=await node(),recipient=await node()
  const bad=await sender.issue(wrong)
  assert.equal(inspectFile(bad.file,past,bad.pin).seal.edition,1)
  await assert.rejects(recipient.apply(receive(bad.file,bad.pin)),/differs/)
  assert(!recipient.status().sheet?.offer)
  const good=await sender.issue()
  assert.equal(good.pin,bad.pin)
  let live=true
  const interrupted=recipient.apply(receive(good.file,good.pin),recipient.status().token,()=>live)
  live=false
  await assert.rejects(interrupted)
  assert(!recipient.status().sheet?.offer)
  await recipient.apply(receive(good.file,good.pin))
  const offer=recipient.status().sheet!.offer!
  assert.equal(offer.seal?.edition,2)
  assert(!recipient.status().sheet?.active)
  assert(!JSON.stringify(recipient.status()).includes(JSON.parse(good.file).signature))
  const stale=recipient.status().token
  await recipient.apply({kind:'dismiss',id:offer.id})
  await assert.rejects(recipient.apply({kind:'adopt',id:offer.id},stale))
  assert.deepEqual(recipient.status().jobs,[])
  await Promise.all([sender.queue.close(),recipient.queue.close()])
})

test('Signed editions require fresh approval. Replays, unsigned downgrades and altered code are rejected across restart',async()=>{
  const sender=await node(),recipient=await node()
  const original=await sender.issue(),replacement=await sender.issue('$1 sum $2 sum / last')
  await recipient.apply(receive(original.file,original.pin))
  const id=recipient.status().sheet!.offer!.id
  await recipient.apply({kind:'adopt',id})
  await recipient.restart()
  await assert.rejects(recipient.apply(receive(original.file,original.pin)))
  for(const kind of ['publish','export'] as const)await assert.rejects(recipient.apply({kind,id}))
  await assert.rejects(recipient.apply({kind:'import',blank:JSON.stringify(JSON.parse(original.file).tool),csv}))
  await recipient.apply(receive(replacement.file,replacement.pin))
  const update=recipient.status().sheet!.offer!.id
  assert.equal(recipient.status().sheet?.active?.id,id)
  await recipient.apply({kind:'adopt',id:update})
  await recipient.apply({kind:'undo',id:update})
  assert.equal(recipient.status().sheet?.active?.id,id)
  await assert.rejects(recipient.apply(receive(replacement.file,replacement.pin)))
  await recipient.restart(data=>{data.shelves![0].active!.program.formulas=[wrong]})
  await assert.rejects(recipient.apply({kind:'run',id,csv}))
  await Promise.all([sender.queue.close(),recipient.queue.close()])
})

test('Local block survives re-signing, changing publishers and clock rollback. Other owners stay independent.',async()=>{
  const sender=await node(),recipient=await node(),other=await node()
  const original=await sender.issue()
  await recipient.apply(receive(original.file,original.pin))
  const id=recipient.status().sheet!.offer!.id
  await recipient.apply({kind:'adopt',id})
  const pending=recipient.apply({kind:'run',id,csv})
  await recipient.apply({kind:'block',id})
  await assert.rejects(pending)
  await recipient.restart()
  recipient.advance(-1000)
  assert(!recipient.status().sheet?.active)
  recipient.advance(1000)
  await assert.rejects(recipient.apply({kind:'run',id,csv}))
  const newKey:Guard={}
  const copy=await publish(newKey,program(),past,past+hour)
  await assert.rejects(recipient.apply(receive(copy,newKey.issuer!.pin)),/blocked/)
  const again=await sender.issue()
  await assert.rejects(recipient.apply(receive(again.file,again.pin)),/blocked/)
  await assert.rejects(recipient.apply({kind:'import',blank:JSON.stringify(JSON.parse(original.file).tool),csv}),/blocked/)
  await other.apply(receive(again.file,again.pin))
  assert(other.status().sheet?.offer)
  other.advance(168*hour)
  assert(!other.status().sheet?.offer)
  await Promise.all([sender.queue.close(),recipient.queue.close(),other.queue.close()])
})

test('The personal software route refuses arbitrary source imports, exports and changed approved implementations',async()=>{
  const n=await node()
  const tool=await preview('({v},state)=>({text:v,state})','Echo',{v:'OK'})
  const turn:ProjectTurn={source:'chatgpt',message:'Echo',answer:'Example',at:past,work:{kind:'answer',actions:['built','reviewed']}}
  n.state.goals[0].thread=[turn]
  n.queue.proposeTool(n.project,turn,tool)
  const id=n.status().software!.offer!.id
  const run=async(software:unknown)=>n.queue.change({op:'software',project:n.project,token:n.status().token,
    approved:true,software:software as never})
  await run({kind:'adopt',id})
  for(const kind of ['import','export','publish','receive'])await assert.rejects(run({kind,id}))
  await assert.rejects(run({kind:'import',program:tool.program}))
  await n.restart(data=>{data.shelves![0].software!.active!.program.code='()=>({text:"other",state:{}})'})
  await assert.rejects(run({kind:'run',id,input:{v:'test'}}))
  await n.queue.close()
})

test('Guardian checks every row including early values, exact counts and large integers',async()=>{
  const sender=await node(),recipient=await node()
  const {pin,file}=await sender.issue('$1 $2 *')
  const rows='a,b\n1,2\n1000000,1000000'
  for(const expected of [[[1,1e12]],[[2,1e12+1]],[[1e12]],[[2,1e12],[1]]])
    await assert.rejects(recipient.apply({...receive(file,pin,expected),csv:rows}),/differs/)
  assert(!recipient.status().sheet?.offer)
  await recipient.apply({...receive(file,pin,[[2,1e12]]),csv:rows})
  assert(recipient.status().sheet?.offer)
  await Promise.all([sender.queue.close(),recipient.queue.close()])
})

test('Blocking a replacement leaves the unrelated previous formula available for explicit recovery only',async()=>{
  const sender=await node(),recipient=await node()
  const a=await sender.issue(),b=await sender.issue(wrong)
  await recipient.apply(receive(a.file,a.pin))
  const id=recipient.status().sheet!.offer!.id
  await recipient.apply({kind:'adopt',id})
  // An owner supplies an uninformative sample and mistakenly approves.
  await recipient.apply({...receive(b.file,b.pin,[[0.75]]),csv:example})
  const bad=recipient.status().sheet!.offer!.id
  await assert.rejects(recipient.apply({kind:'run',id,csv}))
  await recipient.apply({kind:'adopt',id:bad})
  await recipient.apply({kind:'block',id:bad})
  await recipient.restart()
  assert(!recipient.status().sheet?.active)
  assert.equal(recipient.status().sheet?.previous?.id,id)
  await assert.rejects(recipient.apply({kind:'run',id,csv}))
  await recipient.apply({kind:'restore',id})
  await recipient.apply({kind:'run',id,csv})
  assert.deepEqual(recipient.status().sheet?.active?.results,[[0.9]])
  await recipient.apply({kind:'forget',id})
  await recipient.restart()
  assert(recipient.status().sheet?.blockedUntil&&recipient.status().sheet?.signedUntil)
  await assert.rejects(recipient.apply(receive(b.file,b.pin,[[0.75]])),/blocked/)
  recipient.advance(168*hour)
  assert.deepEqual(recipient.status().sheet,{})
  await Promise.all([sender.queue.close(),recipient.queue.close()])
})
