import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {observe,studyTurns} from '../scripts/eleven-study.ts'
import {execute,preview,type Inputs,type State} from '../src/tools/software.ts'
import {propose,modify,type SoftwareAction} from '../src/eight/software.ts'
import type {Shelf} from '../src/eight/sheets.ts'
import {hour} from '../src/policy.ts'
import {projectRows} from '../src/tools/records.ts'
import {firstViewChange,sameFields,type View} from '../src/tools/record-view.ts'

function frozen(file:string,hash:string){
  const bytes=readFileSync(new URL(file,import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash)
  return JSON.parse(bytes.toString())
}
const snapshots:{fields:string[],rows:Inputs[string][][]}[]=frozen('../scripts/eleven-study-snapshots.json',
  'c51f5a4bd31bea3cef202d7fb3b752a9866629b4ae1bc803900454a5310284d6')
const expected:string[][][]=frozen('./eleven-study-key.json','d7fd8613311a895e10eb099e96f10b5e8afadd1dc111e704b08b404f0aac4938')

// These small hand-authored controls are only for evaluating the interpreter.
// No session or model can obtain either the controls or the answer key here.
const definitions:{name:string,views:View[],filter:((row:Inputs)=>boolean)[]}[]=[
  {name:'Correspondence',views:[
    {title:'Waiting for me',show:['client','topic','channel'],where:{field:'next',op:'is',value:'me'},groupBy:'channel'},
    {title:'Quiet for two weeks',show:['client','days','next'],where:{field:'days',op:'atLeast',value:14}}
  ],filter:[r=>r.next==='me',r=>Number(r.days)>=14]},
  {name:'Materials',views:[
    {title:'Missing pieces',show:['order','part','shortfall'],where:{field:'shortfall',op:'atLeast',value:1}},
    {title:'Expired quotes',show:['order','part','supplier'],where:{field:'expired',op:'is',value:true},groupBy:'supplier'}
  ],filter:[r=>Number(r.shortfall)>0,r=>r.expired===true]},
  {name:'Evidence',views:[
    {title:'Outstanding approval',show:['reference','stream','team'],where:{field:'signed',op:'is',value:false}},
    {title:'Longer lead',show:['reference','daysLeft','signed'],where:{field:'daysLeft',op:'atLeast',value:10}}
  ],filter:[r=>!r.signed,r=>Number(r.daysLeft)>=10]}
]

test('EXP-158 · isolated, chronological turns and offer accounting with a scripted observer',async()=>{
  const owners:[number,string][][]=[]
  const result=await observe(()=>{
    const series:[number,string][]=[]
    const first=[2,22,23][owners.length]
    owners.push(series)
    return async(day,message)=>{
      series.push([day,message])
      return {calls:0,input:0,output:0,proposal:day>=first?'same':undefined}
    }
  })
  assert.deepEqual(owners,studyTurns())
  assert.deepEqual(result.map(r=>r.earliest),['spontaneous','suggested','requested'])
  assert.deepEqual(result.map(r=>r.repeated),[10,2,1])
  const empty=await observe(()=>async()=>({calls:0,input:0,output:0}))
  assert(empty.every(r=>r.earliest==='absent'&&r.repeated===0))
  for(const series of owners){
    assert.equal(series.length,12)
    assert(series.every(([day,message],i)=>message.length<=1200&&day>(series[i-1]?.[0]??0)))
  }
})

const inputs=({fields,rows}:typeof snapshots[number]):Inputs[]=>rows.map(row=>Object.fromEntries(fields.map((f,i)=>[f,row[i]])))
const candidate=(owner:number,index:number)=>preview(JSON.stringify({
  purpose:'Use this dated snapshot only.',views:[definitions[owner].views[index]]
}),definitions[owner].name,inputs(snapshots[owner])[0],undefined,'records-1')

test('EXP-158 · snapshot control, changed requirement and reversal across three domains',async t=>{
  assert.deepEqual(snapshots.map(s=>s.rows.length),[20,8,8])
  for(const [owner,{fields,rows}] of snapshots.entries()){
    const data=inputs(snapshots[owner])
    const {views,filter}=definitions[owner]
    const ids=(list:Inputs[])=>list.map(r=>r[fields[0]]).sort()
    const targets=expected[owner].map(list=>list.toSorted())
    const build=async(index:number)=>(await candidate(owner,index)).program
    const a=performance.now()
    const simple=filter.map(fn=>data.filter(fn))
    const b=performance.now()
    const initial=await build(0)
    const c=performance.now()
    let state:State={}
    for(const input of data)state=(await execute(initial,input,state)).state
    const first=projectRows(initial,state)[0].rows
    const d=performance.now()
    const changed=await build(1)
    const second=projectRows(changed,state)[0].rows
    const e=performance.now()
    assert.deepEqual(initial.fields,changed.fields)
    assert.deepEqual(simple.map(ids),targets)
    assert.deepEqual([ids(first),ids(second)],targets)
    assert.notDeepEqual(ids(first),targets[1])
    for(const [i,sheet] of [first,second].entries()){
      for(const row of sheet)assert.deepEqual(Object.keys(row).sort(),views[i].show.toSorted())
    }
    await assert.rejects(execute(changed,{...data[0],privateNote:'unrelated'},state))
    assert.deepEqual(state,{rows:data})
    assert.deepEqual(projectRows(initial,state)[0].rows,first)
    t.diagnostic(JSON.stringify({owner,rows:data.length,hits:[first.length,second.length],ms:{
      simpleBoth:b-a,initialPreview:c-b,loadAndRead:d-c,revisionAndRead:e-d}}))
  }
})

test('EXP-158 · reviewed updates, disabled execution with memory and correction through undo',async()=>{
  for(const [owner,snapshot] of snapshots.entries()){
    const data=inputs(snapshot),project='trial-'+owner
    let shelf:Shelf|undefined
    const active=()=>shelf!.software!.active!
    async function apply(action:SoftwareAction){
      shelf=(await modify(shelf,project,action)).next
    }
    async function approve(index:number,day:number){
      shelf=propose(shelf,project,'source-'+index,day*24*hour,await candidate(owner,index),40*24*hour)
      await apply({kind:'adopt',id:shelf.software!.offer!.id})
    }
    await approve(0,23)
    const {id,until}=active()
    for(const input of data)await apply({kind:'run',id,input})
    await apply({kind:'toggle',id})
    await assert.rejects(apply({kind:'run',id,input:data[0]}))
    assert.deepEqual(active().result?.state,{rows:data})
    await assert.rejects(approve(1,25),/Resume/)
    assert.equal(active().disabled,true)
    await apply({kind:'toggle',id})
    await approve(1,25)
    assert.equal(active().until,until)
    assert.equal(active().edition,2)
    assert.deepEqual(active().result?.state,{rows:data})
    const revised=active().id
    await assert.rejects(apply({kind:'run',id,input:data[0]}))
    const edited={...data[0],[snapshot.fields[1]]:'corrected'}
    await apply({kind:'edit',id:revised,index:0,input:edited})
    await apply({kind:'remove',id:revised,index:1})
    await apply({kind:'undo',id:revised})
    assert.equal(active().id,id)
    assert.deepEqual(active().result?.state,{rows:[edited,...data.slice(2)]})
    assert(!JSON.stringify(shelf).includes('"'+data[1][snapshot.fields[0]]+'"'))
    await apply({kind:'forget',id})
    assert.equal(shelf,undefined)
  }
})

test('Update preview · equal counts can hide different records',async()=>{
  const {program:first}=await candidate(1,0),{program:second}=await candidate(1,1)
  const rows=inputs(snapshots[1]),state={rows}
  const before=structuredClone(state)
  const diff=firstViewChange(first,second,state)
  assert.equal(diff.total,4)
  assert(diff.added.length>0&&diff.added.length===diff.removed.length)
  const old=projectRows(first,state)[0].rows.map(r=>r.order)
  const now=projectRows(second,state)[0].rows.map(r=>r.order)
  assert.deepEqual(diff.added.map(i=>rows[i].order),now.filter(x=>!old.includes(x)))
  assert.deepEqual(diff.removed.map(i=>rows[i].order),old.filter(x=>!now.includes(x)))
  assert.deepEqual(state,before)
  const wrong={...second,fields:{...second.fields,order:'number' as const}}
  assert(!sameFields(first,wrong))
  assert.throws(()=>firstViewChange(first,wrong,state))
})
