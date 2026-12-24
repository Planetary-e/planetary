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
function workspace(){
  process.umask(0o077)
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  console.log('Private evolution trial',root)
  const save=(file:string,row:object)=>writeFileSync(join(root,file+'.json'),JSON.stringify(row),{flag:'wx'})
  return {root,save}
}
type Review='counts'|'sequence'
type RecordEntry={project:string,receipt:Receipt,sequence?:string}
export function previous():RecordEntry[]{
  return JSON.parse(frozen('./fixtures/observations146.json','7f5424758f4b463cff75c37901d347d4547d2e19ea8fcbc1659b3e96f4ee9b7c'))
}
export function unfamiliar():Omit<Case,'practice'>[]{
  frozen('../docs/experiments/EXP-147-rubric.md','2bebb53392c6199b277d63dc7d098c4c940d9d0ea882299c29a5fa47e92854be')
  return JSON.parse(frozen('./fixtures/negotiation147.json','5e3a616832cf5c798ecf0a75e8e0200eabe98acea1d6c9693ea4721422cb3aaa'))
}

async function generate(request:Request,home:string,save:ReturnType<typeof workspace>['save'],
    records:RecordEntry[],review?:Review){
  const prefix=review?review+'-':''
  const start=Date.now(),signal=AbortSignal.timeout(120000)
  const node=resident(home,'owner',async job=>{
    requireThat(job.stage==='evolve')
    const {raw,input,output}=await request(job,signal)
    save(prefix+'design-usage',{input,output,ms:Date.now()-start})
    return answer(job,raw)
  },signal)
  let trial:number
  try{
    await node.run({kind:'open',profile},start)
    for(const {project,receipt,sequence} of records){
      await node.run({kind:'observe',project,receipt,approved:true,
        ...(review==='sequence'&&{sequence,retainSequence:true}),until:start+168*hour},start)
    }
    const candidate=await node.run<{version:number,proposal:Proposal}>({kind:'design',approved:true,review},start)
    requireThat(candidate)
    save(prefix+'procedure',candidate)
    trial=candidate.version
    console.log('Pending procedure',trial)
  }finally{await node.close()}
  return trial
}

export async function evolution(request:Request){
  const {root,save}=workspace()
  const home=join(root,'candidate')
  const trial=await generate(request,home,save,training())
  for(const [index,c] of unseen().entries()){
    for(const test of (index%2?[true,false]:[false,true])){
      const arm=test?'candidate':'baseline'
      const row=await play(c,'network',test?home:join(root,'fresh',c.id),request,test?{trial}:undefined)
      save(randomUUID(),{arm,id:c.id,...row})
      console.log(index+1,arm,row.log.length,'exchanges',row.ledger.length,'calls',row.ms,'ms')
    }
  }
}

export const arms=['baseline','counts','sequence'] as const
export function harder():Omit<Case,'practice'>[]{
  frozen('../docs/experiments/EXP-148-rubric.md','fe6d0439036534eb3098e9c6a46cc5f9d94dfcf95c1eabff7fea880ad73c8eca')
  return JSON.parse(frozen('./fixtures/negotiation148.json','63c1dcc6863f07c8272b354aadcca01c561166ac93747977a999a80072a20add'))
}

// Isolated replication only. Pin the exact EXP-147 artifacts before any call.
// Never open the earlier owner vaults, change statuses or redesign advice.
export function archived(root:string){
  const read=(arm:Review,hash:string)=>{
    const bytes=readFileSync(join(root,arm+'-procedure.json'))
    requireThat(createHash('sha256').update(bytes).digest('hex')===hash)
    return (JSON.parse(bytes.toString()) as {proposal:Proposal}).proposal
  }
  return {
    counts:read('counts','af528fe00ada6ab935951334908dae5b42b48cdf5987ce705fe32738b6268041'),
    sequence:read('sequence','fa150e9416902ffbcc72cfc45950441ba67093e4ef59b83499810a292e7122da')
  }
}

export async function replicateHard(request:Request){
  const root=process.env.PLANETARY_EXP147
  requireThat(root)
  return panel(request,harder(),archived(root))
}

export async function semantic(request:Request){
  return panel(request,unfamiliar())
}

async function panel(request:Request,cases:ReturnType<typeof unfamiliar>,replay?:Record<Review,Proposal>){
  const records=previous()
  const {root,save}=workspace()
  const versions=new Map<Review,number>()
  for(const review of ['counts','sequence'] as const){
    const designer:Request=replay
      ?async()=>({raw:JSON.stringify(replay[review]),input:0,output:0})
      :request
    versions.set(review,await generate(designer,join(root,review),save,records,review))
  }
  for(const [index,c] of cases.entries()){
    for(let offset=0;offset<arms.length;offset++){
      const arm=arms[(index+offset)%arms.length]
      const row=arm==='baseline'
        ?await play(c,'network',join(root,'fresh',c.id),request)
        :await play(c,'network',join(root,arm),request,{trial:versions.get(arm)!})
      save(randomUUID(),{arm,id:c.id,...row})
      console.log(index+1,arm,row.log.length,'exchanges',row.ledger.length,'calls',row.ms,'ms')
    }
  }
}
