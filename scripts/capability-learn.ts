import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { histories } from './capability-bank.ts'
import { catalogue } from '../src/capabilities.ts'
import { hour } from '../src/policy.ts'
import assert from 'node:assert/strict'
import { writeFileSync, lstatSync } from 'node:fs'
const root=process.argv[2]
assert(/^\/private\/tmp\/planetary-skills-\w{6}$/.test(root))
const d=lstatSync(root)
assert(d.isDirectory()&&d.uid===process.getuid!()&&!(d.mode&0o077))
for(const [i,history] of histories.entries()){
  const db=new DatabaseSync(':memory:')
  const key=randomBytes(32)
  let now=new Date(2026,11,15,12).getTime()
  const agent=catalogue(db,()=>key,'participant-'+i,()=>now)
  agent.edit({action:'observe',origin:'onboarding',statement:history[0],approved:true},0)
  agent.edit({action:'observe',origin:'interaction',statement:history[1],approved:true},1)
  agent.edit({action:'overnight',enabled:true},2)
  now+=15*hour
  const result=await agent.review(3,AbortSignal.timeout(160000),true)
  const draft=result.entries.find(e=>e.origin==='review')?.statement??''
  writeFileSync(root+'/'+i+'.json',JSON.stringify(draft),{flag:'wx',mode:0o600})
  console.log(i,draft?'proposed':'abstained')
  db.close()
}
