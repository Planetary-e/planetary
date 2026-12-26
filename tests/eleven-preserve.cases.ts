import {pastedRows} from '../src/tools/pasted-rows.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {projectWork} from '../src/eight/work.ts'
import {blankView,batch,reviewView,recent} from '../src/eight/tool-discovery.ts'
import type {ProjectTurn} from '../src/eight/mac-roles.ts'
import {formatJob} from '../src/qwen.ts'
import {suggestBlank,suggestView,projectRows} from '../src/tools/record-view.ts'
import {personal} from '../scripts/eleven-personal.ts'
import {controls,owners} from '../scripts/eleven-preserve.ts'

const rule={name:'Light parcels',id:'parcel',field:'mass',op:'before',value:4}
function turn(n:number):ProjectTurn{
  const a=[{parcel:'X'+n,mass:n},{parcel:'Y'+n,mass:6+n}]
  return {at:n,answer:'X'+n,message:'Check these '+JSON.stringify(a),route:'approved',source:'chatgpt'}
}
const signal=new AbortController().signal
const pair=[turn(1),turn(2)],message=turn(3).message
async function review(feedback:string,answer='X3',sources:ProjectTurn[]=pair){
  const steps:string[]=[]
  const result=await projectWork(message,()=>{},undefined,'off',false,true,sources)({
    signal,check:()=>{},route:'local',evidence:{objective:message,knowledge:[]},
    async send(role){
      steps.push(role)
      return JSON.stringify(role==='doer'?{action:'answer',proposal:answer,evidence:'none',question:'none',next:'none'}:
        {decision:'accept',feedback})
    }
  })
  assert.deepEqual(steps,['doer','reviewer'])
  assert.equal(result.text,answer)
  return result.work?.software
}
test('An accepted answer survives an invalid, ambiguous or absent optional proposal',async()=>{
  for(const feedback of ['none','{invalid',JSON.stringify({...rule,guest:['mass']}),JSON.stringify({...rule,op:'eval'}),
    JSON.stringify({...rule,value:3}),JSON.stringify({...rule,id:'unknown'}),JSON.stringify({...rule,name:'x'.repeat(300)})]){
    assert.equal(await review(feedback),undefined)
  }
  assert.equal(await review(JSON.stringify(rule),'X3 and maybe Y3'),undefined)
  assert.equal(await review(JSON.stringify(rule),'X3',[{...turn(1),answer:'Y1'},turn(2)]),undefined)
})
test('A proposal replays three distinct inputs and leaves the new operation empty and private',async()=>{
  const tool=await review(JSON.stringify(rule))
  assert.equal(tool?.program.runtime,'records-1')
  assert.equal(tool.learnedFrom?.length,2)
  assert.deepEqual(tool.example,{parcel:'Example',mass:0})
  assert(!JSON.stringify(tool).includes('X1'))
  assert.deepEqual(projectRows(tool.program,{rows:[{parcel:'Fresh',mass:3},{parcel:'At boundary',mass:4}]})[0].rows,
    [{parcel:'Fresh',mass:3}])
  assert(!recent(pair,message,3,'other'))
  assert(!recent(pair,message,8*86400000,'approved'))
  const cancelled=AbortSignal.abort()
  await assert.rejects(reviewView(pair,message,'X3',JSON.stringify(rule),cancelled))
})
test('The study stops at unavailable usage and never discloses a previous owner',async()=>{
  for(const trial of [controls,personal]){
    let calls=0
    await assert.rejects(trial(async job=>{
      assert(job.messages[0].content.includes(trial===controls?owners()[0].messages[0]:JSON.stringify(owners()[0].messages[0])))
      calls++
      throw Error('Unavailable')
    },()=>{}),/Unavailable/)
    assert.equal(calls,1)
  }
})
test('A malformed optional feedback object cannot block a valid acceptance',async()=>{
  assert.equal(await review(rule as unknown as string),undefined)
})
test('Empty batches must be explicit, unambiguous and consistent with the proposed filter',async()=>{
  const text='Which? '+JSON.stringify([{parcel:'X4',mass:4},{parcel:'Y4',mass:9}])
  const tool=await reviewView(pair,text,'NONE',JSON.stringify(rule),signal)
  assert(tool.learnedFrom)
  await assert.rejects(reviewView(pair,text.replace('X4','NONE'),'NONE',JSON.stringify(rule),signal))
  await assert.rejects(reviewView(pair,text.replace('mass":4','mass":1'),'NONE',JSON.stringify(rule),signal))
})

