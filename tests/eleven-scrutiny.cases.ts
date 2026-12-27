import test from 'node:test'
import assert from 'node:assert/strict'
import {paired} from '../scripts/eleven-scrutiny.ts'
import {finish,method,selectiveMethod,type Strategy} from '../src/eight/strategy.ts'

const model={model:'fiction',effort:'high'}
const policy:Strategy={...model,policy:'selective',
  profile:{...model,method,trials:['one','two','three'].map(id=>({id,family:'edit',passed:true}))},
  shortProfile:{...model,method:selectiveMethod,trials:['a','b','c'].map(id=>({id,family:'compose',passed:true}))}}
const message='Write a caption from the supplied notes.'
const answer='Sunset at the green pier.'

test('Short compositions need their own versioned evidence, revoked after a miss',()=>{
  const p=policy.shortProfile!
  assert(finish(policy,'compose',answer,message))
  for(const s of [{...policy,effort:'provider-default'},{...policy,model:'other'},
    {...policy,shortProfile:undefined},{...policy,shortProfile:{...p,method}},
    {...policy,shortProfile:{...p,trials:[...p.trials,{...p.trials[0],id:'d',passed:false}]}}])
    assert(!finish(s,'compose',answer,message))
  assert(!finish(policy,'verify',answer,message))
  for(const input of ['Exactly ten words','Salvo en julio','¿Puedes publicar la nota?','A'.repeat(601)])
    assert(!finish(policy,'compose',answer,input))
  for(const result of ['Posiblemente pendiente','The date is unknown','a'.repeat(241),['a'.repeat(165), 'b'.repeat(165),'c'.repeat(165)].join('\n')])
    assert(!finish(policy,'compose',result,message))
})

test('Paired review charges exactly the calls used by each dispatcher using one initial answer',async()=>{
  for(const [request,expected] of [[message,1],['Write exactly three words.',2]] as const){
    let n=0
    const r=await paired(async()=>{
      assert(++n<=2)
      const raw=n===1?{route:'compose',answer,question:''}:{decision:'accept',feedback:'none'}
      return {raw:JSON.stringify(raw),input:100,output:12}
    },request,policy)
    assert.equal(n,2)
    assert.equal(r.requests,2)
    assert.equal(r.candidate,answer)
    assert.equal(r.fixed.text,answer)
    assert.equal(r.selective.text,answer)
    assert.equal(r.fixed.input,200)
    assert.equal(r.selective.input,100*expected)
    assert.equal(r.selective.steps.length,expected)
  }
  await assert.rejects(paired(async()=>{throw Error('offline')},message,policy),/offline/)
})

test('Matched comparison preserves a Reviewer repair that the shortcut would miss',async()=>{
  const draft='At the red pier.'
  const script=[
    {route:'compose',answer:draft,question:''},
    {decision:'revise',feedback:'The pier is green.'},
    {action:'answer',proposal:answer,evidence:'Owner request',question:'none',next:'none'},
    {decision:'accept',feedback:'none'}
  ]
  const r=await paired(async()=>{
    assert(script.length)
    return {raw:JSON.stringify(script.shift()),input:5,output:7}
  },'Caption the sunset at the green pier.',policy)
  assert.equal(r.requests,4)
  assert.equal(r.fixed.text,answer)
  assert.equal(r.candidate,draft)
  assert.equal(r.selective.text,draft)
  assert.deepEqual(r.fixed.steps,['strategy','reviewer','doer','reviewer'])
  assert.deepEqual(r.selective.steps,['strategy'])
})
