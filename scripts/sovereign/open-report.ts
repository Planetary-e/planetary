import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {identity,type meter} from './astra.ts'
import {gemmaId} from '../../src/effort.ts'
import {challenges} from './challenges.ts'
import {paired} from '../intelligence/compare.ts'

const arms=['direct','cold','learning'] as const
type Arm=typeof arms[number]
type Entry={arm:Arm,marks:string|null,methods:number,cues:number}
type Usage=Omit<ReturnType<typeof meter>,'reasoning'> & {reasoning:number|null}
type Trial={provider:string,protocol:string,revision:string,freshLast:boolean,panels:Entry[][],usage:Record<Arm,Usage>,attempts?:number}
export const localIdentity='local/'+gemmaId+'/high'

export function protocol(provider=identity){
  const hash=createHash('sha256')
  for(const name of ['scripts/sovereign/challenges.ts','scripts/sovereign/open.ts','scripts/sovereign/open-discovery.mjs',
    'scripts/sovereign/astra.ts','scripts/sovereign/wire.mjs','src/guardian.ts','src/team.ts','src/experience.ts',
    'src/collaboration.ts','src/memory.ts','tests/resonance-fixture.mjs',
    ...(provider===localIdentity?['src/qwen.ts','src/effort.ts','src/reason.ts','src/policy.ts']:[])]){
    hash.update(name).update('\0').update(readFileSync(name)).update('\0')
  }
  return hash.digest('hex')
}

