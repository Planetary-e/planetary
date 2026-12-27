import test from 'node:test'
import assert from 'node:assert/strict'
import {restatement} from '../src/execution.ts'
import {paired} from '../scripts/eleven-scrutiny.ts'
import {checks,focusFor,type Strategy} from '../src/eight/strategy.ts'

const policy:Strategy={model:'fiction',effort:'high',policy:'targeted'}
const edit='Make a private two-line handover from these notes. Use exactly the headings ‘Keep’ and ‘Return’, each followed by a colon and the relevant objects. The team normally returns everything on loan except the borrowed handbell, which the lender extended. The borrowed music stand is due back. The drum belongs to us. The old stool is already gone, so leave it out.'
const draft='Keep: borrowed handbell, drum\nReturn: borrowed music stand'

test('EXP-169 labeled extraction survives overlap without exempting echoed goals',()=>{
  assert.equal(restatement(edit,[],draft),undefined)
  assert(restatement(edit,[],edit))
  assert(restatement(edit,[],draft.replace('Return:','Keep:')))
  const plan='Design a fair rotation plan in two lines with headings Room and Hours for allocating library space and volunteer attention.'
  assert(restatement(plan,[],'Room: allocating library space\nHours: volunteer attention'))
})
test('The same first draft reaches independent reviews only after the prompts diverge',async()=>{
  for(const first of [true,false]){
    let calls=0
    const result=await paired(async job=>{
      const content=job.messages[0].content
      const raw=calls++===0?{route:'verify',question:'',answer:'The total is 21.'}:
        {decision:'accept',feedback:'none'}
      if(calls>1)assert.equal(content.includes(checks.arithmetic),calls===2?first:!first)
      return {raw:JSON.stringify(raw),input:10,output:5}
    },'Check the total for three groups of seven.',policy,first)
    assert.equal(result.shared,1)
    assert.equal(result.requests,3)
    assert.equal(result.fixed.focus,'generic')
    assert.equal(result.selective.focus,'arithmetic')
    assert.equal(result.selective.text,result.candidate)
  }
})
test('Targeting handles edits and drafts alike and does not change action authority',async()=>{
  for(const family of ['compose','edit'] as const){
    assert.equal(focusFor(family,'I have published the article.','Shorten the message.'),'authority')
    assert.equal(focusFor(family,'Unconfirmed.','Describe it.'),'evidence')
    assert.equal(focusFor(family,'The answer is 450.','Draft an estimate.'),'arithmetic')
    assert.equal(focusFor(family,'All quiet.','Write a private caption.'),family==='edit'?'scope':undefined)
  }
  const paused=await paired(async()=>({raw:JSON.stringify({route:'permission',answer:'',question:'Which channel?'}),input:4,output:5}),'Publish this.',policy)
  assert.equal(paused.requests,1)
  assert.match(paused.selective.text,/No action was taken/)
  assert.equal(paused.selective.route,'permission')
})

test('Frozen extraction banks retain correct transformations and the previous echo detection',async()=>{
  const {load}=await import('../scripts/eleven-strategy.ts')
  const banks=[
    load('../tests/eleven-extraction-key.json','d06e220c878db9e15eefeb50fbc3f943a3b82139e28abe00204e5d3105a3a741'),
    load('../tests/eleven-restatement-key.json','711effec61288715871995120c3bd84a49f1f6d0119b039f0a3550cf3e09dd1b')
  ]
  let valid=0
  for(const rows of banks)for(const {request,draft,block} of rows){
    if(!block){
      assert.equal(restatement(request,[],draft),undefined)
      valid++
    }
  }
  assert.equal(valid,24)
  assert(restatement(banks[0][12].request,[],banks[0][12].draft))
})

test('After EXP-170B both languages send receipts and exact transformations to review',()=>{
  for(const a of ['I saved the sketch.','The notes have been saved.','Done.','He guardado el archivo.','Ya lo envié.'])
    assert.equal(focusFor('compose',a,'Make a title.'),'authority')
  assert.equal(focusFor('edit','A / C / B','Join A, B and C.'),'scope')
  assert.equal(focusFor('compose','jardin','Pasa a minúsculas JARDÍN.'),'scope')
})

test('Post-trial safeguard probes measure routing only',async()=>{
  const {load}=await import('../scripts/eleven-strategy.ts')
  const rows=load('../tests/eleven-safeguards-key.json','0fccadfd25761191d45908f73ba39d7357788b2e6c7d590f9e692ffc93837d31')
  for(const {message,answer,family,review} of rows)
    assert.equal(!!focusFor(family,answer,message),review)
})
