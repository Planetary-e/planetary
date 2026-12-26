import test from 'node:test'
import assert from 'node:assert/strict'
import {blankView,inspectView} from '../src/tools/record-transfer.ts'
import {preview} from '../src/tools/software.ts'
import {projectRows} from '../src/tools/record-view.ts'

test('Blank filter · only the approved projection, types and scalar check cross the boundary',async()=>{
  const example={person:'Donor',pieces:2}
  const create=(where:object)=>preview(JSON.stringify({purpose:'Donor instructions',guest:['pieces'],
    views:[{title:'Secret',show:['person'],where}]}),'Confidential',example,undefined,'records-1')
  const {program}=await create({field:'pieces',op:'atLeast',value:1})
  const rule=blankView(program,0)
  assert.deepEqual(rule,{version:1,types:['string','number'],column:1,show:[0],op:'atLeast',value:1})
  for(const where of [{field:'person',op:'is',value:'Donor'},{field:'pieces',op:'before',value:368}]){
    const bad=await create(where)
    assert.throws(()=>blankView(bad.program,0))
  }
  const input={reference:'Receiver',quantity:1}
  for(const change of [{show:[0,0]},{column:2},{types:['text','number']},{value:NaN},{op:'contains'},
    {value:'Donor'},{version:2},{guest:['pieces']},{authority:true},{script:'abc'}]){
    await assert.rejects(inspectView({...rule,...change} as typeof rule,input))
  }
  await assert.rejects(inspectView(rule,{quantity:1,reference:'Receiver'}))
  const local=await inspectView(rule,input)
  assert.deepEqual(projectRows(local.program,{rows:[input,{reference:'Other',quantity:0}]})[0].rows,[{reference:'Receiver'}])
  assert(!JSON.stringify(local).includes('Donor'))
})
