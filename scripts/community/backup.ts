import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {generate} from './district.ts'
import {plan} from './recovery.ts'
import {verifyEngine} from './compat.ts'
import {load,protocol,type Study} from './study.ts'
import {simulate} from './simulate.ts'
import {paired} from '../intelligence/compare.ts'

const prior:Study=JSON.parse(readFileSync('benchmarks/community-v1.json','utf8'))
verifyEngine(prior.protocol,protocol())
const signals=load()
assert.equal(prior.signals,createHash('sha256').update(JSON.stringify(signals)).digest('hex'))
function evaluate(seed:number,approval:number,delay:number){
  const city=generate(seed)
  const {held,goals}=plan(city,signals,{scope:'none',rate:0,wait:true})
  const open=goals.filter(g=>!held.has(g.id))
  const run=(backup?:{approval:number,delay:number})=>simulate({...city,goals:open},
    {...signals,ask:signals.ask.map(()=>false)},'rotate',{backup}).metrics
  const base=run(),after=run({approval,delay})
  const teams=goals.filter(g=>g.roles.length===3)
  const reasons:Record<string,number>={held:teams.filter(g=>held.has(g.id)).length}
  let ready=0,extra=0,saved=0
  for(const [i,g] of open.entries()){
    if(g.mail)assert.deepEqual(after[i],base[i])
    assert(base[i].contacts<=3&&after[i].contacts<=4)
    if(after[i].contacts===4){
      assert(!g.mail&&g.roles.length===3)
      extra++
      if(after[i].success)saved++
    }
    if(g.roles.length===3&&!base[i].success){
      reasons[base[i].reason]=(reasons[base[i].reason]??0)+1
      if(!g.mail&&base[i].partial===2)ready++
    }
  }
  function changes(team:boolean){
    const bits=(m:typeof base)=>m.map((r,i)=>r.success&&(!team||open[i].roles.length===3))
    const {total,...counts}=paired(bits(base),bits(after))
    return counts
  }
  const metrics=(m:typeof base)=>({
    contacts:m.reduce((s,r)=>s+r.contacts,0),wrong:m.reduce((s,r)=>s+r.wrong,0),
    busy:m.reduce((s,r)=>s+r.busy,0),withdrawals:m.reduce((s,r)=>s+r.withdrawals,0)
  })
  const three=changes(true)
  assert.equal(three.baseline+Object.values(reasons).reduce((a,b)=>a+b,0),teams.length)
  return {seed,n:goals.length,n3:teams.length,reasons,ready,extra,saved,three,all:changes(false),
    before:metrics(base),after:metrics(after)}
}
const original=[...prior.results,...prior.followup].map(r=>r.seed)
const fresh=Array.from({length:12},(_,i)=>30001+i)
assert.equal(new Set([...original,...fresh]).size,24)
const results=[]
for(const [group,seeds] of [['original',original],['fresh',fresh]] as const){
  const rows=seeds.map(seed=>evaluate(seed,.8,2))
  results.push({group,approval:.8,delay:2,rows})
  if(group==='original'){
    const sum=(f:(r:typeof rows[number])=>number)=>rows.reduce((s,r)=>s+f(r),0)
    assert.deepEqual([sum(r=>r.all.baseline),sum(r=>r.three.baseline),sum(r=>r.before.contacts),sum(r=>r.before.wrong)],
      [22106,786,153460,2020])
  }
}
if(process.argv[2]==='--verify'){
  assert.deepEqual(results,JSON.parse(readFileSync('benchmarks/community-backup-v1.json','utf8')))
  console.log('Verified both cohorts and all district results')
}else console.log(JSON.stringify(results))
