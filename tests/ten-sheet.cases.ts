import test from 'node:test'
import assert from 'node:assert/strict'
import {tableIn,parseCSV,parseBlank,sheetFor,blankOf} from '../src/tools/sheet.ts'
import {analyze} from '../src/tools/runner.ts'
import {projectWork} from '../src/eight/work.ts'

const csv='month,units,price\n1,6,40\n2,3,80\n3,5,20'
const table=parseCSV(csv)
const message='What changed, why, and what should I do? '+csv.replaceAll('\n',' ')
const formula=JSON.stringify([['Sales','$2 $3 *'],['Total','@1 sum'],['Change','@1 last @1 first -']],null,2)
const program=sheetFor(formula,table)
test('The shared loop sees a final table after ordinary punctuation and reviews worker results',async()=>{
  assert.deepEqual(tableIn(message),table)
  const replies=[{action:'calculate',proposal:formula},{action:'answer',proposal:'Sales total 580. Check the last price cut.'}]
  const ops:string[]=[]
  const result=await projectWork(message,op=>ops.push(op))({signal:new AbortController().signal,check:()=>{},
    evidence:{objective:message,knowledge:[]},route:'local',async send(role,_,input){
      const {instructions,data}=input as {instructions:string,data:string}
      if(role==='doer')assert.match(instructions,/postfix/)
      const prior=JSON.parse(data)
      if(replies.length<2)assert.deepEqual(prior.analysis.results,[[240,240,100],[580],[-140]])
      return JSON.stringify(role==='doer'?{...replies.shift(),evidence:'Owner table',question:'none',next:'none'}:
        {decision:'accept',feedback:'none'})
    }})
  assert.deepEqual(ops,['calculate','review'])
  assert.deepEqual(result.work?.sheet?.program,program)
})

import {execution} from '../src/eight/execution.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import type {SheetAction} from '../src/eight/sheets.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import {hour} from '../src/policy.ts'

test('Untrusted definitions have no constants, loops, code, labels, invalid stack effects or external fields',async()=>{
  const base=blankOf(program)
  for(const formula of ['1','$0','$4','$1 $2','@1','$1 +','run','__proto__','$1 sum\n','fetch(url)','$1 '+('last '.repeat(40))+'sum']){
    assert.throws(()=>parseBlank(JSON.stringify({...base,formulas:[formula]})))
  }
  for(const extra of [{rows:table.rows},{version:2},{width:1},{labels:['private']},{approved:true}]){
    assert.throws(()=>parseBlank(JSON.stringify({...base,...extra})))
  }
  for(const s of ['a,b\n1,2','x,X\n1,1\n2,2','a,b\n,1\n2,3','a,b\nNaN,0\n2,3','a,b\n2,4\n=42,4'])
    assert.throws(()=>parseCSV(s))
  await assert.rejects(analyze({...program,formulas:['$1 $1 $1 - /']},table))
  await assert.rejects(analyze(program,{...table,columns:table.columns.toReversed()}))
  await assert.rejects(analyze(program,table,AbortSignal.abort()))
})

async function node(){
  let time=Date.now()
  type Ledger=Parameters<Parameters<typeof execution>[0]['storage']['save']>[0]
  let saved:Ledger|undefined
  const state=await change(fresh(time,true),{kind:'new',goal:'Check the batches',criterion:''},time,new AbortController().signal)
  const project=state.selected!
  const start=()=>execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time,
    storage:{read:()=>structuredClone(saved),save:value=>{saved=structuredClone(value)}}})
  let queue=start()
  const status=()=>queue.snapshot()
  const apply=(sheet:SheetAction,token=status().token,current=()=>true)=>
    queue.change({op:'sheet',token,project,sheet,approved:true},current)
  const offer=async()=>{
    const turn:ProjectTurn={source:'chatgpt',message,answer:'Check the last price.',at:time,work:{kind:'answer',actions:['calculated','reviewed']}}
    state.goals[0].thread=[turn]
    queue.proposeSheet(project,turn,await analyze(program,table))
    return status().sheet!.offer!.id
  }
  return {state,project,apply,offer,status,advance:(amount:number)=>time+=amount,
    get queue(){return queue},restart:async()=>{await queue.close();queue=start()}}
}

