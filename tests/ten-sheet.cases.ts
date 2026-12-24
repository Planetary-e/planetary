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
