import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {recent,replay} from '../src/eight/tool-discovery.ts'
import {execute,type Preview} from '../src/tools/software.ts'
import {execution} from '../src/eight/execution.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import {hour} from '../src/policy.ts'
import {frozen} from '../scripts/ten-language.ts'

const results:{tool?:Preview,answer:string}[]=JSON.parse(readFileSync(new URL('./fixtures/alpha10-discover-results.json',import.meta.url),'utf8'))
const cases:{history:[string,string][],message:string}[]=frozen('discover','a2a13b6e6e5ca866c78652cf04e55b15ddbafb182722a84ab819835ab358f67d')
const signal=new AbortController().signal
const pair=(n:number,time=0):ProjectTurn[]=>cases[n].history.map(([message,answer],i)=>({message,answer,at:time+i,source:'chatgpt',route:'research'}))
const inputs=[{journals:37,capacity:8},{journals:71,capacity:12},{journals:91,capacity:15}]
const boxes=results[0].tool!,slug=results[2].tool!

test('EXP-157 · both generated tools reproduce prior outputs and solve four unseen inputs offline',async()=>{
  assert.deepEqual(results.map(t=>t.tool?.learnedFrom?.length),[2,undefined,2,undefined])
  assert.match(results[0].answer,/7 boxes/)
  assert.match(results[1].answer,/privately/)
  assert.equal(results[2].answer,'field-guide-update')
  assert.match(results[3].answer,/how many slots/i)
  for(const [index,tool,examples] of [[0,boxes,inputs],[2,slug,[{title:'Winter Orchard Notes'},{title:'North Pier Archive'},slug.example]]] as const){
    const checked=await replay(pair(index),cases[index].message,tool.program.code,tool.program.name,[...examples],signal)
    assert.deepEqual({...checked.proposed,learnedFrom:checked.sources},tool)
  }
  for(const [journals,n] of [[96,8],[97,9]])
    assert.equal((await execute(boxes.program,{journals,capacity:12},{})).text,n+' boxes')
  for(const [title,expected] of [['April Rain','april-rain'],['Paper Town Hall','paper-town-hall']])
    assert.equal((await execute(slug.program,{title},{})).text,expected)
})

test('Discovery does not pool providers, reuse stale sources, accept invented inputs or trust partial numbers',async()=>{
  const turns=pair(0),msg=cases[0].message
  assert(recent(turns,msg,2,'research'))
  assert(!recent(turns,msg,2))
  assert(!recent(turns,msg,2,'different'))
  assert(!recent(turns,msg,168*hour,'research'))
  assert(!recent(turns,msg,0,'research'))
  assert(!recent(turns,turns[0].message,2,'research'))
  assert(!recent([{...turns[0],route:undefined},turns[1]],msg,2,'research'))
  assert(!recent([{...turns[0],answer:'z'.repeat(16000)},turns[1]],msg,2,'research'))
  await assert.rejects(replay(turns,msg,boxes.program.code,'Example',[{journals:35,capacity:8},...inputs.slice(1)],signal))
  await assert.rejects(replay([{...turns[0],answer:'15 boxes'},turns[1]],msg,boxes.program.code,'Example',inputs,signal))
  await assert.rejects(replay([{...turns[0],answer:'Definitely not 5 boxes'},turns[1]],msg,boxes.program.code,'Example',inputs,signal))
  await assert.rejects(replay(turns,msg,'data=>({text:Math.ceil(data.journals/data.capacity)+" boxes",state:{copy:data}})','Example',inputs,signal))
})

test('The personal library only indexes tools. Losing any discovery source removes the adopted tool',async()=>{
  let now=Date.now()
  const state=await change(fresh(now,true),{kind:'new',goal:'Pack journals',criterion:''},now,signal)
  const project=state.selected!
  const prior=pair(0,now)
  now+=5
  const turn:ProjectTurn={source:'chatgpt',route:'research',at:now,message:cases[0].message,answer:results[0].answer,
    work:{kind:'answer',actions:['built','reviewed']}}
  state.goals[0].thread=[...prior,turn]
  const q=execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>now,storage:{read:()=>undefined,save(){}}})
  try{
    const {proposed,sources}=await replay(prior,turn.message,boxes.program.code,boxes.program.name,inputs,signal)
    q.proposeTool(project,turn,{...proposed,learnedFrom:sources})
    const [{id}]=q.library()
    assert(q.occupied(project))
    assert.deepEqual(q.library(),[{project,id,kind:'software',name:boxes.program.name,learned:true,review:true,runs:0,until:prior[0].at+168*hour}])
    const token=q.snapshot().token
    await assert.rejects(async()=>q.change({op:'software',project,token,software:{id,kind:'adopt'}}))
    await q.change({op:'software',project,token,approved:true,software:{id,kind:'adopt'}})
    assert.equal(q.library()[0].review,false)
    const stale=q.snapshot().token
    state.goals[0].thread.shift()
    assert.deepEqual(q.library(),[])
    assert(!q.occupied(project))
    await assert.rejects(async()=>q.change({op:'software',project,token:stale,approved:true,software:{id,kind:'run',input:inputs[2]}}))
  }finally{await q.close()}
})
