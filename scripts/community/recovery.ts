// EXP-070 replays EXP-069's frozen scheduler. Adjust only approved wording,
// time spent before dispatch and whether the owner decides to contact anyone.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {paired} from '../intelligence/compare.ts'
import {hasCandidate} from '../../src/search-review.ts'
import {precontact} from '../../src/match-priority.ts'
import {draw,generate,resident,type City} from './district.ts'
import {simulate,type Result} from './simulate.ts'
import {load,protocol,type Study} from './study.ts'
import {verifyEngine} from './compat.ts'
import {code,type Signals} from './wording.ts'

type Policy={scope:'none'|'all'|'teams',rate:number,wait:boolean}
export function plan(city:City,signals:Signals,policy:Policy){
  const listings=new Map<number,City['volunteers']>()
  const results=new Map<string,{score:number,found:boolean}>()
  let reviews=0,revised=0
  const held=new Set<number>()
  const goals=city.goals.map(g=>{
    if(g.mail)return g
    const key=g.day*36+g.block
    if(!listings.has(key))listings.set(key,city.neighbors[g.block].filter(p=>!p.mail&&resident(city,p.id,g.day).published))
    const pool=listings.get(key)!
    const own=pool.find(p=>p.id===g.owner)
    function check(query:number){
      // No labels, capacity, shift or future decisions. Exclude self before
      // computing leads. The cache holds only this day's public score summary.
      const bits=signals.bits[query]
      const index=[key,query,own&&bits[own.wording]?own.wording:''].join('/')
      const cached=results.get(index)
      if(cached)return cached
      const candidates=pool.flatMap(p=>{
        const score=bits[p.wording]/512
        return p.id!==g.owner&&score?[{score,id:String(p.id),need:'same'}]:[]
      })
      const score=Math.max(0,...candidates.map(c=>c.score))
      const summary={score,found:hasCandidate(precontact(candidates).values())}
      results.set(index,summary)
      return summary
    }
    let time=g.start
    const opens=g.roles.map((role,j)=>{
      const original=code(role,g.opens[j])
      // Replay the original pre-search clarification and its cost first.
      if(signals.ask[original]){
        time+=2
        if(g.opens[j]===3&&draw(city.seed,g.id,j,711)<.8)return 0
        return g.opens[j] // Never repeat an ignored question.
      }
      if(time>=g.cancel||policy.scope==='none'||(policy.scope==='teams'&&g.roles.length===1)||
        check(original).score>=.8)return g.opens[j]
      reviews++
      time+=2
      // Only a fictional owner can supply another approved phrase. Direct
      // and Spanish requests have no alternative in the frozen bank.
      if((g.opens[j]===1||g.opens[j]===3)&&draw(city.seed,g.id,j,440)<policy.rate&&time<g.cancel){
        revised++
        return 0
      }
      return g.opens[j]
    })
    if(policy.wait&&g.roles.length>1&&time<g.cancel&&
      g.roles.some((role,j)=>!check(code(role,opens[j])).found))held.add(g.id)
    return {...g,opens,start:Math.min(time,g.cancel)}
  })
  return {goals,reviews,revised,held}
}

const policies:Record<string,Policy>={
  control:{scope:'none',rate:0,wait:false},
  broad:{scope:'all',rate:.8,wait:false},
  wait:{scope:'none',rate:0,wait:true},
  ignored:{scope:'teams',rate:0,wait:true},
  half:{scope:'teams',rate:.5,wait:true},
  teams:{scope:'teams',rate:.8,wait:true}
}

function evaluate(rows:Study['results'],signals:Signals){
  const totals=new Map<string,Record<string,number>>()
  for(const row of rows){
    const city=generate(row.seed)
    const reference=simulate(city,signals,'rotate').metrics
    const success=reference.map(m=>m.success)
    const three=city.goals.map(g=>g.roles.length===3)
    const b=row.arms.rotate
    for(const [label,policy] of Object.entries(policies)){
      const {goals,reviews,revised,held}=plan(city,signals,policy)
      // No second opening check. The original two minutes are already
      // debited and the deadline and cancellation clock never move.
      const runs=simulate({...city,goals:goals.filter(g=>!held.has(g.id))},
        {...signals,ask:signals.ask.map(()=>false)},'rotate').metrics
      let next=0
      const replay:Pick<Result,'contacts'|'success'|'wrong'>[]=goals.map(g=>
        held.has(g.id)?{contacts:0,success:false,wrong:0}:runs[next++])
      assert.equal(next,runs.length)
      for(const [i,g] of goals.entries()){
        assert.equal(g.deadline,city.goals[i].deadline)
        assert(replay[i].contacts<=3)
        if(g.mail)assert.deepEqual(replay[i],reference[i])
      }
      const pair=paired(success,replay.map(m=>m.success))
      const stats={done:pair.current,contacts:replay.reduce((s,m)=>s+m.contacts,0),
        wrong:replay.reduce((s,m)=>s+m.wrong,0),three:replay.filter((m,i)=>m.success&&three[i]).length,
        reviews,revised,gained:pair.gained,lost:pair.lost,positive:Number(pair.current>pair.baseline),held:held.size}
      if(label==='control'){
        assert.equal(pair.gained+pair.lost,0)
        assert.deepEqual([stats.done,stats.contacts,stats.wrong,stats.three],[b.done,b.contacts,b.wrong,b.groups['3 roles'].done])
      }
      const total=totals.get(label)??{}
      for(const [key,value] of Object.entries(stats))total[key]=(total[key]??0)+value
      totals.set(label,total)
    }
  }
  console.table(Object.fromEntries(totals))
}

if(import.meta.main){
  const prior:Study=JSON.parse(readFileSync('benchmarks/community-v1.json','utf8'))
  verifyEngine(prior.protocol,protocol())
  const signals=load()
  assert.equal(prior.signals,createHash('sha256').update(JSON.stringify(signals)).digest('hex'))
  for(const cohort of [prior.results,prior.followup])evaluate(cohort,signals)
}
