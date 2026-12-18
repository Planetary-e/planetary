import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs'
import {paired} from '../intelligence/compare.ts'
import {generate,seeds,type City} from './district.ts'
import {groups,simulate,type Result} from './simulate.ts'
import {services,type Signals} from './wording.ts'
import {verifyEngine} from './compat.ts'

export function load(path='benchmarks/community-signals-v1.json'):Signals{
  const data=JSON.parse(readFileSync(path,'utf8'))
  assert.deepEqual(Object.keys(data).sort(),['ask','bits','calls','input','output','revision','wording'])
  assert.equal(data.revision,'bfa248da85b1784ba3713c9a0b7d2c5bbe7143be')
  assert.equal(data.wording,createHash('sha256').update(JSON.stringify(services)).digest('hex'))
  assert.equal(data.calls,services.length*4)
  assert.equal(data.bits.length,data.calls)
  assert.equal(data.ask.length,data.calls)
  assert(data.ask.every((v:unknown)=>typeof v==='boolean'))
  for(const row of data.bits){
    assert.equal(row.length,services.length*3)
    assert(row.every((n:number)=>Number.isInteger(n)&&(n===0||n>=359&&n<=512)))
  }
  for(const n of [data.input,data.output])assert(Number.isSafeInteger(n)&&n>0)
  return data
}
function count(rows:Result[]){
  const done=rows.filter(m=>m.success)
  const sum=(key:keyof Result)=>rows.reduce((n,r)=>n+Number(r[key]),0)
  return {goals:rows.length,done:done.length,newSource:sum('newSource'),contacts:sum('contacts'),
    minutes:done.reduce((sum,r)=>sum+r.elapsed,0),noContact:rows.filter(r=>!r.contacts).length}
}
function summarize(city:City,run:ReturnType<typeof simulate>,budget=3){
  const subsets=new Map<string,Result[]>(),failures:Record<string,number>={}
  const {metrics,loads}=run
  for(const [i,m] of metrics.entries()){
    assert(m.contacts<=(city.goals[i].mail?3:budget)&&m.elapsed>=0)
    if(!m.success)failures[m.reason]=(failures[m.reason]??0)+1
    for(const group of groups(city.goals[i])){
      if(!subsets.has(group))subsets.set(group,[])
      subsets.get(group)!.push(m)
    }
  }
  const elapsed=metrics.filter(m=>m.success).map(m=>m.elapsed).sort((a,b)=>a-b)
  const total=count(metrics)
  const top10=Array.from(loads).sort((a,b)=>b-a).slice(0,Math.ceil(city.volunteers.length/10)).reduce((a,b)=>a+b,0)
  const sum=(k:keyof Result)=>metrics.reduce((n,r)=>n+Number(r[k]),0)
  return {...total,top10,wrong:sum('wrong'),declines:sum('declines'),busy:sum('busy'),offline:sum('offline'),
    withdrawals:sum('withdrawals'),questions:sum('questions'),reuse:sum('history'),late:sum('expires'),
    median:elapsed[Math.floor(elapsed.length/2)]??0,failures,
    groups:Object.fromEntries([...subsets].map(([group,rows])=>[group,count(rows)]))}
}
export function trial(city:City,signals:Signals,followup=false){
  const cases:Record<string,ReturnType<typeof simulate>>=followup?{
    rotate:simulate(city,signals,'rotate'),desk:simulate(city,signals,'desk'),
    pause:simulate(city,signals,'rotate',{pause:true}),
    five:simulate(city,signals,'rotate',{budget:5}),
    both:simulate(city,signals,'rotate',{pause:true,budget:5}),
    deskPause:simulate(city,signals,'desk',{pause:true})
  }:{
    roster:simulate(city,signals,'roster'),desk:simulate(city,signals,'desk'),
    rank:simulate(city,signals,'rank'),clarify:simulate(city,signals,'clarify'),
    rotate:simulate(city,signals,'rotate'),repeat:simulate(city,signals,'repeat'),window:simulate(city,signals,'window'),
    connected:simulate(city,signals,'rotate',{noOutage:true}),
    unlimited:simulate(city,signals,'rotate',{unlimited:true})
  }
  type Mode=keyof typeof cases
  const bits=(key:Mode)=>cases[key].metrics.map(m=>m.success)
  const pairs:[Mode,Mode][]=followup?[['rotate','pause'],['rotate','five'],['pause','both'],['five','both'],
    ['desk','deskPause'],['deskPause','pause']]:[['roster','rotate'],['desk','rotate'],['rank','clarify'],['clarify','rotate'],
    ['rotate','repeat'],['rotate','window'],['rotate','connected'],['rotate','unlimited']]
  // Keep the original residents, clocks, outage, deadlines and private
  // decisions. Compare only the ordinary goals on the seven busy days.
  const regular={...city,goals:city.goals.filter(g=>g.id%1000<210)}
  const inWeek=(day:number)=>day>=7&&day<14
  const pressure=(arm:'rotate'|'pause')=>{
    const quiet=simulate(regular,signals,'rotate',{pause:arm==='pause'})
    const without=quiet.metrics.filter((_,i)=>inWeek(regular.goals[i].day))
    const withExtra=cases[arm].metrics.filter((_,i)=>inWeek(city.goals[i].day)&&city.goals[i].id%1000<210)
    return paired(without.map(m=>m.success),withExtra.map(m=>m.success))
  }
  return {seed:city.seed,volunteers:city.volunteers.length,
    crowding:{rotate:pressure('rotate'),...(followup?{pause:pressure('pause')}:{})},
    arms:Object.fromEntries(Object.entries(cases).map(([k,v])=>[k,summarize(city,v,k==='five'||k==='both'?5:3)])),
    pairs:Object.fromEntries(pairs.map(([a,b])=>[a+'-'+b,paired(bits(a),bits(b))]))}
}
export function protocol(){
  const hash=createHash('sha256')
  for(const name of ['district.ts','simulate.ts','exchange.ts','wording.ts','calibrate.mjs','study.ts',
    '../../src/collaboration.ts','../../src/policy.ts','../../src/match-priority.ts','../../src/mail.ts',
    '../../src/precontact.ts','../../src/qwen.ts','../../src/offline-embedding.mjs','../../src/before-search.ts',
    '../../src/availability.ts']){
    hash.update(readFileSync(new URL(name,import.meta.url)))
  }
  return hash.digest('hex')
}
export function run(signals:Signals,log=false){
  function cohort(seed:number,followup:boolean){
    const data=trial(generate(seed),signals,followup)
    if(log)console.log('Complete',seed,data.volunteers)
    return data
  }
  const results=seeds.map(seed=>cohort(seed,false))
  const followup=[10007,11003,12007,13001,14009,15013].map(seed=>cohort(seed,true))
  return {protocol:protocol(),signals:createHash('sha256').update(JSON.stringify(signals)).digest('hex'),results,followup}
}
export type Study=ReturnType<typeof run>
if(import.meta.main){
  const [mode,path]=process.argv.slice(2)
  assert(mode==='--synthetic-local'||mode==='--verify')
  const result=run(load(path),true)
  if(mode==='--verify'){
    const expected=JSON.parse(readFileSync('benchmarks/community-v1.json','utf8'))
    verifyEngine(expected.protocol,result.protocol)
    assert.deepEqual({...result,protocol:expected.protocol},expected)
    console.log('Exact aggregate replay across',result.results.length+result.followup.length,'districts')
  }else{
    const file=mkdtempSync('/private/tmp/planetary-district-')+'/results.json'
    writeFileSync(file,JSON.stringify(result)+'\n',{mode:0o600,flag:'wx'})
    console.log('Aggregate results only',file)
  }
}
