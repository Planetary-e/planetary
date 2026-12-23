import {lstatSync,readFileSync,readdirSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {requireThat} from '../src/policy.ts'
import type {AgentUsage} from '../src/qwen.ts'
import type {project} from './nine-round.ts'
import type {grade} from '../benchmarks/nine/study-grade.ts'

// Aggregate only the synthetic lab records. No prompt or participant text
// is needed for this report. Independent review reads artifacts separately.
type Row={result:Awaited<ReturnType<typeof project>>,score:ReturnType<typeof grade>,ledger:AgentUsage[]}
export function measures({result:r,score:s,ledger}:Row){
  const n=(select:(x:AgentUsage)=>number)=>ledger.reduce((a,x)=>a+select(x),0)
  return {stop:r.stop,passed:s.pass,sourceCoverage:s.evidence,quality:s.quality,
    contacts:r.used.contacts,messages:r.used.messages,repeatRequests:r.contacts.length-r.used.contacts,
    extra:s.extra.length,missing:s.missing.length,resonance:r.resonance,email:r.email,
    calls:r.used.calls,input:n(u=>u.input),output:n(u=>u.output),ms:r.ms,inferenceMs:n(u=>u.ms),
    peakSampleKiB:Math.max(0,...ledger.map(u=>u.rssKiB))}
}
if(import.meta.main){
  const root=process.argv[2]
  requireThat(/^\/private\/tmp\/planetary-nine-[a-zA-Z0-9]{6}$/.test(root)&&realpathSync(root)===root)
  const files=readdirSync(root)
  const load=(file:string)=>{
    const path=join(root,file),s=lstatSync(path)
    requireThat(s.isFile()&&s.nlink===1&&s.size<1000000)
    return JSON.parse(readFileSync(path,'utf8'))
  }
  const arms:Record<string,Record<string,ReturnType<typeof measures>>>={}
  for(const name of files){
    const match=/^([a-z]+)-(practice|shadow|B|C|D|E|F|replay|one-round|no-review|no-personal|introduction|no-introduction)\.json$/.exec(name)
    if(match){
      const [,id,arm]=match
      ;(arms[arm]??={})[id]=measures(load(name))
    }
  }
  const common=Object.keys(arms.D??{}).filter(id=>arms.E?.[id])
  const controls=common.filter(id=>Object.hasOwn(armsScore(id).checks,'private'))
  function armsScore(id:string){return load(id+'-D.json').score as ReturnType<typeof grade>}
  const paired=common.filter(id=>!controls.includes(id))
  const flips=paired.filter(id=>arms.D[id].passed!==arms.E[id].passed)
  console.log(JSON.stringify({finished:files.includes('complete.json'),settings:load('settings.json'),arms,
    mechanicalOnly:{controls,pairs:paired.length,gains:flips.filter(id=>arms.E[id].passed),losses:flips.filter(id=>arms.D[id].passed)}},null,2))
}
