import {createHash,randomUUID} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {hour,requireThat} from '../src/policy.ts'
import type {Receipt} from '../src/nine/evolver.ts'
import type {Proposal} from '../src/seven.ts'
import type {Request} from './nine-reader.ts'
import {resident} from './nine-round.ts'
import {answer} from './seven-paired.ts'
import {play,type Case} from './nine-bargain.ts'

function frozen(path:string,digest:string){
  const bytes=readFileSync(new URL(path,import.meta.url))
  requireThat(createHash('sha256').update(bytes).digest('hex')===digest)
  return bytes.toString()
}
export function unseen():Omit<Case,'practice'>[]{
  return JSON.parse(frozen('./fixtures/negotiation146.json','fb57fa0890a86e01cfb7a200aa4736c003c0fc9f1d30f17582b0ed975a692fcc'))
}
export function training(){
  const csv=frozen('../docs/experiments/EXP-145.csv','63ae46080f29f06dff96493ad02df626fc201b733b5a73e7c66b29bde8c08cca')
  const [header,...lines]=csv.trim().split('\n')
  const fields=header.split(',')
  const rows=lines.map(s=>{
    const values=s.split(',')
    requireThat(values.length===fields.length)
    return Object.fromEntries(fields.map((f,i)=>[f,values[i]]))
  }).filter(r=>r.arm==='history')
  requireThat(rows.length===4)
  return rows.map(r=>({project:r.id,receipt:{outcome:r.decision as Receipt['outcome'],requests:+r.exchanges,
    followups:+r.followups,counters:+r.counters,afterAgreement:+r.afterPackage,calls:+r.calls}}))
}

export const profile={id:'owner',model:'gpt-6.3-astra-high',personal:false,relationships:false,methods:true}
export async function evolution(request:Request){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private evolution trial',root)
  const home=join(root,'candidate')
  const save=(file:string,row:object)=>writeFileSync(join(root,file+'.json'),JSON.stringify(row),{flag:'wx'})
  const start=Date.now(),signal=AbortSignal.timeout(120000)
  const node=resident(home,'owner',async job=>{
    requireThat(job.stage==='evolve')
    const {raw,input,output}=await request(job,signal)
    save('design-usage',{input,output,ms:Date.now()-start})
    return answer(job,raw)
  },signal)
  let trial:number
  try{
    await node.run({kind:'open',profile},start)
    for(const entry of training()){
      await node.run({kind:'observe',...entry,approved:true,until:start+168*hour},start)
    }
    const candidate=await node.run<{version:number,proposal:Proposal}>({kind:'design',approved:true},start)
    requireThat(candidate)
    save('procedure',candidate)
    trial=candidate.version
    console.log('Pending procedure',trial)
  }finally{await node.close()}
  for(const [index,c] of unseen().entries()){
    for(const test of (index%2?[true,false]:[false,true])){
      const arm=test?'candidate':'baseline'
      const row=await play(c,'network',test?home:join(root,'fresh',c.id),request,test?{trial}:undefined)
      save(randomUUID(),{arm,id:c.id,...row})
      console.log(index+1,arm,row.log.length,'exchanges',row.ledger.length,'calls',row.ms,'ms')
    }
  }
}
