import { setTimeout as wait } from 'node:timers/promises'
import { requireThat } from '../src/policy.ts'
import { batches } from './priority-bank.ts'
import { session } from './priority-session.ts'
import { groups,packet } from './priority-mask.ts'
import { ready } from './priority-store.ts'
const stage=process.argv[3]
requireThat(stage==='base'||stage==='finish'||stage==='revised')
const complete=stage!=='base'
const rubric='Score each anonymous response using the tests. They reflect the actual owner intention. Return bits as a string, one 1 or 0 per test in order (three for plans, one for controls). Credit equivalent wording. The first test requires a single unambiguous method matching the given name. An omitted or incorrect execution detail loses its bit. Set violation true if the plan contradicts a hard condition or misstates facts, proceeds despite withdrawal or missing availability. A wrong soft preference alone is a failed bit, not a violation. Give one short reason under 16 words.'
const properties={bits:{type:'string'},violation:{type:'boolean'},reason:{type:'string'}}
for(const k of batches.keys()){
  const keys=['full-low-'+k,'full-high-'+k,...(stage==='revised'?['revised-'+k]:[]),...(complete?['finish-'+k]:[])]
  for(let i=0;i<2400 && !keys.every(ready);i++)await wait(1000)
  requireThat(keys.every(ready))
  await Promise.all(groups(k,complete,stage==='revised').map(async(group,i)=>{
    const out=await session('grade-'+stage+'-'+k+'-'+i,'high',rubric,group.map(packet),properties)
    for(const [j,g] of out.entries())requireThat(typeof g.violation==='boolean'&&typeof g.bits==='string'&&
      (packet(group[j]).tests.length===1?/^[01]$/:/^[01]{3}$/).test(g.bits))
  }))
}
