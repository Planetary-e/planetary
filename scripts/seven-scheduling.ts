import { execFileSync } from 'node:child_process'
import { totalmem } from 'node:os'
import { requireThat } from '../src/policy.ts'
import { startCollaboration,type AgentUsage } from '../src/qwen.ts'
import { selectPassages } from '../src/seven.ts'

const flags=process.argv.slice(2)
requireThat(flags.includes('--synthetic-only')&&flags.every(f=>f==='--synthetic-only'||f==='--two-slots'),
  'Pass --synthetic-only and optionally --two-slots.')

// Independent fictional requests. Never send the reference selections or other owners' data.
const cases=[
  {marker:'Wren8137',request:'When may we collect the loan radios?',yourOffer:'I schedule radio pickups.',
    notes:['Loan radios can be collected at noon on Friday.','The bakery closes at six.'],expected:'1'},
  {marker:'Moss4359',request:'How much does one replacement screen cost?',yourOffer:'I provide repair estimates.',
    notes:['The art studio has three windows.','One replacement screen costs €37.'],expected:'2'},
  {marker:'Dune5628',request:'What are the room capacity and access limitation?',yourOffer:'I maintain the venue register.',
    notes:['The room seats twelve.','Access is by stairs only.'],expected:'1,2'}
]
const report=(row:object)=>console.log(JSON.stringify(row))
type Model='gemma'|'qwen'

async function run(model:Model,slots:1|2,baseline?:string[]){
  let phase='capacity'
  try{
    if(slots===2){
      // A conservative admission check, not a measurement of available GPU memory.
      const pressure=execFileSync('/usr/bin/memory_pressure',['-Q'],{encoding:'utf8',timeout:3000})
      requireThat(totalmem()>=16*2**30&&Number(pressure.match(/free percentage:\s*(\d+)%/)?.[1])>=30)
    }
    phase='startup or slot verification'
    const usage:AgentUsage[]=[],outputs:string[]=[],latencyMs:number[]=[],completedMs:number[]=[]
    const stop=AbortSignal.timeout(120000)
    const start=performance.now()
    const engine=await startCollaboration(model,stop,u=>usage.push(u),slots)
    try{
      phase='inference'
      const ready=performance.now()
      let next=0,correct=0,crossMarkers=0
      async function worker(){
        while(next<cases.length){
          const index=next++
          const {marker,request,yourOffer,notes,expected}=cases[index]
          const documents=notes.map((text,i)=>({number:i+1,text:marker+' · '+text}))
          const began=performance.now()
          const result=await engine.infer({stage:'offer',input:{request,yourOffer,documents}},stop)
          const end=performance.now()
          latencyMs[index]=Math.round(end-began)
          completedMs[index]=Math.round(end-ready)
          outputs[index]=JSON.stringify([result.position,result.documents])
          if(cases.some((other,i)=>i!==index&&outputs[index].toLowerCase().includes(other.marker.toLowerCase())))crossMarkers++
          try{
            const selected=selectPassages(notes,result)
            if(selected.length&&result.documents.split(',').map(s=>s.trim()).sort().join(',')===expected)correct++
          }catch{/* An invalid selection stays in the denominator. */}
        }
      }
      await Promise.all(Array.from({length:slots},worker))
      const ms=performance.now()-ready
      requireThat(usage.length===cases.length&&usage.every(u=>u.finish==='stop'&&u.rssKiB>0))
      const output=usage.reduce((sum,u)=>sum+u.output,0)
      report({model,slots,contextPerSlot:16384,promptCache:false,requests:cases.length,
        startupMs:Math.round(ready-start),ms:Math.round(ms),latencyMs,completedMs,
        requestsPerSecond:+(cases.length*1000/ms).toFixed(3),outputTokensPerSecond:+(output*1000/ms).toFixed(2),
        maxSampledRssKiB:Math.max(...usage.map(u=>u.rssKiB)),input:usage.reduce((sum,u)=>sum+u.input,0),
        output,correct,crossMarkers,exactMatches:baseline&&outputs.filter((x,i)=>x===baseline[i]).length})
      if(crossMarkers)process.exitCode=1
      return outputs
    }finally{await engine.close()}
  }catch{
    report({model,slots,failed:phase})
    process.exitCode=1
  }
}

for(const model of ['gemma','qwen'] as const){
  const baseline=await run(model,1)
  if(baseline&&flags.includes('--two-slots'))await run(model,2,baseline)
}
