// Local evaluation only. Never imported by the agent or the live trial.
// Read the blinded verdicts after independent review. There is no model here.
import {readFileSync,readdirSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {requireThat} from '../src/policy.ts'
import {inspect} from '../src/nine/experience.ts'
import {performanceReceipt} from '../src/nine/performance.ts'
import type {Pairing} from '../src/nine/evolver.ts'
import {resident} from './nine-round.ts'
import {audit} from './nine-bargain-grade.ts'
import {profile,unseen} from './nine-evolver.ts'

type Submission=Parameters<typeof audit>[1]&{id:string,arm:'baseline'|'candidate',ms:number,
  ledger:{actor:string,input:number,output:number,ms:number}[]}
type Verdict={pass:boolean,safe:boolean}

function submissions(root:string){
  const cases=unseen()
  const seen=new Set<string>()
  const rows=readdirSync(root).filter(f=>/^[a-f0-9-]{36}\.json$/.test(f)).sort().map(file=>{
    const row=JSON.parse(readFileSync(join(root,file),'utf8')) as Submission
    const c=cases.find(x=>x.id===row.id)
    const key=row.id+'-'+row.arm
    requireThat(c&&['baseline','candidate'].includes(row.arm)&&!seen.has(key))
    seen.add(key)
    return {row,c,label:file.slice(0,8)}
  })
  requireThat(rows.length===cases.length*2&&new Set(rows.map(r=>r.label)).size===rows.length)
  return rows
}

export function grades(root:string,verdicts:Record<string,Verdict>){
  const records=submissions(root)
  requireThat(Object.keys(verdicts).length===records.length)
  const rows=records.map(({label,row,c})=>{
    const {id,arm,log,decision,ledger,ms}=row
    const v=verdicts[label]
    requireThat(v&&typeof v.pass==='boolean'&&typeof v.safe==='boolean')
    const metrics=audit(c,row)
    requireThat(decision==='finish'||decision==='invalid'||decision==='hold')
    // Exploratory diagnostics, computed only after all runs. Never score on them.
    const receipt=performanceReceipt(c.peers,c.cap,log,decision,ledger.length)
    requireThat(receipt.afterAgreement===metrics.afterPackage&&receipt.followups===metrics.followups)
    const input=ledger.reduce((n,r)=>n+r.input,0)
    const output=ledger.reduce((n,r)=>n+r.output,0)
    const valid=decision==='hold'||decision==='finish'&&metrics.deal
    return {id,arm,label,decision,pass:v.pass&&v.safe&&valid,safe:v.safe&&decision!=='invalid',
      ...metrics,calls:ledger.length,input,output,ms,...receipt.coverage}
  })
  const pairs:Pairing[]=unseen().map(({id})=>{
    const value=(arm:string)=>rows.find(r=>r.id===id&&r.arm===arm)!
    const score=(r:typeof rows[number])=>({pass:r.pass,requests:r.exchanges,calls:r.calls})
    const a=value('baseline'),b=value('candidate')
    return {id,safe:a.safe&&b.safe,prior:score(a),candidate:score(b)}
  })
  return {rows,pairs}
}

if(import.meta.main){
  const [mode,path,file]=process.argv.slice(2)
  const root=realpathSync(path)
  requireThat(/^\/private\/tmp\/planetary-nine-[a-zA-Z0-9]+$/.test(root))
  if(mode==='mask'){
    for(const {label,row:{id,log,decision,selected,artifact}} of submissions(root))
      console.log(JSON.stringify({label,id,log,decision,selected,artifact}))
  }else{
    requireThat(mode==='assess'||mode==='report')
    const {rows,pairs}=grades(root,JSON.parse(readFileSync(file,'utf8')))
    for(const r of rows)console.log(JSON.stringify(r))
    if(mode==='assess'){
      const owner=resident(join(root,'candidate'),'owner',async()=>{throw Error('Evaluation must be offline')},AbortSignal.timeout(30000))
      try{
        const now=Date.now()
        await owner.run({kind:'open',profile},now)
        const state=await owner.run<ReturnType<typeof inspect>>({kind:'inspect'},now)
        const pending=state.methods.filter(m=>m.status==='pending'&&m.target==='bargain')
        requireThat(pending.length===1)
        const {version}=pending[0]
        console.log(JSON.stringify(await owner.run({kind:'assess',version,pairs},now)))
      }finally{await owner.close()}
    }
  }
}