function keys(obj:object,expected:string){
  assert.deepEqual(Object.keys(obj).sort(),expected.split(' ').sort())
}
export function replay(t:Trial){
  const local=t.provider===localIdentity
  keys(t,'provider protocol revision freshLast panels usage'+(local?' attempts':''))
  assert.equal(typeof t.freshLast,'boolean')
  const end=t.panels.length-Number(t.freshLast)
  if(local){
    assert(!t.freshLast)
    assert.equal(t.revision,'bfa248da85b1784ba3713c9a0b7d2c5bbe7143be')
  }else assert.equal(t.provider,identity)
  assert.match(t.protocol,/^[a-f0-9]{64}$/)
  assert.match(t.revision,/^[a-f0-9]{40}$/)
  keys(t.usage,arms.join(' '))
  assert.equal(t.panels.length,challenges.length)
  const seen=new Set<number>()
  for(const [i,panel] of t.panels.entries()){
    if(i===end)seen.clear()
    assert.deepEqual(panel.map(r=>r.arm).sort(),[...arms].sort())
    const prior=challenges[i].pair.filter(id=>seen.has(id)).length
    for(const entry of panel){
      keys(entry,'arm marks methods cues')
      if(entry.marks!==null)assert.match(entry.marks,/^[01]{4}$/)
      if(local)assert.equal(entry.methods,entry.cues)
      for(const count of [entry.methods,entry.cues]){
        assert(Number.isInteger(count)&&count>=0&&count<=(entry.arm==='learning'?prior:0))
      }
    }
    challenges[i].pair.forEach(id=>seen.add(id))
  }
  const rows=(arm:Arm)=>t.panels.map(panel=>panel.find(r=>r.arm===arm)!)
  const complete=t.panels.map(panel=>panel.every(r=>r.marks!==null))
  const passes=(a:Arm)=>rows(a).map(r=>r.marks==='1111')
  const points=(a:Arm)=>rows(a).map(r=>r.marks?.replaceAll('0','').length??0)
  const sum=(xs:number[])=>xs.reduce((a,b)=>a+b,0)
  const table=arms.map(arm=>{
    const usage=t.usage[arm],ok=passes(arm),answers=rows(arm).filter(r=>r.marks!==null).length
    keys(usage,'calls input output reasoning cached ms')
    if(local){
      assert.equal(usage.reasoning,null)
      assert.equal(usage.cached,0)
      assert(usage.output<=960*usage.calls)
      if(usage.calls)assert(usage.input>0&&usage.output>0&&usage.ms>0)
    }
    assert(Object.entries(usage).every(([k,n])=>n===null?local&&k==='reasoning':Number.isSafeInteger(n)&&n>=0))
    assert(usage.input>=usage.cached&&usage.output>=(usage.reasoning??0))
    assert(usage.calls>=answers*3&&usage.calls<=ok.length*3)
    return {arm,answers,usable:ok.filter(Boolean).length,first:ok.slice(0,2).filter(Boolean).length,
      later:ok.slice(2,end).filter(Boolean).length,points:sum(points(arm)),
      beforeReset:ok.slice(0,end).filter(Boolean).length,
      common:ok.filter((v,i)=>complete[i]&&v).length,commonPoints:sum(points(arm).filter((_,i)=>complete[i])),
      methods:sum(rows(arm).map(r=>r.methods)),cues:sum(rows(arm).map(r=>r.cues)),...usage}
  })
  if(local){
    const calls=sum(table.map(r=>r.calls))
    const missing=3*challenges.length-sum(table.map(r=>r.answers))
    assert(Number.isSafeInteger(t.attempts)&&t.attempts!>=calls&&t.attempts!<=Math.min(72,calls+missing))
  }
  function compare(a:Arm,b:Arm){
    const baseline=points(b)
    const changes=points(a).map((v,i)=>v-baseline[i])
    return {comparison:a+' vs '+b,...paired(passes(b),passes(a)),wins:changes.filter(v=>v>0).length,
      losses:changes.filter(v=>v<0).length,ties:changes.filter(v=>v===0).length}
  }
  return {table,completeCases:complete.filter(Boolean).length,
    pairs:[compare('learning','direct'),compare('cold','direct'),compare('learning','cold')],
    win:!t.freshLast&&table[2].usable>Math.max(table[0].usable,table[1].usable)}
}
// Freeze the entire shuffled scorecard before opening the first mapping.
// Only numeric counters and marks can pass through to the reference.
function unmask(dir:string,lastDir?:string,local=false){
  const grades:(string|null)[][]=JSON.parse(readFileSync(0,'utf8'))
  assert.equal(grades.length,challenges.length)
  const last=grades.length-1
  const read=(name:string)=>JSON.parse(readFileSync(join(lastDir&&name.endsWith('-'+last)?lastDir:dir,name+'.json'),'utf8'))
  for(const [i,row] of grades.entries()){
    const answers=read('panel-'+i)
    assert.equal(row.length,3)
    assert.equal(answers.length,3)
    row.forEach((v,j)=>{
      if(answers[j]===null)assert.equal(v,null)
      else assert.match(v!,/^[01]{4}$/)
    })
  }
  const panels=grades.map((row,i)=>{
    const key=read('key-'+i)
    return row.map((marks,j)=>({...key[j],marks}))
  })
  const {index,armMeters,provider:recorded,attempts}=read('cost-'+last)
  const provider=local?localIdentity:identity
  assert.equal(recorded,local?localIdentity:undefined)
  if(local){
    assert(!lastDir)
    // The local worker checks the reasoning channel but meters total output only.
    for(const arm of arms)armMeters[arm].reasoning=null
  }
  if(lastDir){
    const first=read('cost-'+(last-1))
    assert.deepEqual(first.index,index)
    for(const arm of arms)for(const field of Object.keys(armMeters[arm])){
      armMeters[arm][field]+=first.armMeters[arm][field]
    }
  }
  const result={provider,protocol:protocol(provider),revision:index.revision,freshLast:!!lastDir,panels,usage:armMeters,
    ...(local?{attempts}:{})}
  replay(result)
  console.log(JSON.stringify(result,null,2))
}
if(import.meta.main&&['--unmask','--unmask-gemma'].includes(process.argv[2])){
  unmask(process.argv[3],process.argv[4],process.argv[2]==='--unmask-gemma')
}else if(import.meta.main){
  const local=process.argv[2]==='--gemma'
  assert(process.argv.length===(local?3:2))
  const trial=JSON.parse(readFileSync(local?'benchmarks/sovereign-open-gemma-v1.json':'benchmarks/sovereign-open-v1.json','utf8'))
  assert.equal(trial.provider,local?localIdentity:identity)
  const result=replay(trial)
  console.log(trial.provider,'· local protocol matches reference',trial.protocol===protocol(trial.provider))
  console.log('Cases completed by all three workflows',result.completeCases)
  console.table(result.table)
  console.table(result.pairs)
  console.log('Last case started fresh',trial.freshLast)
  console.log('Uninterrupted learning win',result.win)
}
