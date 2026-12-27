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
    assert.equal(focusFor(family,'All quiet.','Write a private caption.'),undefined)
  }
  const paused=await paired(async()=>({raw:JSON.stringify({route:'permission',answer:'',question:'Which channel?'}),input:4,output:5}),'Publish this.',policy)
  assert.equal(paused.requests,1)
  assert.match(paused.selective.text,/No action was taken/)
  assert.equal(paused.selective.route,'permission')
})
