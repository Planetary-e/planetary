import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {paired} from '../intelligence/compare.ts'
import {generate} from './district.ts'
import {plan} from './recovery.ts'
import {assess} from './iterations.ts'
import {verifyEngine} from './compat.ts'
import {load,protocol,type Study} from './study.ts'
import {simulate,type Availability} from './simulate.ts'

const limit:Availability={optIn:.7,lag:2,holdBusy:false,floor:0}
const commitments={...limit,holdBusy:true}
const guarded={...commitments,floor:.8,retriesOnly:true,keepTies:true}
const balanced={...guarded,oneTie:true}
const timed={...commitments,withTime:true}
const arms:Record<string,Availability>={
  limit,commitments,guarded,balanced,timed,
  delayed:{...timed,lag:10},
  fewer:{...timed,optIn:.5},
  timingOnly:{...timed,optIn:0},
  slow:{...balanced,lag:10},
  half:{...balanced,optIn:.5},
  guardOnly:{...guarded,optIn:0},
  retries:{...commitments,floor:.8,retriesOnly:true},
  strict:{...commitments,floor:.8}
}
const signals=load()
const prior:Study=JSON.parse(readFileSync('benchmarks/community-v1.json','utf8'))
verifyEngine(prior.protocol,protocol())
assert.equal(prior.signals,createHash('sha256').update(JSON.stringify(signals)).digest('hex'))
const reference=JSON.parse(readFileSync('benchmarks/community-backup-v1.json','utf8'))[0].rows
function district(seed:number,groups:string[]){
  const city=generate(seed)
  const {held,goals}=plan(city,signals,{scope:'none',rate:0,wait:true})
  const open=goals.filter(g=>!held.has(g.id))
  const run=(availability?:Availability)=>simulate({...city,goals:open},
    {...signals,ask:signals.ask.map(()=>false)},'rotate',{backup:{approval:.8,delay:2},availability})
  const original=run()
  const bits=(m:typeof original,size=0)=>m.metrics.map((v,i)=>v.success&&(!size||open[i].roles.length===size))
  function summarize(m:typeof original){
    const sum=(k:'contacts'|'busy'|'wrong'|'declines'|'withdrawals')=>m.metrics.reduce((s,v)=>s+v[k],0)
    const count=(size=0)=>bits(m,size).filter(Boolean).length
    return {done:count(),one:count(1),two:count(2),three:count(3),contacts:sum('contacts'),
      busy:sum('busy'),wrong:sum('wrong'),declines:sum('declines'),withdrawals:sum('withdrawals'),
      extra:m.metrics.filter(v=>v.contacts===4).length,
      top:[...m.loads].sort((a,b)=>b-a).slice(0,Math.ceil(city.volunteers.length/10)).reduce((a,b)=>a+b,0)}
  }
  const base=summarize(original)
  const old=reference.find((r:{seed:number})=>r.seed===seed)
  if(old)assert.deepEqual([base.done,base.three,base.extra,base.contacts,base.busy,base.wrong],
    [old.all.current,old.three.current,old.extra,old.after.contacts,old.after.busy,old.after.wrong])
  const comparisons=groups.map(label=>{
    assert(Object.hasOwn(arms,label))
    const result=run(arms[label])
    for(const [i,g] of open.entries()){
      if(g.mail)assert.deepEqual(result.metrics[i],original.metrics[i])
      assert(result.metrics[i].contacts<=(g.roles.length===3&&!g.mail?4:3))
    }
    const change=paired(bits(original),bits(result))
    const teams=paired(bits(original,3),bits(result,3))
    return [label,{...summarize(result),gained:change.gained,lost:change.lost,threeGained:teams.gained,threeLost:teams.lost}] as const
  })
  return {seed,n:goals.length,n3:goals.filter(g=>g.roles.length===3).length,base,arms:Object.fromEntries(comparisons)}
}
function evaluate(mode:string,groups:string[]){
  assert(['original','fresh','confirm'].includes(mode)&&groups.length)
  const seeds=mode==='original'?[...prior.results,...prior.followup].map(r=>r.seed):
    Array.from({length:12},(_,i)=>(mode==='fresh'?40001:50001)+i)
  return seeds.map(seed=>district(seed,groups))
}
const design={
  original:['limit','commitments','retries','strict','guarded','guardOnly','balanced','timed'],
  fresh:['balanced','slow','half','guardOnly'],
  confirm:['timed','delayed','fewer','timingOnly','commitments']
}
type Rows=ReturnType<typeof evaluate>
function report(rows:Rows,labels:string[]){
  const n=rows.reduce((s,r)=>s+r.n,0),n3=rows.reduce((s,r)=>s+r.n3,0)
  console.log(n,'goals including',n3,'three-role')
  const stats=(key?:string)=>{
    const get=(r:Rows[number])=>key?r.arms[key]:r.base
    const total=(field:keyof Rows[number]['base'])=>rows.reduce((s,r)=>s+get(r)[field],0)
    return {done:total('done'),three:total('three'),contacts:total('contacts'),busy:total('busy'),wrong:total('wrong')}
  }
  const base=stats()
  console.log('baseline',base)
  for(const name of labels){
    const current=stats(name)
    const wins={done:0,three:0,contacts:0,wrong:0}
    for(const {base,arms} of rows){
      const a=arms[name]
      assert.equal(a.done-base.done,a.gained-a.lost)
      assert.equal(a.three-base.three,a.threeGained-a.threeLost)
      for(const field of Object.keys(wins) as (keyof typeof wins)[]){
        if((a[field]-base[field])*(field==='contacts'||field==='wrong'?-1:1)>0)wins[field]++
      }
    }
    const {win,benefits,harms}=assess(base,current,n,n3,wins)
    console.log(name,current,win?'PASS':'MISS',benefits.join(','),'harms',harms.join(',')||'none')
  }
}
if(import.meta.main&&['--verify','--report'].includes(process.argv[2])){
  const recorded:Record<string,Rows>=JSON.parse(readFileSync('benchmarks/community-availability-v1.json','utf8'))
  const seen=new Set<number>()
  for(const [name,labels] of Object.entries(design)){
    const rows=recorded[name]
    assert.equal(rows.length,12)
    for(const r of rows){
      assert(!seen.has(r.seed))
      seen.add(r.seed)
      assert.deepEqual(Object.keys(r.arms),labels)
    }
    if(process.argv[2]==='--verify')assert.deepEqual(evaluate(name,labels),rows)
    console.log(name)
    report(rows,labels)
  }
}else if(import.meta.main){
  const [mode,...groups]=process.argv.slice(2)
  console.log(JSON.stringify(evaluate(mode,groups)))
}
