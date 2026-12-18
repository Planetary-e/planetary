import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {startQwen} from '../../src/qwen.ts'
import {run,type Arm} from './network.ts'
import {astra,identity,meter} from './astra.ts'
import {tasks} from './bank.ts'

const inputs=['bank.ts','wire.mjs','astra.ts','network.ts','../../src/guardian.ts','../collective/agents.ts',
  '../collective/cases.ts','../collective/trial.ts','../collective/discovery.mjs','../../src/qwen.ts']
const digest=()=>createHash('sha256').update(inputs.map(f=>readFileSync(new URL(f,import.meta.url),'utf8')).join('\0')).digest('hex')
const protocol=digest()
const flag=process.argv[2]
const offline=flag==='--offline'
const networkOnly=process.argv[3]==='--network-only'
const arms:Arm[]=networkOnly?['cold','learning']:offline?['offline']:['direct','independent','cold','learning']
assert((offline||flag==='--send-synthetic-only')&&process.argv.length===(networkOnly?4:3)&&!(offline&&networkOnly))
const signal=AbortSignal.timeout(900000)
const matches=JSON.parse(execFileSync(process.execPath,['--experimental-transform-types','scripts/collective/discovery.mjs'],{encoding:'utf8',timeout:30000}))
assert.match(matches.revision,/^[0-9a-f]{40}$/)
const rows=matches.rows as [number,number][][]
// Resolve equal semantic scores deterministically before local selection.
for(const hits of rows)hits.sort((a,b)=>b[1]-a[1]||a[0]-b[0])
const root=mkdtempSync(join(tmpdir(),'planetary-sovereign-'))
// The relay's own journal diagnostics may include local paths. The only
// standard output of this standalone process is the numeric experiment.
const output=process.stdout.write.bind(process.stdout)
process.stdout.write=()=>true
const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
let local:Awaited<ReturnType<typeof startQwen>>|undefined
try{
  if(offline)local=await startQwen(signal,usage,{effort:'high',loop:false})
  for(const arm of arms){
    const cost=meter(),start=performance.now()
    const active=local??{async choose(){throw Error('Unexpected local inference')}}
    const result=await run(arm,mkdtempSync(join(root,'arm-')),rows,active,offline?undefined:astra(cost),signal)
    assert.equal(result.rows.length,tasks.length)
    assert.equal(result.calls,offline?usage.completed:cost.calls)
    assert.equal(digest(),protocol)
    output(JSON.stringify({protocol,revision:matches.revision,arm,provider:offline?'local':identity,
      elapsed:Math.round(performance.now()-start),usage:offline?usage:cost,...result})+'\n')
  }
}finally{
  await local?.close()
  rmSync(root,{recursive:true,force:true})
}
