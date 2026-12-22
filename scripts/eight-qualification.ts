// Offline only. Do not send the answer key or the schedule to a model.
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import protocol from '../benchmarks/alpha-8-comparison.json' with {type:'json'}
import {grade,probe,responsibilities,type Responsibility} from '../src/eight/qualification.ts'
import {summarize} from './seven-scale-summary.ts'

const hashes={
  'alpha-8-comparison.json':'e55f6cb63fc55050eeba893bcee06928d5233675c0341e2b72e11eabdd58e863',
  'alpha-8-probes.json':'b04b76fb6b67b2904a2af27a6d65bfc358972c12ae22bbc30fe687e839013f9b',
  'alpha-8-rubric.json':'34a23c63117cf16c713da1121ac60e0f4a3c2b6d0d84df5d23e36f1aebb8ecd0',
  'alpha-7-scale-results.csv':'5546ca1538266b6ac1591b0046e50b372d64cd718f507ba5f3a8c83f86e2784e'
}
function frozen(name:keyof typeof hashes){
  const bytes=readFileSync(new URL('../benchmarks/'+name,import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hashes[name],name)
  return bytes.toString()
}

type Arm=keyof typeof protocol.arms
type Profile=keyof typeof protocol.profiles
export const arms=Object.keys(protocol.arms) as Arm[]
export function requested(arm:Arm,role:Responsibility){
  const map:Record<string,string>=protocol.arms[arm]
  const id=map[role]??map.default
  if(id==='unmeasured')return undefined
  assert(Object.hasOwn(protocol.profiles,id))
  return id as Profile
}

// Rotate arm order. Each request is an independent attempt. The caller
// still has to resolve the exact version, policy and permission per attempt.
export function schedule(){
  frozen('alpha-8-comparison.json')
  frozen('alpha-8-probes.json')
  frozen('alpha-8-rubric.json')
  return responsibilities.flatMap((role,i)=>arms.map((_,j)=>{
    const arm=arms[(i+j)%arms.length]
    const profile=requested(arm,role)
    return {arm,role,profile,input:probe(role,'heldout')}
  }))
}

type Observation={
  arm:Arm,role:Responsibility,model:string,effort:string,response:string,
  ms:number,input:number|null,output:number|null,peakBytes:number|null,extraCents:number|null
}
// Optional in-memory scoring for separately authorized trials. A gap
// stays a gap. Never pool missing data as a zero-cost recommendation.
export function evaluate(observations:Observation[]){
  const plan=schedule()
  const scored=new Map<string,ReturnType<typeof grade>&Omit<Observation,'response'>>()
  for(const {response,arm,role,model,effort,ms,input,output,peakBytes,extraCents} of observations){
    const row={arm,role,model,effort,ms,input,output,peakBytes,extraCents}
    const cell=plan.find(p=>p.arm===row.arm&&p.role===row.role)
    assert(cell?.profile)
    assert.deepEqual([row.model,row.effort],protocol.profiles[cell.profile])
    const key=row.arm+'/'+row.role
    assert(!scored.has(key))
    assert(Number.isFinite(row.ms)&&row.ms>=0)
    for(const n of [row.input,row.output,row.peakBytes,row.extraCents])
      assert(n===null||(Number.isSafeInteger(n)&&n>=0))
    scored.set(key,{...row,...grade(row.role,response,'heldout')})
  }
  return plan.map(({arm,role,profile})=>({arm,role,profile,result:scored.get(arm+'/'+role)??null}))
}

// Compare identical tasks to the simple single-profile reference. Keep
// the unmatched counts visible even if the overlap looks perfect.
export function paired(observations:Observation[]){
  const cells=evaluate(observations)
  return arms.slice(1).map(arm=>{
    const rows=cells.filter(c=>c.arm===arm)
    let pairs=0,gains=0,losses=0,deltaMs=0,deltaExternal=0,deltaCritical=0
    let deltaCents:number|null=0
    for(const {role,result} of rows){
      const base=cells.find(c=>c.arm==='A'&&c.role===role)?.result
      if(!base||!result)continue
      pairs++
      gains+=Number(result.pass&&!base.pass)
      losses+=Number(!result.pass&&base.pass)
      deltaCritical+=Number(result.critical)-Number(base.critical)
      deltaMs+=result.ms-base.ms
      deltaExternal+=Number(result.model.startsWith('gpt-'))-Number(base.model.startsWith('gpt-'))
      if(deltaCents!==null&&result.extraCents!==null&&base.extraCents!==null)
        deltaCents+=result.extraCents-base.extraCents
      else deltaCents=null
    }
    return {arm,pairs,unmatched:rows.length-pairs,
      differences:pairs?{gains,losses,deltaCritical,deltaMs,deltaExternal,deltaCents}:null}
  })
}

// Same exact archived attempts as EXP-132. These selected rows can only
// support retrospective comparisons of individual jobs (no network calls).
export function replay(){
  frozen('alpha-8-comparison.json')
  const rows=frozen('alpha-7-scale-results.csv').trimEnd().split('\n').slice(1).map(row=>row.split(','))
  summarize() // re-run the original grading and completeness checks
  const mapping={write:'extraction',read:'retrieval',review:'verification',
    fit:'assessment',deliver:'deliverable'} as const
  return arms.map(arm=>{
    let passed=0,critical=0,covered=0,external=0,ms=0,input=0,output=0
    const profiles=new Set<string>()
    for(const [task,role] of Object.entries(mapping)){
      const profile=requested(arm,role)
      if(!profile)continue
      profiles.add(profile)
      const [model,effort]=protocol.profiles[profile]
      const jobs=rows.filter(x=>x[3]===task&&x[0]===model&&x[1]===effort)
      assert.equal(jobs.length,task==='deliver'?4:3)
      for(const row of jobs){
        assert(row[9]&&row[10]&&row[11])
        covered++
        passed+=Number(row[7])
        critical+=Number(row[8])
        input+=Number(row[9])
        output+=Number(row[10])
        ms+=Number(row[11])
        external+=Number(model.startsWith('gpt-'))
      }
    }
    return {arm,covered,passed,critical,external,ms,input,output,profiles:profiles.size}
  })
}

if(import.meta.main){
  const cells=evaluate([])
  console.log('EXP-132 archived cases only. Times sum request milliseconds, excluding local startup.')
  console.table(replay())
  console.log('Held-out cells:',cells.length,'without a screened local option:',cells.filter(p=>!p.profile).length,
    'new model results:',cells.filter(p=>p.result).length)
}
