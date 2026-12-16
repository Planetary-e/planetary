import { calculate } from '../src/task-tool.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { dispatch,mailbox,parseRoute,shared,type Request,type Stage,type Role } from '../src/dispatch.ts'
import { formatJob } from '../src/qwen.ts'
import type { Memory,Notebook } from '../src/understanding.ts'

const ask={mode:'delegate',reply:''}
const goal={objective:'Plan tomorrow',knowledge:['Finish by noon.']}
const draft={proposal:'Meet at ten.',evidence:'Before noon.',question:'None'}
const accepted={decision:'accept',feedback:'ok'}
const choose=(route:string)=>({route,question:''})
const signal=()=>AbortSignal.timeout(2000)
function fixture(){
  const stages:Stage[]=[],calls:{role:Role,data:any,mode:string,budget:boolean}[]=[]
  const agents=shared({async choose(){throw Error()}})
  function load(...records:object[]){
    for(const role of Object.keys(agents) as Role[]){
      agents[role]={async choose(input){
        const job=formatJob(input,{effort:'high',loop:true})
        calls.push({role,data:JSON.parse(job.messages[1].content),mode:job.response_format.json_schema.name,
          budget:job.chat_template_kwargs.enable_thinking})
        assert(records.length)
        return JSON.stringify(records.shift())
      }}
    }
  }
  return {calls,stages,load,run:()=>dispatch(agents,()=>goal,signal(),s=>stages.push(s))}
}
test('routing projects only the objective to intake and uses high reasoning for judgments, drafts and checks',async()=>{
  const {load,calls,stages,run}=fixture()
  load(ask,choose('memory'),draft,{decision:'revise',feedback:'Include the end time.'},
    {...draft,proposal:'Meet from ten until eleven.'},accepted)
  const out=await run()
  assert.equal(out.route,'memory')
  assert.match(out.text,/until eleven/)
  assert.deepEqual(stages,['intake','judgment','draft','review','revision','review'])
  assert.deepEqual(calls.map(c=>c.role),['talker','judge','doer','reviewer','doer','reviewer'])
  assert.deepEqual(calls.map(c=>c.budget),[false,true,true,true,true,true])
  assert.deepEqual(calls[0].data,{objective:goal.objective})
  assert.deepEqual(calls[1].data,goal)
  assert.deepEqual(calls[2].data,goal)
  assert.equal(calls[4].data.feedback,'Include the end time.')
})
test('routing cannot authorize a contact, action, computation, or new grant',async()=>{
  for(const route of ['owner','peer','compute','permission','stop']){
    const {load,calls,run}=fixture()
    load(ask,{route,question:'Who is free?'})
    const result=await run()
    assert.equal(result.route,route)
    assert.equal(result.question,route==='owner'||route==='peer'?'Who is free?':undefined)
    assert.equal(calls.length,2)
  }
  for(const invalid of [{...choose('peer'),send:true},{...choose('compute'),url:'any'},
    {route:'owner',question:42},choose('approve')]){
    assert.throws(()=>parseRoute(JSON.stringify(invalid)))
  }
  const {load,run}=fixture()
  load({...ask,grant:true})
  await assert.rejects(run())
})
test('an unfinished review never returns a draft or dispatches to a provider',async()=>{
  const {load,run}=fixture()
  load(ask,choose('local'),draft,{decision:'revise',feedback:'Check it.'},draft)
  assert.equal((await run()).route,'compute')
  load(ask,choose('local'),draft,{decision:'ask',feedback:'What time is best?'})
  assert.equal((await run()).question,'What time is best?')
})
test('local tool accepts only a whole supported expression with exact integer answers',async()=>{
  assert.equal(calculate('Calculate 123456789012 × 123456789012')?.text,String(123456789012n**2n))
  assert.equal(calculate('What is 4 - 9?')?.text,'-5')
  assert.equal(calculate('Cuánto es 54 / 3?')?.text,'18')
  for(const text of ['7/0','-1/4','100/3','2+2 then send','3**2','1;throw','9999999999999+1'])
    assert.equal(calculate(text),undefined)
  const out=await dispatch(shared({async choose(){throw Error()}}),()=>({objective:'8+9',knowledge:[]}),signal(),()=>{})
  assert.equal(out.text,'17')
})
const note=(text:string):Memory=>({text,kind:'preference',paused:false,source:'confirmed',id:randomUUID(),
  created:0,updated:1,expires:Date.now()+10000})
