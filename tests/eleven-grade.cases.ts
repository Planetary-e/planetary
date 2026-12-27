import test from 'node:test'
import assert from 'node:assert/strict'
import type {Definition} from '../src/tools/software.ts'
import type {View} from '../src/tools/record-view.ts'
import {gradeIds,gradeProgram} from './eleven-grade.ts'

function tool(fields:Definition['fields'],...views:View[]):Definition{
  return {version:1,runtime:'records-1',name:'Review',fields,
    code:JSON.stringify({purpose:'Compare fictional rows.',views})}
}
const initial:View={title:'Gaps',show:['orderCode'],where:{field:'shortfall',op:'atLeast',value:1}}
const changed:View={title:'Out of date',show:['orderCode'],where:{field:'quote_expired',op:'is',value:true}}
const fields={orderCode:'string',shortfall:'number',quote_expired:'boolean'} as const

test('Blind score · exact case, trimmed outer spaces, no duplicate or count-only credit',()=>{
  const ids=['R5','A2',' C8 ','H3']
  const score=(answers:string[])=>gradeIds({owner:1,day:23,ids:answers})
  assert.deepEqual(score(ids),{applicable:true,exact:true,reason:'exact'})
  for(const wrong of [[],[...ids,'C8'],['A2','C8','H3','r5'],['A2','C8','H3','ghost'],['C8','G8','K1','R5']]){
    assert.equal(score(wrong).applicable,true)
    assert.equal(score(wrong).exact,false)
  }
  for(const invalid of [['  '],null,[5],{},new Array(4)]){
    assert.equal(score(invalid as string[]).applicable,false)
  }
  assert.equal(gradeIds({owner:1,day:24 as 23,ids}).applicable,false)
  assert.equal(gradeIds({owner:3 as 0,day:23,ids}).applicable,false)
})

test('Blind score · fixed alias binding, no best-view selection or schema guessing',async()=>{
  const score=(program:Definition,day:23|25=23)=>gradeProgram({owner:1,day,program})
  const program=tool(fields,initial,changed)
  const grade=await score(program)
  assert(grade.applicable&&grade.exact&&!grade.fullSchema)
  const stale=await score(program,25)
  assert(stale.applicable&&!stale.exact)
  const changedGrade=await score(tool({...fields,part:'string',supplier:'string'},changed),25)
  assert(changedGrade.applicable&&changedGrade.exact&&changedGrade.fullSchema)
  for(const bad of [
    {...program,runtime:'quickjs-1',code:'for(;;){}'},
    {...program,code:'{'},
    {...program,version:2 as 1},
    tool({...fields,extra:'string'},initial),
    tool({...fields,shortfall:'string'},initial),
    tool({...fields,order_id:'string'},initial),
    tool(fields,{...initial,show:['shortfall']},changed),
    tool(fields,initial,{...changed,show:['otherOwner']})
  ]){
    const failure=await score(bad)
    assert(!failure.applicable&&!failure.exact)
  }
})

test('Blind score · owner separation and literal values',async()=>{
  const view:View={title:'Outstanding',show:['client_ref'],where:{field:'nextStepOwner',op:'is',value:'me'}}
  const input={client_ref:'string',nextStepOwner:'string'} as const
  const program=tool(input,view)
  assert((await gradeProgram({owner:0,day:23,program})).exact)
  assert(!(await gradeProgram({owner:1,day:23,program})).applicable)
  const other=tool(input,{...view,where:{...view.where!,value:'Me'}})
  const mixed=await gradeProgram({owner:0,day:23,program:other})
  assert(mixed.applicable&&!mixed.exact)
  const deadline=tool({ref:'string',days_left:'number'},{title:'Later',show:['ref'],
    where:{field:'days_left',op:'atLeast',value:10}})
  assert((await gradeProgram({owner:2,day:25,program:deadline})).exact)
})
