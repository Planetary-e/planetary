import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatch,type Engine,type Role} from '../src/dispatch.ts'
import {projectWork} from '../src/eight/work.ts'
import {decision,method,qualified,type Strategy,type Calibration} from '../src/eight/strategy.ts'

const model={model:'fiction',effort:'high'}
const fixed:Strategy={...model,policy:'fixed'}
const profile:Calibration={...model,method,trials:['one','two','three'].map(id=>({id,family:'compose',passed:true}))}
const learned:Strategy={...model,policy:'learned',profile}

async function turn(strategy:Strategy,first:string,message='Make a label for the writing room.',revise=false){
  const calls:Role[]=[]
  const engine=(name:Role):Engine=>({async choose(){
    calls.push(name)
    if(name==='judge')return first
    if(name==='reviewer')return revise&&calls.length===2?'{"decision":"revise","feedback":"Use a shorter title"}':'{"decision":"accept","feedback":"none"}'
    if(name==='doer')return '{"action":"answer","proposal":"Quiet area","evidence":"Supplied information","question":"none","next":"none"}'
    throw Error('Unexpected intake')
  }})
  const result=await dispatch({talker:engine('talker'),judge:engine('judge'),doer:engine('doer'),reviewer:engine('reviewer')},
    ()=>({objective:message,knowledge:[]}),new AbortController().signal,()=>{},undefined,undefined,
    {strategy,message,reply(){assert.fail()},work:projectWork(message,()=>{},undefined,'off',true,true)})
  return {calls,result}
}
const choice=(route:string,answer='',question='')=>JSON.stringify({route,answer,question})

test('Model-directed work uses one judgment, preserving arithmetic and the original review loop',async()=>{
  assert.deepEqual((await turn(learned,'','16 * 3')).calls,[])
  const answer=choice('compose','Writing room')
  assert.deepEqual((await turn(fixed,answer)).calls,['judge','reviewer'])
  assert.deepEqual((await turn(learned,answer)).calls,['judge'])
  const revised=await turn(learned,choice('verify','Writing room'),'Make a label.',true)
  assert.deepEqual(revised.calls,['judge','reviewer','doer','reviewer'])
  assert.equal(revised.result.text,'Quiet area')
  assert.deepEqual((await turn(learned,choice('local'))).calls,['judge','doer','reviewer'])
  assert.deepEqual((await turn(fixed,choice('edit','Short title'))).calls,['judge'])
  assert.deepEqual((await turn(learned,choice('edit','Short title'))).calls,['judge','reviewer'])
})

test('Outcomes apply only within a matching configuration and can be withdrawn',()=>{
  assert(qualified(learned,'compose'))
  for(const entry of [{...learned,model:'other'},{...learned,effort:'medium'},{...learned,profile:undefined},
    {...learned,profile:{...profile,method:'obsolete'}},
    ...[profile.trials.slice(0,2),[...profile.trials,profile.trials[0]],
      [...profile.trials,{...profile.trials[0],id:'four',passed:false}]].map(trials=>({...learned,profile:{...profile,trials}}))])
    assert(!qualified(entry,'compose'))
  assert(!qualified(fixed,'compose'))
})

test('Strategy cannot grant permissions or promote an action to execution',async()=>{
  const question='Which audience?'
  const held=await turn(learned,choice('permission','',question),'Publish the notice.')
  assert.deepEqual(held.calls,['judge'])
  assert.equal(held.result.question,question)
  assert.match(held.result.text,/No action was taken/)
  assert(!held.result.work)
  for(const raw of [choice('send'),choice('compose','',question),choice('permission','sent'),choice('verify','x'.repeat(3201)),
    '{"route":"compose","answer":"Yes","question":"","approved":true}'])assert.throws(()=>decision(raw))
  const guard=await turn(learned,choice('compose','Proposed wording'),'Publish the notice.')
  assert.deepEqual(guard.calls,['judge','reviewer'])
  assert(!guard.result.work?.propose)
})

test('Revocation or changed inputs during first judgment discard the candidate without review',async()=>{
  for(const abort of [true,false]){
    let message='Write a headline.'
    const controller=new AbortController()
    const never:Engine={async choose(){assert.fail('stale task continued')}}
    await assert.rejects(dispatch({
      talker:never,doer:never,reviewer:never,judge:{async choose(){
        if(abort)controller.abort()
        else message='New task.'
        return choice('compose','Fictional headline')
      }}
    },()=>({objective:message,knowledge:[]}),controller.signal,()=>{},undefined,undefined,{
      strategy:learned,message,reply(){assert.fail()},work:async()=>assert.fail()
    }),abort?/abort/i:/Inputs changed/)
  }
})

test('EXP-168 calibration reproduces the fixed policy and cannot qualify the Mac provider default',async()=>{
  const {readFileSync}=await import('node:fs')
  const pinned:Calibration=JSON.parse(readFileSync(new URL('../benchmarks/eleven-calibration.json',import.meta.url),'utf8'))
  const measured:Strategy={model:'gpt-6.3-astra',effort:'high',policy:'learned',profile:pinned}
  for(const family of ['edit','compose'] as const){
    assert.equal(qualified(measured,family),qualified(fixed,family))
    assert(!qualified({...measured,effort:'provider-default'},family))
  }
  const answer=choice('edit','Writing room')
  assert.deepEqual((await turn(measured,answer)).calls,['judge'])
  const withdrawn={...pinned,trials:[...pinned.trials,{id:'correction',family:'edit' as const,passed:false}]}
  assert.deepEqual((await turn({...measured,profile:withdrawn},answer)).calls,['judge','reviewer'])
  assert.deepEqual((await turn(measured,answer)).calls,['judge'])
})
