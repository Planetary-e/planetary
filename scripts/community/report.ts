import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {load,protocol,type Study} from './study.ts'
import {verifyEngine} from './compat.ts'

export function report(data:Study){
  verifyEngine(data.protocol,protocol())
  assert.equal(data.signals,createHash('sha256').update(JSON.stringify(load())).digest('hex'))
  for(const [name,rows] of Object.entries({primary:data.results,followup:data.followup})){
    assert.equal(rows.length,6)
    const total=(fn:(row:Study['results'][number])=>number)=>rows.reduce((s,r)=>s+fn(r),0)
    const arms=Object.keys(rows[0].arms)
    console.log(name,'volunteers per neighborhood',rows.map(r=>r.volunteers))
    for(const arm of ['rotate','pause'] as const){
      if(!rows[0].crowding[arm])continue
      console.log('Ordinary requests in festival week, without versus with extra demand',arm,
        Object.fromEntries((['total','baseline','current','gained','lost'] as const)
          .map(k=>[k,total(r=>r.crowding[arm]![k])])))
    }
    console.table(arms.map(arm=>{
      const sum=(field:keyof Omit<typeof rows[number]['arms'][string],'groups'|'failures'>)=>total(r=>r.arms[arm][field])
      const goals=sum('goals'),done=sum('done'),contacts=sum('contacts')
      assert.equal(goals,35280)
      for(const row of rows){
        const c=row.arms[arm]
        assert.equal(c.done+Object.values(c.failures).reduce((s,n)=>s+n,0),c.goals)
        assert(c.done>=c.newSource&&c.withdrawals>=0)
      }
      return {arm,goals,done,percent:(done*100/goals).toFixed(2),newSource:sum('newSource'),
        contacts,perSuccess:(contacts/done).toFixed(2),minutes:(sum('minutes')/done).toFixed(1),
        topDecile:(100*sum('top10')/contacts).toFixed(1),questions:sum('questions'),
        busy:sum('busy'),declines:sum('declines'),wrong:sum('wrong'),withdrawals:sum('withdrawals'),reuse:sum('reuse')}
    }))
    console.table(Object.keys(rows[0].pairs).map(label=>{
      const diffs=rows.map(r=>r.pairs[label].gained-r.pairs[label].lost)
      return {label,gained:total(r=>r.pairs[label].gained),lost:total(r=>r.pairs[label].lost),
        minDelta:Math.min(...diffs),maxDelta:Math.max(...diffs)}
    }))
    console.table(Object.keys(rows[0].arms.rotate.groups).map(group=>({group,
      goals:total(r=>r.arms.rotate.groups[group].goals),...Object.fromEntries(arms.map(a=>[a,total(r=>r.arms[a].groups[group].done)]))})))
  }
}
if(import.meta.main)report(JSON.parse(readFileSync('benchmarks/community-v1.json','utf8')))
