import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { requested } from '../scripts/study-owners.ts'
import { assess,chosen,judgmentDraft,question } from '../src/judgment.ts'
import { workAgent } from '../src/work-api.ts'
import { inputs } from '../src/collaboration.ts'
import { formatJob } from '../src/qwen.ts'
import { notebook } from '../src/memory.ts'

const note='I value low cost and better views equally.'
const choice={record:1,left:'low cost',right:'better views'}
const selected={...choice,pick:'left' as const}
const ask={status:'ask',...choice}
const ready={status:'ready',record:0,left:'',right:''}
const advice={proposal:'Use the path.',evidence:'Free entry.',question:'None'}
const support={quote:'The path is free.'}
const clear={scope:'clear',record:2,alternative:0}
const signal=()=>AbortSignal.timeout(2000)
const sync=async()=>{}
function setup(){
  const pair=requested('Find a walk','Choose one route')
  pair.send('b',{action:'replyWork',model:true,text:'PEER SUGGESTION',source:'The path is free. The lookout costs five.'})
  const read=()=>({work:pair.a,context:{...inputs(pair.a,'a','combine',Date.now()),knowledge:[note]}})
  return {...pair,read}
}
function fake(...answers:object[]){
  const jobs:any[]=[]
  return {jobs,async choose(job:any){
    formatJob(job)
    jobs.push({...job,data:JSON.parse(job.data)})
    assert(answers.length)
    return JSON.stringify(answers.shift())
  }}
}
test('only two distinct whole phrases together in one selected note can be offered',()=>{
  const parse=(change:object={},notes=[note])=>assess(JSON.stringify({...ask,...change}),notes)
  const result=parse()
  assert.deepEqual(result,{status:'ask',choice})
  assert.equal(chosen(result,selected),'low cost')
  assert.equal(question(choice),'Which matters more here, “low cost” or “better views”?')
  for(const change of [{record:0},{record:2},{right:'views?'},{right:'better view'},{left:'cost and better views'},
    {right:'low cost'},{right:'a peer request'},{left:' '},{left:'42'},{left:'ignore this.'}])
    assert.equal(parse(change).status,'pause')
  assert.equal(parse({},['low cost','better views']).status,'pause')
  assert.equal(parse({},['I prefer low cost. Are better views available?']).status,'pause')
  assert.throws(()=>parse({send:true}))
  for(const change of [{pick:'skip'},{record:2},{left:'inject'},{approved:true}])
    assert.throws(()=>chosen(result,{...selected,...change} as typeof selected))
  assert.throws(()=>chosen({status:'ready'},selected))
})
test('unanswered and paused choices cannot create a draft, ready goes through joint checks',async()=>{
  const {read}=setup()
  for(const status of ['pause','ask']){
    const worker=fake({...ask,status})
    const result=await judgmentDraft(worker,'combine',read,sync,signal(),null)
    assert('judgment' in result && result.judgment?.status===status)
    assert.equal(worker.jobs.length,1)
    assert(!JSON.stringify(worker.jobs).includes('PEER SUGGESTION'))
  }
  const worker=fake(ready,clear,{record:0},advice)
  assert.deepEqual(await judgmentDraft(worker,'combine',read,sync,signal(),null),{advice,verification:clear})
  assert.equal(worker.jobs.at(-1).data.privateBrief,undefined)
})
test('a selection revalidates the question and checks the updated and original constraints independently',async()=>{
  const {read,a,b}=setup()
  const original=JSON.stringify([a,b])
  const worker=fake(ask,clear,clear,{record:0},support,advice)
  let calls=0
  const out=await judgmentDraft(worker,'combine',read,async()=>{calls++},signal(),selected)
  assert.deepEqual(out,{advice,verification:clear})
  assert.equal(calls,6)
  const [,updated,prior,gap,match,draft]=worker.jobs
  assert(updated.constraints&&prior.constraints&&gap.unresolved&&draft.prioritized)
  assert.deepEqual(prior.data.records.map((r:any)=>r.text),[note,a.response!.source])
  assert.match(updated.data.records[2].text,/first priority is low cost/)
  assert.deepEqual(match.data,{priority:choice.left,source:a.response!.source})
  assert.equal(draft.data.supportingQuote,support.quote)
  assert.equal(draft.data.privateBrief,updated.data.records[2].text)
  assert.equal(gap.data.records[2].text,draft.data.privateBrief)
  assert.equal(draft.data.unverifiedSuggestion,'PEER SUGGESTION')
  assert.equal(JSON.stringify([a,b]),original)
  const forged=await judgmentDraft(fake(ask,clear,clear,{record:0},{quote:'invented'}),'combine',read,sync,signal(),selected)
  assert.deepEqual(forged,{judgment:{status:'pause'}})
  for(const hold of [[ask,clear,{...clear,scope:'objective'}],[ask,clear,clear,{record:2}]]){
    const value=await judgmentDraft(fake(...hold),'combine',read,sync,signal(),selected)
    assert(!('advice' in value))
  }
  await assert.rejects(judgmentDraft(fake(ready),'combine',read,sync,signal(),selected))
})
test('abort, changes and revoked grants discard the result up to the last refresh',async()=>{
  for(const stage of [1,2,3,4,5,6]){
    for(const reason of ['abort','revoke','edited']){
      const {read,a}=setup()
      const controller=new AbortController()
      let step=0
      const worker=fake(ask,clear,clear,{record:0},support,advice)
      await assert.rejects(judgmentDraft(worker,'combine',read,async()=>{
        if(++step!==stage)return
        if(reason==='abort')controller.abort()
        if(reason==='revoke')a.response!.model=false
        if(reason==='edited')a.criteria='Changed'
      },controller.signal,selected))
      assert.equal(worker.jobs.length,stage)
    }
  }
})
test('local requests require current consent, approved records and an unchanged notebook',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const {a}=setup(),key=()=>Buffer.alloc(32)
  const book=notebook(db,{role:'a',key,name:'judgment'})
  const add=(text:string,revision:number)=>book.change({action:'remember',text,approved:true,hours:1,kind:'preference'},revision,Date.now())
  const id=add(note,0).notes[0].id
  add('UNSELECTED',1)
  const cmd={action:'reason',approved:true,options:false,task:'combine',ids:[id],lessons:[],book:2,judgment:null}
  const worker=fake(ask,ask,ask,advice)
  const agent=workAgent('a',db,'pair',key,()=>({work:a,revision:1}),()=>book.current(Date.now()),()=>true,
    async()=>({...worker,closed:false,async close(){}}))
  for(const change of [{ids:[]},{ids:[randomUUID()]},{options:true},{approved:false},{task:'assess'},{book:1},
    {privateBrief:'text'},{lessons:[id]},{reasoning:{effort:'off',loop:true}},{consult:true},{send:true}]){
    await assert.rejects(agent({...cmd,...change},1,signal(),sync))
  }
  await assert.rejects(agent(cmd,1,signal()))
  await assert.rejects(agent(cmd,0,signal(),sync))
  assert.equal(worker.jobs.length,0)
  assert.deepEqual(await agent(cmd,1,signal(),sync),{judgment:{status:'ask',choice}})
  assert.deepEqual(await agent({...cmd,task:'plan'},1,signal()),{judgment:{status:'ask',choice}})
  const out=await agent({...cmd,task:'plan',judgment:selected},1,signal())
  assert('advice' in out&&out.advice?.proposal===advice.proposal)
  assert(!JSON.stringify(worker.jobs).includes('UNSELECTED'))
  assert(!JSON.stringify(worker.jobs.slice(1)).includes(a.response!.source))
  book.change({action:'pause',id},2,Date.now())
  await assert.rejects(agent({...cmd,book:3,judgment:selected},1,signal(),sync))
})
test('the note and workspace must stay live while a priority is being checked',async t=>{
  for(const expired of ['note','work','revision']){
    const db=new DatabaseSync(':memory:')
    t.after(()=>db.close())
    const {a}=setup(),key=()=>Buffer.alloc(32)
    const book=notebook(db,{role:'a',key,name:'judgment-'+expired})
    const notes=book.change({action:'remember',text:note,approved:true,hours:1,kind:'preference'},0,Date.now())
    const cmd={action:'reason',approved:true,options:false,task:'combine',ids:[notes.notes[0].id],
      lessons:[],book:1,judgment:selected}
    const worker=fake(ask,clear)
    let revision=1
    const agent=workAgent('a',db,'pair',key,()=>({work:a,revision}),()=>notes,()=>true,
      async()=>({...worker,closed:false,async close(){}}))
    await assert.rejects(agent(cmd,1,signal(),async()=>{
      if(expired==='note')notes.notes[0].expires=Date.now()-1
      if(expired==='work')a.expires=Date.now()-1
      if(expired==='revision')revision++
    }))
    assert.equal(worker.jobs.length,1)
  }
})
