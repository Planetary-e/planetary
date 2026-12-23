import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {requireThat} from '../policy.ts'
import {maxAgentCalls} from './mac-roles.ts'

export type Operation='read'|'calculate'|'review'
type Status='complete'|'blocked'
type Step=Operation|Status

// Pi drives the sequence. A worker cannot invent an operation, its arguments,
// an observation or a terminal result. The host checks both halves of each step.
export async function piLoop(signal:AbortSignal,check:()=>void,next:()=>Promise<Step>,execute:(op:Operation)=>Promise<void>){
  check()
  const file=fileURLToPath(new URL('./pi-worker.mjs',import.meta.url))
  const deps=fileURLToPath(new URL('../../node_modules',import.meta.url))
  const worker=spawn(process.execPath,['--permission','--allow-fs-read='+deps,'--allow-fs-read='+file,file],{
    stdio:['pipe','pipe','ignore'],env:{PATH:'/usr/bin:/bin'},cwd:deps
  })
  const stop=()=>{if(worker.exitCode===null)worker.kill()}
  const closed=new Promise<number|null>(resolve=>worker.once('close',resolve))
  worker.once('error',stop)
  worker.stdin.on('error',stop)
  signal.addEventListener('abort',stop,{once:true})
  let receipt='start',pending:Step|undefined,done=false,steps=0
  try{
    for await(const line of createInterface({input:worker.stdout})){
      check()
      requireThat(!done)
      if(!pending){
        requireThat(line==='next '+receipt&&++steps<=maxAgentCalls-1)
        pending=await next()
        check()
        worker.stdin.write(pending+'\n')
      }else if(pending==='blocked'||pending==='complete'){
        requireThat(line==='end '+pending)
        done=true
        worker.stdin.end()
      }else{
        requireThat(line==='execute '+pending)
        await execute(pending)
        check()
        receipt='receipt'+steps
        pending=undefined
        worker.stdin.write(receipt+'\n')
      }
    }
    const code=await closed
    check()
    requireThat(done&&code===0,'The private work session stopped. No draft was saved.')
  }finally{
    signal.removeEventListener('abort',stop)
    stop()
    await closed
  }
}
