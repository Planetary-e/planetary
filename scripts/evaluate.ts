import { readFileSync,readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { compare,fingerprints,inventory,passed,type Snapshot } from './evaluation.ts'
import { generateLocal,platformScores } from './platform-scores.ts'

const flags=process.argv.slice(2)
const live=flags.includes('--live'),snapshot=flags.includes('--snapshot'),json=flags.includes('--json')
const custom=flags.filter(f=>f.startsWith('--against='))
const reference=custom.length?custom[0].slice('--against='.length):new URL('../benchmarks/platform-v1.json',import.meta.url)
function run(label:string,cmd:string,args:string[]){
  const result=spawnSync(cmd,args,{encoding:'utf8',timeout:180000,maxBuffer:8*1024*1024})
  if(result.status!==0){
    // Never mix arbitrary child process logs into a machine-readable report.
    if(!json&&!snapshot)console.error(result.stdout?.slice(-2500),result.stderr?.slice(-1000))
    throw Error(label+' failed. Reproduce with '+[cmd,...args].join(' '))
  }
  return result.stdout
}
async function evaluate(){
  if(!reference||custom.length>1||flags.some(f=>!['--live','--json','--snapshot',...custom].includes(f))||
      (snapshot&&(live||json||custom.length)))
    throw Error('Use npm run eval -- [--live] [--json] [--against=path] or --snapshot alone.')
  const base:Snapshot|undefined=snapshot?undefined:JSON.parse(readFileSync(reference,'utf8'))
  const stamp=fingerprints()
  const checks:Record<string,number>={}
  for(const {name,tests} of inventory(readdirSync('tests'))){
    const tap=run(name,process.execPath,['--test','--test-reporter=tap',...tests])
    checks[name]=passed(tap)
    if(!json&&!snapshot)console.log('PASS',name,'·',checks[name])
  }
  // Existing validated scoring paths. No providers, downloads or live relays.
  const reports=['capability','team','fit','dispatch','scope','working','intervention','preservation']
  for(const report of reports)run(report,process.execPath,['scripts/'+report+'-report.ts'])
  if(live)console.error('Running local Qwen on 80 openings and 97 offer comparisons. No external provider.')
  const scores=await platformScores(live?generateLocal():undefined)
  const current:Snapshot={version:1,...stamp,checks,...scores}
  if(JSON.stringify(stamp)!==JSON.stringify(fingerprints()))throw Error('Inputs changed during evaluation. Repeat on a stable checkout.')
  if(!snapshot&&(!base||typeof base!=='object'))throw Error('Missing reference')
  const comparison=compare(base??current,current,live)
  if(snapshot){
    if(comparison.verdict!=='unchanged')throw Error('Invalid candidate reference')
    console.log(JSON.stringify(current,null,2))
    return
  }
  const status=comparison.verdict
  const evidence=live?'Fresh local Qwen on EXP-051, recorded retrieval and prior cases':'Recorded model decisions and retrieval, current policy code'
  if(json)console.log(JSON.stringify({comparison,evidence,reports,current},null,2))
  else{
    console.log('\nPlatform evaluation v1 ·',evidence)
    console.log(Object.values(checks).reduce((a,b)=>a+b,0),'checks passed ·',reports.length,'historical reports validated')
    console.table(Object.entries(current.metrics).map(([metric,value])=>({
      metric,baseline:base!.metrics[metric],candidate:value,delta:value-base!.metrics[metric]
    })))
    console.log('Intended contributors reached, paired by request')
    console.table(comparison.paired)
    console.log('Historical context only, excluded from comparison',current.history)
    console.log('Measured outcomes ·',status.toUpperCase())
    for(const key of ['blocks','reasons','gains','losses'] as const)
      if(comparison[key].length)console.log(key,comparison[key].join(', '))
    if(comparison.sourceChanged)console.log('Product source changed. Check live behavior for affected features outside these measurements.')
    console.log('See benchmarks/README.md for coverage and limits.')
  }
  if(status!=='improved'&&status!=='unchanged')process.exitCode=status==='trade-off'||status==='incomparable'?2:1
}
try{await evaluate()}catch(error){
  if(json)console.log(JSON.stringify({comparison:{verdict:'blocked'},error:'Evaluation could not finish. Run without --json for diagnostics.'}))
  else console.error('Platform evaluation blocked.',error instanceof Error?error.message:'Check inputs.')
  process.exitCode=1
}
