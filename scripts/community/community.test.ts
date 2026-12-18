import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Blocked} from '../../src/policy.ts'
import {blackout,distance,generate,population,days} from './district.ts'
import {load,type Study} from './study.ts'
import {exchange} from './exchange.ts'
import {simulate} from './simulate.ts'

test('without opt-in, availability alone leaves all decisions and invitation counts unchanged',()=>{
  const city=generate(123)
  city.goals=city.goals.slice(0,280)
  const signals=load()
  const availability={optIn:0,holdBusy:true,lag:2,floor:0}
  const base=simulate(city,signals,'rotate')
  assert.deepEqual(simulate(city,signals,'rotate',{availability}),base)
  assert.throws(()=>simulate(city,signals,'rotate',{availability:{...availability,lag:-1}}))
})

test('voluntary listing checks preserve the control without uptake and never suppress mail',()=>{
  const city=generate(91)
  city.goals=city.goals.filter(g=>g.day<3)
  const signals=load()
  const availability={optIn:.7,lag:2,holdBusy:true,floor:0,withTime:true}
  const baseline=simulate(city,signals,'rotate',{availability})
  const review={uptake:0,timing:'only' as const,check:{detect:1,falseHold:1}}
  assert.deepEqual(simulate(city,signals,'rotate',{availability,review}),baseline)
  assert.throws(()=>simulate(city,signals,'rotate',{availability,review:{...review,uptake:2}}))
  const {metrics,diagnostic:d}=baseline
  assert.equal(d.onPass+d.offPass+d.outdated+d.taskPass+d.mailDeclines,metrics.reduce((v,r)=>v+r.declines,0))
  for(const k of [d.onPass,d.offPass,d.outdated,d.taskPass,d.mailDeclines])assert(k>0)
  const hidden=simulate(city,signals,'rotate',{availability,review:{...review,uptake:1}})
  assert(hidden.diagnostic.held>0&&hidden.diagnostic.held===hidden.diagnostic.checks)
  for(const [i,g] of city.goals.entries()){
    if(g.mail)assert.deepEqual(hidden.metrics[i],metrics[i])
    else assert.equal(hidden.metrics[i].contacts,0)
  }
})

test('the same fictional city can be replayed and the outage ends at the boundary',()=>{
  const city=generate(91)
  assert.equal(city.people.length,population)
  assert.equal(city.goals.length,days*280)
  assert.equal(new Set(city.goals.map(g=>g.id)).size,city.goals.length)
  assert.deepEqual(city.goals.slice(0,40),generate(91).goals.slice(0,40))
  assert.equal(distance(5,6),6)
  assert(blackout(35,7*1440+1010))
  assert(!blackout(35,7*1440+1085))
  assert(!blackout(0,7*1440+1010))
  for(const g of city.goals){
    assert(!g.known.has(g.owner))
    assert.equal(g.known.size,3)
    assert.equal(new Set(g.roles).size,g.roles.length)
  }
})

test('declining, revoking or reaching either deadline prevents completion',()=>{
  const city=generate(100)
  const g={...city.goals[0],start:10,deadline:68}
  for(const mail of [false,true]){
    const p={...city.volunteers[0],mail}
    assert.equal(exchange(g,p,0,false,false,12),undefined)
    const link=exchange(g,p,0,true,true,12)!
    assert.equal(link.mutual,!mail)
    link.respond(true)
    assert.throws(()=>link.confirm(mail?40:68),Blocked)
    link.close(15)
    assert.throws(()=>link.confirm(16),Blocked)
    const short=exchange({...g,deadline:16},p,0,true,false,12)!
    short.respond(true)
    assert.throws(()=>short.confirm(16),Blocked)
    const fresh=exchange(g,p,0,true,false,12)!
    fresh.respond(true)
    fresh.confirm(16)
  }
})

test('invisible offers never become dispatch candidates and partial work cannot pass',()=>{
  const city=generate(92)
  city.goals=city.goals.slice(0,100).map(g=>({...g,mail:false}))
  const none=load()
  none.bits.forEach(scores=>scores.fill(0))
  const cold=simulate(city,none,'rotate')
  assert(cold.metrics.every(m=>!m.success&&!m.contacts))
  const warm=simulate(city,load(),'rotate')
  assert(warm.metrics.some(m=>m.success))
  assert(warm.metrics.some(m=>m.partial&&!m.success))
  for(const [i,m] of warm.metrics.entries()){
    if(m.success)assert.equal(m.partial,city.goals[i].roles.length)
    assert(m.contacts<=3)
  }
  city.goals=city.goals.map(g=>({...g,cancel:g.start}))
  assert(simulate(city,load(),'rotate').metrics.every(m=>m.reason==='cancel'&&!m.contacts))
})

