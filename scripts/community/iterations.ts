import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {paired} from '../intelligence/compare.ts'
import {verifyEngine} from './compat.ts'
import {generate} from './district.ts'
import {policies} from './policies.ts'
import {plan} from './recovery.ts'
import {simulate} from './simulate.ts'
import {load,protocol,type Study} from './study.ts'

type Stats={done:number,three:number,wrong:number,contacts:number,busy:number,late:number,declines:number,withdrawals:number}
type Measures=Pick<Stats,'done'|'three'|'wrong'|'contacts'>
export function assess(a:Measures,b:Measures,n:number,n3:number,wins:Measures){
  const total=(b.done-a.done)/n,team=(b.three-a.three)/n3
  const benefits=[
    total>=.0025&&wins.done>=11?'completion':'',
    team>=.005&&wins.three>=11?'team':'',
    b.wrong<=a.wrong*.9&&wins.wrong>=11?'precision':'',
    b.contacts<=a.contacts*.95&&wins.contacts>=11?'contacts':''
  ].filter(Boolean)
  const harms=[
    total<-.001?'completion':'',team<-.001?'team':'',
    b.contacts>a.contacts*1.01?'contacts':'',b.wrong>a.wrong*1.02?'wrong':'',
    b.wrong*a.contacts>a.wrong*b.contacts*1.02?'rate':''
  ].filter(Boolean)
  return {benefits,harms,win:!!benefits.length&&!harms.length}
}
function empty():Stats{return {done:0,three:0,wrong:0,contacts:0,busy:0,late:0,declines:0,withdrawals:0}}
const fields=Object.keys(empty()) as (keyof Stats)[]
export function compare(from:string,to:string,fresh=false){
  const prior:Study=JSON.parse(readFileSync('benchmarks/community-v1.json','utf8'))
  verifyEngine(prior.protocol,protocol())
  const signals=load()
  assert.equal(prior.signals,createHash('sha256').update(JSON.stringify(signals)).digest('hex'))
  assert(Object.hasOwn(policies,from)&&Object.hasOwn(policies,to))
  const a=empty(),b=empty(),wins=empty()
  let n=0,n3=0,gained=0,lost=0,threeGained=0,threeLost=0
  const districts=[]
  const frozen=[...prior.results,...prior.followup].map(r=>r.seed)
  assert.equal(new Set(frozen).size,12)
  for(const seed of fresh?Array.from({length:12},(_,i)=>20001+i):frozen){
    if(fresh)assert(!frozen.includes(seed))
    const city=generate(seed)
    const {goals,held}=plan(city,signals,{wait:true,scope:'none',rate:0})
    const open=goals.filter(g=>!held.has(g.id))
    n+=goals.length
    n3+=goals.filter(g=>g.roles.length===3).length
    function run(name:string,total:Stats){
      const run=simulate({...city,goals:open},{...signals,ask:signals.ask.map(()=>false)},'rotate',policies[name])
      const stats=empty()
      for(const [i,m] of run.metrics.entries()){
        assert(m.contacts<=3)
        if(m.success){
          stats.done++
          if(open[i].roles.length===3)stats.three++
        }
        stats.wrong+=m.wrong
        stats.contacts+=m.contacts
        stats.busy+=m.busy
        stats.late+=m.expires
        stats.declines+=m.declines
        stats.withdrawals+=m.withdrawals
      }
      for(const key of fields)total[key]+=stats[key]
      return {stats,metrics:run.metrics}
    }
    const before=run(from,a),after=run(to,b)
    for(const [i,g] of open.entries())if(g.mail)assert.deepEqual(before.metrics[i],after.metrics[i])
    const pair=paired(before.metrics.map(m=>m.success),after.metrics.map(m=>m.success))
    gained+=pair.gained;lost+=pair.lost
    for(const [i,g] of open.entries())if(g.roles.length===3){
      const delta=Number(after.metrics[i].success)-Number(before.metrics[i].success)
      if(delta>0)threeGained++
      if(delta<0)threeLost++
    }
    for(const k of fields)wins[k]+=Number((after.stats[k]-before.stats[k])*(k==='done'||k==='three'?1:-1)>0)
    districts.push({seed,before:before.stats,after:after.stats,gained:pair.gained,lost:pair.lost})
  }
  assert.equal(b.done-a.done,gained-lost)
  assert.equal(b.three-a.three,threeGained-threeLost)
  if(!fresh&&from==='wait')assert.deepEqual([n,n3,a.done,a.three,a.contacts,a.wrong],[70560,15746,22106,786,153460,2020])
  return {from,to,fresh,n,n3,a,b,wins,gained,lost,threeGained,threeLost,...assess(a,b,n,n3,wins),districts}
}
if(import.meta.main&&process.argv[2]==='--verify'){
  const expected:ReturnType<typeof compare>[]=JSON.parse(readFileSync('benchmarks/community-iterations-v1.json','utf8'))
  assert.deepEqual(expected.map(r=>[r.from,r.to,r.fresh]),[
    ['wait','margin',false],['wait','spread',false],['wait','feasible',false],['wait','spread',true]
  ])
  for(const record of expected){
    const actual=compare(record.from,record.to,record.fresh)
    assert.deepEqual(actual,record)
    assert.equal(actual.win,false)
    console.log('Verified',record.to,record.fresh?'fresh':'original',actual.b.done,actual.b.contacts)
  }
}else if(import.meta.main){
  const [from,to,mode]=process.argv.slice(2)
  assert(!mode||mode==='fresh')
  console.log(JSON.stringify(compare(from,to,mode==='fresh')))
}