test('Two independent owners inspect, reject and adopt only a blank program and run their own numbers after restart',async()=>{
  const a=await node(),b=await node()
  const id=await a.offer()
  const initial=a.status().token
  await assert.rejects(async()=>a.queue.change({op:'sheet',token:initial,project:a.project,sheet:{kind:'adopt',id}}))
  await assert.rejects(async()=>a.apply({kind:'run',id,csv}))
  await assert.rejects(async()=>b.apply({kind:'adopt',id}))
  await a.apply({kind:'adopt',id})
  await assert.rejects(async()=>a.apply({kind:'export',id},initial))
  const exported=await a.apply({kind:'export',id})
  assert('blank' in exported&&typeof exported.blank==='string')
  const blank=exported.blank
  assert.deepEqual(JSON.parse(blank),blankOf(program))
  for(const marker of [a.project,'Sales','price','month','240',id,'approved'])assert(!blank.includes(marker))
  const action={kind:'import',blank,csv:'batch,days,people\n1,3,7\n2,5,4'} as const
  await b.apply(action)
  const old=b.status().sheet!.offer!.id
  assert(!b.status().sheet!.active)
  await b.apply({kind:'dismiss',id:old})
  await b.apply(action)
  await assert.rejects(async()=>b.apply({kind:'adopt',id:old}))
  const local=b.status().sheet!.offer!
  assert.deepEqual(local.results,[[21,20],[41],[-1]])
  await b.apply({kind:'adopt',id:local.id})
  await a.apply({kind:'forget',id})
  await b.restart()
  const run={kind:'run',id:local.id,csv:'batch,days,people\n1,4,7\n2,5,8'} as const
  await b.apply(run)
  assert.deepEqual(b.status().sheet!.active!.results,[[28,40],[68],[12]])
  assert(!a.status().sheet!.active)
  let live=true
  const pending=b.apply(run,undefined,()=>live)
  live=false
  await assert.rejects(async()=>pending)
  assert.equal(b.status().sheet!.active!.runs,2)
  await b.apply({...action,blank:JSON.stringify({version:1,width:3,formulas:['$3 sum']})})
  const replacement=b.status().sheet!.offer!.id
  await b.apply({kind:'adopt',id:replacement})
  assert.equal(b.status().sheet!.previous?.id,local.id)
  await b.apply({kind:'undo',id:replacement})
  assert.equal(b.status().sheet!.active?.id,local.id)
  b.advance(168*hour)
  await assert.rejects(async()=>b.apply(run))
  assert.deepEqual(b.status().sheet,{})
  await a.queue.close();await b.queue.close()
})

test('Removing a source, closing a project or turning the clock back withdraws its generated tool',async()=>{
  for(const trigger of ['forget','close','clock']){
    const a=await node()
    const id=await a.offer()
    await a.apply({kind:'adopt',id})
    await a.restart()
    assert.equal(a.status().sheet?.active?.id,id)
    if(trigger==='forget')a.state.goals[0].thread=[]
    if(trigger==='clock')a.advance(-10)
    if(trigger==='close')a.state.goals[0].closed={success:true,outcome:'done'}
    assert(!a.status().sheet?.active)
    await assert.rejects(async()=>a.apply({kind:'export',id}))
    await a.queue.close()
  }
})

test('New row count keeps the original scope visible and no silent relabeling on rollback',async()=>{
  const a=await node()
  const id=await a.offer()
  await a.apply({kind:'adopt',id})
  await a.apply({kind:'run',id,csv:csv+'\n4,1,1'})
  const result=a.status().sheet!.active!
  assert.equal(result.initialRows,3)
  assert.equal(result.rows,4)
  assert.deepEqual(result.results[1],[581])
  await a.queue.close()
})

test('Frozen Astra program and fresh comparators independently reproduce every displayed number',async()=>{
  const {readFileSync}=await import('node:fs')
  const read=(name:string)=>JSON.parse(readFileSync(new URL('./fixtures/alpha10-'+name+'.json',import.meta.url),'utf8'))
  const tables=read('numbers'),key=read('numbers-key'),original=read('instrument')
  let checked=0
  for(const entry of read('numbers-results')){
    if(entry.failed)continue
    const index=entry.case-1,t=tables[index],truth=key[index]
    const {results}=await analyze(entry.program??original,t)
    // Separate arithmetic reconstructed from the six successful outputs.
    // These checks run after inference and are never in the agent process.
    const col=(i:number):number[]=>t.rows.map((r:number[])=>r[i])
    const [income,wages,ads,rent]=[1,2,3,4].map(col)
    const total=(a:number[])=>a.reduce((s,n)=>s+n,0)
    const change=(a:number[])=>a.at(-1)!-a[0]
    const fixed=wages.map((w,i)=>w+rent[i])
    const costs=ads.map((x,i)=>x+fixed[i])
    const net=income.map((x,i)=>x-costs[i])
    const margin=net.map((x,i)=>x/income[i])
    assert.equal(total(net),truth.netResult)
    assert.equal(total(income),truth.totalRevenue)
    assert.equal(net.at(-1),truth.latestNetResult)
    assert.equal(total(costs),truth.totalExpenses)
    assert.equal(total(net.slice(-3))-total(net.slice(0,3)),truth.netResultChangeLastThreeVsFirstThree)
    const expected=!entry.program?[net,[total(net)],[total(income)],[total(ads)],margin,[change(income)],
      [change(ads)],[change(fixed)],income.map((x,i)=>x-fixed[i]),[change(net)]]:
      entry.case===3?[costs,net,[total(income)],[total(net)],margin,[change(income)],[change(wages)],
        [change(ads)],fixed,[-net.at(-1)!/income.at(-1)!]]:
        [net,[total(income)],[total(net)],[total(net)/total(income)],margin,wages.map((w,i)=>w/income[i]),
          [change(income)/income[0]],[change(wages)/wages[0]],[change(ads)],costs]
    assert.deepEqual(results,expected)
    checked+=results.flat().length
  }
  assert.equal(checked,283)
})