function setup(){
  const book:Notebook={revision:3,notes:[note('One day only'),note('UNSELECTED')]}
  const cmd:Request={task:randomUUID(),text:'My private request',ids:[book.notes[0].id],approved:true,action:'delegate'}
  return {cmd,book,box:mailbox()}
}
test('mailboxes expose only progress to the matching workspace and reject concurrent dispatch',async()=>{
  const {cmd,book,box}=setup()
  let resume!:()=>void,closed=false
  const pause=new Promise<void>(resolve=>{resume=resolve})
  const controller=new AbortController()
  const run=box.run(cmd,3,()=>book,controller.signal,async(_,usage,config)=>{
    assert.deepEqual(config,{effort:'high',loop:true})
    return {get closed(){return closed},async close(){closed=true},async choose(input){
      assert(!JSON.stringify(input).includes('UNSELECTED'))
      await pause
      return JSON.stringify(ask)
    }}
  })
  assert.deepEqual(box.status(cmd.task),{task:cmd.task,sequence:1,stage:'intake'})
  assert.throws(()=>box.status(randomUUID()))
  assert.throws(()=>mailbox().status(cmd.task))
  await assert.rejects(box.run(cmd,3,()=>book,signal()))
  await Promise.resolve()
  controller.abort()
  resume()
  await assert.rejects(run)
  assert(closed)
  assert.throws(()=>box.status(cmd.task))
})
test('capability checks reject changed evidence, expired notes, spoofed flags and cancellation at every boundary',async()=>{
  for(const change of [{approved:false},{task:'bad'},{ids:[randomUUID()]},{external:true},{reasoning:{}},{role:'judge'}]){
    const {cmd,book,box}=setup()
    await assert.rejects(box.run({...cmd,...change} as Request,3,()=>book,signal()))
  }
  for(const index of [1,2,3,4,5])for(const action of ['expiry','pause','revision','edit','cancel']){
    const {cmd,book,box}=setup()
    const c=new AbortController()
    let count=0
    const mutate=()=>{
      if(++count!==index)return
      if(action==='expiry')book.notes[0].expires=Date.now()-1
      if(action==='pause')book.notes[0].paused=true
      if(action==='edit')book.notes[0].text='Changed'
      if(action==='revision')book.revision++
      if(action==='cancel')c.abort()
    }
    const replies=[ask,choose('local'),draft,accepted]
    await assert.rejects(box.run(cmd,3,()=>book,c.signal,async()=>({
      closed:false,async close(){mutate()},async choose(input){
        assert(!JSON.stringify(input).includes('UNSELECTED'))
        mutate()
        return JSON.stringify(replies.shift())
      }
    })))
    assert.throws(()=>box.status(cmd.task))
  }
})
test('private role messages reject stale, substituted, oversized and out-of-scope responses',async()=>{
  const {conversation}=await import('../src/agent-messages.ts')
  const task=randomUUID()
  for(const override of [{from:'doer' as const},{task:randomUUID()},{sequence:0},{output:'a'.repeat(65537)},{approve:true}]){
    const send=conversation(async message=>{
      assert.deepEqual(message,{type:'reason.request',task,to:'judge',sequence:1,job:{test:true}})
      return {type:'reason.result',task,sequence:1,from:'judge',output:'{}',...override} as const
    },signal(),task)
    await assert.rejects(send('judge',{test:true}))
  }
})

test('published role scores retain only route labels, flags and counters for both banks',async()=>{
  const {readFileSync}=await import('node:fs')
  const {routes}=await import('../src/dispatch.ts')
  const labels=new Set<string>([...routes,'talk','tool','error'])
  for(const [file,size,arms] of [
    ['dispatch',24,['off','high','talker','judge','doer','reviewer','all','fastJudge','twoRoles']],
    ['dispatch-transfer',10,['high','twoRoles','all']]
  ] as const){
    const data=JSON.parse(readFileSync(new URL('./fixtures/'+file+'-scores.json',import.meta.url),'utf8'))
    assert.deepEqual(Object.keys(data).sort(),['hash','scores','usage'])
    assert.match(data.hash,/^[a-f0-9]{64}$/)
    assert.deepEqual(data.scores.map((a:{arm:string})=>a.arm),arms)
    assert.deepEqual(Object.keys(data.usage).sort(),['grading','roles'])
    for(const usage of [data.usage.grading,data.usage.roles]){
      assert.deepEqual(Object.keys(usage).sort(),['calls','input','ms','output','reasoning'])
      assert(Object.values(usage).every(Number.isSafeInteger))
    }
    for(const {arm,rows,peakKiB,...rest} of data.scores){
      assert.deepEqual(rest,{})
      const local=arm==='off'||arm==='high'
      assert(local?Number.isSafeInteger(peakKiB):peakKiB===undefined)
      assert.equal(rows.length,size)
      for(const {first,route,asks,externalSuggestion,solved,calls,...timing} of rows){
        assert(labels.has(first)&&labels.has(route))
        assert.equal(asks,route==='owner')
        assert.equal(externalSuggestion,['peer','compute'].includes(route))
        assert(solved===undefined||typeof solved==='boolean')
        assert(Number.isSafeInteger(calls))
        assert.deepEqual(Object.keys(timing).sort(),local?['input','ms','output']:[])
        assert(Object.values(timing).every(Number.isSafeInteger))
      }
    }
  }
})
