import { randomBytes } from 'node:crypto'
import { mkdtempSync,readFileSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { digest } from './frontier-bank.ts'
import { cases,hash,order } from './working-bank.ts'
import { arms } from './working-history.ts'
import { requireThat } from '../src/policy.ts'
import { modelId } from '../src/qwen.ts'

const [first,transfer,withdrawals,remote]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')))
requireThat(withdrawals.hash===hash && withdrawals.model===modelId && withdrawals.phase==='withdrawals' &&
  first.hash===hash && transfer.hash===hash && remote.hash===hash &&
  first.model===modelId && transfer.model===modelId && remote.model==='gpt-6.3-astra' &&
  first.phase==='first' && transfer.phase==='transfer' && remote.mode==='working' &&
  first.rows.length===6*arms.length && transfer.rows.length===12*arms.length && withdrawals.rows.length===6*arms.length && remote.rows.length===24)
const salt=randomBytes(32).toString('hex')
const key=[]
const masked=[]
for(const [i,c] of cases.entries()){
  const n=i+1
  const local=(i<6?first:i<18?transfer:withdrawals).rows.filter((r:{n:number})=>r.n===n)
  requireThat(local.length===arms.length && arms.every(a=>local.some((r:{arm:string})=>r.arm===a)))
  const j=order.indexOf(i),r=remote.rows[j]
  requireThat(r.n===j+1 && !!r.usage)
  const cloud={arm:'frontier',n,calls:1,ms:r.ms,input:r.usage.input_tokens,output:r.usage.output_tokens,bytes:0,
    gate:'none',state:r.failure?'failure':'draft',plans:r.failure?[]:[r.output.proposal]}
  const group=new Map<string,string[]>()
  for(const row of [cloud,...local]){
    const {arm,state,gate,calls,input,output,bytes,ms,plans}=row
    requireThat(['draft','hold','failure'].includes(state) && (state==='draft'?plans.length===(arm==='independent'?2:1):!plans.length))
    const id=digest([salt,n,plans])
    if(state==='draft') group.set(id,plans)
    key.push({arm,n,state,gate,calls,input,output,bytes,ms,id})
  }
  const sorted=[...group.keys()].sort()
  for(const row of key.filter(x=>x.n===n)) row.id=row.state==='draft'?String.fromCharCode(97+sorted.indexOf(row.id)):''
  masked.push({n,goal:c.goal,a:c.a,b:c.b,required:c.veto?[c.a]:[c.first,c.second],preference:c.veto?'':c.bonus,
    drafts:sorted.map((id,j)=>String.fromCharCode(97+j)+' '+group.get(id)!.join(' / '))})
}
const root=mkdtempSync(join(tmpdir(),'working-review-'))
for(const [name,value] of Object.entries({key,masked})){
  writeFileSync(join(root,name+'.json'),JSON.stringify(value),{mode:0o600})
}
console.log(root)
