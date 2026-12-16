import { readdirSync } from 'node:fs'
import { cases,hash } from './dispatch-bank.ts'
import { arms,code,replays } from './dispatch-mask.ts'
import { read,root,ready as available } from './dispatch-store.ts'
import { requireThat } from '../src/policy.ts'
import { parseRoute } from '../src/dispatch.ts'
const totals={calls:0,input:0,output:0,reasoning:0,ms:0}
const usage={roles:{...totals},grading:{...totals}}
for(const file of readdirSync(root)){
  if(!/^(astra|grade)-[a-f0-9]{64}\.json$/.test(file))continue
  const data=read(file.slice(0,-5))
  requireThat(data.model==='gpt-6.3-astra')
  const cost=file.startsWith('astra')?usage.roles:usage.grading
  cost.calls++
  cost.input+=data.usage.input_tokens
  cost.output+=data.usage.output_tokens
  cost.reasoning+=data.usage.reasoning_output_tokens
  cost.ms+=data.ms
}
const scores=[...arms,...replays.filter(arm=>cases.every((_,n)=>available(arm+'-'+n)))].map(arm=>{
  const rows=cases.map(([expected,,,criterion],n)=>{
    const {calls,ms,result,input,output}=read(arm+'-'+n)
    const judgment=calls.find((c:{role:string})=>c.role==='judge')
    const first=result.route==='error'?'error':judgment?parseRoute(judgment.output).route:result.route
    const route=result.route
    const generated=['local','memory'].includes(route)
    const needsDraft=['local','memory'].includes(expected)
    const solved=needsDraft?generated&&read('grade-'+code(n,result.text)).outputs[0].pass:
      expected==='tool'?route==='tool'&&result.text===criterion:undefined
    requireThat(solved===undefined||typeof solved==='boolean')
    return {first,route,solved,ms,input,output,calls:calls.length,
      asks:route==='owner',externalSuggestion:route==='compute'||route==='peer'}
  })
  return {arm,rows,peakKiB:['off','high'].includes(arm)?read(arm+'-meter').peakKiB:undefined}
})
console.log(JSON.stringify({hash,usage,scores}))
