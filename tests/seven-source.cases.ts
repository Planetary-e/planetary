import test from 'node:test'
import assert from 'node:assert/strict'
import { draftSources } from '../src/objective/draft-source.ts'
import type { Note } from '../src/objective/contract.ts'

test('Drafting offers confirmed owner notes and current project facts in the approved context only',()=>{
  const base:Note={id:'a',text:'Tables',source:'Owner note',state:'confirmed',until:9000}
  const scoped:Note={...base,id:'b',category:'fact',source:'Project record',project:'here'}
  const evidence:Note[]=[base,scoped,{...base,id:'c',claim:{use:'inspect'} as Note['claim']},
    {...base,id:'d',text:'Other'},{...scoped,id:'e',project:'elsewhere'},
    {...base,id:'f',state:'outdated'},{...scoped,id:'g',state:'disputed'},
    {...base,id:'h',source:'Guest'},{...scoped,id:'i',category:'opinion'}]
  assert.deepEqual(draftSources({id:'here',evidence,pool:evidence,context:['Tables']}),[
    {id:'a',text:'Tables',source:'Owner note'},{id:'b',text:'Tables',source:'Project record'}])
  // A withdrawn person's name in the topic can exclude a record even when
  // its body is identical to another allowed record.
  assert.deepEqual(draftSources({id:'here',evidence:[{...scoped,topic:'withdrawn'}],pool:[base],context:['Tables']}),[])
})
