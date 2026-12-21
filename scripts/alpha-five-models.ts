import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { requireThat } from '../src/policy.ts'
import { startGemma,startQwen,startStudyCandidate,startCPUStudy } from '../src/qwen.ts'
import { meter,pressureLevel } from './field-meter.ts'
import { run,bank,keys,type Case,type Key } from './alpha-five-writer.ts'

async function guard(){
  let level=pressureLevel()
  for(let i=0;i<90&&level==='2';i++){
    await wait(1000)
    level=pressureLevel()
  }
  requireThat(level==='1','Pressure stop before inference')
}

function frozen(file:string,hash:string){
  const raw=readFileSync(new URL('../benchmarks/alpha-five-transfer'+file+'.json',import.meta.url))
  requireThat(createHash('sha256').update(raw).digest('hex')===hash)
  return JSON.parse(raw.toString())
}
export function inputs(set:string){
  if(set==='replay')return {histories:bank,rubric:keys,conditions:['verbatim','corrected','extracted'] as const}
  requireThat(set==='transfer')
  const histories:Case[]=frozen('','dc2b8dfa0862157eba9a0841320742cdc9424cf16b926a3b7ee69ad2c2bcf171')
  const rubric:Key[]=frozen('-key','c1104ecb0352488eaf8018a9667c05141014e16862d744b8cdc44f1af50b378d')
  return {histories,rubric,conditions:['corrected'] as const}
}

if(import.meta.main){
  const [set,model,effort,profile='metal']=process.argv.slice(2)
  requireThat(['metal','cpu'].includes(profile)&&(model==='gemma'||model==='qwen'||model==='9b')&&(effort==='off'||effort==='high'||profile==='cpu'&&effort==='medium'))
  const tasks=inputs(set)
  const readerOnly=process.argv[6]==='reader'
  const writerOnly=process.argv[6]==='writer'
  requireThat(process.argv.length<=6||(readerOnly||writerOnly)&&process.argv.length===7)
  await guard()
  const finish=meter()
  let done=false
  try{
    const result=await run({...tasks,readerOnly,conditions:readerOnly?['corrected']:writerOnly?[]:tasks.conditions,before:guard,start:(signal,usage)=>{
      requireThat(usage)
      if(profile==='cpu')return startCPUStudy(model,signal,usage,effort)
      if(model==='9b')return startStudyCandidate('9b',signal,usage,effort==='high'?'high':'quick')
      return (model==='gemma'?startGemma:startQwen)(signal,usage,{effort,loop:false})
    }})
    const measure=finish()
    done=true
    console.log(JSON.stringify({set,model,effort,profile,readerOnly,measure,...result}))
  }finally{if(!done)finish()}
}
