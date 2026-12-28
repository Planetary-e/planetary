import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import {requireThat,hour} from '../policy.ts'

let occupied=false
export async function launchApp(code:string,timed:boolean,lifetime:number,current:()=>boolean){
  requireThat(!occupied,'Stop the running copy in its browser first.')
  requireThat(lifetime>0&&lifetime<=hour&&current())
  const until=Date.now()+lifetime
  const file=fileURLToPath(new URL('./application-host.ts',import.meta.url))
  const child=spawn(process.execPath,['--experimental-transform-types',file],{
    detached:true,env:{},cwd:fileURLToPath(new URL('.',import.meta.url)),stdio:['ignore','ignore','ignore','ipc']
  })
  occupied=true
  child.once('close',()=>{occupied=false})
  const closed=new Promise<never>((_,reject)=>child.once('exit',()=>reject(Error('The separate copy could not start.'))))
  try{
    const ready=once(child,'message',{signal:AbortSignal.timeout(10000)})
    child.send({code,timed,until})
    const [url]=await Promise.race([ready,closed])
    requireThat(typeof url==='string'&&/^http:\/\/127\.0\.0\.1:\d+\/#[\w-]{43}$/.test(url)&&current())
    child.disconnect()
    child.unref()
    return url
  }catch(error){
    child.kill('SIGKILL')
    throw error
  }
}
