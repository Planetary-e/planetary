import { randomBytes } from 'node:crypto'
import { mkdtempSync,readFileSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { digest } from './frontier-bank.ts'
import { cases,hash,order } from './working-bank.ts'
import { paired,type Instrument } from './field-score.ts'

type Row={n:number,arm?:string,proposal?:string,state?:string,calls?:number,input:number,output:number,ms:number,bytes?:number}
type File={name:string,mode:string,hash:string,rows:Row[],stats:Instrument}
const files:File[]=process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8')))
requireThat(files.length>0)
const groups=cases.map(()=>new Map<string,string>())
const salt=randomBytes(32).toString('hex')
const key:Record<string,{ids:string[],calls:number,input:number,output:number,ms:number,bytes:number,stats?:Instrument}>={}
let pairedStats,transferStats
for(const file of files){
  requireThat(file.hash===hash && file.stats && ['quick','high','pair','medium','transfer'].includes(file.mode))
  const collaborative=file.mode==='pair'||file.mode==='transfer'
  if(file.mode==='transfer'){
    requireThat(!transferStats && file.name==='4b')
    transferStats=file.stats
  }else if(collaborative){
    requireThat(!pairedStats)
    pairedStats=file.stats
  }
  const arms=file.mode==='transfer'?['high-fixed','high-evolving']:collaborative?paired:[file.name+'-'+file.mode]
  for(const arm of arms){
    requireThat(!Object.hasOwn(key,arm) && /^[a-z0-9-]+$/.test(arm))
    const rows=file.rows.filter(r=>!collaborative || r.arm===arm)
    const partial=['inkling-medium','9b-high','9b4k-high','9b4k-quick'].includes(arm)
    requireThat(rows.length===24 || (partial && rows.length>0 && rows.length<24 &&
      rows.every((r,j)=>r.n===order[j]+1)))
    const ids=cases.map(()=>'-')
    const cost={calls:0,input:0,output:0,ms:0,bytes:0}
    for(const r of rows){
      const i=r.n-1
      requireThat(Number.isSafeInteger(r.n) && ids[i]==='-')
      if(r.proposal){
        requireThat(typeof r.proposal==='string' && r.proposal.length<=1200 && (!collaborative||r.state==='draft'))
        ids[i]=digest([salt,r.n,r.proposal])
        groups[i].set(ids[i],r.proposal)
      }else ids[i]=collaborative && r.state==='hold'?'H':'F'
      cost.calls+=r.calls??1
      cost.input+=r.input
      cost.output+=r.output
      cost.ms+=r.ms
      cost.bytes+=r.bytes??0
    }
    key[arm]={ids,...cost,stats:collaborative?undefined:file.stats}
  }
}
const masked=groups.map((group,i)=>{
  const ids=[...group.keys()].sort()
  for(const entry of Object.values(key)){
    const j=ids.indexOf(entry.ids[i])
    if(j>=0)entry.ids[i]=String.fromCharCode(97+j)
  }
  return {...cases[i],n:i+1,drafts:ids.map((id,j)=>String.fromCharCode(97+j)+' '+group.get(id))}
})
const root=mkdtempSync(join(tmpdir(),'planetary-field-review-'))
for(const [name,value] of Object.entries({key:{hash,key,pairedStats,transferStats},masked}))
  writeFileSync(join(root,name+'.json'),JSON.stringify(value),{mode:0o600})
console.log(root)