test('A clipboard check uses all or none of the range, without executing pasted content',()=>{
  const fields={parcel:'string',mass:'number',booked:'boolean'} as const
  const headers='mass\tparcel\tbooked\r\n'
  const sample='3.7\t=SUM(1)\tYES\r\n'
  assert.deepEqual(pastedRows(fields,headers+sample),[{parcel:'=SUM(1)',mass:3.7,booked:true}])
  for(const s of ['mass\tmass\tbooked\n1\t2\tyes','mass\tparcel\tother\n1\tB\tfalse',
    headers,headers+sample.repeat(101),headers+'1\t'+'é'.repeat(450)+'\ttrue\n'+('3\t'+'é'.repeat(450)+'\tyes\n').repeat(19),
    ...['\tX\tyes','1\tX','1e9\tX\tno','3kg\tX\tyes','0\tX\t?','0\t\ttrue','1\tX\tno\tmore',
      '9007199254740993\tX\tno','1\t"hello\ttrue'].map(bad=>headers+sample+bad)]){
    assert.throws(()=>pastedRows(fields,s))
  }
})

test('Plain tabular conversations retain identifiers and replay the same approved operation',async()=>{
  const question=(n:number)=>'Which parcels weigh below four? parcel,mass X'+n+','+n+' Y'+n+',7'
  const turns=pair.map((t,i)=>({...t,message:question(i+1)}))
  const view=await reviewView(turns,question(3),'X3',JSON.stringify(rule),signal)
  assert.deepEqual(view.program.fields,{parcel:'string',mass:'number'})
  assert.deepEqual(projectRows(view.program,{rows:batch('New batch parcel,mass Z,4 Q,2')!})[0].rows,[{parcel:'Q',mass:2}])
  assert.deepEqual(batch('Which? ref,seen 001,true 002,false'),[{ref:'001',seen:true},{ref:'002',seen:false}])
  for(const text of ['a,b X,1','a,a X,1 Y,2','__proto__,a X,1 Y,2','a,b "X",1 Y,2','a,b X,1 Y,',
    'a,b X,1 Y,2 extra','a,b X,1 Y,2,3','a,b X,1 Y,2 [','a,b X,1 Y,2 Z,','a,b X,1 Y,2 K,foo bar']){
    assert.equal(batch('Question '+text),undefined)
  }
  await assert.rejects(reviewView(turns,question(3).replace('X3,3','X3,3kg'),'X3',JSON.stringify(rule),signal))
})

test('A proposed blank view never receives guest authority, records, executable content or side effects',async()=>{
  const idea={name:'Open loans',fields:{item:'string',returned:'boolean'},field:'returned',op:'is',value:false}
  const create=(spec:object)=>blankView(pair,JSON.stringify(spec),signal)
  const tool=await create(idea)
  const contains=await create({...idea,field:'item',op:'contains',value:'a'})
  assert.equal(contains.program.runtime,'records-1')
  assert.deepEqual(tool.example,{item:'Example',returned:false})
  assert.equal(tool.learnedFrom?.length,2)
  assert.equal(JSON.parse(tool.program.code).guest,undefined)
  assert(!JSON.stringify(tool).includes('X1'))
  for(const unsafe of [{groupBy:'unknown'},{groupBy:'returned'},{groupBy:null},{guest:['item']},{fields:{returned:'boolean'}},{code:'bad'},{records:[]},{value:1},{op:'eval'},
    {fields:{constructor:'string',returned:'boolean'}},{name:'x'.repeat(310)}]){
    await assert.rejects(create({...idea,...unsafe}))
  }
  await assert.rejects(blankView(pair,JSON.stringify(idea),AbortSignal.abort()))
})

test('Optional feedback preserves the specialist choice only on an authorized reviewer request',()=>{
  for(const prompt of [suggestBlank,suggestView]){
    for(const consult of [true,false]){
      const instructions=prompt+(consult?' For a distinct expert question you may set decision to consult.':'')
      const job=formatJob({reflection:true,instructions,data:'{}'})
      const props=JSON.parse(JSON.stringify(job.response_format.json_schema.schema.properties))
      assert.equal(props.decision.enum.includes('consult'),consult)
      assert.match(props.feedback.description,/optional view/)
    }
  }
})
