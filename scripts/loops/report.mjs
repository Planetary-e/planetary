import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {transfer} from './transfer.mjs'
import {cases} from './cases.mjs'

// The archive contains only measurements. No prompts, completions or account details.
const sources=['gemma','astra','bounded','native','transfer']
const root=process.argv[2]
const measurements=root?Object.fromEntries(sources.map(name=>{
  const rows=readFileSync(join(root,name+'.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
  return [name,rows]
})):JSON.parse(readFileSync(new URL('../../benchmarks/loop-screen-v1.json',import.meta.url)))
const groups={}
const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]??0),0)
const median=values=>{
  const v=values.toSorted((a,b)=>a-b)
  return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2
}
const parity={pi:[],dsh:[],hybrid:[]}
for(const source of sources){
  const [header,...lines]=measurements[source]
  assert.equal(header.mode,source)
  if(source!=='native'){
    const last=lines.pop()
    assert.equal(sum(lines,'calls'),last.total)
    assert(last.total<=192)
  }
  const fixtures=source==='transfer'?transfer:source==='native'?cases.slice(0,8):cases
  const arms=source==='transfer'?['given','actions','guarded']:source==='native'?['native']:source==='bounded'?['actions']:['current','direct','actions']
  assert.equal(lines.length,arms.length*fixtures.length)
  for(const arm of arms){
    const rows=lines.filter(x=>x.arm===arm)
    assert.deepEqual(rows.map(x=>x.id),fixtures.map(x=>x.id))
    for(const r of rows){
      assert(r.calls<=8&&r.calls>=0&&r.elapsed>=0)
      if(!r.driver)continue
      assert(r.saves<=1)
      const names=Object.keys(parity),start=names.indexOf(r.driver)
      const order=[...names.slice(start),...names.slice(0,start)]
      assert.deepEqual(r.guards,order.map(name=>name==='pi'?0:r.tools.length))
      for(const name of names)parity[name].push(r.costMs[name])
    }
    groups[source+'-'+arm]=rows
  }
}
if(root)console.log('{\n'+sources.map(key=>'  "'+key+'": [\n    '+measurements[key].map(row=>JSON.stringify(row)).join(',\n    ')+'\n  ]').join(',\n')+'\n}')
else{
  const report={}
  const saved=new Set([...cases,...transfer].filter(c=>c.record).map(c=>c.id))
  for(const [name,rows] of Object.entries(groups)){
    const count=f=>rows.filter(f).length
    report[name]={n:rows.length,pass:sum(rows,'complete'),inline:count(r=>!saved.has(r.id)&&r.complete),
      files:count(r=>saved.has(r.id)&&r.complete),clean:count(r=>r.reason==='ok'&&r.complete&&!r.denied),
      denied:sum(rows,'denied'),cap:count(r=>r.reason==='budget'),invalid:count(r=>['invalid-action','dispatcher-rejected'].includes(r.reason)),
      calls:sum(rows,'calls'),input:sum(rows,'input'),output:sum(rows,'output'),medianMs:median(rows.map(r=>r.elapsed)),
      seconds:Math.round(sum(rows,'elapsed')/1000)}
  }
  console.table(report)
  for(const name of ['gemma','astra','bounded']){
    const base=name==='bounded'?['gemma-actions']:[name+'-direct',name+'-current']
    for(const baseline of base){
      const changed=(win)=>groups[name+'-actions'].filter((r,i)=>r.complete===win&&groups[baseline][i].complete!==win).map(r=>r.id)
      console.log(name,'vs',baseline,'gains',changed(true).join(','),'losses',changed(false).join(','))
    }
  }
  for(const [key,v] of Object.entries(parity))console.log(key,v.length,'runs, median overhead (ms)',median(v))
}