test('paired comparisons preserve denominators and isolate the agentless control',()=>{
  const study:Study=JSON.parse(readFileSync('benchmarks/community-v1.json','utf8'))
  const rows=[...study.results,...study.followup]
  assert.equal(new Set(rows.map(r=>r.seed)).size,12)
  for(const row of rows){
    for(const p of Object.values(row.crowding)){
      assert.equal(p.total,1470)
      assert.equal(p.current-p.baseline,p.gained-p.lost)
    }
    for(const [name,stats] of Object.entries(row.arms)){
      assert.equal(stats.goals,5880)
      assert.equal(stats.goals,stats.groups.agent.goals+stats.groups.mail.goals)
      if(name!=='unlimited'&&name!=='connected')assert.deepEqual(stats.groups.mail,row.arms.rotate.groups.mail)
      assert.equal(stats.done+Object.values(stats.failures).reduce((a,b)=>a+b,0),stats.goals)
    }
    for(const [name,p] of Object.entries(row.pairs)){
      const [a,b]=name.split('-')
      assert.equal(row.arms[b].done-row.arms[a].done,p.gained-p.lost)
      assert.equal(p.total,5880)
    }
  }
})

import {plan} from './recovery.ts'

test('a missing skill defers only the affected team and never extends its time',()=>{
  const city=generate(91)
  const multi=city.goals.find(g=>g.roles.length===3&&!g.mail)!
  const solo=city.goals.find(g=>g.roles.length===1&&!g.mail)!
  const mail=city.goals.find(g=>g.mail)!
  city.goals=[multi,solo,mail]
  const signals=load()
  signals.bits.forEach(scores=>scores.fill(0))
  const {held,goals,reviews}=plan(city,signals,{wait:true,scope:'none',rate:0})
  assert.deepEqual([...held],[multi.id])
  assert.equal(reviews,0)
  assert.deepEqual(goals[2],mail)
  for(const [i,g] of goals.entries()){
    assert.equal(g.deadline,city.goals[i].deadline)
    assert.equal(g.cancel,city.goals[i].cancel)
  }
  signals.bits.forEach(scores=>scores.fill(440))
  assert.equal(plan(city,signals,{wait:true,scope:'none',rate:0}).held.size,0)
})

import {assess} from './iterations.ts'
import {policies} from './policies.ts'

test('repeatability and harm gates apply separately to each community measure',()=>{
  const base={done:1000,three:50,contacts:4000,wrong:100,busy:400,late:20,declines:30,withdrawals:3}
  const wins={...base,done:11,three:11,wrong:11,contacts:11}
  const evaluate=(patch:Partial<typeof base>,counts=wins)=>assess(base,{...base,...patch},4000,1000,counts)
  assert(evaluate({done:1010}).win)
  assert(!evaluate({done:1010},{...wins,done:10}).win)
  assert(!evaluate({done:1009}).win)
  assert(evaluate({three:55}).win)
  assert(evaluate({wrong:90}).win)
  assert(evaluate({contacts:3800,wrong:95}).win)
  assert(!evaluate({contacts:3800}).win)
  assert(!evaluate({done:1010,wrong:103}).win)
  assert(!evaluate({done:1010,three:48}).win)
  assert(!evaluate({done:1010,contacts:4041}).win)
  assert(!evaluate({done:995,wrong:80}).win)
})

test('fallback, rotation and feasibility use the permitted shortlist only',()=>{
  const pool=[{id:1,score:.9,tie:.2,blocks:0,tried:false},{id:2,score:.9,tie:.9,blocks:3,tried:false}]
  assert.equal(policies.spread.choose!(pool,31,3),2)
  assert.equal(policies.spread.choose!(pool,30,3),1)
  pool[0].tried=true
  assert.equal(policies.feasible.choose!(pool,14,3),undefined)
  assert.equal(policies.feasible.choose!(pool,15,3),2)
  pool[1].score=.8
  assert.equal(policies.margin.choose!(pool,58,3),undefined)
  assert.equal(policies.spread.choose!(pool,58,3),2)
  assert.equal(policies.feasible.choose!([],58,3),undefined)
})

test('replacement needs a fresh approval, two commitments and time before the original expiry',()=>{
  const city=generate(91)
  city.goals=city.goals.filter(g=>g.day<4)
  const run=(approval:number,delay:number)=>simulate(city,load(),'rotate',{backup:{approval,delay}}).metrics
  const base=simulate(city,load(),'rotate').metrics
  assert.deepEqual(run(0,2),base)
  assert.deepEqual(run(1,60),base)
  const permitted=run(1,2)
  assert(permitted.some(m=>m.contacts===4&&m.success))
  for(const [i,m] of permitted.entries()){
    if(city.goals[i].mail)assert.deepEqual(m,base[i])
    assert(m.contacts<=4)
    if(m.contacts===4){
      assert(!city.goals[i].mail)
      assert.equal(city.goals[i].roles.length,3)
      assert(m.busy+m.declines+m.wrong+m.expires>0)
      if(m.success)assert.equal(m.partial,3)
    }
  }
})
