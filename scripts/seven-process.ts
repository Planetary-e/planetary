import { fork } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync,realpathSync } from 'node:fs'
import { join } from 'node:path'
import { repo } from '../src/runtime.ts'
import { requireThat } from '../src/policy.ts'
import type { Operation } from '../src/seven-node.ts'
import type { Infer,Job } from '../src/seven.ts'

export function personalNode(home:string,infer:Infer,signal:AbortSignal){
  requireThat(process.platform==='darwin')
  mkdirSync(home,{recursive:true,mode:0o700})
  const dir=realpathSync(home)
  requireThat(dir.startsWith('/private/tmp/planetary-seven-'))
  const rules='(version 1)(allow default)(deny network*)(deny file-write*)'+
    '(deny file-read-data (subpath "/Users")(subpath "/private/tmp")(subpath "/private/var/folders"))'+
    '(allow file-read-data (subpath '+JSON.stringify(join(repo,'src'))+')(literal '+JSON.stringify(join(repo,'package.json'))+'))'+
    '(allow file-read-data file-write* (subpath '+JSON.stringify(dir)+'))'
  const child=fork(new URL('../src/seven-node.ts',import.meta.url),[],{
    cwd:dir,execPath:'/usr/bin/sandbox-exec',execArgv:['-p',rules,process.execPath],
    stdio:['ignore','ignore','ignore','ipc'],env:{PLANETARY_RUNTIME:dir,HOME:dir,TMPDIR:dir}
  })
  let busy=false
  const exit=once(child,'exit')
  const stop=()=>{if(child.connected)child.kill()}
  signal.addEventListener('abort',stop,{once:true})
  const receive=async()=>{
    const [reply]=await Promise.race([once(child,'message',{signal}),exit.then(()=>[null])])
    requireThat(reply&&!reply.failed,'Isolated node stopped or refused an operation.')
    return reply
  }
  async function run<T>(op:Operation,now:number):Promise<T>{
    signal.throwIfAborted()
    requireThat(!busy&&child.connected)
    busy=true
    try{
      const response=receive()
      child.send({op,now})
      let reply=await response
      if(reply.job){
        const job=reply.job as Job
        const allowed={inspectWork:'inspect',decide:'choose',finish:'deliver',draft:'outreach',reply:'offer',evolve:'evolve',revise:'evolve'}
        requireThat(Object.hasOwn(allowed,op.kind)&&allowed[op.kind as keyof typeof allowed]===job.stage)
        const output=await infer(job)
        signal.throwIfAborted()
        const pending=receive()
        child.send({output})
        reply=await pending
      }
      requireThat(Object.hasOwn(reply,'result'))
      return reply.result
    }catch(error){stop();throw error}
    finally{busy=false}
  }
  return {run,async close(){
    signal.removeEventListener('abort',stop)
    stop()
    await exit
  }}
}
