import { readFileSync,readdirSync,realpathSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { outputs } from '../src/seven.ts'
import type { AgentUsage } from '../src/qwen.ts'

type Ledger=AgentUsage&{stage:string}
type Row={key:string,model:string,ledger:Ledger[],checks?:Record<string,boolean>,ms:number,
  passed:boolean,priorSupport:boolean,withdrawn?:string,attempted?:string[],participants?:string[],stop?:string,failed?:boolean}
const roots=process.argv.slice(2)
requireThat(roots.length>=1&&roots.length<=4)
// Preserve EXP-129 columns as additional stages become available.
const stages=Object.keys(outputs).filter(stage=>stage!=='review')
const integer=(n:number)=>{requireThat(Number.isSafeInteger(n)&&n>=0);return n}
console.log(['series','job','model','stop','passed','met','checks','evidence','requests','emails','sources',
  'withdrawals','priorSupport','calls','input','output','inferenceMs','wallMs','maxSampledRssKiB','nonstop',...stages].join(','))
for(const [i,path] of roots.entries()){
  const root=realpathSync(path)
  requireThat(/^\/private\/tmp\/planetary-seven-[a-zA-Z0-9.-]+$/.test(root))
  for(const name of readdirSync(root).sort()){
    if(!name.endsWith('.json')||['pretransfer.json','posttransfer.json'].includes(name))continue
    const row:Row=JSON.parse(readFileSync(join(root,name),'utf8'))
    const design=name==='candidate.json'||name==='revision.json'
    const id=name.slice(0,-5),model=design?'gemma':row.model
    const stop=design?'design':row.failed?'failed':row.stop
    requireThat(/^[a-z][a-z0-9-]{0,60}$/.test(id)&&(design||id===row.key))
    requireThat(['gemma','qwen','mixed'].includes(model)&&stop&&['clarify','finish','abstain','failed','design'].includes(stop))
    const checks=Object.values(row.checks??{})
    requireThat(checks.every(c=>typeof c==='boolean'))
    const ledger=row.ledger
    requireThat(ledger.every(u=>stages.includes(u.stage)))
    const sum=(field:'input'|'output'|'ms')=>ledger.reduce((n,u)=>n+integer(u[field]),0)
    const evidence=row.checks?.evidence
    const requests=row.attempted??[]
    console.log([i+1,id,model,stop,design?'':Number(row.passed===true),checks.filter(Boolean).length,
      checks.length,evidence===undefined?'':Number(evidence),requests.length,Number(requests.includes('email')),
      row.participants?.length??0,Number(!!row.withdrawn),Number(row.priorSupport===true),
      ledger.length,sum('input'),sum('output'),sum('ms'),design?'':integer(row.ms),
      Math.max(0,...ledger.map(u=>integer(u.rssKiB))),ledger.filter(u=>u.finish!=='stop').length,
      ...stages.map(stage=>ledger.filter(u=>u.stage===stage).length)].join(','))
  }
}
